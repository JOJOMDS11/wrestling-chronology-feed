#!/usr/bin/env python3
"""WrestleFile event-level ratings discovery for JOJO Library.

Fetches only a year index and candidate event pages, stores an audit trail,
and never writes ratings into the main notes database. A human must approve
an exact result through the existing verified-import action.
Python 3.6 compatible; standard library only.
"""
import datetime
import difflib
import html
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

BASE = 'https://wrestlefile.com'
SOURCE = 'WrestleFile'
MAX_EVENTS = 20
TIMEOUT = 10
MAX_PAGE_BYTES = 2_500_000
AUDIT_FILE = Path(__file__).with_name('wrestlefile_show_ratings_audit.json')
INDEX_CACHE = {}
DETAIL_CACHE = {}

COMPANY_ALIASES = {
    'wwe': ('wwe', 'wwf', 'world wrestling entertainment', 'world wrestling federation'),
    'nxt': ('nxt', 'wwe'),
    'wcw': ('wcw', 'world championship wrestling'),
    'ecw': ('ecw', 'extreme championship wrestling'),
    'tna': ('tna', 'impact wrestling', 'total nonstop action'),
    'njpw': ('njpw', 'new japan pro wrestling', 'new japan'),
    'aew': ('aew', 'all elite wrestling'),
    'stardom': ('stardom', 'world wonder ring stardom'),
    'noah': ('noah', 'pro wrestling noah', 'prowrestling noah'),
    'ajpw': ('ajpw', 'all japan pro wrestling', 'all japan'),
    'roh': ('roh', 'ring of honor'),
    'nwa': ('nwa', 'national wrestling alliance'),
    'aaa': ('aaa', 'lucha libre aaa'),
    'ddt': ('ddt', 'ddt pro wrestling'),
    'cmll': ('cmll', 'consejo mundial de lucha libre'),
    'dragongate': ('dragon gate', 'dragongate'),
    'tjpw': ('tjpw', 'tokyo joshi pro wrestling'),
}
STOP_WORDS = set((
    'the', 'and', 'of', 'for', 'at', 'in', 'on', 'a', 'an',
    'wrestling', 'event', 'show', 'ppv', 'ple', 'premium', 'live',
    'pay', 'per', 'view', 'special', 'final', 'night', 'day',
))


class _TextParser(HTMLParser):
    def __init__(self):
        HTMLParser.__init__(self)
        self.parts = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'noscript', 'svg'):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'noscript', 'svg') and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        if not self.skip and data and data.strip():
            self.parts.append(data.strip())

    def text(self):
        return ' '.join(self.parts)


class _EventLinks(HTMLParser):
    def __init__(self):
        HTMLParser.__init__(self)
        self.rows = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            attrs = dict(attrs)
            href = attrs.get('href', '')
            if '/events/' in href:
                self.current = {'href': href, 'text': []}

    def handle_data(self, data):
        if self.current is not None and data and data.strip():
            self.current['text'].append(data.strip())

    def handle_endtag(self, tag):
        if tag == 'a' and self.current is not None:
            self.current['text'] = ' '.join(self.current['text'])
            self.rows.append(self.current)
            self.current = None


def _plain(raw):
    parser = _TextParser()
    parser.feed(raw.decode('utf-8', 'replace') if isinstance(raw, bytes) else str(raw))
    return re.sub(r'\s+', ' ', parser.text()).strip()


def _normal(value):
    value = html.unescape(str(value or '')).lower()
    value = value.replace('&', ' and ')
    value = re.sub(r'\b(?:19|20)\d{2}\b', ' ', value)
    return re.sub(r'[^a-z0-9]+', ' ', value).strip()


def _title_tokens(value, company):
    tokens = [x for x in _normal(value).split() if x not in STOP_WORDS]
    for alias in COMPANY_ALIASES.get(company, (company,)):
        alias_tokens = _normal(alias).split()
        if alias_tokens:
            phrase = ' '.join(alias_tokens)
            text = ' ' + ' '.join(tokens) + ' '
            text = text.replace(' ' + phrase + ' ', ' ')
            tokens = text.split()
    return set(tokens)


def _title_score(expected, found, company):
    a = _title_tokens(expected, company)
    b = _title_tokens(found, company)
    if not a or not b:
        return 0.0
    coverage = float(len(a.intersection(b))) / float(len(a))
    sequence = difflib.SequenceMatcher(None, ' '.join(sorted(a)), ' '.join(sorted(b))).ratio()
    return max(coverage, sequence * 0.85)


def _valid_url(url):
    try:
        parts = urlsplit(url)
        return parts.scheme == 'https' and parts.hostname in ('wrestlefile.com', 'www.wrestlefile.com')
    except (TypeError, ValueError):
        return False


