#!/usr/bin/env python3
"""Read the public CAGEMATCH Top 100 PPV statistics list for JOJO Library."""
import argparse
import datetime
import difflib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import tempfile
import unicodedata
from urllib.parse import parse_qs, urljoin, urlsplit
from urllib.request import Request, urlopen

BASE_URL = 'https://www.cagematch.net/?id=1&view=statistics&page=4'
ALLOWED_HOSTS = ('cagematch.net', 'www.cagematch.net')
SOURCE = 'CAGEMATCH'
MAX_EVENTS = 20
MAX_PAGE_BYTES = 3_000_000
TIMEOUT = 25
AUDIT_FILE = Path('/var/lib/jojo-okru-control/cagematch_event_statistics_audit.json')

COMPANY_ALIASES = {
    'wwe': ('wwe', 'wwf', 'world wrestling entertainment', 'world wrestling federation'),
    'nxt': ('nxt',), 'wcw': ('wcw', 'world championship wrestling'),
    'ecw': ('ecw', 'extreme championship wrestling'),
    'tna': ('tna', 'impact wrestling', 'total nonstop action'),
    'njpw': ('njpw', 'new japan pro wrestling', 'new japan'),
    'aew': ('aew', 'all elite wrestling'),
    'stardom': ('stardom', 'world wonder ring stardom'),
    'noah': ('noah', 'pro wrestling noah', 'prowrestling noah'),
    'ajpw': ('ajpw', 'all japan pro wrestling', 'all japan'),
    'roh': ('roh', 'ring of honor'),
    'nwa': ('nwa', 'national wrestling alliance'),
    'aaa': ('aaa', 'lucha libre aaa', 'lucha libre triple a'),
    'ddt': ('ddt', 'ddt pro wrestling'),
    'cmll': ('cmll', 'consejo mundial de lucha libre'),
    'dragongate': ('dragon gate', 'dragongate'),
    'tjpw': ('tjpw', 'tokyo joshi pro wrestling'),
    'gcw': ('gcw', 'game changer wrestling'),
    'wxw': ('wxw', 'westside xtreme wrestling'),
    'mlw': ('mlw', 'major league wrestling'),
    'ovw': ('ovw', 'ohio valley wrestling'),
    'pwg': ('pwg', 'pro wrestling guerrilla'),
}
STOP_WORDS = set((
    'the', 'and', 'of', 'for', 'at', 'in', 'on', 'a', 'an',
    'wrestling', 'event', 'show', 'ppv', 'ple', 'premium', 'live',
    'pay', 'per', 'view', 'special', 'final', 'night', 'day',
))


def _clean(value):
    value = str(value or '')
    value = value.replace('\u200b', '').replace('\u200c', '').replace('\u200d', '')
    value = value.replace('\ufeff', '').replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', value).strip()


def _normal(value):
    value = _clean(value).lower().replace('&', ' and ')
    value = unicodedata.normalize('NFKD', value)
    value = ''.join(ch for ch in value if not unicodedata.combining(ch))
    return re.sub(r'[^a-z0-9]+', ' ', value).strip()


class _StatisticsTableParser(HTMLParser):
    def __init__(self):
        HTMLParser.__init__(self)
        self.rows = []
        self.row = None
        self.cell = None
        self.anchor = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'tr':
            if self.row is not None:
                self._finish_row()
            self.row = []
            self.cell = None
        elif tag in ('td', 'th') and self.row is not None:
            self.cell = {'text': [], 'links': []}
        elif tag == 'a' and self.cell is not None:
            self.anchor = {'href': attrs.get('href', ''), 'text': []}

    def handle_data(self, data):
        if self.cell is not None and data:
            self.cell['text'].append(data)
        if self.anchor is not None and data:
            self.anchor['text'].append(data)

    def handle_endtag(self, tag):
        if tag == 'a' and self.anchor is not None:
            self.anchor['text'] = _clean(' '.join(self.anchor['text']))
            self.cell['links'].append(self.anchor)
            self.anchor = None
        elif tag in ('td', 'th') and self.cell is not None:
            self.cell['value'] = _clean(' '.join(self.cell['text']))
            self.row.append(self.cell)
            self.cell = None
        elif tag == 'tr' and self.row is not None:
            self._finish_row()

    def _finish_row(self):
        if self.cell is not None:
            self.cell['value'] = _clean(' '.join(self.cell['text']))
            self.row.append(self.cell)
            self.cell = None
        if self.row:
            self.rows.append(self.row)
        self.row = None

    def close(self):
        HTMLParser.close(self)
        if self.row is not None:
            self._finish_row()


