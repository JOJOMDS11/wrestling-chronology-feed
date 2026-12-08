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
EDIT_API = os.getenv('JOJO_EVENT_EDITS_URL', API.rsplit('/',1)[0] + '/event-edits')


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
        else:
            return None
        src = {'type':kind, 'videoId':vid, 'url':url,
               'label':('OK.ru' if kind == 'okru' else 'Bilibili') + ' · Revisão administrativa'}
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

def main():
    updates = read('updates.json')
    nraw = add_weekly_raw(updates)
    curated = add_curated_events(updates)
    weeklies = add_missing_weeklies(updates)
    edits_mirrored = refresh_event_edits()
    refresh_trusted_sources()
    approved = 0
    try:
        req = urllib.request.Request(API, headers={'User-Agent':'JOJO-GitHub-Action/2.0'})
        with urllib.request.urlopen(req, timeout=18) as response:
            content = response.read(2_000_001)
        if len(content) > 2_000_000:
            raise ValueError('Fila grande demais')
        data = json.loads(content.decode('utf-8'))
        if not isinstance(data, dict) or not isinstance(data.get('approved'),list):
            raise ValueError('Fila inválida')
        # The editor overlay was refreshed above; retain the last good mirror on failure.
        edit_path = BASE / 'config/event_edits.json'
        mirrored = read('config/event_edits.json') if edit_path.exists() else {}
        approved = consume_approvals(updates, data, mirrored.get('events', {}))
    except Exception as ex:
        # Never destroy existing catalogues or print tokens. RAW can still be added.
        print('Fila de aprovações temporariamente indisponível:',type(ex).__name__)
    if nraw or curated or weeklies or approved:
        updates['generatedAt'] = dt.datetime.now(dt.timezone.utc).isoformat().replace('+00:00','Z')
        save('updates.json',updates)
    print('RAW provisórias:',nraw,'Eventos especiais:',curated,'Semanais pendentes:',weeklies,'Vínculos publicados:',approved,'Eventos editados:',edits_mirrored)


if __name__ == '__main__':
    main()
