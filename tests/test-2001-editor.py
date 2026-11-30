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
 page.evaluate("""async()=>{const mod=await window.__fixtureImport('partial-matches.js');const sync=await window.__fixtureImport('legend-sync.js');const R0=window.__R;let event=null;window.partialCalls=[];window.__mockR={codes:['roh'],names:{roh:'ROH'},jojoIsAdmin:()=>true,jojoMemberSession:{token:'test'},watchId:r=>'roh|'+(r.id||r.title),jl162Rows:async()=>event?[event]:[],jojoScheduleSuppressed:()=>false,state:{manualPpvs:{}},jcCall:async(a,p)=>({rows:[]}),jcMeta:r=>({id:'roh|'+r.id,title:r.title,company:'roh',date:r.date,kind:'ppv'}),jojoAccount:async(a,p)=>{partialCalls.push({a,p});if(a==='community_sync1928_create'){event={id:'created-fixture',title:p.title,date:p.date,company:'roh',_company:'roh',sources:[]};return {event}}return {rows:[],images:[]}}};await mod.openPartialEditor(__mockR,{company:'roh',date:'2017-05-12',title:'Will Ospreay vs Jay White (ROH/NJPW War Of The Worlds 2017 - Tag 3)',url:'https://www.dailymotion.com/video/fixture',photo:''});}""")
 page.locator('#jl1921Edit').get_by_role('button',name='🔎 Buscar nota Meltzer e CAGEMATCH').click()
 page.wait_for_function("document.querySelector('#jl1921Edit input[aria-label=\"Nota CAGEMATCH (0–10, opcional)\"]').value==='8.62'")
 assert page.locator('#jl1921Edit').get_by_role('button',name='🔎 Buscar nota Meltzer e CAGEMATCH').count()==1
 page.locator('#jl1921Edit').get_by_role('button',name='＋ Criar evento ausente (sem vídeo completo)').click()
 page.wait_for_function("document.querySelector('#jl1921Edit select[aria-label=\"Evento exato\"]').value==='roh|created-fixture'")
 page.locator('#jl1921Edit').get_by_label('Confirmei que é a luta individual do evento correto e tenho autorização para compartilhar a fonte').check()
 page.locator('#jl1921Edit').get_by_role('button',name='Confirmar e salvar luta').click()
 page.wait_for_function("partialCalls.some(x=>x.a==='community_critic_partial_save'&&x.p.cage===8.62&&x.p.externalStars===4.5&&x.p.event_id==='roh|created-fixture')")
 print('PASS: note before event exists, create event, save individual match, one confirmation');b.close()