def _event_link(links):
    for link in links:
        full = urljoin('https://www.cagematch.net/', link.get('href', ''))
        query = parse_qs(urlsplit(full).query)
        if query.get('id', [''])[0] != '1':
            continue
        event_id = query.get('nr', [''])[0]
        if not re.match(r'^\d+$', event_id) or query.get('page'):
            continue
        title = _clean(link.get('text', ''))
        if title and _normal(title) != 'card':
            return event_id, title
    return '', ''


def _promotion(links):
    for link in links:
        full = urljoin('https://www.cagematch.net/', link.get('href', ''))
        query = parse_qs(urlsplit(full).query)
        if query.get('id', [''])[0] == '8':
            name = _clean(link.get('text', ''))
            if name:
                return name
    return ''


def parse_statistics_page(raw):
    decoded = raw.decode('utf-8', 'replace') if isinstance(raw, bytes) else str(raw or '')
    lowered = decoded.lower()
    if any(marker in lowered for marker in (
        'sucuri website firewall', 'access denied', 'checking your browser',
        'request rejected', 'blocked by sucuri'
    )):
        raise RuntimeError('CAGEMATCH respondeu com uma página de proteção/anti-bot.')

    parser = _StatisticsTableParser()
    parser.feed(decoded)
    parser.close()
    records = []
    for cells in parser.rows:
        links = []
        values = []
        for cell in cells:
            values.append(cell.get('value', ''))
            links.extend(cell.get('links', []))
        event_id, title = _event_link(links)
        if not event_id or not title:
            continue
        date = ''
        for value in values:
            match = re.search(r'\b(\d{2}\.\d{2}\.\d{4})\b', value)
            if match:
                date = match.group(1)
                break
        if not date:
            continue
        numeric = [value for value in values if re.match(r'^\d+(?:[.,]\d+)?$', value)]
        if len(numeric) < 2:
            continue
        try:
            rating = float(numeric[-2].replace(',', '.'))
            vote_value = numeric[-1]
            if re.match(r'^\d{1,3}(?:[.,]\d{3})+        except (TypeError, ValueError):
            continue
        if not (0 <= rating <= 10 and votes >= 0):
            continue
        records.append({
            'cagematchEventId': event_id, 'title': title,
            'promotion': _promotion(links), 'date': date,
            'rating': round(rating, 2), 'votes': votes,
            'sourceUrl': 'https://www.cagematch.net/?id=1&nr=' + event_id,
        })
    seen = set()
    result = []
    for record in records:
        event_id = record['cagematchEventId']
        if event_id not in seen:
            seen.add(event_id)
            result.append(record)
    if len(result) < 10:
        raise RuntimeError(
            'A página de estatísticas mudou ou não trouxe a lista de PPVs '
            '(foram lidos apenas {} eventos).'.format(len(result))
        )
    return result


def _fetch(url=BASE_URL):
    parts = urlsplit(url)
    if parts.scheme != 'https' or parts.hostname not in ALLOWED_HOSTS:
        raise ValueError('Endereço CAGEMATCH inválido.')
    request = Request(url, headers={
        'User-Agent': (
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 '
            '(KHTML, like Gecko) Chrome/120.0 Safari/537.36'
        ),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.cagematch.net/',
        'Cache-Control': 'no-cache',
    })
    with urlopen(request, timeout=TIMEOUT) as response:
        final = urlsplit(response.geturl())
        if final.scheme != 'https' or final.hostname not in ALLOWED_HOSTS:
            raise RuntimeError('CAGEMATCH redirecionou para endereço externo ou página de proteção.')
        raw = response.read(MAX_PAGE_BYTES + 1)
        if len(raw) > MAX_PAGE_BYTES:
            raise RuntimeError('Página CAGEMATCH maior que o limite de leitura.')
        return raw


def _company_matches(code, promotion, title):
    aliases = COMPANY_ALIASES.get(str(code or '').strip(), (str(code or ''),))
    haystack = ' ' + _normal(promotion + ' ' + title) + ' '
    for alias in aliases:
        value = _normal(alias)
        if value and (' ' + value + ' ') in haystack:
            return True
    return False


def _tokens(value, company):
    tokens = [token for token in _normal(value).split() if token not in STOP_WORDS]
    for alias in COMPANY_ALIASES.get(str(company or '').strip(), (str(company or ''),)):
        phrase = ' '.join(_normal(alias).split())
        if phrase:
            tokens = (' ' + ' '.join(tokens) + ' ').replace(' ' + phrase + ' ', ' ').split()
    return set(tokens)


def _title_score(expected, found, company):
    left = _tokens(expected, company)
    right = _tokens(found, company)
    if not left or not right:
        return 0.0
    coverage = float(len(left.intersection(right))) / float(len(left))
    sequence = difflib.SequenceMatcher(None, ' '.join(sorted(left)), ' '.join(sorted(right))).ratio()
    return max(coverage, sequence * 0.85)


def _event_date(value):
    try:
        return datetime.datetime.strptime(str(value or '').strip(), '%Y-%m-%d').strftime('%d.%m.%Y')
    except ValueError:
        return ''


def match_events(events, records):
    rows = []
    for event in events:
        company = str(event.get('company') or '').strip().lower()
        title = _clean(event.get('title') or '')
        date = str(event.get('date') or '').strip()
        event_id = str(event.get('id') or event.get('event_id') or '').strip()
        base = {
            'event_id': event_id, 'company': company, 'title': title,
            'date': date, 'provider': SOURCE, 'ratingType': 'event',
            'score': None, 'votes': None, 'scale': '0-10',
        }
        expected_date = _event_date(date)
        if not title or not expected_date or not company:
            rows.append(dict(base, state='invalid_event',
                             reason='Show sem título, empresa ou data ISO válida.'))
            continue
        ranked = []
        for item in records:
            if item.get('date') != expected_date:
                continue
            if not _company_matches(company, item.get('promotion', ''), item.get('title', '')):
                continue
            similarity = _title_score(title, item.get('title', ''), company)
            if similarity >= 0.45:
                ranked.append((similarity, item))
        ranked.sort(key=lambda pair: pair[0], reverse=True)
        exact = [pair for pair in ranked if pair[0] >= 0.62]
        if len(exact) == 1:
            _, item = exact[0]
            rows.append(dict(
                base, state='found', confidence='high',
                matchedTitle=item['title'], promotion=item.get('promotion', ''),
                score=item['rating'], votes=item['votes'],
                cagematchEventId=item['cagematchEventId'], sourceUrl=item['sourceUrl'],
                reason='Empresa, data e título conferidos na lista de estatísticas do CAGEMATCH.'
            ))
        elif len(exact) > 1 or ranked:
            rows.append(dict(
                base, state='review_required', confidence='low',
                candidates=[{
                    'title': item['title'], 'promotion': item.get('promotion', ''),
                    'date': item['date'], 'rating': item['rating'], 'votes': item['votes'],
                    'sourceUrl': item['sourceUrl'], 'cagematchEventId': item['cagematchEventId'],
                } for _, item in ranked[:4]],
                reason='Há candidato(s) na mesma data, mas a correspondência não é única o bastante.'
            ))
        else:
            rows.append(dict(
                base, state='not_in_top100',
                reason='Este PPV não aparece no índice Top 100 consultado. Isso não significa que o CAGEMATCH não tenha nota para ele.'
            ))
    return rows


def _counts(rows):
    keys = ('found', 'review_required', 'not_in_top100', 'unavailable', 'invalid_event')
    return dict((key, sum(1 for row in rows if row.get('state') == key)) for key in keys)


def _write_audit(payload):
    directory = str(AUDIT_FILE.parent)
    if not os.path.isdir(directory):
        raise OSError('Pasta privada da auditoria não existe: ' + directory)
    fd, temporary = tempfile.mkstemp(prefix='cagematch-ratings-', suffix='.tmp', dir=directory)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(payload, stream, ensure_ascii=False, sort_keys=True)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, str(AUDIT_FILE))
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def scan(events, fetcher=None):
    events = events if isinstance(events, list) else []
    if not events or len(events) > MAX_EVENTS:
        raise ValueError('A pesquisa aceita de 1 a {} PPVs por lote.'.format(MAX_EVENTS))
    fetch = fetcher or _fetch
    try:
        records = parse_statistics_page(fetch(BASE_URL))
        rows = match_events(events, records)
        state, error = 'done', ''
    except Exception as exc:
        rows = [{
            'event_id': str(event.get('id') or event.get('event_id') or ''),
            'company': str(event.get('company') or ''),
            'title': str(event.get('title') or ''),
            'date': str(event.get('date') or ''),
            'provider': SOURCE, 'ratingType': 'event',
            'state': 'unavailable', 'score': None, 'votes': None,
            'reason': type(exc).__name__ + ': ' + str(exc),
        } for event in events]
        records, state = [], 'unavailable'
        error = type(exc).__name__ + ': ' + str(exc)
    payload = {
        'state': state, 'provider': SOURCE, 'indexUrl': BASE_URL,
        'indexLimit': 100, 'totalIndexRecords': len(records),
        'processed': len(events),
        'checkedAt': datetime.datetime.utcnow().replace(microsecond=0).isoformat() + 'Z',
        'rows': rows, 'counts': _counts(rows), 'error': error,
    }
    try:
        _write_audit(payload)
    except Exception as exc:
        payload['auditWarning'] = 'Resultado exibido, mas não foi possível salvar histórico: ' + str(exc)
    return payload


