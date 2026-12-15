#!/usr/bin/env python3
"""Update JOJO Library's *event listings* from official schedules.

This does NOT scrape, download or automatically embed video streams.
Lists WWE premium live events, major NJPW cards, and AEW Dynamite,
Collision and PPVs from the official results page. Videos are NOT inferred.
An event remains 'awaiting_video' until a legal playable URL is added.
"""
import datetime as dt
import json
import re
import sys
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
from pathlib import Path
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parents[1]
DEST = HERE / 'updates.json'
SOURCES = {
    'wwe': 'https://www.wwe.com/article/wwe-upcoming-events',
    'njpw': 'https://www.njpw1972.com/schedule/',
    'aew': 'https://www.allelitewrestling.com/news',
}
MONTHS = {m: i for i, m in enumerate('jan feb mar apr may jun jul aug sep oct nov dec'.split(), 1)}
DATE = re.compile(r'\b(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\s*[.,]?\s*'
                  r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[.]?\s*(\d{1,2})\s*[,./]?\s*(20\d{2})', re.I)
# Only broadly advertised WWE Premium Live Events. More names can be added here.
WWE_PPV = re.compile(r'\b(?:WrestleMania|Royal Rumble|SummerSlam|Survivor Series|Money in the Bank|Elimination Chamber|'
                     r'Backlash|Crown Jewel|Wrestlepalooza|Clash at the Castle|Clash in Paris|'
                     r'Night of Champions|Evolution|King and Queen of the Ring|Saturday Night.s Main Event)\b', re.I)
# Named WWE specials are separate catalogue events, not PPVs and not weekly episodes.
WWE_SPECIAL = re.compile(r'\b(?:The\s+John\s+Cena\s+Classic|Worlds\s+Collide)\b', re.I)
WWE_SPECIAL_URLS = {
    'john cena classic': 'https://www.wwe.com/shows/the-john-cena-classic/2026',
    'worlds collide': 'https://www.wwe.com/article/wwe-walt-disney-company-john-cena-classic-avenger-doomsday-worlds-collide',
}
# NJPW publishes many local shows; restrict this list to marquee cards.
NJPW_PPV = re.compile(r'\b(?:WRESTLE KINGDOM|DOMINION|POWER STRUGGLE|SAKURA GENESIS|KING OF PRO.WRESTLING|'
                      r'DESTRUCTION IN|NEW BEGINNING IN|RESURGENCE|BATTLE IN THE VALLEY|'
                      r'CAPITAL COLLISION|WRESTLE GRAND SLAM|HISTORIC X.OVER|WINDY CITY RIOT)\b', re.I)


class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.nodes = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in {'script', 'style', 'noscript', 'svg'}:
            self.hidden += 1
        if tag in {'br', 'p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'article', 'section', 'tr'}:
            self.nodes.append('\n')

    def handle_endtag(self, tag):
        if tag in {'script', 'style', 'noscript', 'svg'}:
            self.hidden = max(0, self.hidden - 1)
        if tag in {'p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'article', 'section', 'tr'}:
            self.nodes.append('\n')

    def handle_data(self, data):
        if not self.hidden:
            self.nodes.append(data)


def lines_from_html(html):
    p = VisibleText()
    p.feed(html)
    # Fragmented markup can split event names across multiple text nodes;
    # preserve text segments and dates, but drop pure punctuation and noise.
    text = ''.join(p.nodes)
    lines = [re.sub(r'\s+', ' ', line).strip() for line in text.split('\n')]
    return [line for line in lines if line and len(line) < 250]


def parse_date(text):
    m = DATE.search(text)
    if not m:
        return None
    try:
        return dt.date(int(m.group(3)), MONTHS[m.group(1)[:3].lower()], int(m.group(2)))
    except ValueError:
        return None


def event_title_key(value):
    """Normalize a title only for same-event reconciliation; date/company/show remain mandatory."""
    text = re.sub(r'\bthe\b', ' ', str(value or '').casefold())
    text = re.sub(r'\b(?:19|20)\d{2}\b', ' ', text)
    return re.sub(r'[^a-z0-9]+', '', text)


def find_same_event(saved, event):
    """Find an existing event without collapsing different same-day specials."""
    key = event_title_key(event.get('title'))
    if not key:
        return None
    return next((ident for ident, row in saved.items()
                 if row.get('company') == event.get('company')
                 and row.get('date') == event.get('date')
                 and row.get('show') == event.get('show')
                 and event_title_key(row.get('title')) == key), None)


def parse_events(html, company, today=None):
    today = today or dt.datetime.now(dt.timezone.utc).date()
    earliest = today - dt.timedelta(days=45)
    latest = today + dt.timedelta(days=500)
    lines = lines_from_html(html)
    if company == 'wwe':
        # The WWE page has a distinct UPCOMING heading; read the following list.
        indices = [i for i, line in enumerate(lines) if line.strip().upper() == 'UPCOMING']
        if indices:
            lines = lines[indices[-1] + 1:]
    keywords = WWE_PPV if company == 'wwe' else NJPW_PPV
    events = {}
    for i, line in enumerate(lines):
        date = parse_date(line)
        if date is None or not earliest <= date <= latest:
            continue
        # Official schedules put the event name shortly before the date.
        possible = [x.strip(' :\u2014-') for x in lines[max(0, i - 4):i]][::-1]
        noise = {'IMAGE','MATCH LINEUP','TICKETS','READ MORE','MORE DETAILS'}
        meaningful = [x for x in possible if x.upper() not in noise and not x.startswith('http')]
        candidate = meaningful[0] if meaningful else ''
        special_match = WWE_SPECIAL.search(candidate) if company == 'wwe' else None
        marquee_match = keywords.search(candidate) if candidate else None
        title = candidate if meaningful and (special_match or marquee_match) and parse_date(candidate) is None and len(candidate) <= 110 else None
        if not title:
            continue
        title = re.sub(r'\s+', ' ', title).strip()
        # Prevent accidental inclusion of headings and adjacent advertisements.
        if title.upper() in {'UPCOMING', 'SCHEDULE', 'MATCH LINEUP', 'TICKETS'}:
            continue
        is_special = company == 'wwe' and WWE_SPECIAL.search(title) is not None
        if is_special and re.search(r'john\s+cena', title, re.I):
            title = 'The John Cena Classic'
            official_url = WWE_SPECIAL_URLS['john cena classic']
        elif is_special:
            title = 'Worlds Collide: Doomsday'
            official_url = WWE_SPECIAL_URLS['worlds collide']
        else:
            official_url = SOURCES[company]
        show = 'Special' if is_special else 'PPV'
        id_base = re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')[:80]
        identity = f'official:{company}:{date.isoformat()}:{id_base}'
        event = {
            'id': identity,
            'company': company,
            'title': title,
            'date': date.isoformat(),
            'year': date.year,
            'show': show,
            'official_url': official_url,
            'status': 'awaiting_video',
            'sources': [],
        }
        if is_special:
            event['event_type'] = 'special'
        events[identity] = event
    return list(events.values())


# Official AEW results contain article titles such as
# "AEW Dynamite & Collision Results: November 11, 2026 – ...".
# A recurring show is NEVER mislabeled as a PPV.
AEW_MONTHS = {m.lower(): i for i, m in enumerate(
    'January February March April May June July August September October November December'.split(), 1)}
AEW_DATE = re.compile(
    r'\b(' + '|'.join(AEW_MONTHS) + r')\s+(\d{1,2}),?\s+(20\d{2})\b', re.I)
AEW_DATE_SLUG = re.compile(
    r'(' + '|'.join(AEW_MONTHS) + r')-(\d{1,2})-(20\d{2})(?:\b|$)', re.I)
AEW_PPVS = re.compile(
    r'\b(?:Full Gear|Revolution|Double or Nothing|Forbidden Door|All In|All Out|'
    r'WrestleDream|Worlds End|Dynasty|Grand Slam: Australia)\b', re.I)

class AEWResultsLinks(HTMLParser):
    """Read result article anchors; tolerate nested markup and relative URLs."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.active = None
        self.links = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style', 'noscript'):
            self.skip += 1
        if tag == 'a':
            href = dict(attrs).get('href', '')
            if href:
                full = urljoin(SOURCES['aew'], href)
                url = urlparse(full)
                if url.scheme == 'https' and url.netloc.lower() in ('www.allelitewrestling.com', 'allelitewrestling.com') and url.path.startswith(('/post/', '/news/')):
                    self.active = {'url': full, 'text': []}

    def handle_data(self, data):
        if self.active is not None and not self.skip:
            self.active['text'].append(data)

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'noscript'):
            self.skip = max(0, self.skip - 1)
        if tag == 'a' and self.active is not None:
            self.links.append((self.active['url'], ' '.join(self.active['text'])))
            self.active = None


def parse_aew_results(html, today=None):
    """Parse official AEW result article links. No stream URLs are fabricated."""
    today = today or dt.datetime.now(dt.timezone.utc).date()
    p = AEWResultsLinks()
    p.feed(html)
    # Some Wix layouts expose links only in embedded JSON rather than visible anchors.
    # Take URL slugs from official AEW /post/ or /news/ article paths.
    fallback = re.findall(r'(?:https?://(?:www\.)?allelitewrestling\.com)?/(?:post|news)/[a-z0-9-]*results-[a-z]+-\d{1,2}-20\d{2}', html, re.I)
    links = list(p.links) + [(urljoin(SOURCES['aew'], x), '') for x in fallback]
    events = {}
    for url, visible in links:
        slug = urlparse(url).path.rsplit('/', 1)[-1].lower()
        if '-results-' not in slug:
            continue
        m = AEW_DATE.search(visible)
        if m is None:
            m = AEW_DATE_SLUG.search(slug)
        if m is None:
            continue
        try:
            date = dt.date(int(m.group(3)), AEW_MONTHS[m.group(1).lower()], int(m.group(2)))
        except ValueError:
            continue
        if not today - dt.timedelta(days=90) <= date <= today:
            continue
        head = slug.split('-results-')[0].removeprefix('aew-').replace('-', ' ')
        names = []
        if 'dynamite' in head:
            named = 'Dynamite: Blood & Guts ' + str(date.year) if 'blood and guts' in head else 'Dynamite'
            if 'thanksgiving' in head: named = 'AEW Thanksgiving Eve Dynamite'
            names.append((named, 'Dynamite'))
        if 'collision' in head:
            names.append(('AEW Thanksgiving Collision' if 'thanksgiving' in head else 'Collision', 'Collision'))
        if not names:
            ppv = AEW_PPVS.search(head)
            if ppv:
                names.append((ppv.group(0), 'PPV'))
        for title, show in names:
            iso = date.isoformat()
            key = f'official:aew:{iso}:{show.lower() if show != "PPV" else re.sub("[^a-z0-9]+", "-", title.lower())}'
            events[key] = {
                'id': key, 'company': 'aew', 'date': iso, 'year': date.year,
                'title': title, 'show': show, 'official_url': url,
                'status': 'awaiting_video', 'sources': [],
            }
    return sorted(events.values(), key=lambda x: (x['date'], x['show'], x['title']))


def fetch(url):
    request = Request(url, headers={
        'User-Agent': 'Mozilla/5.0 (compatible; JOJOLibrarySchedule/1.0)',
        'Accept': 'text/html,application/xhtml+xml',
    })
    with urlopen(request, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError(f'HTTP {response.status}')
        return response.read(4_000_000).decode('utf-8', errors='replace')


def merge_preserving_sources(existing, discovered):
    """Refresh event metadata without deleting previously reviewed source links."""
    result = dict(discovered)
    old = existing or {}
    if old.get('sources'):
        result['sources'] = old['sources']
        result['status'] = old.get('status', 'video_available')
        if 'sourceReview' in old:
            result['sourceReview'] = old['sourceReview']
    for field in ('description','event_type','approvedAt','provisional','thumbnail','poster','sourceReview'):
        if field in old:
            result[field] = old[field]
    return result


def reconcile_verified_ppvs(saved):
    """Seed documented PPVs even when a provider's dynamic schedule is unavailable.

    Date/company/title overlap is checked before creating a new record. A reference
    is NOT a proof that the video is available and cannot replace an existing link.
    """
    ref_file = HERE / 'config' / 'ppv_reference.json'
    if not ref_file.exists():
        return 0
    ref = json.loads(ref_file.read_text(encoding='utf-8'))
    created = 0
    for item in ref.get('events', []):
        if not isinstance(item, dict) or item.get('company') not in ('wwe','aew','tna','nxt','roh','njpw'):
            continue
        date, company = item.get('date'), item.get('company')
        if not isinstance(date,str) or not re.fullmatch(r'20\d{2}-\d{2}-\d{2}',date):
            continue
        def norm(v):
            return re.sub(r'[^a-z0-9]+','',str(v).lower())
        name=norm(item.get('title',''))
        if any(x.get('date')==date and x.get('company')==company and
               (norm(x.get('title',''))==name or
                # A single scheduled marquee event on a day may have a shorter catalogue title.
                (len(name)>8 and norm(x.get('title','')) in name and len(norm(x.get('title','')))>8))
               for x in saved.values()):
            continue
        uid=str(item.get('id',''))
        if not re.fullmatch(r'[a-zA-Z0-9:_-]{8,180}',uid) or uid in saved:
            continue
        saved[uid]={key:value for key,value in item.items() if key in ('id','company','date','year','title','show','official_url','description')}
        saved[uid].update({'sources':[],'status':'awaiting_video','referenceOnly':True})
        created += 1
    return created


def run():
    existing = json.loads(DEST.read_text(encoding='utf-8')) if DEST.exists() else {}
    saved = {event['id']: event for event in existing.get('events', []) if 'id' in event}
    now = dt.datetime.now(dt.timezone.utc)
    success = 0
    for company, url in SOURCES.items():
        try:
            found = (parse_aew_results(fetch(url), now.date()) if company == 'aew'
                     else parse_events(fetch(url), company, now.date()))
            if not found:
                print(f'AVISO: {company} não retornou novos eventos reconhecidos. Mantendo os anteriores.')
                continue
            success += 1
            for event in found:
                saved[event['id']] = merge_preserving_sources(saved.get(event['id']), event)
            print(f'{company.upper()}: {len(found)} eventos oficiais encontrados')
        except Exception as exc:
            print(f'AVISO: falha ao consultar {company}: {exc}. Mantendo os anteriores.', file=sys.stderr)
    exception_file = HERE / 'config' / 'schedule_exceptions.json'
    if exception_file.exists():
        manual = json.loads(exception_file.read_text(encoding='utf-8'))
        for event in manual.get('events', []):
            if event.get('date','') > now.date().isoformat(): continue
            uid = event['id']
            same = find_same_event(saved, event)
            uid = uid if uid in saved else (same or uid)
            old = saved.get(uid, {})
            saved[uid] = merge_preserving_sources(old, dict(event,id=uid))
            saved[uid]['provisional'] = False
    seeded=reconcile_verified_ppvs(saved)
    if seeded: print('PPVs confirmados adicionados sem vídeos:',seeded)
    # This feed is append-only for historical records: a missing official source,
    # old date, or temporary scrape failure must NEVER erase approved associations.
    results = sorted(saved.values(),
                     key=lambda e: (e.get('date',''), e.get('company',''), e.get('title','')))
    if results == existing.get('events', []):
        print('Nenhuma mudança na agenda. Arquivo preservado.')
        return
    payload = {
        'schemaVersion': 1,
        'generatedAt': now.isoformat(timespec='seconds').replace('+00:00', 'Z'),
        'events': results,
        'sources': list(SOURCES.values()),
    }
    DEST.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Atualização concluída: {len(results)} eventos no feed ({success} fontes respondendo)')


if __name__ == '__main__':
    run()
