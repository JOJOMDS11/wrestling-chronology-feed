#!/usr/bin/env python3
"""Bounded metadata collector. No login, player scraping, or publication of sources."""
import argparse, datetime as dt, json, re, unicodedata, os
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.robotparser import RobotFileParser
from html.parser import HTMLParser
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
ROOT=Path(__file__).resolve().parents[1]
CODES=('njpw','roh','lucha','tna','stardom','wwe','aew','wcw','ecw','nxt')
CLIP=re.compile(r'\b(highlights?|preview|trailer|teaser|recap|clips?|shorts?)\b',re.I)
def read(p, default):
    return json.loads(p.read_text(encoding='utf8')) if p.exists() else default
def write(p,v):
    p.parent.mkdir(parents=True,exist_ok=True); tmp=p.with_suffix('.tmp');tmp.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf8');tmp.replace(p)
def norm(t):
    return ' '.join(re.findall(r'[a-z0-9]+',unicodedata.normalize('NFKD',str(t)).encode('ascii','ignore').decode().lower()))
def date_of(t):
    t=str(t); a=re.search(r'\b((?:19|20)\d\d)[. /-](\d{1,2})[. /-](\d{1,2})\b',t); b=re.search(r'\b(\d{1,2})[./-](\d{1,2})[./-]((?:19|20)\d\d)\b',t)
    try:
        if a:return dt.date(*map(int,a.groups())).isoformat()
        if b:
            d,m,y=map(int,b.groups());return dt.date(y,m,d).isoformat()
        m=re.search(r'\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}),? ((?:19|20)\d\d)\b',t,re.I)
        if m:return dt.datetime.strptime(' '.join(m.groups()),'%B %d %Y').date().isoformat()
    except ValueError:pass
    return ''
MATCH = re.compile(r'\b(?:vs\.?|versus|contra)\b|\b(?:full|singles|tag team|title) match\b', re.I)
FULL = re.compile(r'\b(?:full (?:show|event|episode)|complete (?:show|event|episode)|show completo|episodio completo)\b', re.I)
def scope(raw):
    title=str(raw.get('title') or raw.get('titulo') or '')
    if raw.get('scope')=='match' or MATCH.search(title): return 'match'
    if raw.get('scope')=='show' or FULL.search(title): return 'show'
    return 'unknown'

def lucha_episode_key(value):
    """Return a normalized (season, episode) for Lucha Underground identifiers."""
    text=str(value or '')
    patterns=(
        r'\\bS\\s*0*(\\d{1,2})\\s*E\\s*0*(\\d{1,2})\\b',
        r'\\bSeason\\s*0*(\\d{1,2})\\s*(?:Episode|Ep\\.?|E)\\s*0*(\\d{1,2})\\b',
        r'\\b0*(\\d{1,2})\\s*[xX]\\s*0*(\\d{1,2})\\b',
    )
    for pattern in patterns:
        match=re.search(pattern,text,re.I)
        if match:
            season,episode=map(int,match.groups())
            if 1<=season<=9 and 1<=episode<=99:
                return season,episode
    return None

def historical_search_queries(target):
    """Targeted public metadata searches; non-Lucha targets retain one query."""
    company=str(target.get('company') or '').lower()
    title=str(target.get('title') or '')
    if company!='lucha':
        return [' '.join([company.upper(),title,str(target.get('date') or '')]).strip()[:150]]
    key=lucha_episode_key(title)
    if key:
        season,episode=key
        return [
            'Lucha Underground S%02dE%02d full episode'%(season,episode),
            'Lucha Underground %dx%d full episode'%(season,episode),
            'Lucha Underground Season %d Episode %d complete'%(season,episode),
        ]
    base='Lucha Underground '+title
    return [base+' full episode',base+' complete episode',base+' Season 1 2 3 4 episode']