def last_scan():
    try:
        with open(str(AUDIT_FILE), 'r', encoding='utf-8') as stream:
            data = json.load(stream)
        if isinstance(data, dict) and data.get('provider') == SOURCE:
            return data
    except (IOError, OSError, ValueError):
        pass
    return {'state': 'empty', 'provider': SOURCE, 'rows': [], 'counts': {}, 'processed': 0}


def probe():
    records = parse_statistics_page(_fetch(BASE_URL))
    return {
        'url': BASE_URL, 'records': len(records),
        'first': records[0] if records else None,
        'last': records[-1] if records else None,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Verifica o índice público Top 100 PPVs do CAGEMATCH.')
    parser.add_argument('--probe', action='store_true', help='Acessa a página e conta os eventos encontrados.')
    args = parser.parse_args()
    result = probe() if args.probe else {'module': __file__, 'source': SOURCE}
    print(json.dumps(result, ensure_ascii=False, indent=2))
, vote_value):
                votes = int(re.sub(r'[.,]', '', vote_value))
            else:
                votes = int(vote_value)
        except (TypeError, ValueError):
            continue
        if not (0 <= rating <= 10 and votes >= 0):
            continue
        records.append({
            'cagematchEventId': event_id, 'title': title,
            'promotion': _promotion(links), 'date': date,
            'rating': round(rating, 2), 'votes': votes,
            'sourceUrl': 'https://www.cagematch.net/?id=1&nr=' + event_id,
        })
    seen = set()
    result = []
    for record in records:
        event_id = record['cagematchEventId']
        if event_id not in seen:
            seen.add(event_id)
            result.append(record)
    if len(result) < 10:
        raise RuntimeError(
            'A página de estatísticas mudou ou não trouxe a lista de PPVs '
            '(foram lidos apenas {} eventos).'.format(len(result))
        )
    return result


