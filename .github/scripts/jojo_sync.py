#!/usr/bin/env python3
"""Publish admin-approved OK.ru associations and provisional weekly RAW entries.
No token on Oracle. Runs in GitHub Actions with contents:write.
"""
import datetime as dt
from zoneinfo import ZoneInfo
import json
import hashlib
from urllib.parse import urlsplit, unquote
import os
from pathlib import Path
import re
import urllib.request

BASE = Path(__file__).resolve().parents[2]
API = os.getenv('JOJO_APPROVAL_URL', 'https://jojo-wrestling.tail90c651.ts.net/api/jojo-monitor/approved')
API_ROOT = API.rsplit('/', 1)[0]
EDIT_API = os.getenv('JOJO_EVENT_EDITS_URL', API_ROOT + '/event-edits')
MONITOR_SOURCES_API = os.getenv('JOJO_MONITOR_SOURCES_URL', API_ROOT + '/sources')


def read(path):
    return json.loads((BASE / path).read_text(encoding='utf-8'))


def save(path, obj):
    (BASE / path).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def add_weekly_raw(updates, now=None):
    now = now or dt.datetime.now(ZoneInfo('America/New_York'))
    # RAW normalmente acontece segunda-feira; registrar como PROVISÓRIO na terça
    # depois das 08:00 ET. Não afirmar que houve transmissão sem fonte oficial.
    wd = now.weekday()
    if wd == 0 or (wd == 1 and now.hour < 8):
        return 0
    days_from_monday = wd - 0 if wd > 0 else 7
    monday = (now.date() - dt.timedelta(days=days_from_monday))
    if (now.date() - monday).days > 6:
        return 0
    date = monday.isoformat()
    existing = updates.get('events', [])
    if any(e.get('company') == 'wwe' and e.get('date') == date
           and ('raw' in str(e.get('show','')).lower() or 'raw' in str(e.get('title','')).lower()) for e in existing):
        return 0
    try:
        wwe = read('wwe.json').get('catalogue', {}).get('episodes', [])
        if any(e.get('date') == date and ('raw' in str(e.get('show','')).lower()
                or 'raw' in str(e.get('title','')).lower()) for e in wwe):
            return 0
    except (OSError, ValueError):
        pass
    existing.append({'id': 'auto:wwe:'+date+':raw', 'company': 'wwe', 'date': date,
                     'year': monday.year, 'title': 'Monday Night RAW', 'show': 'RAW',
                     'status': 'awaiting_video', 'provisional': True,
                     'description': 'Registro semanal provisório; confirmar a programação oficial.',
                     'sources': []})
    return 1


def add_curated_events(updates):
    """Merge verified special dates without touching previous reviewed videos."""
    data = read('config/verified_events.json')
    references = read('config/ppv_reference.json').get('events', [])
    data['events'] = data.get('events', []) + [x for x in references if isinstance(x, dict)]
    existing = {x.get('id'): x for x in updates.get('events', []) if isinstance(x, dict)}
    changed = 0
    for item in data.get('events', []):
        eid = str(item.get('id', ''))
        if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}', eid):
            continue
        if item.get('company') not in ('wwe','aew','roh','nxt','njpw','tna'):
            continue
        # Avoid creating a duplicate placeholder for an official PPV with a different ID.
        if item.get('referenceOnly') and any(str(e.get('date'))==str(item.get('date')) and e.get('company')==item.get('company') and (
             (lambda x,y: x==y or (len(x)>8 and len(y)>8 and (x in y or y in x)))(
               re.sub(r'[^a-z0-9]+','',str(e.get('title','')).lower()),
               re.sub(r'[^a-z0-9]+','',str(item.get('title','')).lower()))) for e in existing.values()):
            continue
        if eid in existing:
            old = existing[eid]
            # Only replace title/source reference for an already known event.
            for field in ('title', 'show', 'official_url', 'description'):
                if item.get(field) and not old.get(field):
                    old[field] = item[field]
                    changed += 1
            continue
        event = {k:v for k,v in item.items() if k in ('id','company','date','year','title','show','official_url','description','provisional','status','sources')}
        event['sources'] = []
        event['status'] = 'awaiting_video'
        updates.setdefault('events', []).append(event)
        existing[eid] = event
        changed += 1
    return changed


