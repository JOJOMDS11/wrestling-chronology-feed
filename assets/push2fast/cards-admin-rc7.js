import {searchCardNotes} from './web-notes-rc112.js?v=2026120242';
import {requestCage,cageJobText,watchCageJob} from './cage2001.js?v=20261201auth17';
import {mountCardAdmin,normalizeCardCandidateMatches} from './card-admin-rc5.js?v=20261208cagematchfinalpreview2';
const E=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
const B=(text,fn)=>{const n=E('button',text,'act secondary');n.type='button';n.onclick=fn;return n;};
export const metadataApi=(R,a,p={})=>R.jojoAccount('community_notes1929_rc7_'+a,p);
export function normalizeRoyalRumbleMatches(event,matches=[]){
 const title=String(event?.title||'');
 if(!/\broyal\s+rumble\b/i.test(title))return Array.isArray(matches)?matches:[];
 const year=Number(String(event?.date||'').slice(0,4));
 const safe=(Array.isArray(matches)?matches:[]).filter(match=>
  !/(?:royal\s+rumble|battle\s+royal|battle\s+royale)/i.test(String(match?.label||'')+' '+String(match?.stipulation||'')));
 const generic=[
  {label:"Men's Royal Rumble Match (30-Man)",stipulation:'Royal Rumble masculino · participantes ocultos'}
 ];
 if(year>=2018)generic.push({label:"Women's Royal Rumble Match (30-Woman)",stipulation:'Royal Rumble feminino · participantes ocultas'});
 const labels=new Set(safe.map(match=>String(match?.label||'').trim().toLowerCase()));
 return [...safe,...generic.filter(match=>!labels.has(match.label.toLowerCase()))];
}
// Individual event actions use the same immediate executor as the event modal.
async function immediate(R,p){
 const first=await requestCage(R,p);
 if(!['queued','working'].includes(first.status))return first;
 return new Promise(resolve=>{let latest=first;watchCageJob(R,first,()=>R.jojoIsAdmin(),v=>{latest=v},()=>resolve(latest));});
}
export async function syncEventNotes(R,id){const scan=await R.jojoAccount('community_rc5_mass_cards_detail',{id,refresh_notes:true});const d=await R.jojoAccount('community_rc5_web_card_list',{id});const rows=(d.rows||[]).map(x=>x.local||{}),state={status:'done',result:{rows,message:scan.scan?.state==='queued'?'Priorizado na fila local':'Base local · '+(scan.scan?.linked_won||0)+' WON e '+(scan.scan?.linked_cage||0)+' CAGEMATCH novas · sem Serper'}};return {guide:state,won:state,cage:state,show:{status:'done',result:{message:'Consulte a nota geral no editor'}}};}
export function syncEventText(d){const w=d.won||d.guide,c=d.cage||d.guide;const wr=w?.result?.rows||[],cr=c?.result?.rows||[];const text=(j,p)=>j?.result?.providers?.[p]?.message||j?.result?.message||cageJobText(j);return `WON: ${wr.filter(m=>Number.isFinite(m.stars)).length} · ${text(w,'won')} | CAGEMATCH: ${cr.filter(m=>Number.isFinite(m.cage)).length} · ${text(c,'cagematch')} | Show: ${text(d.show,'cagematch')}`;}
export function mountCardsRC7(R,host){
 const root=E('section','','rc6-notes'),head=E('header','','rc6-notes-head'),heading=E('div'),controls=E('div','','rc5-card-actions'),filters=E('div','','rc6-notes-filters'),status=E('p','Aguardando consulta','jc-note'),table=E('div','','rc6-notes-table'),layout=E('div','','rc6-notes-layout'),inspector=E('aside','','rc6-inspector');
 heading.append(E('h2','Cards de lutas'),E('p','Operação Cards · até 50 eventos/h após ativação · PPVs primeiro · categoria exclusiva do robô · mais recentes primeiro · publicação só com total validado · parciais em revisão'));head.append(heading,controls);root.append(head,filters,status,layout);layout.append(table,inspector);host.append(root);inspector.append(E('h3','Curadoria de cards'),E('p','Selecione um evento para consultar, revisar ou complementar.'));
 const sel=(items)=>{const x=E('select');for(const [v,t] of items)x.add(new Option(t,v));return x;};
 const co=sel([['','Todas as empresas'],...R.codes.map(k=>[k,R.names[k]||k])]),year=sel([['','Todos os anos'],...Array.from({length:100},(_,i)=>{const y=String(new Date().getFullYear()-i);return[y,y]})]),kind=sel([['','Todos os tipos'],['ppv','PPVs / PLEs'],['weekly','Semanais']]),state=sel([['','Todos os estados'],['review','Para revisar'],['queued','Na fila'],['missing','Sem card'],['partial','Parcial'],['complete','Completo'],['not_found','Sem correspondência'],['error','Falha'],['dismissed','Ignorados']]),q=E('input');q.type='search';q.placeholder='Pesquisar evento';const from=E('input'),to=E('input');for(const [input,label] of [[from,'Início do período'],[to,'Fim do período']]){input.type='date';input.setAttribute('aria-label',label)}filters.append(q,co,year,kind,state,from,to);let offset=0,seq=0,paused=false,total=0;
 const scope=()=>({company:co.value,year:year.value,kind:kind.value,status:state.value,q:q.value.trim(),from:from.value,to:to.value});
 const run=fn=>async()=>{if(!R.jojoIsAdmin())return;try{await fn()}catch(e){status.textContent=e.message;}};
 const mass=E('section','','jc-panel'),massTop=E('div'),massStats=E('div'),massStatus=E('p','Consultando robô…','jc-note'),massRecent=E('details'),massBar=E('progress'),massActions=E('div','','rc5-card-actions');
 mass.style.cssText='padding:16px;margin:12px 0;border:1px solid #ffffff26;border-radius:14px';massStats.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:14px;margin:12px 0';massBar.style.width='100%';massStatus.setAttribute('role','status');massTop.append(E('h3','⚡ Operação Cards 1.2'),E('p','Grandes PPVs primeiro · fila equilibrada por companhia · mais recentes por companhia · máximo 50 eventos/h · 0 Serper','jc-note'));mass.append(massTop,massStats,massBar,massStatus,massActions,massRecent);head.after(mass);
 const phase=sel([['ppv','1 · PPVs / PLEs (prioridade)'],['tour','2 · Turnês e dias de torneios'],['special','3 · Semanais especiais identificados'],['weekly','4 · Semanais comuns']]);phase.setAttribute('aria-label','Categoria exclusiva do robô');const phaseBox=E('div','','rc6-notes-filters'),phaseLabel=E('label','Categoria do robô');phaseLabel.append(phase);phaseBox.append(phaseLabel,E('small','Iniciar aplica categoria, companhia, ano e período; Retomar conserva a configuração salva. A tabela abaixo pode ser filtrada independentemente.','jc-note'));massTop.append(phaseBox);let phaseDirty=false;phase.onchange=()=>{phaseDirty=true;resume.disabled=true};
 let massBusy=false,activePoll=null,massState={};const massApi=(action,p={})=>R.jojoAccount('community_rc5_mass_cards_'+action,p);
 const metric=(name,v)=>{const x=E('div');x.append(E('small',name,'jc-note'),E('h3',v==null?'—':String(v)));return x;};
 const start=B('▶ Iniciar',run(async()=>{if(!confirm('Iniciar o robô em '+phase.options[phase.selectedIndex].text+' com companhia, ano e período selecionados? Serão publicados apenas cards Wikipedia validados. Dados de outras fontes ficam em revisão.'))return;await controlMass('start')})),pause=B('Ⅱ Pausar',run(()=>controlMass('pause'))),resume=B('↻ Retomar',run(()=>controlMass('resume'))),reload=B('↻ Atualizar',run(load));
 massActions.append(start,pause,resume,reload);controls.append(reload.cloneNode(true));controls.lastChild.onclick=run(load);
 async function controlMass(mode){if(massBusy)return;massBusy=true;try{await massApi('control',{mode,...scope(),phase:phase.value});phaseDirty=false;await pollMass();}finally{massBusy=false}}
 async function pollMass(){if(!root.isConnected||!R.jojoIsAdmin())return;if(activePoll)return activePoll;activePoll=(async()=>{try{const v=await massApi('status');if(!root.isConnected||!R.jojoIsAdmin())return;massState=v;if(!phaseDirty&&v.scope?.phase)phase.value=v.scope.phase;phase.disabled=!!v.enabled;const num=x=>Number(x||0).toLocaleString('pt-BR');massStats.replaceChildren(metric('PPVs / PLEs com card',v.by_category?.ppv?.cards),metric('PPVs / PLEs sem card',v.by_category?.ppv?.missing),metric('Turnês com card',v.by_category?.tour?.cards),metric('Turnês sem card',v.by_category?.tour?.missing),metric('Especiais com card',v.by_category?.special?.cards),metric('Especiais sem card',v.by_category?.special?.missing),metric('Semanais comuns com card',v.by_category?.weekly?.cards),metric('Semanais comuns sem card',v.by_category?.weekly?.missing),metric('Duplicatas na seleção (revisão)',v.scope_duplicates),metric('Shows com card',v.cards),metric('Eventos sem card (realizados)',v.missing),metric('Cards completos',v.complete),metric('Parciais',v.partial),metric('Tentativas na última hora',v.attempts_hour==null?'—':v.attempts_hour+'/50'),metric('Publicados na rodada',v.round_published),metric('Para revisar',num((v.counts?.review||0)+(v.counts?.local_review||0))),metric('Revisões reprocessadas (1.2)',v.review_retried),metric('Notas candidatas (lutas)',v.note_proposals),metric('Notas vinculadas (última rodada)',(v.notes_worker?.linked_won||0)+(v.notes_worker?.linked_cage||0)),metric('Shows na fila de notas',v.notes_worker?.queue),metric('Buscas de notas pendentes',v.notes_pending),metric('Créditos Serper',0));
const diagnostics=E('details');diagnostics.append(E('summary','Produtividade Cards e fila de notas'));
for(const [days,items] of Object.entries(v.productivity||{})){
 const counts=(items||[]).map(x=>x.company.toUpperCase()+' '+x.state+' '+num(x.count)).join(' · ');
 diagnostics.append(E('p',days+' dia(s) · '+(counts||'Nenhuma tentativa registrada nesta versão')));
}
const n=v.notes_worker||{};diagnostics.append(E('p','Notas locais · '+num(n.authorized_rows)+' registros autorizados · '+num(n.waiting_card)+' aguardando card · '+num(n.linked_won)+' WON vinculadas · '+num(n.linked_cage)+' CAGEMATCH vinculadas.'));
massStats.append(diagnostics);
massBar.max=Math.max(1,v.scope_total||1);massBar.value=Math.max(0,v.scope_cards||0);massStatus.textContent=(v.enabled?(v.running?'🟢 Trabalhando':'🟡 Ativo · aguardando rodada'):'⏸ Pausado')+' · Modo: '+({ppv:'PPVs / PLEs',tour:'Turnês / torneios',special:'Semanais especiais',weekly:'Semanais comuns'}[v.scope?.phase]||'PPVs / PLEs')+' · '+(v.current||v.message||'Aguardando primeira rodada')+' · '+(v.round_processed||0)+'/25 nesta rodada · '+(v.round_http||0)+' requisições Wikipedia'+(v.next_at?' · Próxima verificação '+new Date(v.next_at*1000).toLocaleTimeString('pt-BR'):'')+(v.backoff>Date.now()/1000?' · Fonte em intervalo até '+new Date(v.backoff*1000).toLocaleString('pt-BR'):'')+(!v.index_ready?' · Índice local indisponível':'')+(v.updated?' · Dados de '+new Date(v.updated*1000).toLocaleString('pt-BR'):'');start.disabled=!!v.enabled||!v.index_ready;pause.disabled=!v.enabled;resume.disabled=!!v.enabled||!v.index_ready||phaseDirty;massRecent.replaceChildren(E('summary','Últimos eventos processados'));const prod=E('details');prod.append(E('summary','Produtividade por companhia (histórico acumulado)'));for(const [co,c] of Object.entries(v.company_stats||{})){const st=c.states||{},total=Object.values(st).reduce((a,b)=>a+Number(b),0);prod.append(E('p',`${co.toUpperCase()} · ${c.hour||0} tentativas/h · ${st.published||0}/${total} publicados · ${st.not_found||0} sem fonte · ${(st.review||0)+(st.local_review||0)} em revisão`,'jc-note'))}massRecent.append(prod);for(const x of v.recent||[]){const line=E('p',`${x.date} · ${x.title} · ${x.state} · ${x.message}`,'jc-note');line.append(B('Ver evidências',run(()=>open({...x,id:x.event_id,company:x.company||'',count:x.count||0,coverage:x.state==='published'?'complete':'missing',status:x.state==='review'||x.state==='local_review'?'review':x.state}))));massRecent.append(line)}}catch(e){massStatus.textContent='Estado do robô indisponível: '+e.message;start.disabled=pause.disabled=resume.disabled=true}finally{activePoll=null}})();return activePoll}
 const timer=setInterval(()=>{if(!root.isConnected||!R.jojoIsAdmin()){clearInterval(timer);return}if(document.visibilityState==='visible')pollMass()},20000);setTimeout(pollMass,0);
 async function open(e){const rumbleEvent=/\broyal\s+rumble\b/i.test(String(e.title||''));inspector.replaceChildren(E('h3',e.title),E('p',`${e.company.toUpperCase()} · ${e.date} · ${e.count} lutas`),E('p',e.message||'Sem detalhes da coleta.'));const msg=E('p','','jc-note'),localBox=E('section','','jc-panel');inspector.append(localBox);massApi('detail',{id:e.id}).then(d=>{if(!localBox.isConnected)return;localBox.append(E('h3','Evidências locais do robô'));for(const src of d.local||[]){const details=E('details');details.append(E('summary',`${src.source} · ${src.matches.length} lutas · revisão obrigatória`));try{const u=new URL(src.url);if(u.protocol==='https:'){const link=E('a','Fonte local ↗');link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';details.append(link)}}catch{}if(rumbleEvent){details.append(E('p','Detalhes de participantes ocultados para evitar spoilers da Royal Rumble.','jc-note'));}else for(const m of src.matches){details.append(E('p',(m.names||[]).join(' · ')||'Participantes incompletos','jc-note'))}localBox.append(details)}if(d.general?.cage!=null)localBox.append(E('p','Nota geral candidata CAGEMATCH: '+d.general.cage+'/10 · revisão obrigatória','jc-note'));if(rumbleEvent){if((d.notes||[]).length)localBox.append(E('p',(d.notes||[]).length+' registro(s) de notas individuais ocultados para evitar spoilers.','jc-note'));}else for(const n of d.notes||[]){const line=E('p',n.label+' · '+['won','cage'].map(k=>k.toUpperCase()+': '+(n.fields[k]?.value??'—')+' ('+(n.fields[k]?.state||'—')+')').join(' · '),'jc-note');localBox.append(line)}if(!(d.local||[]).length&&!(d.notes||[]).length&&!d.general)localBox.append(E('p','Sem evidências locais novas.','jc-note'))}).catch(err=>{if(localBox.isConnected)localBox.textContent=err.message});const openEvent=B('Abrir evento',run(async()=>{await R.jcOpenEvent(e.id)}));inspector.append(openEvent);if(rumbleEvent){msg.textContent='Consulta de nomes e notas individuais ocultada nesta Royal Rumble para evitar spoilers.';inspector.append(msg);}else inspector.append(B('Consultar notas locais + links grátis',async()=>{try{const box=E('section','','jc-panel');inspector.append(box);await searchCardNotes(R,e.id,box,()=>box.isConnected&&R.jojoIsAdmin(),load);}catch(err){msg.textContent=err.message;}}),msg);
 if(e.status==='review'){
  const d=await metadataApi(R,'card_candidate',{id:e.id});
  const matches=normalizeRoyalRumbleMatches(e,normalizeCardCandidateMatches(d.matches||[]));
  if(!matches.length)return;
  const isRumble=/\broyal\s+rumble\b/i.test(String(e.title||''));
  const list=E('ol');for(const m of matches)list.append(E('li',m.label+(m.stipulation?' · '+m.stipulation:'')));
  inspector.append(E('strong',matches.length+' lutas candidatas · confira antes de aprovar'),list);
  if(isRumble){
   inspector.append(E('p','Royal Rumble: nomes de participantes e linhas com spoilers foram ocultados. O card usa apenas os rótulos genéricos das lutas masculina e feminina.','jc-note'));
  }else if(d.evidence?.dropped?.length){
   const details=E('details');details.append(E('summary',d.evidence.dropped.length+' linhas não interpretadas (podem conter spoilers)'));
   for(const x of d.evidence.dropped)details.append(E('p',x.reason+' · '+(x.row||[]).join(' | ')));
   inspector.append(details);
  }
  const review=B('Revisar card',()=>{
   if(review.disabled||!R.jojoIsAdmin())return;
   review.disabled=true;
   const token=R.jojoMemberSession?.token;
   review.remove();
   try{
    const editor=mountCardAdmin(R,inspector,{...e,id:e.id},{
     valid:()=>inspector.isConnected&&token===R.jojoMemberSession?.token&&R.jojoIsAdmin(),
     onSaved:async()=>{await load();},
     initialMatches:matches,initialSource:d.source,rumbleMode:isRumble,quickReview:true
    });
    editor.open=true;
   }catch(error){
    inspector.append(E('p','Não foi possível preparar a prévia do card: '+(error?.message||String(error)),'jc-warn'));
    review.disabled=false;inspector.append(review);
   }
  });
  inspector.append(review);
 }
 if(e.coverage!=='complete'&&e.status!=='review')inspector.append(B('Abrir evento para buscar card Wikipedia',run(async()=>{await R.jcOpenEvent(e.id)})));
 }
 async function load(){if(!R.jojoIsAdmin())return;const g=++seq;status.textContent='Consultando Oracle…';const d=await metadataApi(R,'cards_events',{...scope(),offset,limit:30});if(g!==seq||!R.jojoIsAdmin())return;total=d.total;paused=d.paused;pollMass();status.textContent=`${total} eventos filtrados · ${d.counts.review||0} para revisar · ${d.counts.queued||0} na fila · ${d.counts.not_found||0} sem correspondência · ${d.counts.coverage_complete||0} completos · ${d.counts.coverage_partial||0} parciais · ${d.counts.error||0} falhas${paused?' · Coleta pausada':''}${d.worker?' · Última rodada: '+d.worker.consulted+' consultados, '+d.worker.saved+' salvos, '+d.worker.review+' revisão, '+d.worker.failed+' falhas'+(d.worker.current?' · '+d.worker.current:''):''}`;const t=E('table'),thead=E('thead'),tr=E('tr');for(const x of ['Evento / data','Tipo','Lutas','Cobertura','Notas vinculadas','Coleta','Ações'])tr.append(E('th',x));thead.append(tr);t.append(thead);const tbody=E('tbody');const labels={review:'Revisar',queued:'Na fila',not_found:'Sem correspondência',error:'Falha',unqueued:'Não consultado',published:'Publicado',dismissed:'Ignorado'},coverage={complete:'Completo',partial:'Parcial',missing:'Sem card',announced:'Anunciado'};for(const e of d.rows){const row=E('tr'),ev=E('td'),type=E('td',e.kind==='ppv'?'PPV':'Semanal'),a=E('td');ev.append(E('strong',e.title),E('small',e.company.toUpperCase()+' · '+e.date));if(e.status==='review')type.append(B('Conferir',run(()=>open(e))));else a.append(B('Gerenciar',run(()=>open(e))));row.append(ev,type,E('td',String(e.count)),E('td',coverage[e.coverage]||e.coverage),E('td',String(e.notes)),E('td',(labels[e.status]||e.status)+(e.checked?' · '+new Date(e.checked*1000).toLocaleDateString('pt-BR'):'')),a);tbody.append(row);}t.append(tbody);const nav=E('div','','rc6-pagination'),prev=B('‹ Anterior',run(async()=>{offset=Math.max(0,offset-30);await load()})),next=B('Próxima ›',run(async()=>{offset+=30;await load()}));prev.disabled=offset===0;next.disabled=offset+30>=total;nav.append(prev,E('span',`${total?offset+1:0}–${Math.min(total,offset+30)} de ${total}`),next);table.replaceChildren(t,nav);}
 for(const x of [co,year,kind,state,from,to])x.onchange=run(async()=>{offset=0;await load()});q.onchange=run(async()=>{offset=0;await load()});return {load:run(load)};
}
