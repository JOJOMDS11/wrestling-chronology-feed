export async function requestCage(R,p){
 const uiStarted=Date.now();
 const job=await R.jojoAccount('community_rc5_lookup',p);
 return {...job,uiStarted};
}
export function cageJobText(d){
 if(!d)return '';
 const reference=d.result?.reference? ' · Referência confirmada':'';
 const score=[Number.isFinite(d.result?.score)?'CAGEMATCH '+d.result.score.toLocaleString('pt-BR')+'/10':'',Number.isFinite(d.result?.cage)?'CAGEMATCH '+d.result.cage.toLocaleString('pt-BR')+'/10':'',Number.isFinite(d.result?.stars)?'WON '+d.result.stars+'★':''].filter(Boolean).map(v=>' · '+v).join('');
 const nextAt=d.result?.nextAt||d.nextAt;
 const wait=nextAt*1000>Date.now()?' · próxima janela '+new Date(nextAt*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'';
 const labels={blocked:'Fonte bloqueada',cooldown:'Aguardando a janela da fonte',limit:'Limite atingido',not_found:'Referência não encontrada',
  ambiguous:'Ambígua',busy:'Outra consulta em andamento',timeout:'Tempo de resposta excedido',error:'Erro',future:'Evento anunciado'};
 const state=d.result?.state||d.status;
 if(d.status==='done'&&d.result?.message&&!score)return d.result.message;
 if(d.status==='done')return score?'Encontrada'+score+reference:d.result?.rows?'Consulta concluída':'Sem nota verificada';
 if(['queued','working'].includes(d.status))return d.manual?'Buscando…':(d.result?.message||'Na fila da Oracle · a consulta continua mesmo com o site fechado')+wait;
 return [labels[state]||'Consulta indisponível',d.result?.message].filter(Boolean).join(' · ')+wait;
}
export function watchCageJob(R,d,valid,update,onStop=()=>{}){
 let timer,expiry,stopped=false;
 const deadline=(d.uiStarted||Date.now())+(d.manual?95000:90000);
 function stop(){if(stopped)return;stopped=true;clearTimeout(timer);clearTimeout(expiry);onStop();}
 function timedOut(){
  if(!stopped&&valid())update(d.manual?{status:'error',result:{state:'timeout',message:'Tempo de espera da consulta individual excedido. Consulte novamente para conferir o resultado; nenhuma tarefa global foi criada.'}}:{status:'queued',result:{message:'Consulta registrada na Oracle. Reabra a busca para conferir o andamento.'}});
  stop();
 }
 async function poll(){
  if(stopped||!valid()){stop();return;}
  if(Date.now()>=deadline){timedOut();return;}
  try{
   const action=d.manual?'community_rc5_status':'community_sync1928_cage_lookup_get';
   const value=await R.jojoAccount(action,{job:d.job});
   if(stopped||!valid()){stop();return;}
   update(value);
   if(value.status==='queued'&&Number(value.nextAt||value.result?.nextAt)*1000>Date.now())stop();
   else if(['queued','working'].includes(value.status))timer=setTimeout(poll,d.manual?850:15000);
   else stop();
  }catch(e){if(valid()&&!stopped)update({status:'error',result:{message:e.message}});stop();}
 }
 if(d.status==='queued'&&Number(d.nextAt||d.result?.nextAt)*1000>Date.now()){stop();return stop;}
 if(d.job&&['queued','working'].includes(d.status)){
  timer=setTimeout(poll,d.manual?420:15000);
  expiry=setTimeout(timedOut,Math.max(0,deadline-Date.now()));
 }
 return stop;
}
export function cageReference(r){
 try{
  const u=new URL(r.official_url||'');
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['cagematch.net','www.cagematch.net'].includes(u.hostname)&&u.searchParams.get('id')==='1'&&/^\d+$/.test(u.searchParams.get('nr')||''))return u.href;
 }catch{}
 return '';
}
export function watchCardJob(R,id,valid,paint){
 let timer,stopped=false;
 async function poll(){
  if(stopped||!valid())return;
  let pending=false;
  try{
   const data=await R.jcCall('cards_status',{id});
   if(stopped||!valid())return;
   paint(data);
   pending=data.status==='queued'||['queued','working'].includes(data.ratingJob?.status)||(data.matchJobs||[]).some(j=>['queued','working'].includes(j.status));
  }catch(e){
   if(!valid())return;
   paint({job:id,status:'error',message:e.message+' · tentando novamente'});
   pending=true;
  }
  if(pending&&!stopped)timer=setTimeout(poll,15000);
 }
 poll();
 return ()=>{stopped=true;clearTimeout(timer)};
}
export function cardJobText(d){
 const label={queued:'Card na fila da Oracle',review:'Card parcial · '+(d.matches?.length||0)+' lutas encontradas',published:'Card publicado',unavailable:'Card ainda indisponível',not_found:'Card sem correspondência',error:'Falha ao consultar card',dismissed:'Candidato dispensado'};
 return [d.job?'#'+d.job:'',label[d.status]||d.status,d.message,cageJobText(d.ratingJob)].filter(Boolean).join(' · ');
}
export async function lookupEvent(R,r){await R.jcCall('sync',{events:[R.jcMeta(r)]});return requestCage(R,{kind:'event',company:r._company||r.company,date:r.date,title:r.title,event_id:R.watchId(r),reference:cageReference(r)});}
// Metadata only. A human confirms the event page and score, then Oracle refreshes it.
export function cageControls(R,root,getEvent,getQuery=()=>'',valid=()=>true,getDraft=()=>null,onResult=()=>{}){
 const E=(tag,t='')=>{const e=document.createElement(tag);e.textContent=t;return e},box=E('div'),status=E('small','Selecione o evento para consultar a nota.');box.className='j20-cage-admin';let gen=0;
 const search=E('a','Consultar data e nota no CAGEMATCH ↗');search.className='act secondary';search.target='_blank';search.rel='noopener noreferrer';search.onclick=()=>{const r=getEvent();search.href='https://www.google.com/search?q='+encodeURIComponent('site:cagematch.net '+(r?[r.title,r.date].join(' '):getQuery()))};search.href='https://www.cagematch.net/?id=1';
 const edit=E('button','Registrar nota do show');edit.type='button';edit.className='act secondary';edit.disabled=true;let current=null;
 async function refresh(){const g=++gen,r=getEvent();current=null;edit.disabled=!r;if(!r){status.textContent='Informe os dados do evento para buscar a nota.';return}status.textContent='Evento · '+r.date+' · consultando nota…';try{let d=await R.jojoAccount('community_sync1928_event_cage_get',{id:R.watchId(r)});if(g!==gen||!valid())return;current=d.rating;status.textContent='Evento · '+r.date+(current?' · CAGEMATCH '+Number(current.score).toLocaleString('pt-BR')+'/10 · atualizado '+new Date(current.checked*1000).toLocaleString('pt-BR'):' · sem nota confirmada');}catch(e){if(g===gen&&valid())status.textContent='Nota indisponível: '+e.message}}
 edit.onclick=async()=>{const r=getEvent();if(!r||!valid()||!R.jojoIsAdmin())return;const ref=prompt('Página exata do EVENTO no CAGEMATCH (id=1&nr=...)',current?.reference||'');if(!ref)return;const score=prompt('Nota total do evento (0–10). Confira nome, empresa e data: '+r.date,current?.score??'');if(score==null||!score.trim())return;const value=Number(score.replace(',','.'));if(!Number.isFinite(value)||value<0||value>10){status.textContent='Nota inválida.';return}if(!confirm('Confirma que a página e a nota correspondem a '+r.title+' · '+r.date+'?'))return;try{await R.jcCall('sync',{events:[R.jcMeta(r)]});if(!valid())return;await R.jojoAccount('community_sync1928_event_cage_set',{id:R.watchId(r),score:value,reference:ref,verified:true});await refresh()}catch(e){status.textContent=e.message}};
 let cancelPoll=()=>{};
 const lookup=E('button','🔎 Buscar nota na fonte');lookup.type='button';lookup.className='act secondary';
 lookup.onclick=async()=>{
  const r=getEvent(),draft=r?null:getDraft();
  if(!valid())return;
  if(!r&&!draft){status.textContent='Informe empresa, nome e data do evento.';return}
  cancelPoll();lookup.disabled=true;let pending=false;status.textContent='Buscando…';
  const still=()=>valid()&&(r?getEvent()?.id===r.id:!getEvent()&&JSON.stringify(getDraft())===JSON.stringify(draft));
  const apply=async value=>{
   if(!still())return;
   if(value.status==='done'){if(r)await refresh();if(still())onResult(value.result||{})}
   if(still())status.textContent=cageJobText(value);
  };
  try{
   const d=await (r?lookupEvent(R,r):requestCage(R,{kind:'event',...draft}));
   await apply(d);
   if(still()&&['queued','working'].includes(d.status)){
    pending=true;cancelPoll=watchCageJob(R,d,still,apply,()=>{lookup.disabled=false;});
   }
  }catch(e){if(valid())status.textContent=e.message}
  finally{if(!pending)lookup.disabled=false;}
 };
 box.append(lookup,search,edit,status);root.append(box);return refresh;
}