def video(raw):
    if not isinstance(raw,dict):return None
    url=str(raw.get('url') or '');title=str(raw.get('title') or raw.get('titulo') or '')[:250].strip()
    try:u=urlsplit(url);host=u.hostname or '';port=u.port
    except ValueError:return None
    if u.scheme!='https' or u.username or u.password or port not in (None,443) or not title or CLIP.search(title):return None
    paths={'ok.ru':('okru',r'/video/(\d{8,20})'),'www.ok.ru':('okru',r'/video/(\d{8,20})'),'www.bilibili.tv':('bilibili',r'/en/video/(\d{8,20})'),'bilibili.tv':('bilibili',r'/en/video/(\d{8,20})'),'www.dailymotion.com':('dailymotion',r'/video/([a-zA-Z0-9]+)'),'dailymotion.com':('dailymotion',r'/video/([a-zA-Z0-9]+)')}
    if host in paths:
        platform,pat=paths[host];m=re.fullmatch(pat,u.path.rstrip('/')); 
        if not m:return None
        ident=m.group(1);url={'okru':'https://ok.ru/video/','bilibili':'https://www.bilibili.tv/en/video/','dailymotion':'https://www.dailymotion.com/video/'}[platform]+ident
    elif host=='archive.org' and u.path.startswith('/download/') and re.search(r'\.(mp4|webm)$',u.path,re.I):
        platform='archive';ident=str(raw.get('videoId') or '')
    else:return None
    return {'title':title,'url':url,'platform':platform,'videoId':ident,'origin':str(raw.get('origin') or 'metadata')[:150], 'duration':raw.get('duration') if isinstance(raw.get('duration'),(int,float)) else None, 'scope':scope(raw)}
def seed(report):
    out=[];seen=set(); cutoff=report['cutoff']
    for r in report['rows']:
        if r.get('empresa') not in CODES or r['data']>=cutoff or r.get('divergencia') or r.get('ajeitado_local'):continue
        if not (r.get('ausente') or (r['tipo']=='event' and not r.get('com_fonte'))):continue
        ident=r.get('id') or 'ref|'+r['empresa']+'|'+r['data']+'|'+norm(r['titulo'])
        if ident in seen:continue
        seen.add(ident);out.append({'id':ident,'company':r['empresa'],'date':r['data'],'title':r['titulo'],'show':r.get('programa',''),'missing':bool(r.get('ausente')),'known':[v for c in r.get('candidatos',[]) if (v:=video(c))]})
    return {'cutoff':cutoff,'generatedAt':report['generatedAt'],'targets':out}
def same(t,c):
    title=norm(t['title']); ct=norm(c['title']); d=date_of(c['title']);
    if d and d!=t['date']:return False
    # Lucha Underground episodes are matched by exact episode number across
    # SxxExx, Season/Episode and 4x21 title styles. Upload date can differ from air date.
    if t['company']=='lucha':
        expected=lucha_episode_key(t['title'])
        actual=lucha_episode_key(c['title'])
        if expected:
            return actual==expected and 'lucha underground' in ct
    if d!=t['date']:return False
    brands={'njpw':r'\b(njpw|new japan)\b','roh':r'\b(roh|ring of honor)\b','stardom':r'\bstardom\b','wwe':r'\b(wwe|wwf)\b','wcw':r'\bwcw\b','ecw':r'\becw\b','aew':r'\baew\b','tna':r'\b(tna|impact wrestling)\b','nxt':r'\bnxt\b'}
    if not re.search(brands.get(t['company'],r'(?!)'),ct):return False
    title=re.sub(r'\b(?:19|20)\d{2}\b','',title).strip()
    if len(title)<7:return False
    # Whole normalized token sequence, not a partial word match.
    return ' '+title+' ' in ' '+ct+' '
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def daily(profile,page):
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',profile):raise ValueError('Perfil inválido')
    url='https://api.dailymotion.com/user/'+profile+'/videos?'+urlencode({'fields':'id,title,url,duration','limit':50,'page':page})
    with build_opener(NoRedirect()).open(Request(url,headers={'User-Agent':'JOJOLibraryMetadata/1.0','Accept':'application/json'}),timeout=15) as f:
        data=f.read(1_000_001)
        if len(data)>1_000_000:raise ValueError('Resposta muito grande')
    j=json.loads(data);return j.get('list',[]),bool(j.get('has_more'))
def daily_search(query):
    url='https://api.dailymotion.com/videos?'+urlencode({'fields':'id,title,url,duration','search':query[:150],'sort':'relevance','limit':20})
    with build_opener(NoRedirect()).open(Request(url,headers={'User-Agent':'JOJOLibraryMetadata/1.0','Accept':'application/json'}),timeout=12) as f:
        data=f.read(1_000_001)
        if len(data)>1_000_000:raise ValueError('Resposta muito grande')
    return json.loads(data).get('list',[])

