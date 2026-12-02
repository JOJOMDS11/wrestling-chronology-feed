from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re
root=Path(__file__).resolve().parents[1]
js=root/'assets/push2fast'
def strip(name):
 s=(js/name).read_text();return re.sub(r'^import .*?;\s*$', '',s,flags=re.M).replace('export async function ','async function ').replace('export function ','function ').replace('export const ','const ')
# Browser fixture uses production editor + identity/DM utilities, simulated Oracle/metadata responses.
identity='(()=>{'+strip('identity1940.js')+'\nreturn {eventName,stage,numericDates,eventCompanies,suggestEventKind}})()'
smart='(()=>{'+strip('smart-match34.js')+'\nreturn {candidateHints,resolveCandidates}})()'
dm='(()=>{'+strip('dailymotion.js')+'\nreturn {dailymotionSpec,dmShared,dmSaveShared,dmPlayback}})()'
free='(()=>{'+strip('free-search.js')+'\nreturn {linkGroup,searchOptions}})()'
fixture='''const {eventName,stage,numericDates,eventCompanies,suggestEventKind}='''+identity+''';const {candidateHints,resolveCandidates}='''+smart+''';const {dailymotionSpec,dmShared,dmSaveShared,dmPlayback}='''+dm+''';const {linkGroup,searchOptions}='''+free+''';
const ratingsFor=async()=>[],suggestMatchRatings=async()=>[],matchLabel=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase(),refreshAfterPartial=async()=>{};
const catalogue='''+json.dumps(json.load(open(root/'njpw.json'))['catalogue']['episodes'])+''';window.events=catalogue;window.calls=[];const R={codes:['njpw'],names:{njpw:'NJPW'},jojoIsAdmin:()=>true,jojoMemberSession:{token:'t'},watchId:r=>(r._company||r.company||'njpw')+'|'+r.id,jl162Rows:async()=>catalogue,jojoScheduleSuppressed:()=>false,jcMeta:r=>r,jcCall:async()=>({rows:[]}),jojoAccount:async(a,p)=>{calls.push({a,p});if(a==='community_critic_dm_get')return {player:'abc123'};if(a==='community_rc5_web_card_list')return {rows:[{id:'m1',label:'Yota Tsuji vs David Finlay',local:{stars:4.75,source:'https://example.org/won',cage:8.5,cageSource:'https://www.cagematch.net/?id=111&nr=123'}}]};if(a==='community_critic_partial_save')return {id:'ok'};return {rows:[]}}};window.R=R;window.fetch=async()=>({ok:true,json:async()=>({thumbnail_url:'https://s2.dmcdn.net/example.jpg'})});'''
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page();page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<html><body></body></html>')
 page.evaluate('async()=>{'+fixture+'\n'+strip('partial-matches.js')+'''\nwindow.mod={openPartialEditor};window.smart={resolveCandidates};await openPartialEditor(R,{title:'Yota Tsuji vs David Finlay (NJPW Wrestle Kingdom 19 In Tokyo Dome)',url:'https://www.dailymotion.com/video/xbm66ey'});}''')
 assert page.get_by_label('Data do evento',exact=True).input_value()=='2025-01-04'
 assert page.get_by_label('Nome da luta',exact=True).input_value()=='Yota Tsuji vs David Finlay'
 assert page.get_by_label('Evento exato',exact=True).input_value().startswith('njpw|')
 assert page.get_by_label('WON (estrelas na escala original)',exact=True).input_value()=='4.75'
 assert page.get_by_label('Nota CAGEMATCH (0–10, opcional)',exact=True).input_value()=='8.5'
 page.wait_for_function("document.querySelector('[aria-label=\"Capa da luta (URL HTTPS)\"]').value==='https://s2.dmcdn.net/example.jpg'")
 assert not page.get_by_label('Tenho autorização para usar a capa',exact=True).is_checked()
 assert page.get_by_role('link',name='Google Imagens · luta ↗').count()==1
 page.get_by_label('Tenho autorização para usar a capa',exact=True).check();page.get_by_label('Confirmei que é a luta individual do evento correto e tenho autorização para compartilhar a fonte').check()
 page.get_by_role('button',name='Confirmar e salvar luta').click();page.wait_for_function("calls.some(x=>x.a==='community_critic_partial_save')")
 saved=page.evaluate("calls.find(x=>x.a==='community_critic_partial_save').p");assert saved['label']=='Yota Tsuji vs David Finlay' and saved['externalStars']==4.75 and saved['photoAuthorized']
 assert page.evaluate("smart.resolveCandidates({title:'NJPW Wrestle Kingdom XIV In Tokyo Dome',company:'njpw'},events.map(x=>({...x,_company:'njpw'}))).length")==2
 page.evaluate("async()=>{await mod.openPartialEditor(R,{title:'A vs B (NJPW Wrestle Kingdom XIV In Tokyo Dome)',url:'https://www.dailymotion.com/video/x1'})}")
 assert page.get_by_label('Data do evento',exact=True).input_value()==''
 assert page.get_by_role('button',name='Wrestle Kingdom 14 — Night 1 · 2020-01-04 · njpw').count()==1
 assert page.get_by_role('button',name='Wrestle Kingdom 14 — Night 2 · 2020-01-05 · njpw').count()==1
 assert not errors,errors
 print('PASS: catálogo real WK19, data, participantes, notas locais simuladas, miniatura simulada, confirmação, payload, noite ambígua sem escolha automática.')
 b.close()
