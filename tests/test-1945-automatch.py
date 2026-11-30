"""Regression: actual site startup and module import order; mocked HTTP, no credentials or production access."""
from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import json,re,sys
root=Path(__file__).resolve().parents[1]
mode='restore'
assert mode in ('restore','login','member','denied')
soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
for e in soup.select('script,link'):e.decompose()
mods={p.name:p.read_text() for p in (root/'assets/push2fast').glob('*.js')}
files={str(p.relative_to(root)):p.read_text() for p in [root/'config/monitor_api.json',root/'assets/fast-home.json',root/'updates.json',root/'config/monitored_sources.json'] if p.exists()}
mods['core.js']=mods['core.js'].replace('function stInit(){','function stInit(){window.__R=__jojoRuntime;');
# Test seam only: access the same callback used by the review row buttons.
mods['admin-panels.js']=mods['admin-panels.js'].replace(' function openCandidate(c,manualUrl,targetEvent){',' window.__openCandidate1945=openCandidate; function openCandidate(c,manualUrl,targetEvent){')
for co in ['wwe','nxt','njpw']:
 files[co+'.json']=(root/(co+'.json')).read_text()
for co in ['aew','roh','tna','ecw','wcw','stardom']:
 files[co+'.json']=json.dumps({'catalogue':{'episodes':[]}})