def _fetch(url=BASE_URL):
    parts = urlsplit(url)
    if parts.scheme != 'https' or parts.hostname not in ALLOWED_HOSTS:
        raise ValueError('Endereço CAGEMATCH inválido.')
    request = Request(url, headers={
        'User-Agent': (
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 '
            '(KHTML, like Gecko) Chrome/120.0 Safari/537.36'
        ),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.cagematch.net/',
        'Cache-Control': 'no-cache',
    })
    with urlopen(request, timeout=TIMEOUT) as response:
        final = urlsplit(response.geturl())
        if final.scheme != 'https' or final.hostname not in ALLOWED_HOSTS:
            raise RuntimeError('CAGEMATCH redirecionou para endereço externo ou página de proteção.')
        raw = response.read(MAX_PAGE_BYTES + 1)
        if len(raw) > MAX_PAGE_BYTES:
            raise RuntimeError('Página CAGEMATCH maior que o limite de leitura.')
        return raw


def _company_matches(code, promotion, title):
    aliases = COMPANY_ALIASES.get(str(code or '').strip(), (str(code or ''),))
    haystack = ' ' + _normal(promotion + ' ' + title) + ' '
    for alias in aliases:
        value = _normal(alias)
        if value and (' ' + value + ' ') in haystack:
            return True
    return False


