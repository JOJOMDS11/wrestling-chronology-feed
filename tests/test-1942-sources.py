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
files['wwe.json']=json.dumps({'catalogue':{'episodes':[{'id':'fixture-event','title':'Fixture RAW','date':'2026-11-23','show':'RAW','company':'wwe','year':2026,'sources':[]}]}})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':900});page.set_default_timeout(5000)
 page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True));page.on('dialog',lambda d:d.accept());page.route('**/*',lambda r:r.abort());page.set_content(str(soup));page.add_style_tag(content=(root/'assets/push2fast/css/admin1938.css').read_text());page.add_style_tag(content=(root/'assets/push2fast/css/sources1942.css').read_text());page.add_style_tag(content='[hidden]{display:none!important}')
 page.evaluate('''({mods,files,mode})=>{
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()}};
 Object.defineProperty(window,'localStorage',{value:storage()});Object.defineProperty(window,'sessionStorage',{value:storage()});
 const token='jm1_'+'A'.repeat(43);if(mode!=='login')window.localStorage.setItem('jojo_member_session_v2',JSON.stringify({token,expiresAt:Date.now()+86400000}));window.localStorage.setItem('jojo_person_test_jojo_viewer_prefs_v1',JSON.stringify({saved:true}));
 window.apiCalls=[];window.fetch=async (url,opt)=>{let u=String(url),d={};try{d=JSON.parse(opt?.body||'{}')}catch{};let a=d.action;let out={};if(u.includes('/api/')){apiCalls.push(a||u);if(a==='me'||a==='login'){if(mode==='denied')return new Response(JSON.stringify({message:'Sessão inválida ou expirada'}),{status:403});out={member:{id:'test',name:'Fixture',role:mode==='member'?'member':'owner',active:true},token,expiresAt:Date.now()+86400000};}else if(u.includes('/api/jojo-monitor/report'))out={checkedAt:'2026-11-29T21:00:00Z',profiles:[{id:'okru-910420669433',state:'lista_lida',found:70}]};else if(a==='community_event')out={id:d.id,title:'Fixture RAW',date:'2026-11-23',company:'wwe',rating:{count:0},matches:[],reviews:[]};else if(a==='live_state')out={serverTime:Math.floor(Date.now()/1000),active:false,mode:'auto',windows:[],sources:[],current:[],categories:[]};else out={rows:[],events:[],members:[],candidates:[],items:[],ok:true};}else{let key=u.replace(/^\.\//,'').split('?')[0];if(files[key])return new Response(files[key],{status:200});out={};}return new Response(JSON.stringify(out),{status:200,headers:{'Content-Type':'application/json'}})};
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
 page.locator('.ja38-nav button[data-area=sources]').click(force=True);page.wait_for_timeout(1200)
 assert page.locator('.jf42-table tbody tr').count()>0
 assert page.locator('.jf42-table').get_by_text('70',exact=True).count()==1
 page.get_by_role('button',name='+ Cadastrar nova fonte/perfil',exact=True).click(force=True);assert page.locator('.jf42-add').evaluate('(el)=>el.open')
 page.locator('.ja38-nav button[data-area=cards]').click(force=True);page.wait_for_timeout(200);page.locator('.jf42-cardbox select').select_option('wwe');page.locator('.jf42-cardbox input[type=search]').fill('Fixture RAW');page.locator('.jf42-cardbox button').first.click(force=True);page.wait_for_timeout(700)
 assert page.locator('.jf42-event').count()==1, page.locator('.jf42-cardbox').inner_text()
 page.locator('.jf42-event').get_by_role('button',name='Ver card',exact=True).click(force=True);page.wait_for_timeout(400)
 assert page.locator('#jcEvent').evaluate('(el)=>el.open')
 assert page.evaluate("apiCalls.includes('community_event')")
 page.locator('#jcEvent').evaluate('(el)=>el.close()')
 page.locator('.jf42-event').get_by_role('button',name='Sincronizar card').click(force=True);page.wait_for_timeout(500)
 assert page.evaluate("apiCalls.includes('community_cards_queue')"),page.evaluate('apiCalls')
 print('PASS: source table, real count from mock report, add form, event search, card queue',flush=True);b.close()