data=json.loads(files['nxt.json']);data['catalogue']['episodes'].append({'id':'fixture-1998','title':'NXT fixture historical','show':'NXT','date':'1998-01-15','sources':[]});files['nxt.json']=json.dumps(data)
files['config/event_edits.json']=json.dumps({'events':{},'manualEvents':{}})
files['config/schedule_exceptions.json']=(root/'config/schedule_exceptions.json').read_text()
files['archive_candidates.json']=(root/'archive_candidates.json').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':900});page.set_default_timeout(5000)
 page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True));page.on('dialog',lambda d:d.accept());page.route('**/*',lambda r:r.abort());page.set_content(str(soup));page.add_style_tag(content=(root/'assets/push2fast/css/admin1938.css').read_text());page.add_style_tag(content=(root/'assets/push2fast/css/sources1942.css').read_text());page.add_style_tag(content='[hidden]{display:none!important}')
 page.evaluate('''({mods,files,mode})=>{
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()}};
 Object.defineProperty(window,'localStorage',{value:storage()});Object.defineProperty(window,'sessionStorage',{value:storage()});
 const token='jm1_'+'A'.repeat(43);if(mode!=='login')window.localStorage.setItem('jojo_member_session_v2',JSON.stringify({token,expiresAt:Date.now()+86400000}));window.localStorage.setItem('jojo_person_test_jojo_viewer_prefs_v1',JSON.stringify({saved:true}));
 window.apiCalls=[];window.fetch=async (url,opt)=>{let u=String(url),d={};try{d=JSON.parse(opt?.body||'{}')}catch{};let a=d.action;let out={};if(u.includes('/api/')){apiCalls.push(a||u);if(a==='me'||a==='login'){if(mode==='denied')return new Response(JSON.stringify({message:'Sessão inválida ou expirada'}),{status:403});out={member:{id:'test',name:'Fixture',role:mode==='member'?'member':'owner',active:true},token,expiresAt:Date.now()+86400000};}else if(u.includes('/api/jojo-monitor/event/edit')){window.saved1944=d;out={eventId:d.eventId,event:{revision:1,removed:d.removed,added:[],sourceThumbnails:d.sourceThumbnails,sourceParts:d.sourceParts,thumbnailUrl:d.thumbnailUrl,eventTitle:d.eventTitle,eventDate:d.eventDate}};}else if(u.includes('/api/jojo-monitor/event-edits'))out={events:{},manualEvents:{'fixture-njpw':{id:'fixture-njpw',company:'njpw',date:'2026-12-01',title:'Bound For Unbound 2026',show:'PPV',sources:[]}}};else if(u.includes('/api/jojo-monitor/approved'))out={approved:[]};else if(u.includes('/api/jojo-monitor/report'))out={checkedAt:'2026-11-29T21:00:00Z',profiles:[{id:'okru-910420669433',state:'lista_lida',found:70}]};else if(a==='community_event')out={id:d.id,title:'Fixture RAW',date:'2026-11-23',company:'wwe',rating:{count:0},matches:[],reviews:[]};else if(a==='live_state')out={serverTime:Math.floor(Date.now()/1000),active:false,mode:'auto',windows:[],sources:[],current:[],categories:[]};else out={rows:[],events:[],members:[],candidates:[],items:[],ok:true};}else{let key=u.replace(/^\.\//,'').split('?')[0];if(files[key])return new Response(files[key],{status:200});out={};}return new Response(JSON.stringify(out),{status:200,headers:{'Content-Type':'application/json'}})};
 const cache={};function url(name){if(cache[name])return cache[name];let source=mods[name];if(!source)throw Error('Missing '+name);source=source.replace(/(from\\s*['"])\\.\\/([^?'"\\s]+)(?:\\?[^'"]*)?(['"])/g,(_,a,n,z)=>a+url(n)+z).replace(/import\\(['"]\\.\\/([^?'"\\s]+)(?:\\?[^'"]*)?['"]\\)/g,(_,n)=>'window.__fixtureImport('+JSON.stringify(n)+')');return cache[name]=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))};window.__fixtureImport=n=>import(url(n));
 }''',{'mods':mods,'files':files,'mode':mode})
 page.evaluate("async()=>{await window.__fixtureImport('core.js')}");page.wait_for_timeout(1800)
 if mode=='login':
  page.locator('#gatePassword').fill('fixture');page.locator('#gateSubmit').click();page.wait_for_timeout(700)
 state=page.evaluate("({gate:document.getElementById('gate').hidden,error:document.getElementById('gateError').textContent,click:typeof document.getElementById('stAdminTab').onclick,calls:apiCalls})")
 if mode=='denied':
  assert not state['gate'] and 'revogada' in state['error'],state
  assert not page.locator('.ja38-nav').count(),state
 else:
  assert state['gate'] and state['click']=='function',state
  if mode=='member':
   page.evaluate("document.getElementById('stAdminTab').click()")
   assert page.locator('#stAdminPage').evaluate('(el)=>el.hidden')
   assert not page.locator('.la41-table').count()
  else:
   page.locator('#stAdminTab').click(force=True);page.wait_for_timeout(700)
   assert not page.locator('#stAdminPage').evaluate('(el)=>el.hidden')
   assert page.locator('.ja38-nav').count()==1
   page.locator('.ja38-nav button[data-area=live]').click(force=True);page.wait_for_timeout(500)
   assert page.locator('.la41-table').count()==1
   assert page.locator('.la41-table').is_visible()
 page.locator('.ja38-nav button[data-area=automatch]').click(force=True);page.wait_for_function('typeof window.__openCandidate1945==="function"')
 def open_candidate(candidate):
  page.evaluate("c=>{const dlg=document.getElementById('reviewDialog');if(dlg.open)dlg.close();window.__openCandidate1945(c)}",candidate)
  page.wait_for_function("!document.getElementById('reviewEventHelp').textContent.includes('Carregando')")
  return page.locator('#reviewEventHelp').inner_text()
 archive=next(c for c in json.loads(files['archive_candidates.json'])['candidates'] if c['videoId']=='a5af0f51cdaca037052d80ca4f90e69b0')
 msg=open_candidate(archive);assert page.locator('#reviewCompany').input_value()=='nxt',msg
 assert page.locator('#reviewEventSearch').input_value()=='2026-10-13',msg
 assert page.locator('#reviewEvent').input_value(),msg
 assert '2026-10-13' in page.locator('#reviewEvent option:checked').inner_text(),msg
 assert page.locator('#reviewApprove').is_disabled(),msg
 print('PASS real NXT: '+msg,flush=True)
 msg=open_candidate({'title':'WWE.Survivor.Series.WarGames.2026_1080p','platform':'okru','videoId':'18339568487008'})
 assert page.locator('#reviewEventSearch').input_value()=='2026-11-28',msg
 assert page.locator('#reviewShow').input_value()=='PPVs / PLEs',msg
 assert page.locator('#reviewEvent').input_value()=='official:wwe:2026-11-28:survivor-series-wargames-2026',msg
 assert page.locator('#reviewApprove').is_disabled(),msg
 print('PASS real Survivor Series: '+msg,flush=True)
 msg=open_candidate({'title':"BOUND FOR UNBOUND '26 : NJPW",'platform':'bilibili','videoId':'4801713655126528'})
 assert page.locator('#reviewEvent').input_value()=='fixture-njpw',msg
 assert page.locator('#reviewEventSearch').input_value()=='2026-12-01',msg
 assert not page.locator('#reviewApprove').is_disabled(),msg
 print('PASS simulated manually registered NJPW event: '+msg,flush=True)
 msg=open_candidate({'title':"LUCHA KINGDOM '26 : CMLL x NJPW",'platform':'bilibili','videoId':'4801713655126529'})
 assert not page.locator('#reviewEvent').input_value(),msg
 assert page.locator('#reviewApprove').is_disabled(),msg
 print('PASS no match: '+msg,flush=True)
 assert page.locator('#reviewEventSearch').input_value()=='2026'
 msg=open_candidate({'title':'WWE NXT 1998-01-15 Part 1','platform':'okru','videoId':'18339568487009'})
 assert page.locator('#reviewEvent').input_value()=='fixture-1998',msg
 assert page.locator('#reviewOlder').is_checked() and not page.locator('#reviewApprove').is_disabled(),msg
 assert 'parte' in page.locator('#reviewApprove').inner_text().lower()
 page.locator('#reviewEventSearch').fill('1998-01-16');assert not page.locator('#reviewEvent').input_value() and page.locator('#reviewApprove').is_disabled()
 print('PASS historical multipart, no match on edited date, manual review required',flush=True)
 page.locator('#reviewDialog').evaluate('(e)=>e.close()');b.close()
