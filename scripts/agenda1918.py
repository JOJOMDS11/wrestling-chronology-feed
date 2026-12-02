#!/usr/bin/env python3
"""Refresh official public event metadata only; never publish video links."""
import datetime as dt,json,re,time,sys
from pathlib import Path
from urllib.parse import urljoin,urlsplit
from urllib.request import Request,urlopen
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]
WWE={'raw':('RAW','Monday Night RAW',0),'smackdown':('SmackDown','Friday Night SmackDown',4),'wwenxt':('NXT','WWE NXT',1)}
def fetch(url):
    with urlopen(Request(url,headers={'User-Agent':'JOJO Library/1.9.18 public event metadata'}),timeout=15) as r:return r.read(5000000).decode('utf-8',errors='replace')
def read(p):return json.loads(p.read_text())
def write(p,d):
    s=json.dumps(d,ensure_ascii=False,indent=2)+'\n'
    if p.exists() and p.read_text()==s:return
    t=p.with_suffix('.tmp');t.write_text(s);t.replace(p)
def wwe_archive(html,slug,today):
    show,title,wd=WWE[slug];out={}
    for a in BeautifulSoup(html,'html.parser').select('a[href]'):
        url=urljoin('https://www.wwe.com',a['href']);u=urlsplit(url)
        if u.hostname not in ('www.wwe.com','wwe.com'):continue
        m=re.fullmatch(r'/shows/'+slug+r'/(20\d\d)-(\d{1,2})-(\d{1,2})/?',u.path)
        if not m:continue
        try:d=dt.date(*map(int,m.groups()))
        except ValueError:continue
        if not today-dt.timedelta(days=180)<=d<=today+dt.timedelta(days=45):continue
        date=d.isoformat();out[date]=dict(id=f'auto:wwe:{date}:{"nxt" if slug=="wwenxt" else slug}',company='wwe',date=date,year=d.year,title=title,show=show,official_url=url.split('?')[0],provisional=False,sources=[],status='awaiting_video')
    return list(out.values())
def weekly_suppressions(rows,slug,today):
    dates={dt.date.fromisoformat(r['date']) for r in rows};out=[]
    for d in sorted(dates):
        if d>today or d.weekday()==WWE[slug][2]:continue
        for old in [d+dt.timedelta(days=i) for i in (-1,1) if (d+dt.timedelta(days=i)).weekday()==WWE[slug][2]]:
            if old in dates or old>=today or sum(abs((x-old).days)<=2 for x in dates)!=1:continue
            if not any(3<(old-x).days<=14 for x in dates) or not any(3<(x-old).days<=14 for x in dates):continue
            out.append(dict(company='wwe',show=WWE[slug][0],date=old.isoformat(),reason='Data alternativa no arquivo oficial: '+d.isoformat(),reference=next(r['official_url'] for r in rows if r['date']==d.isoformat())))
    return out
def stardom_rows(html,url):
    soup=BeautifulSoup(html,'html.parser');out={}
    for h in soup.select('h2,h3'):
        title=h.get_text(' ',strip=True).strip('『』“”" ')
        if len(title)<5 or not re.search(r'STARDOM|スターダム|ゴッデス|シンデレラ|QUEENDOM|NEW BLOOD',title,re.I):continue
        if re.search(r'他団体参戦|海外遠征|記者会見|サイン会|\bFES\b|press conference|autograph',title,re.I):continue
        parent=h.parent
        for _ in range(5):
            dates=set(re.findall(r'(20\d\d)[.\-/](\d{1,2})[.\-/](\d{1,2})',parent.get_text(' ',strip=True)))
            if len(dates)==1:
                try:d=dt.date(*map(int,next(iter(dates))))
                except ValueError:break
                links=[urljoin(url,a['href']) for a in parent.select('a[href]')];links=[x for x in links if urlsplit(x).hostname=='wwr-stardom.com' and re.search(r'/(?:event|schedule)/20\d{6}[-_][^/?]+',urlsplit(x).path)]
                official=links[0] if links else url
                category='Torneio' if re.search(r'GRAND PRIX|TAG LEAGUE|CINDERELLA|ゴッデス|シンデレラ',title,re.I) else 'PPV' if re.search(r'QUEENDOM',title,re.I) else 'New Blood' if re.search(r'NEW BLOOD',title,re.I) else 'Turnê'
                ident=re.sub(r'[^a-z0-9]+','-',title.lower()).strip('-') or __import__('hashlib').sha256(title.encode()).hexdigest()[:16]
                key='stardom:'+d.isoformat()+':'+ident[:120];out[key]=dict(id=key,company='stardom',date=d.isoformat(),year=d.year,title=title,show=category,official_url=official,provisional=False,sources=[]);break
            if len(dates)>1 or not parent.parent:break
            parent=parent.parent
    return list(out.values())