NV_CATEGORIES={'RAW':('wwe','RAW','/s/Raw'),'SmackDown':('wwe','SmackDown','/s/WWE-SmackDown'),'NXT':('nxt','NXT','/s/WWE-NXT'),'ECW':('ecw','ECW','/s/WWE-ECW'),'Dynamite':('aew','Dynamite','/s/All-Elite-Wrestling-Dynamite')}
class VisibleLabels(HTMLParser):
    def __init__(self):super().__init__();self.skip=0;self.labels=[];self.parts=[];self.depth=0
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style','iframe','video'):self.skip+=1;return
        if self.skip:return
        if tag in ('a','h2','h3','h4'):self.depth+=1
    def handle_endtag(self,tag):
        if tag in ('script','style','iframe','video'):self.skip=max(0,self.skip-1);return
        if self.skip:return
        if tag in ('a','h2','h3','h4') and self.depth:
            self.depth-=1
            if not self.depth:self.labels.append(' '.join(self.parts));self.parts=[]
    def handle_data(self,data):
        if self.depth and not self.skip:self.parts.append(data[:500])
def nv_parse(text,category,cutoff):
    company,show,path=NV_CATEGORIES[category];p=VisibleLabels();p.feed(text);refs={}
    for label in p.labels:
        if not re.search(r'\b'+re.escape(show)+r'\b',label,re.I):continue
        d=date_of(label)
        if not d or d>=cutoff:continue
        refs[d]={'company':company,'date':d,'title':show,'show':show,'reference':'https://wrestlingnv.com'+path,'origin':'Wrestling NV · metadados públicos'}
    return list(refs.values())
def nv_public(category,cutoff):
    if category not in NV_CATEGORIES:raise ValueError('Categoria não permitida')
    base='https://wrestlingnv.com';url=base+NV_CATEGORIES[category][2];agent='JOJOLibraryMetadata/1.0';opener=build_opener(NoRedirect())
    def get(address,limit):
        with opener.open(Request(address,headers={'User-Agent':agent}),timeout=15) as res:
            content=res.read(limit+1)
            if len(content)>limit:raise ValueError('Resposta muito grande')
            return content.decode('utf-8','replace')
    robots=RobotFileParser();robots.parse(get(base+'/robots.txt',100_000).splitlines())
    if not robots.can_fetch(agent,url) or (robots.crawl_delay(agent) or 0)>60:raise PermissionError('Robots não permite consulta')
    body=get(url,2_000_000)
    if re.search(r'<input[^>]+type=[\"\']password',body,re.I):raise PermissionError('Página exige login')
    return nv_parse(body,category,cutoff)
