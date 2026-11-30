"""Exercise real RC11 link-health rendering with 91 synthetic automatic issues and one manual report. No network."""
from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]/'assets/push2fast/admin-panels.js'
s=p.read_text();s=s[s.index('function initLinkHealth(){'):s.index('\nfunction ',s.index('function initLinkHealth(){')+5)]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000);page.on('dialog',lambda d:d.accept())
    page.set_content('''<details id="linkHealthPanel" open><summary>Saúde</summary><button id="linkHealthRun"></button><button id="linkHealthRefresh"></button><div id="linkHealthInfo"></div><div id="linkHealthStats"></div><div id="linkHealthIssues"></div></details><dialog id="linkHealthDialog"><form id="linkHealthForm"><input id="linkHealthKey"><div id="linkHealthFeedback"></div><button id="linkHealthSend"></button><button id="linkHealthCancel" type="button"></button></form></dialog>''')
    page.evaluate('''()=>{window.__jojoRuntime={$:id=>document.getElementById(id),el:(t,c='',x='')=>{let n=document.createElement(t);n.className=c;n.textContent=x;return n},txt:(e,t)=>e.textContent=t,pfMonitorConfig:async()=>({apiBase:'https://fixture.invalid'}),pfAdminVisible:()=>true,jojoPromptMaster:()=> 'fixture'};let resolved={};window.fetch=async(u,o)=>{let data={};if(u.includes('broken_sources'))data={sources:{'okru:999':{verifyManually:true}}};else if(u.includes('/resolve')){let d=JSON.parse(o.body);if(d.action==='resolve')resolved[d.sourceKey]=true;else delete resolved[d.sourceKey];}else data={canRequest:true,totalSources:100,counts:{incerto:91},issueCount:91,manualResolutions:resolved,issues:Array.from({length:91},(_,i)=>({sourceKey:'fixture:'+i,event:{title:'Evento '+i},state:'incerto',url:'https://fixture.invalid/'+i}))};return new Response(JSON.stringify(data))};}''')
    page.add_script_tag(content=s+'\ninitLinkHealth();');page.get_by_role('tab',name='🚨 Relatos (1)').wait_for();rows=page.locator('.jojoStatusPane .linkHealthIssue');assert rows.count()==15
    assert 'Evento 0' in rows.first.inner_text();page.get_by_role('button',name='Próxima ›').click();assert 'Evento 15' in rows.first.inner_text()
    for _ in range(5):page.get_by_role('button',name='Próxima ›').click()
    assert rows.count()==2 and page.get_by_role('button',name='Próxima ›').is_disabled()
    page.get_by_role('button',name='1Relatos manuais em aberto').click();assert rows.count()==1 and 'okru:999' in rows.first.inner_text()
    page.get_by_role('button',name='✅ Marcar arrumado').click();page.get_by_role('tab',name='🚨 Relatos (0)').wait_for();assert rows.count()==0
    page.get_by_role('tab',name='✅ Concluídos (1)').click();assert rows.count()==1;page.get_by_role('button',name='↩ Reabrir alerta').click();page.get_by_role('tab',name='🚨 Relatos (1)').wait_for();page.get_by_role('tab',name='🚨 Relatos (1)').click();assert rows.count()==1
    b.close();print('PASS: 15 por página, 92 registros, última página, contador clicável, resolução e reabertura')