def _fetch(url):
    if not _valid_url(url):
        raise ValueError('URL WrestleFile inválida')
    request = Request(url, headers={
        'User-Agent': 'JOJO-Library-Event-Rating-Research/1.0 (+https://github.com/JOJOMDS11/wrestling-chronology-feed)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.8',
    })
    with urlopen(request, timeout=TIMEOUT) as response:
        final_url = response.geturl()
        if not _valid_url(final_url):
            raise ValueError('Redirecionamento externo recusado')
        content = response.read(MAX_PAGE_BYTES + 1)
        if len(content) > MAX_PAGE_BYTES:
            raise ValueError('Página acima do limite de leitura')
        return content


def _era(year):
    number = int(year)
    if 1980 <= number <= 1989:
        return '1980s'
    if 1990 <= number <= 1999:
        return '1990s'
    if 2000 <= number <= 2009:
        return '2000s'
    if 2010 <= number <= 2019:
        return '2010s'
    if 2020 <= number <= 2029:
        return '2020s'
    return ''


def _year_index(year, fetcher):
    era = _era(year)
    if not era:
        return []
    url = BASE + '/eras/{}/{}/'.format(era, year)
    if url in INDEX_CACHE:
        return INDEX_CACHE[url]
    raw = fetcher(url)
    parser = _EventLinks()
    parser.feed(raw.decode('utf-8', 'replace') if isinstance(raw, bytes) else str(raw))
    unique = {}
    for item in parser.rows:
        href = urljoin(BASE, item.get('href') or '')
        if not _valid_url(href):
            continue
        if not re.match(r'^https://wrestlefile\.com/events/[a-z0-9-]+/?$', href):
            continue
        unique[href] = {'url': href, 'indexText': item.get('text', '')}
    rows = list(unique.values())
    INDEX_CACHE[url] = rows
    return rows


def _date_from_text(text):
    match = re.search(r'\bDATE\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})\b', text, re.I)
    if not match:
        return ''
    value = match.group(1)
    for fmt in ('%B %d, %Y', '%b %d, %Y'):
        try:
            return datetime.datetime.strptime(value, fmt).strftime('%Y-%m-%d')
        except ValueError:
            pass
    return ''


def _detail(url, fetcher):
    if url in DETAIL_CACHE:
        return DETAIL_CACHE[url]
    raw = fetcher(url)
    decoded = raw.decode('utf-8', 'replace') if isinstance(raw, bytes) else str(raw)
    text = _plain(decoded)
    h1 = re.search(r'<h1\b[^>]*>(.*?)</h1>', decoded, re.I | re.S)
    title = _plain(h1.group(1)) if h1 else ''
    score_match = re.search(
        r'\bWRESTLEGRADE\s*([A-F](?:\+|-)?)\s*(\d{1,2}(?:\.\d+)?)\s*/\s*10\s*FINAL\s+EVENT\s+SCORE\b',
        text, re.I
    )
    score = float(score_match.group(2)) if score_match else None
    grade = score_match.group(1).upper() if score_match else ''
    promotion_match = re.search(r'\bPROMOTION\s+(.*?)\s+\bDATE\s+', text, re.I)
    promotion = promotion_match.group(1).strip(' .') if promotion_match else ''
    date = _date_from_text(text)
    basis = ''
    for marker in ('Full-event viewing', 'Partial viewing', 'Research-based assessment', 'Viewing basis not established'):
        pos = text.lower().find(marker.lower())
        if pos >= 0:
            basis = text[pos:pos + 220]
            break
    result = {
        'url': url,
        'title': title,
        'promotion': promotion,
        'date': date,
        'score': score,
        'grade': grade,
        'viewingBasis': basis,
        'hasEventScore': score is not None,
    }
    DETAIL_CACHE[url] = result
    return result


def _company_matches(company, promotion):
    text = _normal(promotion)
    return any(_normal(alias) in text for alias in COMPANY_ALIASES.get(company, (company,)))


