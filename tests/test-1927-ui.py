from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]/'assets/push2fast'
token='a'*43
fixture='''<button id="jc1916CreateShow">Criar sala</button><div id="stAdminTools"></div><script type="module">
import {installShare,makeLink,incomingLink} from './share.js';
import {roomCode} from './dailymotion.js';
const el=(t,c='',s)=>{let x=document.createElement(t);x.className=c;if(s!==undefined)x.textContent=s;return x};
const calls=[], R={el,$:id=>document.getElementById(id),jcButton:(t,f,c='act')=>{let x=el('button',c,t);x.onclick=f;return x},jcDialog:(id,title)=>{let d=document.getElementById(id);if(!d){d=el('dialog');d.id=id;document.body.append(d)}if(!d.open)d.showModal();return d},jcSelect:(p,label,opts,v)=>{let s=el('select');s.setAttribute('aria-label',label);opts.forEach(([x,y])=>s.add(new Option(y,x)));s.value=v;p.append(s);return s},jojoMember:null,jojoMemberSession:null,jojoIsAdmin:()=>R.admin===true,watchId:r=>r.id,state:{current:{title:'SmackDown',id:'wwe|example'},rows:[]},codes:['wwe'],stNavigate:()=>{},pick:async()=>{R.state.rows=[R.state.current]},open:r=>window.opened=r.id,jcCall:async(a,p)=>{calls.push([a,p]);if(a==='share_create')return {token:'a'.repeat(43),expires:1800000000};if(a==='share_resolve')return {event_id:'wwe|example'};if(a==='critic_room_lookup')return {match:{id:'match'},url:'http://127.0.0.1:18727/v',scope:'show'};if(a==='share_list')return {rows:[],server_now:1800000000}}};
window.R=R;window.calls=calls;window.S=installShare(R,async(m,t)=>{window.joined=t});window.makeLink=makeLink;window.incomingLink=incomingLink;window.roomCode=roomCode;window.ready=true;</script>'''
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=b.new_page();p.set_default_timeout(6000)
 p.set_content('<button id="jc1916CreateShow">Criar sala</button><div id="stAdminTools"></div>')
 p.evaluate("history.replaceState(null,'','#jojoShare="+token+"')")
 src='\n'.join((base/name).read_text().replace('export ','') for name in ('share.js','dailymotion.js'))
 js=fixture.split('<script type="module">',1)[1].split('</script>')[0]
 js='\n'.join(x for x in js.splitlines() if not x.startswith('import '))
 p.evaluate('(()=>{'+src+'\n'+js+'})()');p.wait_for_function('window.ready===true')
 p.evaluate('S.openIncoming()');assert p.evaluate('calls.length')==0
 p.evaluate("R.jojoMember={id:'b'};R.jojoMemberSession={token:'session'};S.openIncoming()")
 p.wait_for_function("window.opened==='wwe|example'");assert p.evaluate('calls[0][0]')=='share_resolve';assert p.evaluate('calls[0][1].invite_token')==token;assert p.evaluate('calls[0][1].token===undefined');assert p.evaluate('location.hash')==''
 p.get_by_role('button',name='Compartilhar',exact=False).first.click();p.wait_for_selector('#jc1927Link[open]');assert p.locator('#jc1927Options').count()==0
 assert p.evaluate('calls.at(-1)[1].hours===undefined');assert token in p.get_by_label('Link de compartilhamento').input_value();p.evaluate("document.querySelector('#jc1927Link').close();R.admin=true")
 p.locator('#jc1927Share').click();p.get_by_label('Validade').select_option('6');p.get_by_label('Contas destinatárias').select_option('3');p.get_by_text('Gerar link de convite').click();p.wait_for_function('calls.at(-1)[1].hours===6 && calls.at(-1)[1].max_members===3');p.wait_for_selector('#jc1927Link[open]');p.evaluate("document.querySelector('#jc1927Link').close()")
 p.get_by_text('Central de compartilhamentos').click();p.get_by_text('Nenhum compartilhamento neste filtro.').wait_for();p.evaluate("document.querySelector('#jc1927Admin').close();history.replaceState(null,'','#jojoRoom=0123456789abcdef');S.openIncoming()")
 p.wait_for_function("window.joined==='0123456789abcdef'");assert p.evaluate("roomCode(makeLink('room','0123456789abcdef'))")=='0123456789abcdef';assert p.evaluate("roomCode('about:blank?jojoRoom=0123456789abcdef')")=='0123456789abcdef';assert p.evaluate("roomCode('http://127.0.0.1:18728/app/#jojoRoom=0123456789abcdef')")==''
 b.close();print('PASS: login gate, event resolve, member one-click, admin options/list, direct room link and old code compatibility')