def add_missing_weeklies(updates, now=None, past_days=155, future_days=14):
    """Backfill WWE weekly gaps for 155 days, while other shows use 35-65 days.

    Future weekday occurrences are *provisional placeholders*, not an assertion
    of confirmed broadcasts. Preserve recorded sources and historical IDs.
    Videos always require the separate human approval flow.
    """
    now = now or dt.datetime.now(ZoneInfo('America/New_York'))
    today = now.date()
    current = updates.setdefault('events', [])
    catalogue_days = set()
    for category in ('wwe', 'nxt', 'aew', 'roh', 'tna'):
        try:
            episodes = read(category + '.json').get('catalogue', {}).get('episodes', [])
            for x in episodes:
                if isinstance(x, dict):
                    catalogue_days.add((category, str(x.get('date', '')), str(x.get('show', '')).lower()))
        except (OSError, ValueError):
            continue

    schedules = [
        ('wwe', 0, 'RAW', 'Monday Night RAW', 'raw'),
        ('wwe', 1, 'NXT', 'WWE NXT', 'nxt'),
        ('wwe', 4, 'SmackDown', 'Friday Night SmackDown', 'smackdown'),
        ('aew', 2, 'Dynamite', 'AEW Dynamite', 'dynamite'),
        ('aew', 5, 'Collision', 'AEW Collision', 'collision'),
        ('roh', 3, 'HonorClub', 'ROH on HonorClub', 'honorclub'),
        ('tna', 3, 'Impact', 'TNA Impact', 'impact'),
        ('tna', 4, 'Xplosion', 'TNA Xplosion', 'xplosion'),
    ]

    def has_episode(company, date, show, slug):
        companies = ('wwe', 'nxt') if show == 'NXT' else (company,)
        for row in current:
            if not isinstance(row, dict) or row.get('date') != date or row.get('company') not in companies:
                continue
            # Avoid generic PPV entries on the same date masking the weekly episode.
            labels = (str(row.get('show', '')) + ' ' + str(row.get('title', ''))).lower()
            if slug in re.sub(r'[^a-z0-9]+', '', labels):
                return True
        for c in companies:
            for category, iso, label in catalogue_days:
                if category == c and iso == date and slug in re.sub(r'[^a-z0-9]+', '', label):
                    return True
        return False

    count = 0
    for offset in range(-past_days, future_days + 1):
        date = today + dt.timedelta(days=offset)
        iso = date.isoformat()
        for company, weekday, show, title, slug in schedules:
            lookback = past_days if (company in ('wwe', 'nxt') and show in ('RAW','NXT','SmackDown')) else (65 if show == 'Xplosion' else 35)
            if offset < -lookback or date.weekday() != weekday or has_episode(company, iso, show, slug):
                continue
            current.append({
                'id': 'auto:' + company + ':' + iso + ':' + slug,
                'company': company, 'date': iso, 'year': date.year,
                'title': title, 'show': show, 'status': 'awaiting_video',
                'provisional': True, 'sources': [],
                'description': ('Previsão semanal automática para data futura; '
                                'não confirma que a emissora realizará o show nesta data. '
                                'Confirme a programação oficial antes de vincular vídeo.'
                                if offset > 0 else
                                'Grade semanal provisória; confira a transmissão oficial '
                                'antes de aprovar um vídeo.'),
            })
            count += 1
    return count


def valid_bilibili_id(video_id):
    return bool(re.fullmatch(
        r'(?:[0-9]{8,20}|BV[A-Za-z0-9]{10}|av[1-9][0-9]{0,15})(?:_p[1-9][0-9]{0,3})?',
        str(video_id or '')))


def source_key(src):
    if not isinstance(src, dict):
        return None
    kind = src.get('type') or 'okru'
    vid = str(src.get('videoId') or '')
    if kind == 'okru' and re.fullmatch(r'[0-9]{8,20}', vid):
        return kind, vid
    if kind == 'bilibili' and valid_bilibili_id(vid):
        return kind, vid
    if kind == 'archive' and re.fullmatch(r'a[0-9a-f]{32}', vid):
        return kind, vid
    if kind == 'dailymotion' and re.fullmatch(r'[A-Za-z0-9]{5,30}', vid):
        return kind, vid
    return None