def find_event(event, fetcher=None):
    fetch = fetcher or _fetch
    company = str(event.get('company') or '').strip().lower()
    title = str(event.get('title') or '').strip()
    date = str(event.get('date') or '').strip()
    event_id = str(event.get('id') or event.get('event_id') or '').strip()
    base = {
        'event_id': event_id, 'company': company, 'title': title, 'date': date,
        'provider': SOURCE, 'ratingType': 'event_editorial',
        'votes': None, 'scale': '0-10',
    }
    if company not in COMPANY_ALIASES:
        return dict(base, state='unsupported_company', reason='Empresa sem cobertura configurada no WrestleFile.')
    if not title or not re.match(r'^\d{4}-\d{2}-\d{2}$', date):
        return dict(base, state='invalid_event', reason='Show sem título ou data ISO válida.')
    try:
        parsed = datetime.datetime.strptime(date, '%Y-%m-%d')
        if parsed.strftime('%Y-%m-%d') != date:
            raise ValueError()
    except ValueError:
        return dict(base, state='invalid_event', reason='Data inválida.')
    try:
        links = _year_index(date[:4], fetch)
    except Exception as exc:
        return dict(base, state='unavailable', reason='Índice anual indisponível: ' + type(exc).__name__)
    ranked = []
    for row in links:
        score = _title_score(title, row.get('indexText', ''), company)
        if score >= 0.48:
            ranked.append((score, row))
    ranked.sort(key=lambda item: item[0], reverse=True)
    if not ranked:
        return dict(base, state='not_found', reason='Nenhum evento com título compatível no índice anual.')
    candidates = []
    for _, row in ranked[:4]:
        try:
            detail = _detail(row['url'], fetch)
        except Exception:
            continue
        if not detail.get('hasEventScore'):
            continue
        same_date = detail.get('date') == date
        same_company = _company_matches(company, detail.get('promotion', ''))
        detail_score = _title_score(title, detail.get('title', ''), company)
        if same_date and same_company and detail_score >= 0.58:
            candidates.append((detail_score, detail))
        elif detail_score >= 0.58:
            candidates.append((detail_score, dict(detail, identityWarning=(
                'Data ou empresa da página não confere com o catálogo.'
            ))))
    exact = [item for item in candidates if not item[1].get('identityWarning')]
    if len(exact) == 1:
        detail = exact[0][1]
        return dict(base, state='found', confidence='high', matchedTitle=detail['title'],
                    promotion=detail['promotion'], score=detail['score'], grade=detail['grade'],
                    sourceUrl=detail['url'], viewingBasis=detail['viewingBasis'],
                    reason='Data, empresa e título conferidos na página do evento.')
    if len(exact) > 1:
        return dict(base, state='review_required', confidence='low',
                    candidates=[dict(title=x[1]['title'], url=x[1]['url'], date=x[1]['date'],
                                     promotion=x[1]['promotion']) for x in exact],
                    reason='Mais de uma página corresponde ao mesmo evento; exige revisão.')
    if candidates:
        detail = candidates[0][1]
        return dict(base, state='review_required', confidence='low',
                    matchedTitle=detail.get('title'), promotion=detail.get('promotion'),
                    score=detail.get('score'), grade=detail.get('grade'), sourceUrl=detail.get('url'),
                    reason=detail.get('identityWarning') or 'A correspondência não passou na validação completa.')
    return dict(base, state='not_found', reason='O índice não possui uma nota editorial verificável para este show.')


def _write_audit(payload):
    fd, temporary = tempfile.mkstemp(prefix='wrestlefile-ratings-', suffix='.tmp', dir=str(AUDIT_FILE.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(payload, stream, ensure_ascii=False, separators=(',', ':'))
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, str(AUDIT_FILE))
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def last_scan():
    try:
        if AUDIT_FILE.stat().st_size > 500_000:
            raise ValueError('auditoria acima do limite')
        with AUDIT_FILE.open('r', encoding='utf-8') as stream:
            data = json.load(stream)
        return data if isinstance(data, dict) else {'state': 'empty', 'rows': []}
    except (OSError, ValueError, TypeError):
        return {'state': 'empty', 'rows': []}


def scan(events, fetcher=None):
    if not isinstance(events, list) or not 1 <= len(events) <= MAX_EVENTS:
        raise ValueError('Envie de 1 a 20 shows por rodada.')
    rows = []
    seen = set()
    for event in events:
        if not isinstance(event, dict):
            continue
        key = (str(event.get('company') or '').lower(), str(event.get('date') or ''),
               str(event.get('title') or '').strip().lower())
        if key in seen:
            continue
        seen.add(key)
        rows.append(find_event(event, fetcher=fetcher))
    counts = {}
    for row in rows:
        counts[row['state']] = counts.get(row['state'], 0) + 1
    payload = {
        'state': 'done',
        'provider': SOURCE,
        'checkedAt': datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'),
        'requested': len(events),
        'processed': len(rows),
        'counts': counts,
        'rows': rows,
        'notice': 'Nota editorial do evento inteiro. Não é voto de público, nota WON ou nota CAGEMATCH; votos não são publicados pela fonte.',
    }
    _write_audit(payload)
    return payload
