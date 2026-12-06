"""Google-indexed research for identifying wrestling events from raw video metadata.

Only the event date found in indexed article content is eligible for prefill.
Video upload/publication timestamps are search hints, never event dates.
Python 3.6 compatible.
"""
import datetime
import html
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET


COMPANY_NAMES = {
    'wwe': 'WWE wrestling',
    'wcw': 'WCW wrestling',
    'ecw': 'ECW wrestling',
    'tna': 'TNA wrestling',
    'roh': 'Ring of Honor wrestling',
    'njpw': 'New Japan Pro-Wrestling',
    'nxt': 'WWE NXT',
    'aew': 'All Elite Wrestling',
    'lucha': 'Lucha Underground',
    'stardom': 'World Wonder Ring Stardom',
    'noah': 'Pro Wrestling NOAH',
    'ajpw': 'All Japan Pro Wrestling',
    'marigold': 'Dream Star Fighting Marigold',
    'ddt': 'DDT Pro-Wrestling',
    'dragongate': 'Dragon Gate wrestling',
    'tjpw': 'Tokyo Joshi Pro-Wrestling',
    'sendaigirls': 'Sendai Girls Pro Wrestling',
    'seadlinnng': 'SEAdLINNNG wrestling',
    'bjw': 'Big Japan Pro Wrestling',
    'gleat': 'GLEAT wrestling',
    'marvelous': 'Marvelous Pro Wrestling',
    'basara': 'BASARA wrestling',
    'ganbare': 'Ganbare Pro Wrestling',
    'cmll': 'CMLL Consejo Mundial de Lucha Libre'
}

OFFICIAL_DOMAINS = {
    'cmll': ('cmll.com', 'cmll.com.mx'),
    'tjpw': ('tjpw.jp',),
    'noah': ('wrestling-noah.com', 'noah.co.jp'),
    'stardom': ('wwr-stardom.com',),
    'njpw': ('njpw.co.jp', 'njpw1972.com'),
    'wwe': ('wwe.com',),
    'aew': ('allelitewrestling.com',),
    'tna': ('tnawrestling.com',),
    'roh': ('rohworld.com',),
    'ajpw': ('ajpw.jp',),
    'ddt': ('ddtpro.com',),
    'marigold': ('dsf-marigold.com',),
}

MONTHS = {
    'january': 1, 'jan': 1, 'enero': 1, 'janeiro': 1,
    'february': 2, 'feb': 2, 'febrero': 2, 'fevereiro': 2,
    'march': 3, 'mar': 3, 'marzo': 3, 'marco': 3, 'marco': 3, 'março': 3,
    'april': 4, 'apr': 4, 'abril': 4,
    'may': 5, 'mayo': 5, 'maio': 5,
    'june': 6, 'jun': 6, 'junio': 6, 'junho': 6,
    'july': 7, 'jul': 7, 'julio': 7, 'julho': 7,
    'august': 8, 'aug': 8, 'agosto': 8,
    'september': 9, 'sep': 9, 'sept': 9, 'septiembre': 9, 'setiembre': 9, 'setembro': 9,
    'october': 10, 'oct': 10, 'octubre': 10, 'outubro': 10,
    'november': 11, 'nov': 11, 'noviembre': 11, 'novembro': 11,
    'december': 12, 'dec': 12, 'diciembre': 12, 'dezembro': 12,
}


def _normal(text):
    text = html.unescape(str(text or '')).lower()
    text = re.sub(r'[\u200b-\u200f\ufeff]', '', text)
    text = re.sub(r'[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+', ' ', text)
    return ' '.join(text.split())


def _clean_title(raw):
    value = html.unescape(str(raw or '')).strip()
    value = re.sub(r'(?i)\b(?:2160p|1440p|1080p|720p|480p|360p|4k|full\s*hd|web-?dl)\b', ' ', value)
    value = re.sub(r'(?i)\b(?:bilibili|ok\.?ru|youtube|dailymotion)\b', ' ', value)
    value = re.sub(r'[_|]+', ' ', value)
    value = re.sub(r'\s+', ' ', value).strip(' -~:()[]')
    return value[:220]


def _year_hint(source):
    raw = ' '.join(str(source.get(k) or '') for k in ('title', 'description'))
    match = re.search(r"\b(19\d{2}|20\d{2})\b", raw)
    if match:
        return int(match.group(1))
    # Upload date is used only to scope search queries, never as event date.
    published = str(source.get('publishedAt') or source.get('uploadDate') or '')
    match = re.search(r'\b(19\d{2}|20\d{2})\b', published)
    return int(match.group(1)) if match else None


