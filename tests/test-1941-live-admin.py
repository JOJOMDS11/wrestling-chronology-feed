"""Offline browser fixture for the actual Stitch-derived transmission view and existing editor DOM."""
from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
for e in soup.select('script,link,iframe,img'): e.decompose()
source=(root/'assets/push2fast/live-admin1941.js').read_text().replace('export function ','function ')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1600,'height':900});page.set_default_timeout(5000);page.route('**/*',lambda r:r.abort());page.set_content(str(soup));
 for f in ['interface.css','admin1938.css','live-admin1941.css']:
  page.add_style_tag(content=(root/'assets/push2fast/css'/f).read_text())
 page.add_style_tag(content='[hidden]{display:none!important}');page.on('dialog',lambda d:d.accept())
 page.evaluate('''()=>{'''+source+'''
 const $=id=>document.getElementById(id), el=(tag,cls='',text='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x};window.calls=[];
 document.body.classList.remove('jojo-member-not-admin'); for(const e of document.querySelectorAll('#gate,#jojoPrefs'))e.hidden=true; $('jojoLibraryPanel').hidden=false;const root=$('stAdminPage');root.hidden=false;root.dataset.v1938='1';root.querySelector('.st-admin-main').replaceChildren();const sec=el('section','ja38-section');sec.dataset.area='live';root.querySelector('.st-admin-main').append(sec);const dialog=$('jl17AdminDialog');sec.append(dialog);dialog.classList.add('ja38-inline');dialog.show();$('jlAdmin').hidden=false;
 const now=Date.parse('2026-11-29T22:00:00Z')/1000;const a={id:'1',title:'WWE RAW',start:now-3600,end:now+3600,automatic:true,company:'wwe'},c={id:'2',title:'AEW Dynamite',start:now+86400,end:now+90000,automatic:true,company:'aew'},e={id:'3',title:'NJPW G1 Climax',start:now-86400,end:now-80000,company:'njpw'},off={id:'4',title:'STARDOM Final',date:'2026-12-02',company:'stardom',off:true};
 const data={serverTime:now,active:true,current:[a],windows:[a,c,e],sources:[{id:'x',label:'Autorizado',url:'https://example.org/video.mp4',player:'mp4',event:'1'}]};
 const R={$: $,jojoIsAdmin:()=>true,jojoLiveDate:(n,dt=new Date(now*1000))=>new Date(dt.getTime()+n*86400000).toISOString().slice(0,10),jojoLiveDateTime:n=>new Date(n*1000).toISOString(),jl13Company:x=>x.company,jl171Sources:(x,d)=>d.sources.filter(s=>s.event===x.id),jlPlayerURL:s=>s,jl171Editing:null,jl171Open:x=>{calls.push(['edit',x.id]);R.jl171Editing=x;$('jl171Editor').hidden=false;$('jl171Title').textContent=x.title},jojoLiveAct:(...args)=>calls.push(args),jojoLiveFetch:()=>calls.push(['refresh']),jl17AdminTabs:t=>{for(const id of ['jlWindow','jl171Editor'])$(id).hidden=true;$('jlSource').hidden=t!=='sources';$('jl17Log').hidden=t!=='logs';view.setTab(t);calls.push(['tab',t])}};
 const view=createLiveAdmin1941(R,{off:x=>!!x.off,key:(t,d)=>d+'|'+t,agenda:()=>[off],preview:s=>calls.push(['preview',s.id]),broadcast:x=>{const b=el('button','',x.off?'Voltar à programação':'Não transmitir');b.onclick=()=>calls.push(['broadcast',x.id]);return b}});window.view=view;window.R=R;window.data=data;view.setTab('windows');view.render(data);
 }''')
 table=page.locator('.la41-table');assert table.locator('tbody tr').count()==4
 assert page.get_by_text('1 evento(s) em horário de transmissão',exact=False).is_visible()
 page.get_by_role('button',name='Agendadas',exact=True).click();assert table.locator('tbody tr').count()==1
 assert table.get_by_text('AEW Dynamite').is_visible()
 page.get_by_role('button',name='Todas',exact=True).click();page.locator('.la41-filter select').first.select_option('WWE');assert table.locator('tbody tr').count()==1
 table.get_by_role('button',name='▶ Testar',exact=True).click();assert page.evaluate("calls.some(x=>x[0]==='preview'&&x[1]==='x')")
 table.get_by_role('button',name='↗ Links',exact=True).click();assert page.locator('#jl171Editor').is_visible();assert page.evaluate("calls.some(x=>x[0]==='edit'&&x[1]==='1')")
 page.get_by_role('button',name='Recarregar agenda',exact=False).click();assert page.evaluate("calls.some(x=>x[0]==='refresh')")
 page.get_by_role('button',name='Agendar nova transmissão',exact=False).click();assert page.locator('#jlWindow').is_visible()
 page.get_by_role('button',name='Cancelar',exact=True).last.click();assert not page.locator('#jlWindow').is_visible()
 page.get_by_role('button',name='Testar players',exact=False).click();assert page.locator('#jlSource').is_visible();assert not table.is_visible()
 page.evaluate("R.jl17AdminTabs('windows');view.render(data)");assert table.is_visible()
 for width in (1600,1280,390):
  page.set_viewport_size({'width':width,'height':900}); assert page.locator('.la41-grid').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2'),width
 print('PASS: agenda, filters, preview, editor, reload, scheduling, source tab and 3 viewport widths (mocked backend)')
 b.close()