def run(root,live=False):
    targets=read(root/'config/historical_targets.json',{})['targets']; groups={}
    for t in targets:groups.setdefault((t['company'],t['date'][:4]),[]).append(t)
    keys=sorted(groups,key=lambda k:(CODES.index(k[0]),k[1])); old=read(root/'historical_candidates.json',{}); idx=int(old.get('cursor',0))%len(keys) if keys else 0
    all_candidates=[];warnings=[];matches={x['targetId']:x for x in old.get('matches',[]) if x['targetId'] in {t['id'] for t in targets}}; done=set(old.get('done',[])); pages=old.get('dailyPages',{});cache=old.get('dailyCache',{})
    for name in ['video_candidates.json','archive_candidates.json']:
        all_candidates.extend(read(root/name,{}).get('candidates',[]))
    # Optional exports from explicitly authorized providers; reference-only records never become candidates.
    for f in sorted((root/'config/historical_authorized').glob('*.json')):
        j=read(f,{})
        if j.get('authorized') is True:all_candidates.extend(j.get('candidates',[]))
    config=read(root/'config/historical_collector.json',{}); nv_cache=old.get('nvCache',{}); nv_cursor=int(old.get('nvCursor',0)); nv_pause=float(old.get('nvPauseUntil',0))
    group=keys[idx] if keys else None
    daily_pause=float(old.get('dailyPauseUntil',0)); now=dt.datetime.now().timestamp(); search_cache=old.get('dailySearchCache',{}); search_cursor=dict(old.get('dailySearchCursor',{}))
    if live and config.get('enabled',True) and now>=daily_pause:
        profiles=config.get('dailymotionProfiles',[]); profile_index=int(old.get('profileCursor',0))%len(profiles) if profiles else 0
        for profile in profiles[profile_index:profile_index+1]:
            try:
                p=int(pages.get(profile,1));items,more=daily(profile,p); fresh=[v for x in items if (v:=video({**x,'origin':'Dailymotion '+profile}))];cache[profile]=list({x['url']:x for x in cache.get(profile,[])+fresh}.values())[-2000:];pages[profile]=p+1 if more else 1
            except (OSError,ValueError,HTTPError) as e:warnings.append('Dailymotion: consulta pausada por 24h ('+type(e).__name__+').');daily_pause=now+86400;break
    if live and config.get('enabled',True) and config.get('dailymotionSearch',False) and group and now>=daily_pause:
        batch=groups[group]; gkey='|'.join(group); start=int(search_cursor.get(gkey,0))%len(batch)
        # Rotate five target events per run; Lucha episodes get three exact-number queries.
        batch_size=min(5,len(batch))
        for i in range(batch_size):
            t=batch[(start+i)%len(batch)]
            for query in historical_search_queries(t):
                query=query[:150]
                if now-float(search_cache.get(query,{}).get('at',0))<7*86400:
                    continue
                try:
                    items=daily_search(query)
                    search_cache[query]={'at':now,'items':[v for x in items if (v:=video({**x,'origin':'Dailymotion pesquisa'}))]}
                except (OSError,ValueError,HTTPError) as e:
                    warnings.append('Pesquisa Dailymotion suspensa por 24h ('+type(e).__name__+').')
                    daily_pause=now+86400
                    break
            if daily_pause>now:
                break
        search_cursor[gkey]=(start+batch_size)%len(batch)
    search_cache=dict(sorted(search_cache.items(),key=lambda x:x[1].get('at',0))[-500:])
    if live and config.get('enabled',True) and config.get('nvPublicAuthorized') is True and dt.datetime.now().timestamp()>=nv_pause:
        cats=[c for c in config.get('nvPublicCategories',[]) if c in NV_CATEGORIES]
        if cats:
            cat=cats[nv_cursor%len(cats)]
            try:
                result=nv_public(cat,dt.date.today().isoformat());nv_cache[cat]=list({r['date']:r for r in nv_cache.get(cat,[])+result}.values())[-1000:];nv_cursor+=1
            except (OSError,ValueError,HTTPError) as e:
                warnings.append('Wrestling NV: consulta suspensa por 24h ('+type(e).__name__+').');nv_pause=dt.datetime.now().timestamp()+86400
    all_candidates.extend(x for a in cache.values() for x in a);all_candidates.extend(x for a in search_cache.values() for x in a.get('items',[])); pool=[v for c in all_candidates if (v:=video(c))]; group=keys[idx] if keys else None
    if group and config.get('enabled',True):
        for t in groups[group]:
            known=[v for raw in t.get('known',[]) if (v:=video(raw)) and v['scope']!='match'];candidates={c['url']:c for c in known+[c for c in pool if c['scope']!='match' and (c['platform']!='dailymotion' or c['scope']=='show') and same(t,c)]};matches[t['id']]={'targetId':t['id'],'date':t['date'],'title':t['title'],'company':t['company'],'candidates':list(candidates.values())[:20]}
        done.add('|'.join(group))
    # NV export is metadata only. Never use reference/category as playback source.
    refs=[r for items in nv_cache.values() for r in items]
    for f in sorted((root/'config/historical_authorized').glob('*.json')):
        j=read(f,{})
        if j.get('authorized') is True:
            for r in j.get('references',[]):
                if r.get('title') and r.get('date') and r.get('company') in CODES:refs.append({k:r.get(k) for k in ('company','date','title','reference','show')})
    result={'generatedAt':dt.datetime.now(dt.timezone.utc).isoformat(),'cursor':(idx+1)%len(keys) if keys and config.get('enabled',True) else idx,'done':sorted(done),'progress':{'processed':len(done.intersection({'|'.join(k) for k in keys})),'total':len(keys),'lastGroup':list(group) if group else None},'warnings':warnings,'matches':list(matches.values()),'references':refs,'dailyPages':pages,'dailyCache':cache,'profileCursor':int(old.get('profileCursor',0))+int(live and config.get('enabled',True) and now>=daily_pause),'nvCache':nv_cache,'nvCursor':nv_cursor,'nvPauseUntil':nv_pause,'dailyPauseUntil':daily_pause,'dailySearchCache':search_cache,'dailySearchCursor':search_cursor,'individualCandidates':list({c['url']:c for c in pool if c['scope']=='match' or (c['platform']=='dailymotion' and c['scope']=='unknown')}.values())[-2000:], 'enabled':config.get('enabled',True)}
    for m in result['matches']:
        m['candidates']=[v for c in m.get('candidates',[]) if (v:=video(c)) and v['scope']!='match' and (v['platform']!='dailymotion' or v['scope']=='show')]
    write(root/'historical_candidates.json',result);return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--seed',type=Path);p.add_argument('--live',action='store_true');a=p.parse_args()
    if a.seed:write(a.root/'config/historical_targets.json',seed(read(a.seed,{})))
    result=run(a.root,a.live);print(result['progress'],result['warnings'])