def _program_hint(company, raw_title):
    text = _normal(raw_title)
    if company == 'cmll':
        if 'domingo familiar' in text or 'domingo de lucha' in text:
            return {
                'title': 'CMLL Domingo Familiar', 'show': 'Domingo Familiar',
                'eventType': 'full_show', 'category': 'CMLL / Arena México',
                'aliases': ['Domingo Familiar', 'CMLL Sunday Family', 'Sunday Family'],
                'venue': 'Arena México'
            }
        if 'viernes espectacular' in text or 'spectacular friday' in text:
            return {
                'title': 'CMLL Viernes Espectacular', 'show': 'Viernes Espectacular',
                'eventType': 'full_show', 'category': 'CMLL / Arena México',
                'aliases': ['Viernes Espectacular', 'CMLL Spectacular Friday', 'Spectacular Friday'],
                'venue': 'Arena México'
            }
        if 'sabados de coliseo' in text or 'sabado de coliseo' in text or 'arena coliseo' in text:
            return {
                'title': 'CMLL Sábados De Coliseo', 'show': 'Arena Coliseo',
                'eventType': 'full_show', 'category': 'CMLL / Arena Coliseo',
                'aliases': ['Arena Coliseo', 'Sábados de Coliseo', 'Sabados de Coliseo'],
                'venue': 'Arena Coliseo'
            }
    if company == 'tjpw' and 'all rise' in text:
        year = _year_hint({'title': raw_title})
        suffix = (" '" + str(year)[-2:]) if year else ''
        return {
            'title': 'TJPW ALL RISE' + suffix, 'show': 'TJPW',
            'eventType': 'special', 'category': 'TJPW',
            'aliases': ['ALL RISE TJPW', 'ALL RISE' + suffix, 'Tokyo Joshi Pro-Wrestling ALL RISE'],
            'venue': 'Korakuen Hall'
        }
    if company == 'noah' and ('junior grand prix' in text or 'jr grand prix' in text or 'legacy rise' in text):
        year = _year_hint({'title': raw_title})
        suffix = ' ' + str(year) if year else ''
        return {
            'title': 'NOAH Jr. Grand Prix 2 ~ Legacy Rise' + suffix,
            'show': 'NOAH Junior Grand Prix',
            'eventType': 'tournament', 'category': 'NOAH',
            'aliases': ['NOAH Junior Grand Prix 2', 'NOAH Jr. Grand Prix 2', 'Legacy Rise'],
            'venue': 'Korakuen Hall'
        }
    if company == 'stardom' and 'path of thunder' in text.replace('pathof', 'path of').replace('pathbof', 'path of'):
        year = _year_hint({'title': raw_title})
        suffix = ' ' + str(year) if year else ''
        return {
            'title': 'STARDOM Path of Thunder' + suffix, 'show': 'PPVs / Eventos especiais',
            'eventType': 'ppv', 'category': 'STARDOM',
            'aliases': ['PATH OF THUNDER', 'PATHOF THUNDER', 'PATHBOF THUNDER']
        }
    return None


def _valid_date(year, month, day):
    try:
        value = datetime.date(int(year), int(month), int(day))
        if value.year < 1970 or value.year > 2100:
            return ''
        return value.isoformat()
    except (ValueError, TypeError, OverflowError):
        return ''


