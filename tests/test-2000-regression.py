"""Regression: actual site startup and module import order; mocked HTTP, no credentials or production access."""
from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import json,re,sys
root=Path(__file__).resolve().parents[1]
mode=sys.argv[1] if len(sys.argv)>1 else 'restore'
assert mode in ('restore','login','member','denied')
soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
css=[(root/x['href'].split('?')[0]).read_text() for x in soup.select('link[rel=stylesheet][href]') if not x['href'].startswith('https:')];
for e in soup.select('script,link'):e.decompose()
mods={p.name:p.read_text() for p in (root/'assets/push2fast').glob('*.js')}
files={str(p.relative_to(root)):p.read_text() for p in [root/'config/monitor_api.json',root/'assets/fast-home.json',root/'updates.json',root/'config/monitored_sources.json'] if p.exists()}
mods['core.js']=mods['core.js'].replace('function stInit(){','function stInit(){window.__R=__jojoRuntime;');
files['wwe.json']=json.dumps({'catalogue':{'episodes':[{'id':'fixture-event','title':'Fixture RAW','date':'2026-11-23','show':'RAW','company':'wwe','year':2026,'sources':[]}]}})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':900});page.set_default_timeout(5000)
 page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True));page.on('dialog',lambda d:d.accept());page.route('**/*',lambda r:r.abort());page.set_content(str(soup));page.add_style_tag(content='\n'.join(css));page.add_style_tag(content='[hidden]{display:none!important}')
 page.evaluate('''({mods,files,mode})=>{
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()}};
 Object.defineProperty(window,'localStorage',{value:storage()});Object.defineProperty(window,'sessionStorage',{value:storage()});
 const token='jm1_'+'A'.repeat(43);if(mode!=='login')window.localStorage.setItem('jojo_member_session_v2',JSON.stringify({token,expiresAt:Date.now()+86400000}));window.localStorage.setItem('jojo_person_test_jojo_viewer_prefs_v1',JSON.stringify({saved:true}));
 window.apiCalls=[];window.fetch=async (url,opt)=>{let u=String(url),d={};try{d=JSON.parse(opt?.body||'{}')}catch{};let a=d.action;let out={};if(u.includes('/api/')){apiCalls.push(a||u);if(a==='me'||a==='login'){if(mode==='denied')return new Response(JSON.stringify({message:'Sessão inválida ou expirada'}),{status:403});out={member:{id:'test',name:'Fixture',role:mode==='member'?'member':'owner',active:true},token,expiresAt:Date.now()+86400000};}else if(u.includes('/api/jojo-monitor/event/edit')){window.saved1944=d;out={eventId:d.eventId,event:{revision:1,removed:d.removed,added:[],sourceThumbnails:d.sourceThumbnails,sourceParts:d.sourceParts,thumbnailUrl:d.thumbnailUrl,eventTitle:d.eventTitle,eventDate:d.eventDate}};}else if(u.includes('/api/jojo-monitor/report'))out={checkedAt:'2026-11-29T21:00:00Z',profiles:[{id:'okru-910420669433',state:'lista_lida',found:70}]};else if(a==='community_critic_room_list')out={rooms:[]};else if(['community_critic_room_create','community_critic_room_join','community_critic_room_state','community_critic_room_send'].includes(a))out={room:'0123456789abcdef',people:[{name:'Fixture'}],isHost:true,syncable:true,hostOnline:true,messages:[],seq:0};else if(a==='community_members')out={members:[{id:'test',name:'Fixture',online:true},{id:'other',name:'Outra pessoa',online:false}]};else if(a==='community_profile')out={member:{id:d.member||'test',name:d.member==='other'?'Outra pessoa':'Fixture',online:true},profile:{bio:'Bio teste',favorites:[]},seconds:0,shows:0,ppvs:0,reviews:[],companies:{},months:{},history:[]};else if(a==='community_event')out={id:d.id,title:'Fixture RAW',date:'2026-11-23',company:'wwe',rating:{count:0},matches:[],reviews:[]};else if(a==='live_state')out={serverTime:Math.floor(Date.now()/1000),active:false,mode:'auto',windows:[],sources:[],current:[],categories:[]};else out={rows:[],events:[],members:[],candidates:[],items:[],ok:true};}else{let key=u.replace(/^\.\//,'').split('?')[0];if(files[key])return new Response(files[key],{status:200});out={};}return new Response(JSON.stringify(out),{status:200,headers:{'Content-Type':'application/json'}})};
 const cache={};function url(name){if(cache[name])return cache[name];let source=mods[name];if(!source)throw Error('Missing '+name);source=source.replace(/(from\\s*['"])\\.\\/([^?'"\\s]+)(?:\\?[^'"]*)?(['"])/g,(_,a,n,z)=>a+url(n)+z).replace(/import\\(['"]\\.\\/([^?'"\\s]+)(?:\\?[^'"]*)?['"]\\)/g,(_,n)=>'window.__fixtureImport('+JSON.stringify(n)+')');return cache[name]=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))};window.__fixtureImport=n=>import(url(n));
 }''',{'mods':mods,'files':files,'mode':mode})
 page.evaluate("async()=>{await window.__fixtureImport('core.js')}");page.wait_for_timeout(1800)
 if __import__('os').environ.get('JOJO_TEST_SCREENSHOTS'): page.screenshot(path='/tmp/jojo20-home.png')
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
   page.locator('#stAdminTab').evaluate('e=>e.click()');page.wait_for_timeout(700)
   assert not page.locator('#stAdminPage').evaluate('(el)=>el.hidden')
   assert page.locator('.ja38-nav').count()==1
   page.locator('.ja38-nav button[data-area=live]').evaluate('e=>e.click()');page.wait_for_timeout(500)
   assert page.locator('.la41-table').count()==1
   assert page.locator('.la41-table').is_visible()
 if mode=='denied':
  print('PASS: denied session');b.close();sys.exit(0)
 page.evaluate("()=>{const R=window.__R;R.stNavigate('community')}")
 page.wait_for_function("document.getElementById('j20Members').textContent.includes('Outra pessoa')")
 assert page.locator('#j20Community').is_visible()
 page.locator('#j20Members').get_by_role('button',name='Outra pessoa Offline ›').click()
 page.wait_for_function("document.getElementById('j20ProfileBody').textContent.includes('Outra pessoa') && document.querySelector('.j20-wrapped')")
 assert page.locator('#j20Profile').is_visible()
 assert page.locator('.j20-profile-tabs').count()==1
 page.locator('.j20-profile-tabs').get_by_role('button',name='JOJO Wrapped').click()
 assert page.locator('.j20-wrapped').is_visible()
 page.evaluate("window.__R.stNavigate('info')")
 assert page.locator('#j20Info').is_visible()
 page.evaluate("window.__R.stNavigate('library',true)")
 assert page.locator('#stCatalogue').is_visible()
 print('PASS: Community, profile, Wrapped, info, library routing')
 page.evaluate("""async()=>{const R=window.__R;const mod=await window.__fixtureImport('watch-room.js');mod.openWatch(R,{id:'sfixture',company:'wwe',date:'2026-11-23',title:'Fixture',label:'Fixture',video_scope:'show',catalogue_show:true,video_url:'https://archive.org/download/fixture/test.mp4'},{native:'https://archive.org/download/fixture/test.mp4'},async()=>null)}""")
 page.locator('.jc197-side').get_by_role('button',name='＋ Criar sala').click()
 page.wait_for_function("document.getElementById('jcWatchPage').dataset.design==='room-a'")
 assert page.locator('.jc197-chat').is_visible()
 assert page.get_by_role('button',name='Enviar Sync Point automático').is_visible()
 if __import__('os').environ.get('JOJO_TEST_SCREENSHOTS'): page.screenshot(path='/tmp/jojo20-room.png')
 box1=page.locator('.jc197-main').bounding_box();box2=page.locator('.jc197-side').bounding_box();assert box1['x']+box1['width']<=box2['x']+2,(box1,box2)
 page.evaluate("window.__R.stNavigate('library',true)")
 print('PASS: room creation via mocked response, lateral chat and automatic Timecode button')
 if mode=='member':
  b.close();sys.exit(0)
 page.evaluate("""()=>{const R=window.__R;R.state.company='wwe';const r={id:'fixture-event',title:'Fixture multipart',date:'2020-01-01',_company:'wwe',show:'PPV',sources:[{type:'okru',videoId:'12345678903',part:3,partTotal:3},{type:'okru',videoId:'12345678901',part:1,partTotal:3},{type:'youtube',videoId:'abcdefghi01',part:1,partTotal:3},{type:'okru',videoId:'12345678902',part:2,partTotal:3}]};window.fixtureRow=r;R.open(r,false)}""")
 assert page.locator('#jojoEventParts1943 button[aria-pressed=true]').inner_text()=='Parte 1'
 assert page.locator('#sourceChoice option').count()==2
 page.locator('#jojoEventParts1943').get_by_role('button',name='Parte 2',exact=True).click(force=True)
 assert page.evaluate('window.__R.state.source.videoId')=='12345678902'
 assert page.locator('#sourceChoice option').count()==1
 assert page.evaluate('window.__R.loadWatch()[0].eventPart')==2
 page.evaluate('()=>{const R=window.__R;let rec=R.loadWatch()[0];R.close();R.open(fixtureRow,false,rec)}')
 assert page.locator('#jojoEventParts1943 button[aria-pressed=true]').inner_text()=='Parte 2'
 page.evaluate('()=>{const R=window.__R;R.close();const r={...fixtureRow,sources:fixtureRow.sources.filter(s=>s.part!==2)};R.open(r,false)}')
 assert page.locator('#jojoEventParts1943').get_by_role('button',name='Parte 2 · faltando').is_disabled()
 assert 'Partes faltando: 2' in page.locator('#jojoEventParts1943').inner_text()
 page.evaluate('()=>{const R=window.__R;R.close();R.openEventEditor(fixtureRow)}')
 assert page.get_by_label('Parte do evento (0 = show inteiro)',exact=True).count()==4
 assert page.get_by_label('Parte do evento (0 = show inteiro)',exact=True).first.input_value()=='3'
 page.get_by_label('Nome do evento',exact=True).fill('Fixture multipart — Day 2')
 page.locator('#eventEditDate').fill('2024-03-17')
 link=page.locator('#eventEditGoogle1944').get_attribute('href')
 from urllib.parse import urlparse,parse_qs
 query=parse_qs(urlparse(link).query)['q'][0]
 assert 'Fixture multipart — Day 2' in query and '2024-03-17' in query and 'imagesize:1280x720' not in query,query
 page.evaluate("()=>{const R=window.__R;R.state.eventEditApi='https://jojo-wrestling.tail90c651.ts.net';R.state.rows=[fixtureRow];R.state.eventEdits={};}")
 page.locator('#eventEditKey').evaluate("e=>{e.value='fixture'}")
 page.locator('#eventEditRights').check(force=True)
 page.locator('#eventEditForm').evaluate("e=>e.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))")
 page.wait_for_function("window.saved1944 && !document.getElementById('eventEditDialog').open")
 assert page.evaluate("saved1944.eventId")=='fixture-event'
 assert page.evaluate("saved1944.eventTitle")=='Fixture multipart — Day 2'
 assert page.evaluate("saved1944.eventDate")=='2024-03-17'
 assert page.evaluate("fixtureRow.title")=='Fixture multipart — Day 2'
 assert page.evaluate("fixtureRow.year") == 2024
 assert page.evaluate("fixtureRow.id")=='fixture-event'
 assert page.evaluate("fixtureRow.sources.length") == 4
 assert page.evaluate("fixtureRow.sources.filter(s=>s.part===1).length") == 2
 assert 'day 2' in page.evaluate("fixtureRow._needle")
 page.evaluate("()=>{const R=window.__R;let r={id:'fixture-event',title:'Original title',date:'2020-01-01',year:2020,sources:[]};R.applyEventEditRow(r);window.reloaded1944=r;}")
 assert page.evaluate("reloaded1944.title")=='Fixture multipart — Day 2'
 assert page.evaluate("reloaded1944.date")=='2024-03-17'
 print('PASS: metadata save, reload, ID and multipart preservation, Google search dimensions')
 print('PASS: player order, alternatives, manual navigation, resume, missing parts, editor fields');b.close()