def stable_official(r):
    raw=r.get('official_url','')
    u=urlsplit(raw)
    h=(u.hostname or '').lower()
    if h.startswith('www.'):h=h[4:]
    if u.scheme!='https' or h not in ('wwe.com','allelitewrestling.com','wwr-stardom.com','njpw.co.jp','njpw1972.com','tnawrestling.com','rohwrestling.com'):
        return None
    path=u.path.rstrip('/')
    if u.query or not path or path.endswith(('/archive','/schedule','/results','/events','/shows')):
        return None
    return (h,path)


def merge_rows(old,new):
    idx={r['id']:r for r in old}
    for r in new:
        key=r['id']
        previous=stable_official(r)
        peers=[k for k,v in idx.items() if previous and stable_official(v)==previous
               and v.get('company')==r.get('company') and v.get('show')==r.get('show')]
        same=[k for k,v in idx.items() if v.get('date')==r['date'] and v.get('company')==r['company']
              and v.get('show')==r.get('show') and v.get('title','').casefold()==r['title'].casefold()]
        if key not in idx:
            if len(peers)==1:key=peers[0]
            elif len(peers)>1 or len(same)>1:continue
            elif len(same)==1:key=same[0]
        if key in idx:
            prev=idx[key]
            data={k:v for k,v in r.items() if k not in ('id','sources')}
            if prev.get('date')!=r['date']:
                if not previous or stable_official(prev)!=previous:continue
                data['previousBroadcastDate']=prev['date']
            idx[key]={**prev,**data,'sources':prev.get('sources',[]),'provisional':False}
        else:idx[key]=r
    return sorted(idx.values(),key=lambda r:(r['date'],r['id']))
def run(today=None):
    today=today or dt.date.today();config=ROOT/'config/schedule_exceptions.json';current=read(config)
    for slug in WWE:
        try:
            rows=wwe_archive(fetch(f'https://www.wwe.com/shows/{slug}/archive'),slug,today)
            if not rows:raise ValueError('nenhum episódio reconhecido')
            current['events']=merge_rows(current.get('events',[]),rows);sup={(x['company'],x['show'],x['date']):x for x in current.get('suppressedForecasts',[])}
            for x in weekly_suppressions(rows,slug,today):sup[(x['company'],x['show'],x['date'])]=x
            for r in rows:
                k=('wwe',r['show'],r['date'])
                if k in sup and 'reference' in sup[k]:del sup[k]
            current['suppressedForecasts']=list(sup.values());print(slug,len(rows),'datas oficiais')
        except Exception as e:print('AVISO agenda',slug,e,file=sys.stderr)
    write(config,current)
    st=ROOT/'stardom.json';data=read(st);last=today.year*12+today.month-1;start=2011*12;cursor=max(start,min(int(data.get('historyCursor',2024*12)),last));collected=read(ROOT/'config/stardom_confirmed.json').get('events',[]) if (ROOT/'config/stardom_confirmed.json').exists() else [];good=[]
    for kind,n in [('schedule',last),('schedule',last+1)]+[('results',n) for n in range(cursor,min(last+1,cursor+3))]:
        y,m=divmod(n,12);url=f'https://wwr-stardom.com/en/{kind}/?ym={y}{m+1:02}'
        try:
            rows=[r for r in stardom_rows(fetch(url),url) if r['date'].startswith(f'{y}-{m+1:02}')]
            if not rows:raise ValueError('nenhum registro reconhecido; preservando')
            collected.extend(rows);print('STARDOM',kind,y,m+1,len(rows))
            if kind=='results':good.append(n)
        except Exception as e:print('AVISO STARDOM',url,e,file=sys.stderr)
        time.sleep(.5)
    if collected:
        data['catalogue']['episodes']=merge_rows(data['catalogue']['episodes'],collected);data['monthsRead']=sorted(set(data.get('monthsRead',[]))|set(good));data['historyCursor']=cursor+3 if cursor+3<=last else start;data['coverage']='partial';write(st,data)
if __name__=='__main__':run()