def extract_event_dates(text):
    """Find only explicit calendar dates with a four-digit year."""
    raw = html.unescape(str(text or ''))
    raw = raw.replace('\u3000', ' ')
    found = set()

    # ISO and dotted/dashed day-first dates.
    patterns = [
        (r'\b(20\d{2}|19\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b', 'ymd'),
        (r'\b(0?[1-9]|[12]\d|3[01])[./-](0?[1-9]|1[0-2])[./-](20\d{2}|19\d{2})\b', 'dmy'),
    ]
    for pattern, order in patterns:
        for match in re.finditer(pattern, raw):
            values = match.groups()
            date = _valid_date(values[0], values[1], values[2]) if order == 'ymd' else _valid_date(values[2], values[1], values[0])
            if date and int(values[0]) > 12:
                found.add(date)

    # US month/day/year is accepted only when the interpretation is unambiguous.
    for match in re.finditer(r'\b(0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])[/-](20\d{2}|19\d{2})\b', raw):
        month, day, year = [int(x) for x in match.groups()]
        if day > 12:
            date = _valid_date(year, month, day)
            if date:
                found.add(date)

    month_names = '|'.join(sorted((re.escape(k) for k in MONTHS), key=len, reverse=True))
    # English and Spanish/Portuguese month-first or day-first forms.
    for match in re.finditer(r'\b(' + month_names + r')\.?\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(19\d{2}|20\d{2})\b', raw, re.I):
        month = MONTHS.get(match.group(1).lower())
        date = _valid_date(match.group(3), month, match.group(2))
        if date:
            found.add(date)
    for match in re.finditer(r'\b(\d{1,2})\s+(?:de\s+)?(' + month_names + r')\.?(?:\s+de)?\s+(19\d{2}|20\d{2})\b', raw, re.I):
        month = MONTHS.get(match.group(2).lower())
        date = _valid_date(match.group(3), month, match.group(1))
        if date:
            found.add(date)

    # Japanese date form, e.g. 2026年11月8日.
    for match in re.finditer(r'(?<!\d)(19\d{2}|20\d{2})年\s*(\d{1,2})月\s*(\d{1,2})日', raw):
        date = _valid_date(match.group(1), match.group(2), match.group(3))
        if date:
            found.add(date)

    return sorted(found)


def _safe_http_url(raw):
    try:
        parsed = urllib.parse.urlsplit(str(raw or ''))
        return parsed.scheme in ('http', 'https') and bool(parsed.hostname) and not parsed.username and not parsed.password
    except (TypeError, ValueError):
        return False


def _domain(url):
    try:
        return (urllib.parse.urlsplit(url).hostname or '').lower().rstrip('.')
    except ValueError:
        return ''


def _is_official(company, domain):
    if not domain:
        return False
    return any(domain == root or domain.endswith('.' + root) for root in OFFICIAL_DOMAINS.get(company, ()))


def _parse_rss(raw):
    root = ET.fromstring(raw)
    result = []
    for item in root.findall('.//item')[:12]:
        title = ' '.join(''.join(item.findtext('title') or '').split())
        link = (item.findtext('link') or '').strip()
        description = ' '.join(re.sub(r'<[^>]+>', ' ', item.findtext('description') or '').split())
        source_node = item.find('source')
        publisher = (source_node.text or '').strip() if source_node is not None else ''
        source_url = source_node.attrib.get('url', '') if source_node is not None else ''
        if title and _safe_http_url(link):
            result.append({
                'title': html.unescape(title)[:300],
                'description': html.unescape(description)[:1200],
                'url': link[:1000],
                'publisher': publisher[:120],
                'publisherUrl': source_url[:500] if _safe_http_url(source_url) else '',
                'domain': _domain(source_url) or _domain(link)
            })
    return result


def _queries(company, raw_title, source):
    label = COMPANY_NAMES.get(company, company.upper() + ' wrestling')
    clean = _clean_title(raw_title)
    hint = _program_hint(company, raw_title)
    year = _year_hint(source)
    terms = []
    if clean:
        terms.append('"' + clean[:120] + '" "' + label + '"' + ((' ' + str(year)) if year else ''))
    if hint:
        core = hint['show'] if hint['show'] != 'TJPW' else 'ALL RISE'
        query = '"' + core + '" "' + label + '"'
        if year:
            query += ' ' + str(year)
        query += ' event date results'
        terms.append(query)
    elif clean:
        terms.append('"' + clean[:100] + '" ' + label + ' event date results')
    return list(dict.fromkeys(terms))[:2]


def _fetch_google_news(query, opener=None):
    url = 'https://news.google.com/rss/search?' + urllib.parse.urlencode({
        'q': query, 'hl': 'en-US', 'gl': 'US', 'ceid': 'US:en'
    })
    request = urllib.request.Request(url, headers={
        'User-Agent': 'Mozilla/5.0 (compatible; JOJO-Library-EventResearch/1.0)',
        'Accept': 'application/rss+xml, application/xml, text/xml'
    })
    if opener:
        raw = opener(request)
    else:
        with urllib.request.urlopen(request, timeout=10) as response:
            raw = response.read(1_200_001)
    if len(raw) > 1_200_000:
        raise ValueError('Resposta Google Notícias acima do limite')
    return _parse_rss(raw)