def approved_source(a):
    """Only construct canonical HTTPS links; do not trust URLs from approval payload."""
    kind = str(a.get('platform') or 'okru')
    vid = str(a.get('videoId') or '')
    if kind == 'archive':
        url = str(a.get('url') or '')
        try:
            u = urlsplit(url)
            path = unquote(u.path)
            if (u.scheme!='https' or u.netloc!='archive.org' or u.query or u.fragment or
                not re.fullmatch(r'/download/[a-zA-Z0-9_.-]{3,120}/[^?#]{1,300}\.(?:mp4|m4v|webm|ogv)', path, re.I) or
                any(x in ('', '.', '..') for x in path.split('/')[2:]) or
                vid != 'a'+hashlib.sha256(url.encode('utf-8')).hexdigest()[:32]):
                return None
        except (TypeError, ValueError):
            return None
        src = {'type':'archive','videoId':vid,'url':url,'label':'Internet Archive · Revisão administrativa'}
    else:
        if kind == 'okru':
            if not re.fullmatch(r'[0-9]{8,20}', vid):
                return None
            url = 'https://ok.ru/video/' + vid
        elif kind == 'bilibili':
            if not valid_bilibili_id(vid):
                return None
            if re.fullmatch(r'[0-9]{8,20}', vid):
                # Legacy Bilibili.tv numeric IDs remain unchanged.
                url = 'https://www.bilibili.tv/en/video/' + vid
            else:
                match = re.fullmatch(
                    r'(BV[A-Za-z0-9]{10}|av[1-9][0-9]{0,15})(?:_p([1-9][0-9]{0,3}))?',
                    vid)
                if not match:
                    return None
                base_id, part = match.groups()
                url = 'https://www.bilibili.com/video/' + base_id + '/' + (
                    '?p=' + part if part and part != '1' else '')
        elif kind == 'dailymotion':
            if not re.fullmatch(r'[A-Za-z0-9]{5,30}', vid):
                return None
            url = 'https://www.dailymotion.com/video/' + vid
        else:
            return None
        label = {'okru': 'OK.ru', 'bilibili': 'Bilibili', 'dailymotion': 'Dailymotion'}.get(kind, kind)
        src = {'type':kind, 'videoId':vid, 'url':url,
               'label':label + ' · Revisão administrativa'}
    thumb = str(a.get('thumbnailUrl') or '')
    if thumb.startswith('https://') and len(thumb) <= 700:
        src['thumbnail'] = thumb
    return src