def _tokens(value, company):
    tokens = [token for token in _normal(value).split() if token not in STOP_WORDS]
    for alias in COMPANY_ALIASES.get(str(company or '').strip(), (str(company or ''),)):
        phrase = ' '.join(_normal(alias).split())
        if phrase:
            tokens = (' ' + ' '.join(tokens) + ' ').replace(' ' + phrase + ' ', ' ').split()
    return set(tokens)


def _title_score(expected, found, company):
    left = _tokens(expected, company)
    right = _tokens(found, company)
    if not left or not right:
        return 0.0
    coverage = float(len(left.intersection(right))) / float(len(left))
    sequence = difflib.SequenceMatcher(None, ' '.join(sorted(left)), ' '.join(sorted(right))).ratio()
    return max(coverage, sequence * 0.85)


def _event_date(value):
    try:
        return datetime.datetime.strptime(str(value or '').strip(), '%Y-%m-%d').strftime('%d.%m.%Y')
    except ValueError:
        return ''


def match_events(events, records):
    rows = []
    for event in events:
        company = str(event.get('company') or '').strip().lower()
        title = _clean(event.get('title') or '')
        date = str(event.get('date') or '').strip()
        event_id = str(event.get('id') or event.get('event_id') or '').strip()
        base = {
            'event_id': event_id, 'company': company, 'title': title,
            'date': date, 'provider': SOURCE, 'ratingType': 'event',
            'score': None, 'votes': None, 'scale': '0-10',
        }
        expected_date = _event_date(date)
        if not title or not expected_date or not company:
            rows.append(dict(base, state='invalid_event',
                             reason='Show sem título, empresa ou data ISO válida.'))
            continue
        ranked = []
        for item in records:
            if item.get('date') != expected_date:
                continue
            if not _company_matches(company, item.get('promotion', ''), item.get('title', '')):
                continue
            similarity = _title_score(title, item.get('title', ''), company)
            if similarity >= 0.45:
                ranked.append((similarity, item))
        ranked.sort(key=lambda pair: pair[0], reverse=True)
        exact = [pair for pair in ranked if pair[0] >= 0.62]
        if len(exact) == 1:
            _, item = exact[0]
            rows.append(dict(
                base, state='found', confidence='high',
                matchedTitle=item['title'], promotion=item.get('promotion', ''),
                score=item['rating'], votes=item['votes'],
                cagematchEventId=item['cagematchEventId'], sourceUrl=item['sourceUrl'],
                reason='Empresa, data e título conferidos na lista de estatísticas do CAGEMATCH.'
            ))
        elif len(exact) > 1 or ranked:
            rows.append(dict(
                base, state='review_required', confidence='low',
                candidates=[{
                    'title': item['title'], 'promotion': item.get('promotion', ''),
                    'date': item['date'], 'rating': item['rating'], 'votes': item['votes'],
                    'sourceUrl': item['sourceUrl'], 'cagematchEventId': item['cagematchEventId'],
                } for _, item in ranked[:4]],
                reason='Há candidato(s) na mesma data, mas a correspondência não é única o bastante.'
            ))
        else:
            rows.append(dict(
                base, state='not_in_top100',
                reason='Este PPV não aparece no índice Top 100 consultado. Isso não significa que o CAGEMATCH não tenha nota para ele.'
            ))
    return rows


