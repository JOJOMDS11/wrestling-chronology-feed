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
 page.evaluate("()=>{window.__R.stNavigate('home');document.getElementById('j20Prefs').click()}")
 page.wait_for_function("document.getElementById('jojoPrefs').open")
 page.locator('#jojoPrefs').evaluate('e=>e.close()')
 page.evaluate("()=>{const R=window.__R;R.stAllRows=[{id:'a',title:'Fixture RAW',date:'2026-11-23',year:2026,_company:'wwe',show:'RAW',sources:[{type:'okru',videoId:'12345678901'}]},{id:'b',title:'Fixture Dynamite',date:'2026-11-24',year:2026,_company:'aew',show:'Dynamite',sources:[{type:'okru',videoId:'12345678902'}]}];R.stRenderHome()}")
 page.locator('[aria-label="Companhia dos episódios recentes"]').select_option('wwe')
 page.locator('[aria-label="Brand dos episódios recentes"]').select_option('RAW')
 assert page.locator('[data-rail-key="recent"] .st-rail').inner_text().find('WWE · RAW')>=0
 assert 'AEW · Dynamite' not in page.locator('[data-rail-key="recent"] .st-rail').inner_text()
 page.locator('#j20InfoTab').click();assert page.locator('a[href="https://ublockorigin.com/"]').is_visible()
 assert page.locator('#j20InfoTab').evaluate("e=>getComputedStyle(e).backgroundColor")!='rgb(255, 255, 255)'
 page.evaluate("async()=>{let R=window.__R;R.stNavigate('library');const mod=await window.__fixtureImport('card-button.js');let r={id:'fixture-event',title:'Fixture RAW',date:'2026-11-23',_company:'wwe',show:'RAW',sources:[]};const b=document.createElement('button');b.id='testCard';document.body.append(b);mod.configureCardButton(R,b,r);b.click()}")
 page.wait_for_function("document.getElementById('jcEvent').open && document.getElementById('jc1916EventCard')")
 assert page.get_by_role('button',name='↻ Sincronizar card para revisão').is_visible()
 print('PASS: feed preferences, recent company/brand filters, readable info + link, empty card opens and admin sync visible');b.close()
