#!/usr/bin/env python3
"""Optional ImgBB mirror of administrator-authorized catalogue artwork, never video.
Enabled only after operator confirms artwork rights and adds the GitHub secret.
"""
import base64
import json
import os
import time
from pathlib import Path
from urllib.parse import urlsplit, urlencode
from urllib.request import Request, urlopen, build_opener, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'config/thumbnail_cache.json'
TRUSTED = {'iv.okcdn.ru', 'pic.bstarstatic.com'}
MAX_SIZE = 2 * 1024 * 1024
MAX_PER_RUN = 12


def valid_url(value):
    try:
        u = urlsplit(value)
        return u.scheme == 'https' and u.netloc in TRUSTED and bool(u.path) and len(value) <= 700
    except (ValueError, TypeError):
        return False


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def collect():
    records = []
    for name in ('updates.json', 'config/event_edits.json', 'wwe.json', 'nxt.json', 'aew.json', 'wcw.json', 'ecw.json', 'tna.json', 'roh.json', 'njpw.json'):
        data = json.loads((ROOT / name).read_text(encoding='utf-8'))
        rows = data.get('events', data.get('catalogue', {}).get('episodes', []))
        if isinstance(rows, dict):
            rows = list(rows.values())
        if isinstance(data.get('manualEvents'),dict):
            rows = rows + list(data['manualEvents'].values())
        for r in rows:
            if not isinstance(r, dict):
                continue
            urls = [r.get('thumbnail'), r.get('poster'), r.get('thumbnailUrl')]
            urls += list((r.get('sourceThumbnails') or {}).values())
            for src in (r.get('sources') or []) + (r.get('added') or []):
                if isinstance(src, dict):
                    urls.extend([src.get('thumbnail'), src.get('thumbnailUrl')])
            records.extend((str(r.get('date') or r.get('updatedAt') or ''), x) for x in urls if valid_url(x))
    return list(dict.fromkeys(x for _, x in sorted(records, reverse=True)))


def mirror(url, key):
    if not valid_url(url):
        raise ValueError('host not allowed')
    with build_opener(NoRedirect()).open(Request(url, headers={'User-Agent':'JOJO-artwork-cache/1.0'}), timeout=12) as r:
        raw = r.read(MAX_SIZE+1)
    if len(raw)>MAX_SIZE or not (raw.startswith(b'\xff\xd8\xff') or raw.startswith(b'\x89PNG\r\n\x1a\n') or (raw[:4]==b'RIFF' and raw[8:12]==b'WEBP')):
        raise ValueError('not a supported image')
    req = Request('https://api.imgbb.com/1/upload', data=urlencode({'key':key,'image':base64.b64encode(raw).decode('ascii')}).encode('ascii'), headers={'Content-Type':'application/x-www-form-urlencoded'})
    with urlopen(req, timeout=20) as response:
        data = json.loads(response.read(128000))
    result = data.get('data',{}).get('url','')
    u = urlsplit(result)
    if not data.get('success') or u.scheme!='https' or u.netloc!='i.ibb.co':
        raise ValueError('upload not confirmed')
    return result


def main():
    key = os.getenv('IMGBB_API_KEY','').strip()
    if os.getenv('JOJO_IMGBB_AUTO') != 'true' or not key:
        print('ImgBB automático desativado ou sem chave.')
        return
    data = json.loads(CACHE.read_text(encoding='utf-8')) if CACHE.exists() else {'images':{}}
    CACHE.parent.mkdir(parents=True,exist_ok=True)
    images = data.get('images',{})
    failures = data.get('failures',{})
    if not isinstance(failures,dict): failures={}
    now = int(time.time())
    failures = {k:v for k,v in failures.items() if isinstance(v,dict) and isinstance(v.get('retryAt'),int) and valid_url(k)}
    done = 0; changed = False
    queue = [x for x in collect() if x not in images and failures.get(x,{}).get('retryAt',0)<=now]
    for url in queue[:MAX_PER_RUN]:
        if len(images)>=5000:
            break
        try:
            images[url] = mirror(url,key)
            done += 1
            failures.pop(url,None)
            changed=True
        except Exception as e:
            attempts = min(8,int(failures.get(url,{}).get('attempts',0))+1)
            failures[url]={'attempts':attempts,'retryAt':now+min(7*86400,3600*2**attempts)}
            changed=True
            print('Capa não espelhada:',type(e).__name__)
    if changed:
        CACHE.write_text(json.dumps({'schemaVersion':2,'images':images,'failures':dict(list(failures.items())[-5000:])},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Capas novas:',done)

if __name__=='__main__':
    main()