def _extract_cagematch_id(items):
    for item in items:
        for value in (item.get('url', ''), item.get('description', '')):
            match = re.search(r'https?://(?:www\.)?cagematch\.net/\?[^\s"' + "'" + r'<>]*\bid=1(?:&amp;|&)nr=(\d{1,12})', value, re.I)
            if match:
                return match.group(1)
    return ''


def _infer_venue(company, texts, hint):
    joined = ' '.join(texts).lower()
    known = [
        ('arena méxico', 'Arena México'), ('arena mexico', 'Arena México'),
        ('arena coliseo', 'Arena Coliseo'), ('korakuen hall', 'Korakuen Hall'),
        ('後楽園ホール', 'Korakuen Hall'),
        ('yoyogi national gymnasium', 'Yoyogi National Gymnasium'),
        ('osaka prefectural gymnasium', 'Osaka Prefectural Gymnasium'),
        ('tokyo dome', 'Tokyo Dome'), ('ryogoku kokugikan', 'Ryogoku Kokugikan')
    ]
    for needle, value in known:
        if needle in joined:
            return value
    return ''


def research_event(company, source_metadata, fetcher=None, now=None):
    """Search Google News RSS, rank evidence, and return conservative event suggestions."""
    company = str(company or '').strip().lower()
    if company not in COMPANY_NAMES:
        raise ValueError('Companhia não reconhecida para pesquisa')
    if not isinstance(source_metadata, dict):
        raise ValueError('Metadados do vídeo inválidos')
    raw_title = str(source_metadata.get('title') or '').strip()
    description = str(source_metadata.get('description') or '').strip()
    if not 3 <= len(raw_title) <= 220:
        raise ValueError('Título original do vídeo ausente ou curto demais')

    hint = _program_hint(company, raw_title)
    queries = _queries(company, raw_title, source_metadata)
    if not queries:
        raise ValueError('Não há termos suficientes para pesquisar')

    items = []
    errors = []
    for query in queries:
        try:
            if fetcher:
                parsed = _parse_rss(fetcher(query))
            else:
                parsed = _fetch_google_news(query)
            items.extend(parsed)
        except Exception as exc:
            errors.append(type(exc).__name__)

    # Deduplicate on the original article URL.
    seen = set()
    unique = []
    for item in items:
        key = item.get('url')
        if key and key not in seen:
            unique.append(item)
            seen.add(key)
    items = unique[:16]

    # Rank by event/programme vocabulary; upload dates are deliberately ignored.
    raw_norm = _normal(_clean_title(raw_title))
    hint_terms = _normal(' '.join((hint or {}).get('aliases', []) + [((hint or {}).get('show') or '')]))
    ranked = []
    for item in items:
        text = _normal(item['title'] + ' ' + item['description'])
        company_word = _normal(COMPANY_NAMES[company]).split()
        company_match = any(word in text for word in company_word if len(word) > 2)
        raw_tokens = [x for x in raw_norm.split() if len(x) > 2 and not x.isdigit()]
        title_hits = sum(1 for token in raw_tokens if token in text)
        title_ratio = float(title_hits) / max(1, len(raw_tokens))
        hint_tokens = [x for x in hint_terms.split() if len(x) > 2]
        hint_hits = sum(1 for token in hint_tokens if token in text)
        hint_ratio = float(hint_hits) / max(1, len(hint_tokens))
        score = title_ratio * 55 + hint_ratio * 30 + (15 if company_match else 0)
        official = _is_official(company, item.get('domain', ''))
        if official:
            score += 25
        ranked.append((score, item, official))
    ranked.sort(key=lambda entry: entry[0], reverse=True)
    relevant = [entry for entry in ranked if entry[0] >= 25 and (entry[1]['title'] and (entry[0] >= 25)) and (entry[0] - (25 if entry[2] else 0) > 0)][:10]

    date_votes = {}
    date_sources = {}
    for score, item, official in relevant:
        dates = set(extract_event_dates(item['title'] + ' ' + item['description']))
        for date in dates:
            date_votes[date] = date_votes.get(date, 0) + (3 if official else 1)
            date_sources.setdefault(date, set()).add(item.get('domain') or item.get('publisher') or item['url'])
    chosen_date = ''
    confidence = 'low'
    reason = 'A pesquisa não encontrou uma data de realização inequívoca.'
    if date_votes:
        ordered = sorted(date_votes.items(), key=lambda row: row[1], reverse=True)
        best_date, best_score = ordered[0]
        other_score = ordered[1][1] if len(ordered) > 1 else 0
        sources_for_date = date_sources.get(best_date, set())
        has_official = any(_is_official(company, item.get('domain', '')) and best_date in extract_event_dates(item['title'] + ' ' + item['description']) for score, item, official in relevant)
        if has_official and best_score > other_score:
            chosen_date, confidence = best_date, 'high'
            reason = 'Data encontrada em fonte oficial da companhia.'
        elif len(sources_for_date) >= 2 and best_score > other_score:
            chosen_date, confidence = best_date, 'medium'
            reason = 'Duas ou mais fontes independentes apontam a mesma data; confirme antes de criar.'
        elif len(sources_for_date) == 1 and best_score > other_score:
            chosen_date, confidence = best_date, 'medium'
            reason = 'Uma fonte de notícias informa a data; confira a evidência antes de criar.'
        else:
            reason = 'As fontes encontradas divergem sobre a data. A data ficará vazia.'

    if hint:
        title = hint['title']
        if chosen_date and company == 'tjpw' and 'ALL RISE' in title:
            title = "TJPW ALL RISE '" + chosen_date[2:4]
        elif chosen_date and company == 'noah' and 'Legacy Rise' in title and not re.search(r'20\d{2}', title):
            title += ' ' + chosen_date[:4]
        show = hint['show']
        event_type = hint['eventType']
        category = hint['category']
        aliases = list(hint['aliases'])
    else:
        title = _clean_title(raw_title)
        # Keep a source title as an alias, not as an assumed canonical identity.
        show = ''
        event_type = 'uncertain'
        category = company.upper()
        aliases = []

    if company == 'noah':
        event_type = 'tournament' if re.search(r'grand prix|tournament|league', _normal(raw_title)) else event_type
    if company == 'tjpw' and 'all rise' in _normal(raw_title):
        event_type = 'special'

    if not show:
        if event_type == 'tournament':
            show = 'Torneios / competições'
        elif event_type == 'ppv':
            show = 'PPVs / Eventos especiais'
        else:
            show = COMPANY_NAMES[company]

    clean_alias = _clean_title(raw_title)
    if clean_alias and clean_alias.casefold() != title.casefold() and clean_alias not in aliases:
        aliases.insert(0, clean_alias)
    aliases = list(dict.fromkeys(x for x in aliases if x and x.casefold() != title.casefold()))[:12]

    venue = _infer_venue(company, [entry[1]['title'] + ' ' + entry[1]['description'] for entry in relevant], hint)
    description_out = ''
    if relevant:
        description_out = (relevant[0][1]['description'] or relevant[0][1]['title'])[:600]

    cagematch_id = _extract_cagematch_id([x[1] for x in relevant])
    cagematch_url = 'https://www.cagematch.net/?id=1&nr=' + cagematch_id if cagematch_id else ''
    source_rows = []
    for score, item, official in relevant[:8]:
        source_rows.append({
            'title': item['title'][:220],
            'url': item['url'],
            'publisher': item.get('publisher') or item.get('domain') or 'Google Notícias',
            'domain': item.get('domain') or '',
            'official': bool(official),
            'snippet': item['description'][:500]
        })

    google_query = ' '.join([COMPANY_NAMES[company], _clean_title(raw_title), 'wrestling event date']).strip()
    google_url = 'https://www.google.com/search?' + urllib.parse.urlencode({'q': google_query})
    cagematch_url_search = 'https://www.google.com/search?' + urllib.parse.urlencode({
        'q': 'site:cagematch.net "' + _clean_title(raw_title) + '" ' + COMPANY_NAMES[company]
    })
    return {
        'state': 'found' if relevant else 'not_found',
        'company': company,
        'title': title,
        'date': chosen_date,
        'show': show,
        'eventType': event_type,
        'category': category,
        'aliases': aliases,
        'venue': venue,
        'description': description_out,
        'cagematchId': cagematch_id,
        'cagematchUrl': cagematch_url,
        'confidence': confidence,
        'confidenceReason': reason,
        'sources': source_rows,
        'googleSearchUrl': google_url,
        'cagematchSearchUrl': cagematch_url_search,
        'queries': queries,
        'message': ('Resultados encontrados. Confira as fontes e revise os campos antes de criar.' if relevant
                    else ('Google Notícias não retornou correspondências. Use a pesquisa completa no Google.' if not errors
                          else 'A pesquisa automática está temporariamente indisponível. Use os links de pesquisa manual.')),
        'errors': errors[:3]
    }