def consume_approvals(updates, data, edits=None):
    """Append approved sources, ignoring explicitly removed slots without deleting history."""
    edits = edits if isinstance(edits, dict) else {}
    def removed_keys(eid):
        row = edits.get(eid, {})
        values = row.get('removed', []) if isinstance(row, dict) else []
        return {k for k in values if isinstance(k, str)} if isinstance(values, list) else set()
    def is_removed(eid, src):
        key = source_key(src)
        return bool(key and '|'.join(key) in removed_keys(eid))
    events = {str(x.get('id')): x for x in updates.get('events', []) if isinstance(x, dict) and x.get('id')}
    # Catalogue sources remain intact. Only a reviewed video may add an overlay entry.
    approved_target_ids = {str(a.get('eventId','')) for a in data.get('approved', []) if isinstance(a, dict)}
    materialized = 0
    used = set()
    for cat in ('wwe','aew','nxt','tna','roh','njpw','wcw','ecw'):
        try:
            episodes = read(cat+'.json').get('catalogue', {}).get('episodes', [])
        except (OSError, ValueError):
            continue
        for ep in episodes:
            if not isinstance(ep,dict):
                continue
            eid=str(ep.get('id') or '')
            if eid in approved_target_ids and eid not in events and re.fullmatch(r'[A-Za-z0-9:_-]{8,180}',eid):
                # Overlay keyed by the catalogue's stable ID; do not modify originals.
                overlay={'id':eid,'company':cat,'date':ep.get('date'),
                         'year':ep.get('year'),'title':str(ep.get('title') or 'Evento')[:160],
                         'show':str(ep.get('show') or '')[:60],'status':'awaiting_video',
                         'sources':[]}
                if re.fullmatch(r'\d{4}-\d{2}-\d{2}',str(overlay['date'] or '')):
                    updates.setdefault('events',[]).append(overlay)
                    events[eid]=overlay
                    materialized += 1
            for src in ep.get('sources', []) if isinstance(ep,dict) else []:
                key=source_key(src)
                if key:
                    used.add(key)
    for e in events.values():
        for src in e.get('sources', []):
            key=source_key(src)
            if key:
                used.add(key)
    changed = 0
    for a in data.get('approved', [])[-5000:]:
        if not isinstance(a,dict):
            continue
        eid = str(a.get('eventId',''))
        if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}',eid):
            continue
        event = events.get(eid)
        source = approved_source(a)
        if not event or not source or not isinstance(event.get('sources', []), list):
            continue
        key = source_key(source)
        if (key in used or is_removed(eid, source) or
                sum(not is_removed(eid, src) for src in event.get('sources', [])) >= 5):
            continue
        event.setdefault('sources', []).append(source)
        event['status'] = 'video_available'
        event['provisional'] = False
        event['approvedAt'] = str(a.get('approvedAt',''))[:40]
        if source.get('thumbnail') and not event.get('thumbnail') and not event.get('poster'):
            event['thumbnail'] = source['thumbnail']
        used.add(key)
        changed += 1
    # Backfill: fontes já publicadas sem miniatura recebem a da fila de aprovação.
    thumbs = {}
    for a in data.get('approved', [])[-5000:]:
        src = approved_source(a) if isinstance(a, dict) else None
        if src and src.get('thumbnail'):
            thumbs[source_key(src)] = src['thumbnail']
    for e in events.values():
        for src in e.get('sources', []) or []:
            key = source_key(src)
            if key and key in thumbs and not src.get('thumbnail'):
                src['thumbnail'] = thumbs[key]
                if not e.get('thumbnail') and not e.get('poster'):
                    e['thumbnail'] = thumbs[key]
                changed += 1
    return changed + materialized




def refresh_event_edits():
    """Mirror admin-only edits from Oracle, without deleting a good local mirror on failure."""
    path = BASE / 'config/event_edits.json'
    try:
        req = urllib.request.Request(EDIT_API, headers={'User-Agent':'JOJO-GitHub-Action/2.0'})
        with urllib.request.urlopen(req, timeout=18) as response:
            data = response.read(500_001)
        if len(data) > 500_000:
            raise ValueError('Edições acima do limite')
        parsed = json.loads(data.decode('utf-8'))
        if not isinstance(parsed, dict) or parsed.get('schemaVersion') != 1 or not isinstance(parsed.get('events'), dict):
            raise ValueError('Formato de edições inválido')
        # Edits are public source URLs, never secret keys.
        for eid, edit in parsed['events'].items():
            if not re.fullmatch(r'[A-Za-z0-9:_-]{8,180}', eid) or not isinstance(edit, dict):
                raise ValueError('Registro inválido')
        old = read('config/event_edits.json') if path.exists() else {'schemaVersion':1,'events':{}}
        if old != parsed:
            save('config/event_edits.json',parsed)
            return len(parsed['events'])
    except (OSError, ValueError, TypeError) as ex:
        print('Edições Oracle temporariamente indisponíveis:',type(ex).__name__)
    return 0


