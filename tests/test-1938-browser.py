"""Chromium fixture using the actual index DOM and new navigation, with mocked legacy and Oracle actions."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
root=Path(__file__).resolve().parents[1]
soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
for e in soup.select('script,link,iframe,img'):e.decompose()
# stInit installs the Garimpo and legacy action tabs before navigation opens.
source=(root/'assets/push2fast/admin1937.js').read_text().replace('export function ','function ')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1600,'height':900});page.set_default_timeout(5000);page.route('**/*',lambda r:r.abort());page.set_content(str(soup));page.add_style_tag(content=(root/'assets/push2fast/css/admin1938.css').read_text());page.add_style_tag(content='[hidden]{display:none!important}');page.on('dialog',lambda d:d.accept())
 page.evaluate('''()=>{'''+source+'''
 const $=id=>document.getElementById(id);window.calls=[];let admin=true;document.body.classList.remove('jojo-member-not-admin');document.querySelectorAll('#gate,#jojoPrefs').forEach(x=>x.hidden=true);$('jojoLibraryPanel').hidden=false;
 let panel=$('reviewPanel');const tab=document.createElement('nav');tab.id='jg1922Tabs';for(const t of ['Recentes','Garimpados','Garimpo','Lixeira','Notas']){let b=document.createElement('button');b.textContent=t;b.onclick=()=>{panel.dataset.fixture=t;if(t==='Notas'){let d=$('jl1929Notes');if(!d){d=document.createElement('dialog');d.id='jl1929Notes';d.textContent='Notas';document.body.append(d)}R.admin1938OpenNotes(d)}};tab.append(b)}panel.append(tab);const panes=document.createElement('nav');panes.className='am191-tabs';for(const t of ['candidates','manual','sources','audit','covers','tools']){let b=document.createElement('button');b.dataset.key=t;b.textContent=t;b.onclick=()=>panel.dataset.am191Active=t;panes.append(b)}panel.append(panes);
 const R={$: $,jojoIsAdmin:()=>admin,loadTrustedSites:()=>{},stView:'admin',stNavigate:()=>{},pfAdminInit:async()=>{},jl17OpenAdmin:()=>$('jl17AdminDialog').showModal(),jcDialog:()=>document.body,codes:['stardom'],names:{stardom:'STARDOM'},jcCall:async(a,p)=>{calls.push({a,p});if(a==='snapshot1937_status')return {ready:true,asOf:1780000000,cutoff:'2026-11-29',rows:[{company:'stardom',full:3,total:10,onlyMatches:2,noVideo:5}]};if(a==='snapshot1937_events')return {total:1,rows:[{id:'stardom|x',company:'stardom',date:'2024-01-20',title:'Award 2023',show:'PPV',onlyMatches:true}]};if(a==='shadow1937_status')return {profiles:[],rules:[],decisions:[]};if(a==='critic_partial_garimpo_add')return {id:1};return {rows:[]}}};window.R=R;$('jojoMembersOpen').onclick=()=>$('jojoMembers').showModal();$('ppvAuditOpen').onclick=()=>$('ppvAuditDialog').showModal();$('jl1917Open').onclick=()=>$('jl1917Panel').hidden=false;mountAdmin1937(R);$('stAdminPage').hidden=false;}
 ''')
 for k in ['automatch','garimpo','catalogue','audits','covers','metadata','sources','people','diagnostics','live']:
  page.locator('.ja38-nav button[data-area='+k+']').click();page.wait_for_timeout(100);assert page.locator('.ja38-section[data-area='+k+']').is_visible(),k
  text=page.locator('.ja38-section[data-area='+k+']').inner_text();assert 'Não foi possível abrir:' not in text,(k,text)
  assert not page.evaluate("!!document.querySelector('#reviewPanel:modal')"),k
  print('PASS',k)
 page.locator('.ja38-nav button[data-area=catalogue]').click();page.get_by_role('button',name='Ver pendências',exact=True).click();page.get_by_text('2024-01-20 · Award 2023 · somente lutas').wait_for();page.get_by_role('button',name='Adicionar esta página ao Garimpo').click();page.get_by_text('Tarefa #1 adicionada à fila. O estado de pausa foi preservado.').wait_for();assert page.evaluate("calls.some(x=>x.a==='critic_partial_garimpo_add'&&x.p.targets[0].id==='stardom|x')")
 page.locator('.ja38-nav button[data-area=sources]').click();page.get_by_role('button',name='YouTube',exact=True).click();page.get_by_text('0 perfis · 0 regras ativas · últimas 0 simulações').wait_for();page.locator('.ja38-nav button[data-area=metadata]').click();page.get_by_role('button',name='Consultar alterações').click();page.get_by_text('Nenhuma alteração importada desde a instalação.').wait_for();b.close();print('PASS: navegação, snapshot, fila, fontes e notas (fixture)')