def _counts(rows):
    keys = ('found', 'review_required', 'not_in_top100', 'unavailable', 'invalid_event')
    return dict((key, sum(1 for row in rows if row.get('state') == key)) for key in keys)


def _write_audit(payload):
    directory = str(AUDIT_FILE.parent)
    if not os.path.isdir(directory):
        raise OSError('Pasta privada da auditoria não existe: ' + directory)
    fd, temporary = tempfile.mkstemp(prefix='cagematch-ratings-', suffix='.tmp', dir=directory)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(payload, stream, ensure_ascii=False, sort_keys=True)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, str(AUDIT_FILE))
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def scan(events, fetcher=None):
    events = events if isinstance(events, list) else []
    if not events or len(events) > MAX_EVENTS:
        raise ValueError('A pesquisa aceita de 1 a {} PPVs por lote.'.format(MAX_EVENTS))
    fetch = fetcher or _fetch
    try:
        records = parse_statistics_page(fetch(BASE_URL))
        rows = match_events(events, records)
        state, error = 'done', ''
    except Exception as exc:
        rows = [{
            'event_id': str(event.get('id') or event.get('event_id') or ''),
            'company': str(event.get('company') or ''),
            'title': str(event.get('title') or ''),
            'date': str(event.get('date') or ''),
            'provider': SOURCE, 'ratingType': 'event',
            'state': 'unavailable', 'score': None, 'votes': None,
            'reason': type(exc).__name__ + ': ' + str(exc),
        } for event in events]
        records, state = [], 'unavailable'
        error = type(exc).__name__ + ': ' + str(exc)
    payload = {
        'state': state, 'provider': SOURCE, 'indexUrl': BASE_URL,
        'indexLimit': 100, 'totalIndexRecords': len(records),
        'processed': len(events),
        'checkedAt': datetime.datetime.utcnow().replace(microsecond=0).isoformat() + 'Z',
        'rows': rows, 'counts': _counts(rows), 'error': error,
    }
    try:
        _write_audit(payload)
    except Exception as exc:
        payload['auditWarning'] = 'Resultado exibido, mas não foi possível salvar histórico: ' + str(exc)
    return payload


def last_scan():
    try:
        with open(str(AUDIT_FILE), 'r', encoding='utf-8') as stream:
            data = json.load(stream)
        if isinstance(data, dict) and data.get('provider') == SOURCE:
            return data
    except (IOError, OSError, ValueError):
        pass
    return {'state': 'empty', 'provider': SOURCE, 'rows': [], 'counts': {}, 'processed': 0}


def probe():
    records = parse_statistics_page(_fetch(BASE_URL))
    return {
        'url': BASE_URL, 'records': len(records),
        'first': records[0] if records else None,
        'last': records[-1] if records else None,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Verifica o índice público Top 100 PPVs do CAGEMATCH.')
    parser.add_argument('--probe', action='store_true', help='Acessa a página e conta os eventos encontrados.')
    args = parser.parse_args()
    result = probe() if args.probe else {'module': __file__, 'source': SOURCE}
    print(json.dumps(result, ensure_ascii=False, indent=2))
