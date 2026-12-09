import {applyRatingAccount} from './ratings-preference-rc9.js?v=20116';
// JOJO PUSH 2 FAST — account
// Shared state is passed explicitly through the runtime; no globals or eval.
export function create_account(__jojoRuntime){
async function jojoGetChatApi(){if(__jojoRuntime.jojoChatApi)return __jojoRuntime.jojoChatApi;var cfg=await (0,__jojoRuntime.pfMonitorConfig)();var u=new URL(cfg.apiBase);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Configuração Oracle inválida');__jojoRuntime.jojoChatApi=u.origin+'/api/jojo-monitor/live/chat';return __jojoRuntime.jojoChatApi}

function jojoPrivateKey(key){return __jojoRuntime.jojoMember?'jojo_person_'+__jojoRuntime.jojoMember.id+'_'+key:key}

function jojoIsAdmin(){return !!(__jojoRuntime.jojoMember&&['owner','admin'].includes(__jojoRuntime.jojoMember.role))}

async function jojoAccount(action,extra){if(['cover_search','community_rc5_web_notes','community_rc5_web_card_one','community_rc5_web_show_notes','community_rc5_web_event_context','community_rc9_ratings_start'].includes(action)||(action==='community_rc5_lookup'&&!(extra?.kind==='card'&&/^https:\/\/en\.wikipedia\.org\/wiki\//.test(extra.reference||''))))throw Error('Pesquisa paga desativada. Use os links gratuitos ou Operação Cards.');var api=await (0,__jojoRuntime.jojoGetChatApi)();__jojoRuntime.jojoAccountBase=new URL(api).origin;// Historical Ratings scans and direct publication are synchronous and need a longer budget than normal account calls.
var longRatings=['community_mega21_ratings_preview','community_mega21_ratings_approve','community_mega21_ratings_publish_approved','community_rc9_ratings_rows'].includes(action);var eventDetails=action==='community_event';var timeout=(action==='community_mega21_ratings_wrestlefile_scan'||action==='community_mega21_ratings_cagematch_stats_scan')?300000:longRatings?180000:eventDetails?60000:['community_rc5_web_notes','community_rc5_web_card_one','community_rc5_web_show_notes'].includes(action)?30000:12000;var controller=new AbortController(),timedOut=false,timer=setTimeout(()=>{timedOut=true;controller.abort()},timeout);try{var r=await (0,__jojoRuntime.jojoNativeFetch)(api,{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({action:action,token:__jojoRuntime.jojoMemberSession&&__jojoRuntime.jojoMemberSession.token},extra||{})),signal:controller.signal});var d=await r.json();if(!r.ok){var err=Error(d.message||'API indisponível');err.status=r.status;throw err}return d}catch(error){if(timedOut)throw Error('Tempo limite de '+Math.round(timeout/1000)+'s na consulta '+action+' à Oracle. Tente novamente; nenhuma nota foi aprovada.');throw error}finally{clearTimeout(timer)}}

function jojoSetMember(d){if(d.token){try{var channel=new BroadcastChannel('jojo-member-session-v2');channel.postMessage({type:'session-updated',memberId:String(d.member?.id??'')});channel.close()}catch(e){}}if(__jojoRuntime.jojoMember&&__jojoRuntime.jojoMember.id!==d.member?.id){__jojoRuntime.jl179AuditSession=null;__jojoRuntime.jl179AuditGroups=[];(0,__jojoRuntime.$)('jl179AuditRows').replaceChildren();(0,__jojoRuntime.$)('jl179AuditMore').hidden=true;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jl179AuditStatus'),'Execute uma nova auditoria.');}var wasAdmin=(0,__jojoRuntime.jojoIsAdmin)();__jojoRuntime.jojoMember=d.member;applyRatingAccount(d.member?.id,d.hideRatings,(...args)=>__jojoRuntime.jojoAccount(...args));if(wasAdmin&&!(0,__jojoRuntime.jojoIsAdmin)()){document.querySelectorAll('dialog[open]').forEach(x=>x.close());}__jojoRuntime.jojoMemberSession={token:d.token||__jojoRuntime.jojoMemberSession.token,expiresAt:d.expiresAt||__jojoRuntime.jojoMemberSession.expiresAt};try{sessionStorage.setItem(__jojoRuntime.jojoSessionKey,JSON.stringify(__jojoRuntime.jojoMemberSession));localStorage.setItem(__jojoRuntime.jojoSessionKey,JSON.stringify(__jojoRuntime.jojoMemberSession));sessionStorage.setItem('wc_access_v2','ok');localStorage.removeItem('jojo_access_until_v1')}catch(e){}__jojoRuntime.jojoChatToken=__jojoRuntime.jojoMemberSession.token;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoAccountOpen'),__jojoRuntime.jojoMember.name);if(__jojoRuntime.jojoMember.avatar)(0,__jojoRuntime.$)('jojoAccountOpen').prepend((0,__jojoRuntime.jojoAvatarImage)(__jojoRuntime.jojoMember.avatar,'j20-nav-avatar'));(0,__jojoRuntime.$)('jojoMembersOpen').hidden=!(0,__jojoRuntime.jojoIsAdmin)();document.body.classList.toggle('jojo-member-not-admin',!(0,__jojoRuntime.jojoIsAdmin)());(0,__jojoRuntime.jojoRefreshMasterSessionUI)();(0,__jojoRuntime.jojoLoadReferralInfo)().catch(()=>{});if(!(0,__jojoRuntime.jojoIsAdmin)()&&__jojoRuntime.stView==='admin')(0,__jojoRuntime.stNavigate)('home');}

function jojoPublishFavoriteCompanies(){
 var member=__jojoRuntime.jojoMember||{},codes=Array.isArray(__jojoRuntime.jojoPrefs?.companies)?__jojoRuntime.jojoPrefs.companies.slice():[];
 var shows=Array.isArray(__jojoRuntime.jojoPrefs?.shows)?__jojoRuntime.jojoPrefs.shows.slice():[];
 var detail={memberId:String(member.id??''),codes,labels:codes.map(code=>__jojoRuntime.names[code]||code),shows};
 try{window.__jojoFavoriteCompanies=detail;window.dispatchEvent(new CustomEvent('jojo:favorite-companies',{detail}));}catch(e){}
 if(__jojoRuntime.jojoMemberSession?.token&&__jojoRuntime.jojoMember&&__jojoRuntime.jojoPrefsHydrated===true){
  var fingerprint=JSON.stringify({id:detail.memberId,codes:codes.slice().sort(),shows:shows.slice().sort()});
  if(__jojoRuntime.jojoPrefsSyncFingerprint!==fingerprint){
   __jojoRuntime.jojoPrefsSyncFingerprint=fingerprint;
   (0,__jojoRuntime.jojoAccount)('member_preferences_save',{companies:codes,shows:shows}).catch(()=>{__jojoRuntime.jojoPrefsSyncFingerprint='';});
  }
 }
}
window.__jojoPublishFavoriteCompanies=jojoPublishFavoriteCompanies;
function jojoLoadMemberPrefs(){__jojoRuntime.jojoPrefsHydrated=false;var legacy=__jojoRuntime.jojoMember.role==='owner';function migrate(key){try{var target=(0,__jojoRuntime.jojoPrivateKey)(key);if(legacy&&localStorage.getItem(target)===null&&localStorage.getItem(key)!==null)localStorage.setItem(target,localStorage.getItem(key))}catch(e){}}['wc_company','wc_last','wc_autoplay','jojo_continue_v1','jojo_viewer_prefs_v1'].forEach(migrate);__jojoRuntime.jojoPrefs={companies:[],shows:[],priority:true,recent:true,saved:false};try{var p=JSON.parse(localStorage.getItem((0,__jojoRuntime.jojoPrivateKey)('jojo_viewer_prefs_v1'))||'null');if(p)__jojoRuntime.jojoPrefs={companies:(Array.isArray(p.companies)?p.companies:[]).filter(x=>__jojoRuntime.codes.includes(x)),shows:(Array.isArray(p.shows)?p.shows:[]).filter(x=>__jojoRuntime.jojoShows.includes(x)),priority:p.priority!==false,recent:p.recent!==false,saved:p.saved===true}}catch(e){}jojoPublishFavoriteCompanies();}
async function jojoSyncMemberPrefsFromOracle(){
 if(!__jojoRuntime.jojoMemberSession?.token)return;
 try{
  var saved=await (0,__jojoRuntime.jojoAccount)('member_preferences_get');
  if(saved.saved===true){
   var old=__jojoRuntime.jojoPrefs||{};
   __jojoRuntime.jojoPrefs={companies:(saved.companies||[]).filter(x=>__jojoRuntime.codes.includes(x)),shows:(saved.shows||[]).filter(x=>__jojoRuntime.jojoShows.includes(x)),priority:old.priority!==false,recent:old.recent!==false,saved:true};
   try{localStorage.setItem((0,__jojoRuntime.jojoPrivateKey)('jojo_viewer_prefs_v1'),JSON.stringify(__jojoRuntime.jojoPrefs))}catch(e){}
   __jojoRuntime.jojoPrefsSyncFingerprint='';
  }
  __jojoRuntime.jojoPrefsHydrated=true;
  jojoPublishFavoriteCompanies();
 }catch(e){__jojoRuntime.jojoPrefsHydrated=true;jojoPublishFavoriteCompanies()}
}

function jojoLocalLogout(){clearInterval(__jojoRuntime.jojoAccountTimer);clearInterval(__jojoRuntime.jojoInboxTimer);try{sessionStorage.removeItem(__jojoRuntime.jojoSessionKey);localStorage.removeItem(__jojoRuntime.jojoSessionKey);sessionStorage.removeItem('wc_access_v2');sessionStorage.removeItem(__jojoRuntime.JOJO_ADMIN_SESSION_KEY)}catch(e){}location.reload()}

async function jojoCheckMember(){if(!__jojoRuntime.jojoMemberSession)return;try{var d=await (0,__jojoRuntime.jojoAccount)('me');(0,__jojoRuntime.jojoSetMember)(d)}catch(e){if(e.status===403||Date.now()>=__jojoRuntime.jojoMemberSession.expiresAt)(0,__jojoRuntime.jojoLocalLogout)();else (0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoAccountOpen'),'⚠ Conexão com Oracle')} }

async function jojoStartAccount(d){(0,__jojoRuntime.jojoSetMember)(d);(0,__jojoRuntime.jojoLoadMemberPrefs)();jojoSyncMemberPrefsFromOracle().catch(()=>{});(0,__jojoRuntime.start)();clearInterval(__jojoRuntime.jojoAccountTimer);__jojoRuntime.jojoAccountTimer=setInterval(()=>{if(!document.hidden){(0,__jojoRuntime.jojoCheckMember)();jojoInboxRefreshBadge().catch(()=>{})}},15000);jojoInboxRefreshBadge().catch(()=>{});if(typeof __jojoRuntime.jojoCompleteWatchLogin==='function'){try{await __jojoRuntime.jojoCompleteWatchLogin()}catch(error){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('gateError'),error.message||'Não foi possível abrir o JOJO WATCH.')}}}

async function jojoLogout(){if((0,__jojoRuntime.$)('shade').classList.contains('show'))(0,__jojoRuntime.close)();try{await (0,__jojoRuntime.jojoAccount)('logout')}catch(e){}(0,__jojoRuntime.jojoLocalLogout)()}

function jojoAvatarImage(value,cls){var img=(0,__jojoRuntime.el)('img',cls||'');img.alt='';img.referrerPolicy='no-referrer';img.loading='lazy';img.onerror=()=>{img.hidden=true};img.src=value;return img}

function jojoChatText(value){var p=(0,__jojoRuntime.el)('p'),text=String(value||''),re=/https?:\/\/[^\s<>"']+/gi,last=0,m;while((m=re.exec(text))!==null){p.append(document.createTextNode(text.slice(last,m.index)));var url=m[0];try{var u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();var a=(0,__jojoRuntime.el)('a','',url);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';p.append(a)}catch(e){p.append(document.createTextNode(url))}last=m.index+url.length}p.append(document.createTextNode(text.slice(last)));return p}

function jojoPreviewAvatar(){var img=(0,__jojoRuntime.$)('jojoAvatarPreview');img.hidden=!__jojoRuntime.jojoAvatarDraft;img.referrerPolicy='no-referrer';img.onerror=()=>{img.hidden=true;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),'Não foi possível mostrar a foto. Confira o link ou envie um arquivo.')};if(__jojoRuntime.jojoAvatarDraft.startsWith('https://')||__jojoRuntime.jojoAvatarDraft.startsWith('data:image/jpeg;base64,'))img.src=__jojoRuntime.jojoAvatarDraft;else{img.hidden=true;img.removeAttribute('src');if(__jojoRuntime.jojoAvatarDraft)(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),'Use um link direto HTTPS.')}}

async function jojoLoadReferralInfo(){
var box=(0,__jojoRuntime.$)('jojoReferralPanel'),note=(0,__jojoRuntime.$)('jojoReferralInfo'),code=(0,__jojoRuntime.$)('jojoReferralCode'),tab=(0,__jojoRuntime.$)('jojoInvitesTab'),topInfo=(0,__jojoRuntime.$)('jojoInvitesInfo'),topCode=(0,__jojoRuntime.$)('jojoInvitesCode'),communityBox=(0,__jojoRuntime.$)('jojoCommunityInvites'),badge=(0,__jojoRuntime.$)('jojoCommunityInviteCount'),communityCode=(0,__jojoRuntime.$)('jojoCommunityInviteCode'),communityInfo=(0,__jojoRuntime.$)('jojoCommunityInviteInfo'),history=(0,__jojoRuntime.$)('jojoCommunityInviteHistory');
var clearCommunity=()=>{if(badge){badge.hidden=true;badge.textContent='';badge.removeAttribute('aria-label')}if(communityBox)communityBox.hidden=true;if(communityCode)communityCode.value='';if(history)history.replaceChildren()};
if(!box||!__jojoRuntime.jojoMemberSession){clearCommunity();return}
if(!__jojoRuntime.jojoMember?.elite){
box.hidden=true;if(tab)tab.hidden=true;var hiddenPage=(0,__jojoRuntime.$)('jojoInvitesPage');if(hiddenPage)hiddenPage.hidden=true;clearCommunity();
if(__jojoRuntime.stView==='invites')(0,__jojoRuntime.stNavigate)('home');return
}
box.hidden=false;if(tab)tab.hidden=true;var oldPage=(0,__jojoRuntime.$)('jojoInvitesPage');if(oldPage)oldPage.hidden=true;
try{
var d=await (0,__jojoRuntime.jojoAccount)('referral_info'),ref=d.referral;
if(!ref){
code.value='';note.textContent='O administrador ainda não habilitou vagas de referência para esta conta.';
if(topInfo)topInfo.textContent=note.textContent;if(topCode)topCode.value='';clearCommunity();
if(__jojoRuntime.stView==='invites')(0,__jojoRuntime.stNavigate)('home');return
}
var remaining=Math.max(0,Number(ref.remaining)||0),used=Math.max(0,Number(ref.used)||0),total=Math.max(0,Number(ref.total)||0),hasAvailable=remaining>0;
var summary=remaining+' vaga(s) restante(s) · '+used+' utilizada(s) de '+total+'.';
var referralLabel=code?.closest('label'),topLabel=topCode?.closest('label'),communityLabel=communityCode?.closest('label');
var referralCopy=(0,__jojoRuntime.$)('jojoReferralCopy'),topCopy=(0,__jojoRuntime.$)('jojoInvitesCopy'),communityCopy=(0,__jojoRuntime.$)('jojoCommunityInviteCopy');
if(code){code.value=hasAvailable?ref.code:'';if(referralLabel)referralLabel.hidden=!hasAvailable;}
note.textContent=summary;if(topInfo)topInfo.textContent=summary;
if(topCode){topCode.value=hasAvailable?ref.code:'';if(topLabel)topLabel.hidden=!hasAvailable;}
if(communityBox)communityBox.hidden=false;
if(communityCode){communityCode.value=hasAvailable?(ref.code||''):'';if(communityLabel)communityLabel.hidden=!hasAvailable;}
if(referralCopy)referralCopy.hidden=!hasAvailable;if(topCopy)topCopy.hidden=!hasAvailable;if(communityCopy)communityCopy.hidden=!hasAvailable;
var referralActions=code?.closest('#jojoReferralPanel')?.querySelector('.jojo-referral-actions');if(referralActions)referralActions.hidden=!hasAvailable;var communityCodeWrap=communityCode?.closest('.jojo-community-invite-code');if(communityCodeWrap)communityCodeWrap.hidden=!hasAvailable;
if(communityInfo)communityInfo.textContent='Disponíveis: '+remaining+' · Utilizados: '+used+' · Total liberado: '+total+'.';
if(badge){badge.textContent=String(remaining);badge.hidden=remaining<=0;if(remaining>0)badge.setAttribute('aria-label',remaining+' vagas de convite disponíveis');else badge.removeAttribute('aria-label')}
if(history){
history.replaceChildren();
var accounts=Array.isArray(ref.createdAccounts)?ref.createdAccounts:[];
var title=document.createElement('h3');title.className='jojo-community-invite-history-title';title.textContent='Contas criadas pelo seu convite';history.append(title);
if(!accounts.length){var empty=document.createElement('p');empty.className='jojo-community-invite-empty';empty.textContent='Quando um amigo criar a conta com seu código, o registro aparecerá aqui.';history.append(empty)}
for(var account of accounts){
var row=document.createElement('div');row.className='jojo-community-invite-account';
var name=document.createElement('strong');name.textContent=String(account.name||'Membro');
var meta=document.createElement('small');var stamp=Number(account.createdAt)||0;var date=stamp?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(stamp*1000)):'Data não informada';
meta.textContent=date+' · '+(account.active?'Conta ativa':'Conta inativa');row.append(name,meta);history.append(row)
}
}
}catch(e){
clearCommunity();note.textContent='Não foi possível carregar seus convites: '+e.message;
if(topInfo)topInfo.textContent=note.textContent
}
}


function jojoBugStatusLabel(v){return ({open:'Novo',reviewing:'Em análise',resolved:'Resolvido',wont_fix:'Não reproduzido / não será corrigido'})[v]||v}
function jojoBugDate(value){var stamp=Number(value)||0;return stamp?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(stamp*1000)):'Data não informada'}
function jojoBugScreenshot(parent,url){if(!url)return;var link=(0,__jojoRuntime.el)('a','jojo-bug-screenshot','Ver captura anexada ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';parent.append(link)}
async function jojoLoadMyBugReports(){var box=(0,__jojoRuntime.$)('jojoMyBugReports');if(!box)return;box.replaceChildren((0,__jojoRuntime.el)('p','muted','Carregando relatos…'));try{var d=await (0,__jojoRuntime.jojoAccount)('community_bug_report_mine');box.replaceChildren();for(var r of d.reports||[]){var row=(0,__jojoRuntime.el)('article','jojo-bug-row');row.append((0,__jojoRuntime.el)('strong','',r.title),(0,__jojoRuntime.el)('small','',r.area+' · '+jojoBugDate(r.created_at)+' · '+jojoBugStatusLabel(r.status)));row.append((0,__jojoRuntime.el)('p','',r.details));if(r.admin_note)row.append((0,__jojoRuntime.el)('p','jojo-bug-note','Resposta da Administração: '+r.admin_note));jojoBugScreenshot(row,r.screenshot_url);box.append(row)}if(!box.childElementCount)box.append((0,__jojoRuntime.el)('p','muted','Você ainda não enviou relatos de bugs.'))}catch(e){box.replaceChildren((0,__jojoRuntime.el)('p','muted',e.message))}}
async function jojoLoadAdminBugReports(){var box=(0,__jojoRuntime.$)('jojoBugAdminRows'),status=(0,__jojoRuntime.$)('jojoBugAdminStatus');if(!box||!(0,__jojoRuntime.jojoIsAdmin)())return;box.replaceChildren((0,__jojoRuntime.el)('p','muted','Carregando relatos…'));try{var d=await (0,__jojoRuntime.jojoAccount)('community_bug_report_list');box.replaceChildren();for(let r of d.reports||[]){var card=(0,__jojoRuntime.el)('article','jojo-bug-admin-row'),head=(0,__jojoRuntime.el)('div','jojo-bug-admin-head');head.append((0,__jojoRuntime.el)('strong','',r.title),(0,__jojoRuntime.el)('small','',r.member_name+' · '+r.area+' · '+jojoBugDate(r.created_at)));card.append(head,(0,__jojoRuntime.el)('p','',r.details));jojoBugScreenshot(card,r.screenshot_url);let controls=(0,__jojoRuntime.el)('div','jojo-bug-admin-controls');let select=(0,__jojoRuntime.el)('select','jojo-bug-admin-select');let note=(0,__jojoRuntime.el)('textarea','jojo-bug-admin-note');let save=(0,__jojoRuntime.el)('button','act primary','Salvar andamento');for(var option of [['open','Novo'],['reviewing','Em análise'],['resolved','Resolvido'],['wont_fix','Não reproduzido / não será corrigido']]){var opt=(0,__jojoRuntime.el)('option','',option[1]);opt.value=option[0];select.append(opt)}select.value=r.status;note.maxLength=500;note.rows=2;note.placeholder='Resposta ou observação para o membro (opcional)';note.value=r.admin_note||'';save.type='button';save.onclick=async()=>{save.disabled=true;try{var result=await (0,__jojoRuntime.jojoAccount)('community_bug_report_update',{id:r.id,status:select.value,adminNote:note.value});(0,__jojoRuntime.txt)(status,result.message||'Relato atualizado.');await jojoLoadAdminBugReports()}catch(e){(0,__jojoRuntime.txt)(status,e.message)}finally{save.disabled=false}};controls.append(select,note,save);card.append(controls);box.append(card)}if(!box.childElementCount)box.append((0,__jojoRuntime.el)('p','muted','Nenhum relato de bug recebido.'));(0,__jojoRuntime.txt)(status,(d.reports||[]).length+' relato(s) registrado(s).')}catch(e){box.replaceChildren((0,__jojoRuntime.el)('p','muted',e.message));(0,__jojoRuntime.txt)(status,e.message)}}
function jojoInitBugReports(){
 var open=(0,__jojoRuntime.$)('jojoBugReportOpen'),dialog=(0,__jojoRuntime.$)('jojoBugReportDialog'),close=(0,__jojoRuntime.$)('jojoBugReportClose'),panel=(0,__jojoRuntime.$)('jojoBugReportPanel'),cancel=(0,__jojoRuntime.$)('jojoBugReportCancel'),form=(0,__jojoRuntime.$)('jojoBugReportForm');
 if(!open||!dialog||!panel||!form)return;
 open.onclick=()=>{
  if(!__jojoRuntime.jojoMemberSession){(0,__jojoRuntime.$)('gate').hidden=false;(0,__jojoRuntime.$)('gatePassword').focus();(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('gateError'),'Entre com sua conta JOJO para reportar um BUG.');return}
  if(!dialog.open)dialog.showModal();
  panel.hidden=false;
  var adminSection=(0,__jojoRuntime.$)('jojoBugAdminSection');
  if(adminSection)adminSection.hidden=!(0,__jojoRuntime.jojoIsAdmin)();
  jojoLoadMyBugReports();
  if((0,__jojoRuntime.jojoIsAdmin)())jojoLoadAdminBugReports();
  (0,__jojoRuntime.$)('jojoBugReportTitle').focus();
 };
 if(close)close.onclick=()=>dialog.close();
 if(cancel)cancel.onclick=()=>dialog.close();
 form.onsubmit=async e=>{e.preventDefault();var button=form.querySelector('button[type=submit]');button.disabled=true;try{var d=await (0,__jojoRuntime.jojoAccount)('community_bug_report_create',{title:(0,__jojoRuntime.$)('jojoBugReportTitle').value,area:(0,__jojoRuntime.$)('jojoBugReportArea').value,details:(0,__jojoRuntime.$)('jojoBugReportDetails').value,screenshotUrl:(0,__jojoRuntime.$)('jojoBugReportScreenshot').value.trim()});(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoBugReportStatus'),d.message||'Relato enviado para a Administração.');form.reset();await jojoLoadMyBugReports();if((0,__jojoRuntime.jojoIsAdmin)())await jojoLoadAdminBugReports()}catch(err){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoBugReportStatus'),err.message)}finally{button.disabled=false}};
 var refresh=(0,__jojoRuntime.$)('jojoBugAdminRefresh');if(refresh)refresh.onclick=()=>jojoLoadAdminBugReports()
}

function jojoRequestTypeName(v){return ({show:'Show completo',ppv:'PPV / evento especial',match:'Luta individual'})[v]||v}
async function jojoLoadMyRequests(){var box=(0,__jojoRuntime.$)('jojoMyRequests');if(!box)return;box.replaceChildren((0,__jojoRuntime.el)('p','muted','Carregando pedidos…'));try{var d=await (0,__jojoRuntime.jojoAccount)('community_request_mine');box.replaceChildren();for(var r of d.requests||[]){var line=(0,__jojoRuntime.el)('div','jojo-request-row');line.append((0,__jojoRuntime.el)('strong','',r.title),(0,__jojoRuntime.el)('small','',jojoRequestTypeName(r.request_type)+' · '+(r.company||'Companhia não definida')+' · '+(r.event_date||'Data não informada')+' · '+({pending:'Pendente',processing:'Em análise',completed:'Concluído',declined:'Não atendido'}[r.status]||r.status)));if(r.admin_note)line.append((0,__jojoRuntime.el)('p','',r.admin_note));box.append(line)}if(!box.childElementCount)box.append((0,__jojoRuntime.el)('p','muted','Você ainda não enviou pedidos.'))}catch(e){box.replaceChildren((0,__jojoRuntime.el)('p','muted',e.message))}}
function jojoOpenRequests(){if(!__jojoRuntime.jojoMemberSession){(0,__jojoRuntime.$)('gate').hidden=false;(0,__jojoRuntime.$)('gatePassword').focus();(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('gateError'),'Entre com sua conta JOJO para enviar um pedido.');return}var d=(0,__jojoRuntime.$)('jojoRequestDialog');if(d&&!d.open)d.showModal();(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoRequestStatus'),'');(0,__jojoRuntime.jojoLoadMyRequests)()}

function jojoShowProfile(){__jojoRuntime.jojoAvatarGeneration++;(0,__jojoRuntime.$)('jojoProfileName').value=__jojoRuntime.jojoMember.name;__jojoRuntime.jojoAvatarDraft=__jojoRuntime.jojoMember.avatar||'';(0,__jojoRuntime.$)('jojoProfileAvatar').value=__jojoRuntime.jojoAvatarDraft.startsWith('https://')?__jojoRuntime.jojoAvatarDraft:'';(0,__jojoRuntime.$)('jojoProfileFile').value='';(0,__jojoRuntime.$)('jojoCurrentCode').value='';(0,__jojoRuntime.$)('jojoNewCode').value='';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoCodeStatus'),'');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),'');(0,__jojoRuntime.stNavigate)('settings');if(!(0,__jojoRuntime.$)('jojoProfile').open)(0,__jojoRuntime.$)('jojoProfile').show();(0,__jojoRuntime.jojoPreviewAvatar)();(0,__jojoRuntime.jl17ProfileDraw)();(0,__jojoRuntime.jojoLoadReferralInfo)()}

async function jojoResizeAvatar(file){if(!file||file.size>10*1024*1024||!/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(file.type))throw Error('Escolha uma imagem de até 10 MB (JPG, PNG, WebP, GIF, AVIF ou BMP).');var url=URL.createObjectURL(file);try{var image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Não foi possível abrir a imagem'));image.src=url});var dim=Math.min(image.naturalWidth,image.naturalHeight);if(!dim)throw Error('Imagem inválida');var canvas=document.createElement('canvas');for(var size of [160,128,96]){canvas.width=canvas.height=size;var ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.drawImage(image,(image.naturalWidth-dim)/2,(image.naturalHeight-dim)/2,dim,dim,0,0,size,size);for(var q of [.85,.65,.45]){var result=canvas.toDataURL('image/jpeg',q);if(result.startsWith('data:image/jpeg;base64,')&&result.length<=12023)return result}}throw Error('Foto grande demais após compressão')}finally{URL.revokeObjectURL(url)}}

function jojoMemberLine(m,container){
 var row=(0,__jojoRuntime.el)('div','jojoMemberRow');
 if(m.avatar)row.append((0,__jojoRuntime.jojoAvatarImage)(m.avatar));
 var name=(0,__jojoRuntime.el)('strong','',m.name);
 var role=m.role==='owner'?'Dono':m.role==='admin'?'Administrador':'Membro';
 if(m.elite&&m.role==='member')role+=' · MEMBRO ELITE';
 var ref=m.referral?' · Convites '+m.referral.remaining+'/'+m.referral.total+' disponíveis':'';
 row.append(name,(0,__jojoRuntime.el)('small','',role+' · '+(!m.active?'Revogado':m.online?'Online':'Offline')+ref));
 if(m.elite&&m.role==='member'){
  var data=m.referral||{total:0,used:0,remaining:0,createdAccounts:[]};
  var accounts=Array.isArray(data.createdAccounts)?data.createdAccounts:[];
  var referralBox=(0,__jojoRuntime.el)('section','jojoMemberReferral');
  var summary=(0,__jojoRuntime.el)('strong','',
   'Convites: '+(Number(data.used)||0)+' usados · '+(Number(data.remaining)||0)+' disponíveis de '+(Number(data.total)||0)+' concedidos');
  var created=(0,__jojoRuntime.el)('small','',
   'Contas criadas por este membro: '+accounts.length+(data.active===false?' · código inativo':''));
  referralBox.append(summary,created);
  if(accounts.length){
   var details=(0,__jojoRuntime.el)('details','jojoMemberReferralDetails');
   details.append((0,__jojoRuntime.el)('summary','','Ver contas criadas ('+accounts.length+')'));
   var list=(0,__jojoRuntime.el)('div','jojoMemberReferralAccounts');
   for(var account of accounts){
    var line=(0,__jojoRuntime.el)('div','jojoMemberReferralAccount');
    var accountName=(0,__jojoRuntime.el)('strong','',account.name||'Membro');
    var stamp=Number(account.createdAt)||0;
    var date=stamp?new Date(stamp*1000).toLocaleDateString('pt-BR'):'Data indisponível';
    var state=account.active===false?'Acesso revogado':'Ativo';
    line.append(accountName,(0,__jojoRuntime.el)('small','',date+' · '+state));
    list.append(line);
   }
   details.append(list);referralBox.append(details);
  }
  var grant=(0,__jojoRuntime.el)('button','act primary','＋ Dar convites');
  grant.type='button';grant.disabled=!m.active;
  grant.title='Adicionar vagas ao mesmo código sem apagar os convites já utilizados';
  grant.onclick=async()=>{
   var raw=prompt('Quantas vagas ADICIONAIS deseja conceder a '+m.name+'?','2');
   if(raw===null)return;
   var value=raw.trim();
   if(!/^[0-9]{1,3}$/.test(value)||Number(value)<1||Number(value)>100){
    alert('Informe uma quantidade inteira entre 1 e 100.');return;
   }
   var slots=Number(value),used=Number(data.used)||0,total=Number(data.total)||0;
   if(!confirm('Adicionar '+slots+' vaga(s) para '+m.name+'?\n\nO código atual será mantido. As '+used+' vaga(s) já utilizadas e as contas criadas serão preservadas. Total após a operação: '+(total+slots)+'.'))return;
   grant.disabled=true;
   await (0,__jojoRuntime.jojoManage)('grant_referrals',{id:m.id,slots:slots});
   grant.disabled=false;
  };
  referralBox.append(grant);row.append(referralBox);
 }
 if(m.role!=='owner'&&m.id!==__jojoRuntime.jojoMember.id&&(m.role!=='admin'||__jojoRuntime.jojoMember.role==='owner')){
  var edit=(0,__jojoRuntime.el)('button','act','Editar');
  var elite=(0,__jojoRuntime.el)('button','act',m.elite?'Retirar Elite':'Marcar Elite');
  var rotate=(0,__jojoRuntime.el)('button','act',m.active?'Alterar código':'Reativar');
  var revoke=(0,__jojoRuntime.el)('button','act','Revogar');
  var remove=(0,__jojoRuntime.el)('button','act jojoMemberDelete','Excluir');
  [edit,elite,rotate,revoke,remove].forEach(b=>b.type='button');
  edit.onclick=async()=>{
   var n=prompt('Nome do membro',m.name);if(n===null)return;
   var role=m.role;
   if(__jojoRuntime.jojoMember.role==='owner')role=confirm('Este membro deve ser administrador?')?'admin':'member';
   await (0,__jojoRuntime.jojoManage)('edit',{id:m.id,name:n,role:role,elite:role==='member'?!!m.elite:false});
  };
  elite.disabled=m.role!=='member';
  elite.onclick=()=>{
   if(confirm((m.elite?'Retirar a categoria MEMBRO ELITE de ':'Marcar como MEMBRO ELITE: ')+m.name+'? Apenas administradores verão essa marcação.'))
    (0,__jojoRuntime.jojoManage)('edit',{id:m.id,name:m.name,role:'member',elite:!m.elite});
  };
  rotate.onclick=()=>{
   var code=prompt('Novo código privado para '+m.name+' (12+ caracteres; vazio = aleatório).');
   if(code===null)return;
   if(confirm('Revogar códigos e sessões anteriores deste membro?'))
    (0,__jojoRuntime.jojoManage)('rotate',{id:m.id,code:code.trim()});
  };
  revoke.disabled=!m.active;
  revoke.onclick=()=>{if(confirm('Revogar acesso de '+m.name+'?'))(0,__jojoRuntime.jojoManage)('revoke',{id:m.id})};
  remove.title='Excluir permanentemente esta conta';
  remove.onclick=async()=>{
   if(!confirm('Excluir permanentemente '+m.name+'? Os dados ligados à conta serão apagados. Contas que ela convidou continuarão existindo, mas perderão o vínculo de convite.'))return;
   remove.disabled=true;
   await (0,__jojoRuntime.jojoManage)('delete',{id:m.id});
   remove.disabled=false;
  };
  row.append(edit,elite,rotate,revoke,remove);
 }
 container.append(row);
}

async function jojoRefreshMembers(){var d=await (0,__jojoRuntime.jojoAccount)('list');var list=(0,__jojoRuntime.$)('jojoMemberList');list.replaceChildren();d.members.forEach(m=>(0,__jojoRuntime.jojoMemberLine)(m,list));var im=await (0,__jojoRuntime.jojoAccount)('imgbb_status');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoImgbbStatus'),im.configured?'Chave configurada na Oracle (não validada com ImgBB)'+(im.environmentOverride?' · variável de ambiente tem precedência':''):'Chave ainda não configurada')}

async function jojoManage(action,extra){var feedback=(0,__jojoRuntime.$)('jojoMemberStatus');try{var d=await (0,__jojoRuntime.jojoAccount)(action,extra);if(d.code){(0,__jojoRuntime.$)('jojoInviteCode').value=d.code;(0,__jojoRuntime.$)('jojoInviteBox').hidden=false;var refBox=(0,__jojoRuntime.$)('jojoAdminReferralInvite');refBox.hidden=!d.referralCode;if(d.referralCode)(0,__jojoRuntime.$)('jojoInviteReferralCode').value=d.referralCode}(0,__jojoRuntime.txt)(feedback,d.message||(d.referralCode?'Membro criado. Código de acesso e código de referência exibidos separadamente.':'Operação concluída.'));await (0,__jojoRuntime.jojoRefreshMembers)();return true}catch(e){(0,__jojoRuntime.txt)(feedback,e.message);return false}}


async function jojoInboxSend(payload){return (0,__jojoRuntime.jojoAccount)('inbox_send',payload||{})}
function jojoInboxSetBadge(count){
 var button=(0,__jojoRuntime.$)('jojoInboxOpen'),badge=(0,__jojoRuntime.$)('jojoInboxBadge');
 if(!button||!badge)return;
 button.hidden=!__jojoRuntime.jojoMemberSession?.token;
 var n=Math.max(0,Number(count)||0);badge.hidden=n===0;badge.textContent=String(n>99?'99+':n);
}
async function jojoInboxRefreshBadge(){
 if(!__jojoRuntime.jojoMemberSession?.token){jojoInboxSetBadge(0);return}
 var d=await (0,__jojoRuntime.jojoAccount)('inbox_list',{limit:1});jojoInboxSetBadge(d.unread_count);
}
function jojoInboxTime(value){
 var stamp=Number(value)||0;if(!stamp)return 'Agora';
 try{return new Date(stamp*1000).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}catch(e){return ''}
}
var jojoInboxMessages=[],jojoInboxFilter='all';
function jojoInboxSetFilter(filter){
 jojoInboxFilter=filter==='unread'?'unread':'all';
 ['all','unread'].forEach(function(key){
  var button=(0,__jojoRuntime.$)('jojoInboxFilter'+(key==='all'?'All':'Unread'));
  if(button){var active=key===jojoInboxFilter;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));}
 });
 jojoInboxRender(jojoInboxMessages);
}
function jojoInboxRender(rows){
 var root=(0,__jojoRuntime.$)('jojoInboxRows');if(!root)return;
 jojoInboxMessages=Array.isArray(rows)?rows:[];
 root.replaceChildren();
 var visible=jojoInboxMessages.filter(function(message){return jojoInboxFilter!=='unread'||!message.read_at;});
 if(!visible.length){
  var empty=document.createElement('div');empty.className='jojo-inbox-empty';
  var icon=document.createElement('span');icon.className='jojo-inbox-empty-icon';icon.textContent='✉';
  var heading=document.createElement('strong'),hint=document.createElement('p');
  heading.textContent=jojoInboxFilter==='unread'?'Nenhuma mensagem não lida':'Sua caixa está vazia por enquanto.';
  hint.textContent=jojoInboxFilter==='unread'?'Você já conferiu todas as mensagens recebidas.':'Quando houver um aviso, oferta ou confirmação de acesso, ele aparecerá aqui.';
  empty.append(icon,heading,hint);root.append(empty);return;
 }
 visible.forEach(function(message){
  var item=document.createElement('article');item.className='jojo-inbox-message'+(message.read_at?'':' unread');
  var head=document.createElement('div');head.className='jojo-inbox-message-head';
  var meta=document.createElement('div');meta.className='jojo-inbox-message-meta';
  var kind=document.createElement('span');kind.className='jojo-inbox-message-kind';
  var labels={general:'ADMIN',event:'EVENTO',grant:'ACESSO',access:'ACESSO',offer:'OFERTA',product:'OFERTA',purchase:'PPV',sale:'COMPRA',system:'SISTEMA'};
  kind.textContent=labels[String(message.kind||'general').toLowerCase()]||'AVISO';
  var time=document.createElement('span');time.textContent=jojoInboxTime(message.created_at);
  meta.append(kind,time);head.append(meta);
  var controls=document.createElement('div');controls.className='jojo-inbox-message-actions';
  if(!message.read_at){
   var read=document.createElement('button');read.className='jojo-inbox-mark-read';read.type='button';read.textContent='Marcar como lida';
   read.onclick=async function(){read.disabled=true;try{await (0,__jojoRuntime.jojoAccount)('inbox_mark_read',{ids:[message.id]});await jojoInboxLoad()}catch(e){read.disabled=false;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoInboxStatus'),e.message)}};
   controls.append(read);
  }
  var remove=document.createElement('button');remove.className='jojo-inbox-delete';remove.type='button';remove.textContent='🗑 Excluir';
  remove.onclick=async function(){if(!confirm('Excluir esta mensagem da sua caixa?'))return;remove.disabled=true;try{await (0,__jojoRuntime.jojoAccount)('inbox_delete',{ids:[message.id]});await jojoInboxLoad()}catch(e){remove.disabled=false;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoInboxStatus'),e.message)}};
  controls.append(remove);head.append(controls);
  var title=document.createElement('strong');title.textContent=message.title||'Mensagem JOJO';
  var body=document.createElement('p');body.textContent=message.body||'';
  item.append(head,title,body);
  if(message.action_url&&/^https:\/\//i.test(message.action_url)){
   var link=document.createElement('a');link.className='jojo-inbox-cta';link.href=message.action_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=message.action_label||'Abrir';item.append(link);
  }
  root.append(item);
 });
}
async function jojoInboxLoad(){
 var status=(0,__jojoRuntime.$)('jojoInboxStatus'),rows=(0,__jojoRuntime.$)('jojoInboxRows');
 if(status)status.textContent='Carregando mensagens…';
 try{var d=await (0,__jojoRuntime.jojoAccount)('inbox_list',{limit:100});jojoInboxRender(d.messages||[]);jojoInboxSetBadge(d.unread_count);if(status)status.textContent=(Number(d.unread_count)||0)+' mensagem(ns) não lida(s).';var counter=(0,__jojoRuntime.$)('jojoInboxUnreadCounter');if(counter)counter.textContent=(Number(d.unread_count)||0)+' não lidas';}
 catch(e){if(status)status.textContent=e.message;if(rows)rows.replaceChildren()}
}
async function jojoInboxLoadSent(){
 var root=(0,__jojoRuntime.$)('jojoInboxSentRows'),status=(0,__jojoRuntime.$)('jojoInboxSentStatus');if(!root)return;
 root.replaceChildren();if(status)status.textContent='Carregando enviadas…';
 try{
  var d=await (0,__jojoRuntime.jojoAccount)('inbox_sent');
  (d.messages||[]).forEach(function(message){
   var item=document.createElement('article');item.className='jojo-inbox-message'+(message.withdrawn_at?' withdrawn':'');
   var head=document.createElement('div');head.className='jojo-inbox-message-head';
   var meta=document.createElement('div');meta.className='jojo-inbox-message-meta';
   var kind=document.createElement('span');kind.className='jojo-inbox-message-kind';kind.textContent=String(message.kind||'general').toUpperCase();
   var time=document.createElement('span');time.textContent=jojoInboxTime(message.created_at);
   meta.append(kind,time);head.append(meta);
   var state=document.createElement('span');state.className='jojo-inbox-delivery-state';
   state.textContent=message.withdrawn_at?'CANCELADA':(Number(message.read_count||0)+' de '+Number(message.recipients||0)+' lida(s)');
   head.append(state);
   var title=document.createElement('strong');title.textContent=message.title||'Mensagem JOJO';
   var body=document.createElement('p');body.textContent=message.body||'';
   item.append(head,title,body);
   if(!message.withdrawn_at){
    var cancel=document.createElement('button');cancel.className='jojo-inbox-withdraw';cancel.type='button';cancel.textContent='Cancelar e retirar de todas as caixas';
    cancel.onclick=async function(){if(!confirm('Cancelar esta mensagem e removê-la da caixa de todos os destinatários, mesmo de quem ainda não leu?'))return;cancel.disabled=true;try{await (0,__jojoRuntime.jojoAccount)('inbox_withdraw',{id:message.id});await jojoInboxLoadSent();await jojoInboxRefreshBadge()}catch(e){cancel.disabled=false;if(status)status.textContent=e.message}};
    item.append(cancel);
   }
   root.append(item);
  });
  if(!root.childElementCount){var empty=document.createElement('div');empty.className='jojo-inbox-empty';empty.textContent='Você ainda não enviou mensagens.';root.append(empty)}
  if(status)status.textContent=(d.messages||[]).length+' mensagem(ns) enviada(s).';
 }catch(e){if(status)status.textContent=e.message}
}
async function jojoInboxLoadAdminTargets(){
 var select=(0,__jojoRuntime.$)('jojoInboxTargetMember');if(!select||select.dataset.loaded==='1')return;
 var d=await (0,__jojoRuntime.jojoAccount)('list');select.replaceChildren();
 (d.members||[]).filter(function(m){return m.active&&m.role!=='owner'}).forEach(function(m){select.add(new Option(m.name+' · '+m.id,m.id))});
 select.dataset.loaded='1';
}
function jojoInboxTargetChanged(){
 var type=(0,__jojoRuntime.$)('jojoInboxTargetType')?.value||'all';
 (0,__jojoRuntime.$)('jojoInboxMemberWrap').hidden=type!=='member';
 (0,__jojoRuntime.$)('jojoInboxCompanyWrap').hidden=type!=='favorite_company';
}
function jojoInitInbox(){
 var open=(0,__jojoRuntime.$)('jojoInboxOpen'),dialog=(0,__jojoRuntime.$)('jojoInboxDialog');if(!open||!dialog)return;
 open.onclick=async function(){if(!__jojoRuntime.jojoMemberSession?.token)return;dialog.showModal();await jojoInboxLoad();};
 (0,__jojoRuntime.$)('jojoInboxClose').onclick=function(){dialog.close()};
 (0,__jojoRuntime.$)('jojoInboxRefresh').onclick=()=>jojoInboxLoad();
 var receivedTab=(0,__jojoRuntime.$)('jojoInboxReceivedTab'),sentTab=(0,__jojoRuntime.$)('jojoInboxSentTab');
 if(receivedTab)receivedTab.onclick=function(){(0,__jojoRuntime.$)('jojoInboxRows').hidden=false;(0,__jojoRuntime.$)('jojoInboxSentRows').hidden=true;(0,__jojoRuntime.$)('jojoInboxStatus').hidden=false;(0,__jojoRuntime.$)('jojoInboxSentStatus').hidden=true;receivedTab.classList.add('is-active');sentTab?.classList.remove('is-active');jojoInboxLoad()};
 if(sentTab)sentTab.onclick=function(){(0,__jojoRuntime.$)('jojoInboxRows').hidden=true;(0,__jojoRuntime.$)('jojoInboxSentRows').hidden=false;(0,__jojoRuntime.$)('jojoInboxStatus').hidden=true;(0,__jojoRuntime.$)('jojoInboxSentStatus').hidden=false;sentTab.classList.add('is-active');receivedTab?.classList.remove('is-active');jojoInboxLoadSent()};
 ['jojoInboxFilterAll','jojoInboxFilterUnread'].forEach(function(id){var button=(0,__jojoRuntime.$)(id);if(button)button.onclick=function(){jojoInboxSetFilter(id==='jojoInboxFilterUnread'?'unread':'all')}});
 (0,__jojoRuntime.$)('jojoInboxSendForm').onsubmit=async function(event){
  var form=event.currentTarget;
  event.preventDefault();var button=form.querySelector('[type=submit]'),feedback=(0,__jojoRuntime.$)('jojoInboxAdminStatus'),type=(0,__jojoRuntime.$)('jojoInboxTargetType').value;button.disabled=true;
  try{var data={title:(0,__jojoRuntime.$)('jojoInboxTitle').value,body:(0,__jojoRuntime.$)('jojoInboxBodyText').value,kind:'general',target_type:type,target_value:type==='member'?(0,__jojoRuntime.$)('jojoInboxTargetMember').value:type==='favorite_company'?(0,__jojoRuntime.$)('jojoInboxTargetCompany').value:''};
   var result=await jojoInboxSend(data);feedback.textContent='Mensagem enviada para '+result.recipients+' membro(s).';form.reset();jojoInboxTargetChanged();await jojoInboxRefreshBadge();
  }catch(error){feedback.textContent=error.message}
  finally{button.disabled=false}
 };
 (0,__jojoRuntime.$)('jojoInboxTargetType').onchange=jojoInboxTargetChanged;
 var admin=(0,__jojoRuntime.jojoIsAdmin)();if(sentTab)sentTab.hidden=!admin;dialog.classList.toggle('has-admin',admin);(0,__jojoRuntime.$)('jojoInboxAdmin').hidden=!admin;
 if(admin)jojoInboxLoadAdminTargets().catch(function(error){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoInboxAdminStatus'),error.message)});
 jojoInboxSetBadge(0);
 dialog.addEventListener('close',function(){(0,__jojoRuntime.$)('jojoInboxRows').replaceChildren();jojoInboxSetFilter('all')});
}
function jojoInitMembers(){jojoInitInbox();jojoInitBugReports();var inviteTab=(0,__jojoRuntime.$)('jojoInvitesTab');if(inviteTab){inviteTab.hidden=true;inviteTab.onclick=()=>{if(!__jojoRuntime.jojoMember?.elite)return;(0,__jojoRuntime.stNavigate)('invites');(0,__jojoRuntime.jojoLoadReferralInfo)().catch(()=>{})}}try{var channel=new BroadcastChannel('jojo-member-session-v2');channel.onmessage=e=>{if(e.data?.type==='session-updated'&&e.data.memberId&&__jojoRuntime.jojoMember&&String(e.data.memberId)!==String(__jojoRuntime.jojoMember.id))(0,__jojoRuntime.jojoLocalLogout)()}}catch(e){};(0,__jojoRuntime.$)('jojoAccountOpen').onclick=__jojoRuntime.jojoShowProfile;(0,__jojoRuntime.$)('jojoMembersOpen').onclick=()=>{if(!(0,__jojoRuntime.jojoIsAdmin)())return;(0,__jojoRuntime.$)('jojoInviteBox').hidden=true;(0,__jojoRuntime.$)('jojoInviteCode').value='';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoMemberStatus'),'');(0,__jojoRuntime.$)('jojoMembers').showModal();(0,__jojoRuntime.jojoRefreshMembers)().catch(e=>(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoMemberStatus'),e.message))};(0,__jojoRuntime.$)('jojoProfileClose').onclick=()=>(0,__jojoRuntime.jcProfileOpen)();(0,__jojoRuntime.$)('jojoMembersClose').onclick=()=>(0,__jojoRuntime.$)('jojoMembers').close();(0,__jojoRuntime.$)('jojoRequestTab').onclick=__jojoRuntime.jojoOpenRequests;(0,__jojoRuntime.$)('jojoRequestLibrary').onclick=__jojoRuntime.jojoOpenRequests;(0,__jojoRuntime.$)('jojoRequestClose').onclick=()=>(0,__jojoRuntime.$)('jojoRequestDialog').close();(0,__jojoRuntime.$)('jojoRequestForm').onsubmit=async e=>{e.preventDefault();var b=e.currentTarget.querySelector('button[type=submit]');b.disabled=true;try{var d=await (0,__jojoRuntime.jojoAccount)('community_request_create',{requestType:(0,__jojoRuntime.$)('jojoRequestType').value,company:(0,__jojoRuntime.$)('jojoRequestCompany').value,title:(0,__jojoRuntime.$)('jojoRequestTitle').value,eventDate:(0,__jojoRuntime.$)('jojoRequestDate').value,details:(0,__jojoRuntime.$)('jojoRequestDetails').value});(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoRequestStatus'),d.message||'Pedido enviado.');(0,__jojoRuntime.$)('jojoRequestTitle').value='';(0,__jojoRuntime.$)('jojoRequestDetails').value='';await (0,__jojoRuntime.jojoLoadMyRequests)()}catch(err){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoRequestStatus'),err.message)}finally{b.disabled=false}};(0,__jojoRuntime.$)('jojoMembers').addEventListener('close',()=>{(0,__jojoRuntime.$)('jojoInviteCode').value='';(0,__jojoRuntime.$)('jojoInviteBox').hidden=true;(0,__jojoRuntime.$)('jojoImgbbKey').value='';(0,__jojoRuntime.$)('jojoMemberCustomCode').value=''});(0,__jojoRuntime.$)('jojoInviteCopy').onclick=()=>navigator.clipboard.writeText((0,__jojoRuntime.$)('jojoInviteCode').value).catch(()=>{(0,__jojoRuntime.$)('jojoInviteCode').select()});(0,__jojoRuntime.$)('jojoInviteReferralCopy').onclick=()=>navigator.clipboard.writeText((0,__jojoRuntime.$)('jojoInviteReferralCode').value).catch(()=>{(0,__jojoRuntime.$)('jojoInviteReferralCode').select()});(0,__jojoRuntime.$)('jojoReferralCopy').onclick=()=>navigator.clipboard.writeText((0,__jojoRuntime.$)('jojoReferralCode').value).catch(()=>{(0,__jojoRuntime.$)('jojoReferralCode').select()});var communityCopy=(0,__jojoRuntime.$)('jojoCommunityInviteCopy'),communityCodeInput=(0,__jojoRuntime.$)('jojoCommunityInviteCode'),communityCopyStatus=(0,__jojoRuntime.$)('jojoCommunityInviteCopyStatus');var copyCommunityReferral=async()=>{var value=communityCodeInput?.value||'';if(!value)return;try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);if(communityCopyStatus)communityCopyStatus.textContent='Código copiado! Envie para o amigo que deseja convidar.'}else{communityCodeInput.focus();communityCodeInput.select();if(communityCopyStatus)communityCopyStatus.textContent='Código selecionado. Use Ctrl+C para copiar.'}}catch(e){communityCodeInput.focus();communityCodeInput.select();if(communityCopyStatus)communityCopyStatus.textContent='Código selecionado. Use Ctrl+C para copiar.'}};if(communityCopy)communityCopy.onclick=copyCommunityReferral;if(communityCodeInput)communityCodeInput.onclick=copyCommunityReferral;var topCopy=(0,__jojoRuntime.$)('jojoInvitesCopy');if(topCopy)topCopy.onclick=()=>navigator.clipboard.writeText((0,__jojoRuntime.$)('jojoInvitesCode').value).catch(()=>{(0,__jojoRuntime.$)('jojoInvitesCode').select()});(0,__jojoRuntime.$)('jojoMemberCreate').onsubmit=async e=>{e.preventDefault();var n=(0,__jojoRuntime.$)('jojoMemberName'),role=(0,__jojoRuntime.$)('jojoMemberRole').value,enabled=(0,__jojoRuntime.$)('jojoMemberReferralEnabled').checked,slots=enabled?Number((0,__jojoRuntime.$)('jojoMemberReferralSlots').value):0;if(await (0,__jojoRuntime.jojoManage)('create',{name:n.value,role:role,code:(0,__jojoRuntime.$)('jojoMemberCustomCode').value.trim(),elite:role==='member'&&(0,__jojoRuntime.$)('jojoMemberElite').checked,referralSlots:slots})){n.value='';(0,__jojoRuntime.$)('jojoMemberCustomCode').value='';(0,__jojoRuntime.$)('jojoMemberElite').checked=false;(0,__jojoRuntime.$)('jojoMemberReferralEnabled').checked=false;(0,__jojoRuntime.$)('jojoMemberReferralSlots').disabled=true}};(0,__jojoRuntime.$)('jojoMemberReferralEnabled').onchange=e=>{(0,__jojoRuntime.$)('jojoMemberReferralSlots').disabled=!e.target.checked};(0,__jojoRuntime.$)('jojoMemberRole').onchange=()=>{var isMember=(0,__jojoRuntime.$)('jojoMemberRole').value==='member';(0,__jojoRuntime.$)('jojoMemberElite').disabled=!isMember;if(!isMember)(0,__jojoRuntime.$)('jojoMemberElite').checked=false};(0,__jojoRuntime.$)('jojoProfileAvatar').onchange=()=>{__jojoRuntime.jojoAvatarGeneration++;(0,__jojoRuntime.$)('jojoProfileFile').value='';__jojoRuntime.jojoAvatarDraft=(0,__jojoRuntime.$)('jojoProfileAvatar').value.trim();(0,__jojoRuntime.jojoPreviewAvatar)()};(0,__jojoRuntime.$)('jojoAvatarRemove').onclick=()=>{__jojoRuntime.jojoAvatarGeneration++;__jojoRuntime.jojoAvatarDraft='';(0,__jojoRuntime.$)('jojoProfileAvatar').value='';(0,__jojoRuntime.$)('jojoProfileFile').value='';(0,__jojoRuntime.jojoPreviewAvatar)();(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),'Foto removida. Salve para confirmar.')};(0,__jojoRuntime.$)('jojoProfileFile').onchange=async()=>{var f=(0,__jojoRuntime.$)('jojoProfileFile').files[0];if(!f)return;var gen=++__jojoRuntime.jojoAvatarGeneration,btn=(0,__jojoRuntime.$)('jojoProfileForm').querySelector('button[type=submit]');btn.disabled=true;try{var value=await (0,__jojoRuntime.jojoResizeAvatar)(f);if(gen!==__jojoRuntime.jojoAvatarGeneration)return;__jojoRuntime.jojoAvatarDraft=value;(0,__jojoRuntime.$)('jojoProfileAvatar').value='';(0,__jojoRuntime.jojoPreviewAvatar)();(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),'Foto pronta. Salve para confirmar.')}catch(err){if(gen===__jojoRuntime.jojoAvatarGeneration)(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),err.message)}finally{btn.disabled=false}};(0,__jojoRuntime.$)('jojoProfileForm').onsubmit=async e=>{e.preventDefault();var b=e.currentTarget.querySelector('button[type=submit]');b.disabled=true;try{var d=await (0,__jojoRuntime.jojoAccount)('profile',{name:(0,__jojoRuntime.$)('jojoProfileName').value,avatar:__jojoRuntime.jojoAvatarDraft});(0,__jojoRuntime.jojoSetMember)(d);(0,__jojoRuntime.$)('jojoProfile').close()}catch(err){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoProfileStatus'),err.message)}finally{b.disabled=false}};(0,__jojoRuntime.$)('jojoChangeCodeForm').onsubmit=async e=>{e.preventDefault();var b=e.currentTarget.querySelector('button[type=submit]');b.disabled=true;try{var d=await (0,__jojoRuntime.jojoAccount)('change_code',{currentCode:(0,__jojoRuntime.$)('jojoCurrentCode').value.trim(),code:(0,__jojoRuntime.$)('jojoNewCode').value.trim()});(0,__jojoRuntime.jojoSetMember)(d);(0,__jojoRuntime.$)('jojoCurrentCode').value='';(0,__jojoRuntime.$)('jojoNewCode').value='';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoCodeStatus'),'Código alterado. As outras sessões foram encerradas.')}catch(err){(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jojoCodeStatus'),err.message)}finally{b.disabled=false}};(0,__jojoRuntime.$)('jojoProfile').addEventListener('close',()=>{__jojoRuntime.jojoAvatarGeneration++;(0,__jojoRuntime.$)('jojoCurrentCode').value='';(0,__jojoRuntime.$)('jojoNewCode').value='';(0,__jojoRuntime.$)('jojoProfileFile').value='';(0,__jojoRuntime.$)('jojoProfileForm').querySelector('button[type=submit]').disabled=false});(0,__jojoRuntime.$)('jojoImgbbForm').onsubmit=async e=>{e.preventDefault();var k=(0,__jojoRuntime.$)('jojoImgbbKey');var value=k.value.trim();k.value='';await (0,__jojoRuntime.jojoManage)('imgbb_set',{key:value})};(0,__jojoRuntime.$)('jojoMemberRole').options[1].disabled=__jojoRuntime.jojoMember.role!=='owner';window.addEventListener('storage',e=>{if(e.key===__jojoRuntime.jojoSessionKey){try{var v=JSON.parse(e.newValue||'null');if(!v||!__jojoRuntime.jojoMemberSession||v.token!==__jojoRuntime.jojoMemberSession.token)location.reload()}catch(err){location.reload()}}});document.addEventListener('visibilitychange',()=>{if(!document.hidden)(0,__jojoRuntime.jojoCheckMember)()});(0,__jojoRuntime.jojoLoadReferralInfo)().catch(()=>{})}

function jl17WatchData(){let k=(0,__jojoRuntime.jojoPrivateKey)('jl17_watch_v1');if(k!==__jojoRuntime.jl17WatchKey||!__jojoRuntime.jl17WatchCache){__jojoRuntime.jl17WatchKey=k;try{let d=JSON.parse(localStorage.getItem(k)||'{}');__jojoRuntime.jl17WatchCache={seconds:Math.max(0,Number(d.seconds)||0),events:d.events&&typeof d.events==='object'&&!Array.isArray(d.events)?d.events:{}}}catch(e){__jojoRuntime.jl17WatchCache={seconds:0,events:{}}}}return __jojoRuntime.jl17WatchCache}

function jl17Persist(){if(__jojoRuntime.jojoMember&&__jojoRuntime.jl17WatchCache&&__jojoRuntime.jl17WatchKey===(0,__jojoRuntime.jojoPrivateKey)('jl17_watch_v1'))try{localStorage.setItem(__jojoRuntime.jl17WatchKey,JSON.stringify(__jojoRuntime.jl17WatchCache))}catch(e){}}

function jl17Measure(){if(!__jojoRuntime.jojoMember||!__jojoRuntime.jojoMemberSession){__jojoRuntime.jl17WatchSample=null;return}let archiveOpen=(0,__jojoRuntime.$)('shade').classList.contains('show'),liveVideo=!archiveOpen&&!(0,__jojoRuntime.$)('jojoLivePanel').hidden&&!__jojoRuntime.jlPlayerCurrent?.demo&&__jojoRuntime.jlPlayerCurrent?.player==='hls'&&(0,__jojoRuntime.$)('jojoLiveScreen').querySelector('video'),v=liveVideo||(0,__jojoRuntime.$)('video'),r=liveVideo?(0,__jojoRuntime.jlV5Selected)():__jojoRuntime.state.current,key=r?(liveVideo?'live:'+r.id:(0,__jojoRuntime.watchId)(r)):'',now=performance.now();if(document.hidden||(!archiveOpen&&!liveVideo)||!key||v.paused||v.ended||v.seeking||v.readyState<2||!Number.isFinite(v.currentTime)){__jojoRuntime.jl17WatchSample=null;return}let sample={member:__jojoRuntime.jojoMember.id,key,src:v.currentSrc,part:liveVideo?'live':__jojoRuntime.state.partIndex,time:v.currentTime,at:now};let old=__jojoRuntime.jl17WatchSample;__jojoRuntime.jl17WatchSample=sample;if(!old||old.member!==sample.member||old.key!==key||old.src!==sample.src||old.part!==sample.part)return;let wall=(now-old.at)/1000,delta=sample.time-old.time;if(wall<=0||wall>5||delta<=0||delta>wall*Math.max(1,v.playbackRate)+0.6)return;let seconds=Math.min(wall,delta);if(!Number.isFinite(seconds)||seconds<=0)return;let d=(0,__jojoRuntime.jl17WatchData)();d.seconds+=seconds;let rec=d.events[key]||{seconds:0,title:r.title,date:r.date,company:r._company||r.company};rec.seconds+=seconds;rec.updatedAt=Date.now();d.events[key]=rec;(0,__jojoRuntime.jl17Persist)()}

function jl17Duration(sec){let m=Math.floor(Math.max(0,sec)/60);return Math.floor(m/60)+'h '+m%60+'min'}

function jl17ProfileDraw(){if(!__jojoRuntime.jojoMember)return;(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jl17ProfileName'),__jojoRuntime.jojoMember.name||'Meu perfil');(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jl17Role'),(0,__jojoRuntime.jojoIsAdmin)()?'Administração · sessão individual':'Membro privado · sessão individual');let avatar=(0,__jojoRuntime.$)('jl17Avatar'),url=__jojoRuntime.jojoMember.avatar||'';avatar.hidden=!url;avatar.onerror=()=>{avatar.hidden=true};if(url)avatar.src=url;let d=(0,__jojoRuntime.jl17WatchData)(),count=Object.values(d.events).filter(x=>x.seconds>=60).length,xp=Math.floor(d.seconds/60),level=1+Math.floor(xp/60),metrics=(0,__jojoRuntime.$)('jl17Metrics');metrics.replaceChildren();for(let [name,value] of [['Nível',level],['XP',xp],['Shows acompanhados',count],['Tempo assistido',(0,__jojoRuntime.jl17Duration)(d.seconds)]]){let x=(0,__jojoRuntime.el)('div','jl17-metric');x.append((0,__jojoRuntime.el)('small','',name),(0,__jojoRuntime.el)('strong','',String(value)));metrics.append(x)}(0,__jojoRuntime.$)('jl17XPBar').style.width=(xp%60)/60*100+'%';(0,__jojoRuntime.txt)((0,__jojoRuntime.$)('jl17XPNote'),(xp%60)+' / 60 XP para o próximo nível · 1 XP/min de reprodução real · shows contam após 1 minuto');(0,__jojoRuntime.$)('jl17MyList').setAttribute('aria-pressed',String(__jojoRuntime.jl17ProfileTab==='list'));(0,__jojoRuntime.$)('jl17History').setAttribute('aria-pressed',String(__jojoRuntime.jl17ProfileTab==='history'));let box=(0,__jojoRuntime.$)('jl17ActivityRows');box.replaceChildren();let rows=__jojoRuntime.jl17ProfileTab==='list'?(0,__jojoRuntime.stWatchList)():(0,__jojoRuntime.loadWatch)();for(let x of rows.slice(0,6)){let b=(0,__jojoRuntime.el)('button','jl17-history-row');b.type='button';let img=(0,__jojoRuntime.el)('img');img.alt='';(0,__jojoRuntime.jojoSetPoster)(img,[x.poster],x.title,x.company);let detail=(0,__jojoRuntime.el)('div');detail.append((0,__jojoRuntime.el)('strong','',x.title),(0,__jojoRuntime.el)('small','',(__jojoRuntime.names[x.company]||x.company)+' · '+(x.date||'')+(__jojoRuntime.jl17ProfileTab==='history'&&x.seconds?' · '+(0,__jojoRuntime.formatSeconds)(x.seconds):'')));b.append(img,detail);b.onclick=()=>{(0,__jojoRuntime.$)('jojoProfile').close();(0,__jojoRuntime.stNavigate)('library');(0,__jojoRuntime.pick)(x.company).then(()=>{let r=__jojoRuntime.state.rows.find(y=>(0,__jojoRuntime.watchId)(y)===x.key);if(r)(0,__jojoRuntime.open)(r);else (0,__jojoRuntime.status)('Evento não encontrado no catálogo.')})};box.append(b)}if(!rows.length)box.append((0,__jojoRuntime.el)('p','muted',__jojoRuntime.jl17ProfileTab==='list'?'Sua lista ainda está vazia.':'Nenhum histórico neste navegador.'));if(__jojoRuntime.jl17ProfileTab==='list'){let b=(0,__jojoRuntime.el)('button','st-secondary','Ver toda minha lista →');b.type='button';b.onclick=()=>{(0,__jojoRuntime.$)('jojoProfile').close();(0,__jojoRuntime.stNavigate)('list')};box.append(b)}}
return {
jojoGetChatApi,
jojoInboxSend,
jojoPrivateKey,
jojoIsAdmin,
jojoAccount,
jojoSetMember,
jojoLoadMemberPrefs,
jojoLocalLogout,
jojoCheckMember,
jojoStartAccount,
jojoLogout,
jojoAvatarImage,
jojoChatText,
jojoPreviewAvatar,
jojoShowProfile,
jojoLoadReferralInfo,
jojoLoadMyRequests,jojoOpenRequests,
jojoResizeAvatar,
jojoMemberLine,
jojoRefreshMembers,
jojoManage,
jojoInitMembers,
jl17WatchData,
jl17Persist,
jl17Measure,
jl17Duration,
jl17ProfileDraw
};
}