def merge_trusted(current,overlay):
    if not isinstance(overlay,dict) or overlay.get('schemaVersion')!=1 or not isinstance(overlay.get('operations'),list):
        raise ValueError('Formato Oracle inválido')
    rows=current.get('links',[])
    if not isinstance(rows,list):raise ValueError('Formato do catálogo inválido')
    def key(url):
        u=urlsplit(str(url))
        return (u.hostname,u.path.rstrip('/') or '/',u.query.replace('%3D','='))
    result=list(rows)
    for op in overlay['operations']:
        if not isinstance(op,dict) or type(op.get('ativo')) is not bool:raise ValueError('Operação inválida')
        url=op['url'];u=urlsplit(url)
        if u.scheme!='https' or not u.hostname or u.username or u.password or u.fragment or u.port or len(url)>600:
            raise ValueError('Endereço público inválido')
        previous=key(op['previous']);current_key=key(url)
        indexes=[i for i,row in enumerate(result) if isinstance(row,dict) and row.get('url') and key(row['url']) in (previous,current_key)]
        entry=dict(result[indexes[0]]) if indexes else {'arquivo':''}
        entry.update(nome=op['nome'],url=url,descricao=op['descricao'],ativo=op['ativo'])
        at=indexes[0] if indexes else len(result)
        result=[row for i,row in enumerate(result) if i not in indexes]
        result.insert(at,entry)
    return dict(current,links=result)


def refresh_trusted_sources():
    path='config/sites_confiaveis.json'
    try:
        endpoint=EDIT_API.rsplit('/',1)[0]+'/trusted-sources'
        req=urllib.request.Request(endpoint,headers={'User-Agent':'JOJO-GitHub-Action/4.0'})
        with urllib.request.urlopen(req,timeout=12) as response:
            content=response.read(2_000_001)
        if len(content)>2_000_000:raise ValueError('Sobreposição acima do limite')
        old=read(path)
        new=merge_trusted(old,json.loads(content.decode('utf-8')))
        if new!=old:save(path,new)
        return new!=old
    except (OSError,ValueError,TypeError,KeyError) as ex:
        print('Fontes confiáveis temporariamente indisponíveis:',type(ex).__name__)
        return False


SMART_SHOW_PATTERNS = {
    ('wwe', 'RAW'): re.compile(r'\b(?:monday\s+night\s+)?raw\b', re.I),
    ('wwe', 'SmackDown'): re.compile(r'\bsmack\s?down\b', re.I),
    ('wwe', 'NXT'): re.compile(r'\bnxt\b', re.I),
    ('aew', 'Dynamite'): re.compile(r'\bdynamite\b', re.I),
    ('aew', 'Collision'): re.compile(r'\bcollision\b', re.I),
    ('aew', 'Rampage'): re.compile(r'\brampage\b', re.I),
    ('tna', 'Impact'): re.compile(r'\b(?:tna\s+)?impact\b', re.I),
    ('tna', 'Xplosion'): re.compile(r'\bxplosion\b', re.I),
    ('roh', 'HonorClub'): re.compile(r'\b(?:honor\s?club|ring\s+of\s+honor|roh)\b', re.I),
}
SMART_CLIP_WORDS = re.compile(
    r'\b(?:highlights?|recap|review|reaction|trailer|teaser|promo|clip|shorts?|'
    r'part\s*\d+|pt\.?\s*\d+|segment|press\s+conference|top[\s-]*\d+|moments?)\b|'
    r'топ[\s-]*\d+|момент\w*', re.I
)
SMART_FULL_WORDS = re.compile(r'\b(?:full|complete|entire)\s+(?:show|episode|event)\b', re.I)
# Some Oracle source feeds omit duration. An exact dated release filename plus a
# video-quality/codec marker is a conservative fallback for full weekly episodes.
SMART_RELEASE_QUALITY = re.compile(
    r'\b(?:480p|576p|720p|1080p|1440p|2160p|uhd|hdtv|web[._ -]?dl|webrip|'
    r'nf|amzn|multi|x264|x265|h[._ -]?264|h[._ -]?265)\b', re.I
)
SMART_SINGLE_MATCH_WORDS = re.compile(
    r'\b(?:versus|match|bout)\b|\bvs\.?(?=\s|$)', re.I
)


def _smart_dt(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        text = value.strip().replace('Z', '+00:00')
        parsed = dt.datetime.fromisoformat(text)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(dt.timezone.utc)
    except (ValueError, TypeError, OverflowError):
        return None


def _smart_duration_seconds(candidate):
    value = candidate.get('durationSeconds')
    if type(value) is int and 0 < value <= 86400:
        return value
    raw = str(candidate.get('duration') or '').strip()
    if raw.isdigit():
        number = int(raw)
        return number if 0 < number <= 86400 else 0
    match = re.fullmatch(r'(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)', raw)
    if not match:
        return 0
    hours, minutes, seconds = match.groups()
    return int(hours or 0) * 3600 + int(minutes) * 60 + int(seconds)


def _smart_title_dates(title):
    found = set()
    for year, month, day in re.findall(r'\b((?:19|20)\d{2})[._/-](\d{1,2})[._/-](\d{1,2})\b', title):
        try:
            found.add(dt.date(int(year), int(month), int(day)).isoformat())
        except ValueError:
            pass
    for first, second, year in re.findall(r'\b(\d{1,2})[._/-](\d{1,2})[._/-]((?:19|20)\d{2})\b', title):
        for day, month in ((first, second), (second, first)):
            try:
                found.add(dt.date(int(year), int(month), int(day)).isoformat())
            except ValueError:
                pass
    return found


def smart_auto_approvals(updates, candidates_doc, source_doc, previous=None, now=None):
    """Create an approval only for a fresh full-show candidate and an explicitly authorized source rule."""
    now = now or dt.datetime.now(dt.timezone.utc)
    previous = previous if isinstance(previous, dict) else {}
    history = previous.get('approved', []) if isinstance(previous.get('approved'), list) else []
    seen = {
        (str(row.get('eventId') or ''), str(row.get('platform') or 'okru'), str(row.get('videoId') or ''))
        for row in history if isinstance(row, dict)
    }
    events = [row for row in updates.get('events', []) if isinstance(row, dict)]
    candidates = candidates_doc.get('candidates', []) if isinstance(candidates_doc, dict) else []
    profiles = source_doc.get('profiles', []) if isinstance(source_doc, dict) else []
    already_used = set()
    for event in events:
        for source in event.get('sources', []) if isinstance(event.get('sources'), list) else []:
            key = source_key(source)
            if key:
                already_used.add(key)

    # A candidate is tied to a source only when the Oracle collector recorded that profile ID.
    matches_by_event = {}
    for profile in profiles:
        if not isinstance(profile, dict) or profile.get('status') != 'active' or profile.get('enabled') is False:
            continue
        smart = profile.get('smartMatch') if isinstance(profile.get('smartMatch'), dict) else {}
        if smart.get('enabled') is not True or smart.get('authorized') is not True:
            continue
        platform = str(profile.get('platform') or '').lower()
        if platform not in ('okru', 'dailymotion'):
            continue
        profile_id = str(profile.get('id') or '')
        if not profile_id:
            continue
        targets = smart.get('targets') if isinstance(smart.get('targets'), list) else []
        min_duration = int(smart.get('minDurationSeconds') or 2400)
        lookback_days = int(smart.get('lookbackDays') or 3)
        for candidate in candidates:
            if not isinstance(candidate, dict) or str(candidate.get('platform') or 'okru').lower() != platform:
                continue
            if profile_id not in (candidate.get('sourceProfiles') or []) and str(candidate.get('origin') or '') != profile_id:
                continue
            video_id = str(candidate.get('videoId') or '')
            if not video_id or (platform, video_id) in already_used:
                continue
            if candidate.get('review') not in (None, '', 'pendente'):
                continue
            title = str(candidate.get('title') or '')[:240]
            if len(title.strip()) < 7 or SMART_CLIP_WORDS.search(title):
                continue
            if candidate.get('videoKind') == 'match_candidate':
                continue
            duration = _smart_duration_seconds(candidate)
            title_dates = _smart_title_dates(title)
            dated_release = (
                bool(title_dates) and
                bool(SMART_RELEASE_QUALITY.search(title)) and
                not SMART_SINGLE_MATCH_WORDS.search(title)
            )
            if duration < min_duration and not SMART_FULL_WORDS.search(title) and not dated_release:
                continue
            discovered = _smart_dt(candidate.get('discoveredAt') or candidate.get('firstSeenAt'))
            # Old candidate rows without first-seen metadata remain manual-review only.
            if not discovered or (now - discovered).total_seconds() > 7 * 86400 or discovered > now + dt.timedelta(hours=2):
                continue
            for target in targets:
                if not isinstance(target, dict):
                    continue
                company = str(target.get('company') or '').lower()
                show = str(target.get('show') or '')
                pattern = SMART_SHOW_PATTERNS.get((company, show))
                if not pattern or not pattern.search(title):
                    continue
                possible = []
                for event in events:
                    event_company = str(event.get('company') or '').lower()
                    if event_company != company and not (company == 'wwe' and show == 'NXT' and event_company == 'nxt'):
                        continue
                    event_show = (str(event.get('show') or '') + ' ' + str(event.get('title') or ''))[:240]
                    if not pattern.search(event_show):
                        continue
                    event_date = str(event.get('date') or '')
                    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', event_date):
                        continue
                    if title_dates:
                        if event_date in title_dates:
                            possible.append(event)
                    else:
                        try:
                            days_old = (discovered.date() - dt.date.fromisoformat(event_date)).days
                        except ValueError:
                            continue
                        if 0 <= days_old <= lookback_days:
                            possible.append(event)
                if not possible:
                    continue
                if not title_dates:
                    newest_day = max(str(event.get('date')) for event in possible)
                    possible = [event for event in possible if str(event.get('date')) == newest_day]
                if len(possible) != 1:
                    continue
                event = possible[0]
                event_id = str(event.get('id') or '')
                key = (event_id, platform, video_id)
                if not event_id or key in seen or len(event.get('sources') or []) >= 5:
                    continue
                matches_by_event.setdefault(event_id, []).append({
                    'event': event, 'candidate': candidate, 'profile': profile,
                    'platform': platform, 'videoId': video_id, 'target': target,
                    'duration': duration, 'title': title
                })

    approved, timestamp = [], now.astimezone(dt.timezone.utc).isoformat().replace('+00:00', 'Z')
    for event_id, rows in matches_by_event.items():
        # More than one plausible upload for the same event is ambiguous; leave it in the review queue.
        unique = {(row['platform'], row['videoId']): row for row in rows}
        if len(unique) != 1:
            continue
        row = next(iter(unique.values()))
        candidate, profile = row['candidate'], row['profile']
        record = {
            'eventId': event_id, 'videoId': row['videoId'], 'platform': row['platform'],
            'approvedAt': timestamp, 'thumbnailUrl': str(candidate.get('thumbnailUrl') or '')[:700],
            'smartAuto': True, 'smartProfileId': str(profile.get('id') or '')[:100],
            'smartReason': (row['target']['company'] + ':' + row['target']['show'] +
                            ' · episódio recente, título compatível e duração ' + str(row['duration']) + 's')
        }
        approved.append(record)
        seen.add((event_id, row['platform'], row['videoId']))
        already_used.add((row['platform'], row['videoId']))
    return approved

def main():
    updates = read('updates.json')
    nraw = add_weekly_raw(updates)
    curated = add_curated_events(updates)
    weeklies = add_missing_weeklies(updates)
    edits_mirrored = refresh_event_edits()
    refresh_trusted_sources()

    smart_doc = read('config/smart_auto_approvals.json')
    if not isinstance(smart_doc, dict) or not isinstance(smart_doc.get('approved'), list):
        smart_doc = {'schemaVersion': 1, 'approved': []}
    smart_new = []
    try:
        req = urllib.request.Request(
            MONITOR_SOURCES_API,
            headers={'User-Agent': 'JOJO-GitHub-Action/2.0',
                     'Origin': 'https://jojomds11.github.io',
                     'Accept': 'application/json'})
        with urllib.request.urlopen(req, timeout=18) as response:
            content = response.read(1_000_001)
        if len(content) > 1_000_000:
            raise ValueError('Configuração de fontes acima do limite')
        source_doc = json.loads(content.decode('utf-8'))
        if not isinstance(source_doc, dict) or not isinstance(source_doc.get('profiles'), list):
            raise ValueError('Fontes Smart em formato inválido')
        candidates = read('video_candidates.json') if (BASE / 'video_candidates.json').exists() else {'candidates': []}
        profiles = source_doc.get('profiles', [])
        smart_profiles = [
            p for p in profiles if isinstance(p, dict) and
            p.get('status') == 'active' and p.get('enabled') is not False and
            isinstance(p.get('smartMatch'), dict) and
            p['smartMatch'].get('enabled') is True and
            p['smartMatch'].get('authorized') is True and
            str(p.get('platform') or '').lower() in ('okru', 'dailymotion')
        ]
        smart_ids = {str(p.get('id') or '') for p in smart_profiles if p.get('id')}
        candidate_rows = candidates.get('candidates', []) if isinstance(candidates, dict) else []
        linked_rows = [
            c for c in candidate_rows if isinstance(c, dict) and
            str(c.get('platform') or 'okru').lower() in ('okru', 'dailymotion') and
            (str(c.get('origin') or '') in smart_ids or
             bool(smart_ids.intersection(c.get('sourceProfiles') or [])))
        ]
        no_duration = sum(_smart_duration_seconds(c) <= 0 for c in linked_rows)
        dated_releases = sum(
            bool(_smart_title_dates(str(c.get('title') or ''))) and
            bool(SMART_RELEASE_QUALITY.search(str(c.get('title') or ''))) and
            not SMART_SINGLE_MATCH_WORDS.search(str(c.get('title') or ''))
            for c in linked_rows
        )
        print('Smart Match diagnóstico: perfis autorizados:', len(smart_profiles),
              '· candidatos nas fontes autorizadas:', len(linked_rows),
              '· sem duração:', no_duration, '· releases com data/qualidade:', dated_releases)
        smart_new = smart_auto_approvals(
            updates, candidates, source_doc, smart_doc, dt.datetime.now(dt.timezone.utc))
        if smart_new:
            smart_doc['approved'] = (smart_doc.get('approved', []) + smart_new)[-5000:]
            smart_doc['schemaVersion'] = 1
            smart_doc['updatedAt'] = dt.datetime.now(dt.timezone.utc).isoformat().replace('+00:00', 'Z')
            save('config/smart_auto_approvals.json', smart_doc)
            print('Smart Match: vínculos autorizados preparados:', len(smart_new))
    except Exception as ex:
        # A consulta Smart é adicional. A publicação manual e a agenda RAW continuam funcionando.
        print('Smart Match temporariamente indisponível:', type(ex).__name__)

    manual_approvals = []
    try:
        req = urllib.request.Request(API, headers={'User-Agent': 'JOJO-GitHub-Action/2.0'})
        with urllib.request.urlopen(req, timeout=18) as response:
            content = response.read(2_000_001)
        if len(content) > 2_000_000:
            raise ValueError('Fila grande demais')
        data = json.loads(content.decode('utf-8'))
        if not isinstance(data, dict) or not isinstance(data.get('approved'), list):
            raise ValueError('Fila inválida')
        manual_approvals = data.get('approved', [])
    except Exception as ex:
        print('Fila de aprovações manuais temporariamente indisponível:', type(ex).__name__)

    # Manual approvals keep their normal ledger; Smart approvals come from an
    # explicit, source-level authorization and the full-episode matching rules.
    combined = {'approved': manual_approvals + smart_doc.get('approved', [])[-5000:]}
    approved = 0
    try:
        edit_path = BASE / 'config/event_edits.json'
        mirrored = read('config/event_edits.json') if edit_path.exists() else {}
        approved = consume_approvals(updates, combined, mirrored.get('events', {}))
    except Exception as ex:
        print('Não foi possível materializar os vínculos aprovados:', type(ex).__name__)

    if nraw or curated or weeklies or approved or smart_new:
        updates['generatedAt'] = dt.datetime.now(dt.timezone.utc).isoformat().replace('+00:00', 'Z')
        save('updates.json', updates)
    print('RAW provisórias:', nraw,
          'Eventos especiais:', curated,
          'Semanais pendentes:', weeklies,
          'Smart novos:', len(smart_new),
          'Vínculos publicados:', approved,
          'Eventos editados:', edits_mirrored)


if __name__ == '__main__':
    main()
