import {mountNotesLibrary,notesLink} from './admin-mega21.js?v=20261207top100resumeadmin1';
import {linkGroup,searchOptions} from './free-search.js?v=2026120238';
import {bindShowSearch} from './web-notes-rc112.js?v=2026120242';
import {metadataApi} from './cards-admin-rc7.js?v=20261207top100resumeadmin1';
import {ratingReveal} from './ratings-preference-rc9.js?v=20116';
import {exactEvent,openSync} from './legend-sync.js?v=2026120242';
const E=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
const B=(label,fn)=>{const b=E('button',label,'act secondary');b.type='button';b.onclick=fn;return b;};
export function mergeHistoricalRatings(base,extra){
 // Group only identical company, date, event, participants and non-conflicting references.
 const key=m=>[m.company,m.date,String(m.title||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),String(m.label||'').toLowerCase().split(/\s+vs\.?\s+/i).sort().join('|')].join('::');
 const out=[],groups=new Map();for(const raw of [...base,...extra]){
  if(!Number.isFinite(raw.stars)&&!Number.isFinite(raw.cage))continue;
  const m={...raw},k=key(m),hits=groups.get(k)||[];
  const ref=x=>{try{const u=new URL(x);return u.searchParams.get('id')==='111'?u.searchParams.get('nr'):null}catch{return null}};
  const exact=hits.filter(x=>(!x.event_id||!m.event_id||x.event_id===m.event_id)&&(!ref(x.cageSource)||!ref(m.cageSource)||ref(x.cageSource)===ref(m.cageSource))&&(!Number.isFinite(x.stars)||!Number.isFinite(m.stars)||x.stars===m.stars));
  if(exact.length===1){const x=exact[0];if(!Number.isFinite(x.stars)&&Number.isFinite(m.stars))Object.assign(x,{stars:m.stars,source:m.source});if(Number.isFinite(m.cage)&&(!Number.isFinite(x.cage)||Number(m.cageImportedAt||0)>Number(x.cageImportedAt||0)))Object.assign(x,{cage:m.cage,cageSource:m.cageSource,cageImportedAt:m.cageImportedAt,cageVotes:m.cageVotes,cageChecked:m.cageChecked});if(!x.event_id&&m.event_id)x.event_id=m.event_id;}
  else {out.push(m);hits.push(m);groups.set(k,hits)}
 }
 return out;
}
const fmt=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:10}):'—';
const norm=x=>String(x||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const showProvider=m=>{
 try{
  const host=new URL(String(m?.cageSource||m?.source||'')).hostname.toLowerCase();
  if(host==='wrestlefile.com'||host.endsWith('.wrestlefile.com'))return 'WrestleFile';
  if(host==='cagematch.net'||host.endsWith('.cagematch.net'))return 'CAGEMATCH';
  return host;
 }catch{return '';}
};
const otherShowRating=m=>m?.ratingType==='event'&&!!showProvider(m)&&showProvider(m)!=='CAGEMATCH';

export function mountNotesRC6(R,host){
 const section=E('section','','rc6-notes');host.prepend(section);mountNotesLibrary(R,section);let rows=[],overview={},page=0,tab='all',loaded=false,generation=0,loadWarning='';
 const head=E('header','','rc6-notes-head'),heading=E('div');heading.append(E('h2','Notas e Avaliações Históricas'),E('p','Base disponível · WON, CAGEMATCH e avaliações editoriais externas'));const state=E('p','Atualize para consultar a base.','jc-note');state.setAttribute('role','status');head.append(heading,B('↻ Atualizar notas',load));
 const tabs=E('nav','','rc6-tabs');for(const [k,t] of [['all','Todas as notas'],['won','Notas WON'],['cage','CAGEMATCH · Lutas'],['shows','CAGEMATCH · Shows'],['external-shows','Shows · outras fontes'],['legend','Lutas lendárias']]){const b=B(t,()=>{tab=k;if(k==='all'){won.value='';cage.value=''}else if(k==='cage'||k==='shows')won.value='';else if(k==='won')cage.value='';page=0;draw()});b.dataset.noteTab=k;tabs.append(b)}
 const filters=E('div','','rc6-notes-filters'),q=E('input'),company=E('select'),year=E('select'),won=E('select'),cage=E('select'),video=E('select');q.type='search';q.placeholder='Lutador, evento ou data…';q.setAttribute('aria-label','Pesquisar notas');
 const options=(x,a)=>{for(const [k,t] of a)x.add(new Option(t,k));};options(company,[['','Todas as empresas'],...R.codes.map(x=>[x,R.names[x]||x])]);options(year,[['','Todos os anos']]);options(won,[['','WON: qualquer'],['4','WON ≥ 4★'],['4.75','WON ≥ 4,75★'],['5','WON ≥ 5★'],['6','WON ≥ 6★']]);options(cage,[['','CAGE: qualquer'],['8','CAGE ≥ 8'],['8.5','CAGE ≥ 8,5'],['9','CAGE ≥ 9']]);options(video,[['','Vídeo: todos'],['yes','Somente com vídeo'],['no','Somente sem vídeo']]);for(const [i,x] of [company,year,won,cage,video].entries())x.setAttribute('aria-label',['Companhia','Ano','Mínimo WON','Mínimo CAGEMATCH','Disponibilidade de vídeo'][i]);filters.append(q,company,year,won,cage,video,B('Resetar',()=>{for(const x of [q,company,year,won,cage,video])x.value='';page=0;draw()}));
 const layout=E('div','','rc6-notes-layout'),left=E('div','','rc6-notes-table'),inspector=E('aside','','rc6-inspector');inspector.append(E('h3','Painel de curadoria'),E('p','Selecione uma luta para conferir suas notas e referências.'));layout.append(left,inspector);const results=E('div');results.append(tabs,filters,state,layout);ratingReveal(results);section.append(head,results);
 const syncStatus=E('p','','jc-note');
 const api=(action,params={})=>R.jojoAccount('community_rc9_'+action,params);
 const from=E('input'),to=E('input'),kind=E('select'),syncCompany=E('select');
 for(const [input,label] of [[from,'Início do período'],[to,'Fim do período']]){input.type='date';input.setAttribute('aria-label',label);}
 kind.setAttribute('aria-label','Tipo de evento para sincronizar');
 syncCompany.setAttribute('aria-label','Companhia para sincronizar');
 options(kind,[['','Todos os tipos'],['ppv','PPVs / PLEs'],['weekly','Semanais']]);
 options(syncCompany,[['','Todas as empresas'],...R.codes.map(x=>[x,R.names[x]||x])]);
 const scope=()=>({company:syncCompany.value,kind:kind.value,from:from.value,to:to.value});
 const date=n=>n?new Date(n*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
 let paused=false;
 function paint(d){
  const agenda=Object.entries(d.counts||{}).map(([k,v])=>k+' '+v).join(' · ');
  paused=d.paused;
  pause.textContent=paused?'Soltar fila de notas':'Pausar notas';
  const saved=d.saved||{}, work=d.work||{};
  syncStatus.textContent=[
   'Agenda: '+(agenda||'vazia'), 'Consultas: '+(work.queued||0)+' na fila, '+(work.working||0)+' em execução, '+(work.done||0)+' concluídas, '+(work.error||0)+' com falha',
   'Registros salvos: WON '+(saved.won||0)+', CAGEMATCH lutas '+(saved.cage_match||0)+', CAGEMATCH shows '+(saved.cage_show||0),
   (d.associated||0)+' já vinculadas · '+(d.withoutCard||0)+' eventos sem card · '+(d.showsSaved||0)+' shows com nota · '+(d.guidesCached||0)+' guias em cache',
   Object.entries(d.outcomes||{}).map(([k,v])=>k+' '+v).join(' · '),
   'Última consulta '+date(d.last)+' · próxima manutenção '+date(d.nextScan),
   d.current?'Evento atual: '+d.current:'',
   d.nextSource*1000>Date.now()?'CAGEMATCH aguarda '+date(d.nextSource)+' · '+(d.sourceStatus||'intervalo'):'',
   d.authorized?'':'CAGEMATCH automático aguarda autorização',d.won?.message
  ].filter(Boolean).join(' | ');
 }
 async function statusSync(){try{paint(await api('ratings_status'))}catch(e){syncStatus.textContent=e.message}}
 const pause=B('Pausar notas',async()=>{try{paint(await api('ratings_pause',{paused:!paused}))}catch(e){syncStatus.textContent=e.message}});
 const bar=E('div','','rc5-card-actions');
 const duplicatePanel=E('details');
 duplicatePanel.append(E('summary','Prévia de reconciliação de duplicatas'));
 const preview=E('pre');duplicatePanel.append(preview);
 duplicatePanel.addEventListener('toggle',async()=>{if(!duplicatePanel.open)return;preview.textContent='Consultando…';try{preview.textContent=JSON.stringify(await api('duplicates'),null,2)}catch(e){preview.textContent=e.message}});
 bar.append(E('p','Buscas automáticas antigas desativadas nesta tela. Use Operação Cards para o robô; selecione um registro para pesquisas gratuitas.','jc-note'),B('Consultar progresso antigo',statusSync));
 const sources=E('p','','jc-note'),ambiguities=E('details');
 ambiguities.append(E('summary','Identidades ambíguas'));
 results.append(ambiguities,duplicatePanel);
 head.after(bar,syncStatus,sources);
 async function load(){
  if(!R.jojoIsAdmin())return;
  const g=++generation,tok=R.jojoMemberSession?.token;
  state.textContent='Consultando registros reais…';
  try{
   const settled=await Promise.allSettled([
    api('ratings_rows'),
    metadataApi(R,'notes_overview')
   ]);
   if(g!==generation||tok!==R.jojoMemberSession?.token||!R.jojoIsAdmin())return;
   const errors=[];
   const explain=reason=>{
    const message=String(reason?.message||reason||'falha desconhecida');
    return reason?.name==='AbortError'||/abort|signal is aborted/i.test(message)
      ?'consulta cancelada ou excedeu o tempo limite'
      :message;
   };
   if(settled[0].status==='rejected')errors.push('Notas WON/CAGEMATCH: '+explain(settled[0].reason));
   if(settled[1].status==='rejected')errors.push('Visão geral e notas de show: '+explain(settled[1].reason));
   if(errors.length===2){
    loadWarning=errors.join(' · ');
    state.textContent='Não foi possível carregar: '+loadWarning+'. Os dados já exibidos foram preservados.';
    return;
   }
   loadWarning=errors.join(' · ');
   const d=settled[0].status==='fulfilled'?settled[0].value:{rows:[]};
   const o=settled[1].status==='fulfilled'?settled[1].value:{};
   overview=o;
   rows=(d.rows||[]).concat(o.rows||[]);
   loaded=true;
   if(loadWarning)state.textContent='Carregamento parcial: '+loadWarning;
   sources.textContent='WON independente (5★+): '+(o.won?.message||'sem consulta')+' · CAGEMATCH: '+(o.cage?.waiting?(`${o.cage.blocked?'aguardando liberação':'aguardando intervalo'} · próxima janela ${new Date(o.cage.next_at*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})} · ${o.cage.queued||0} consultas pendentes`):o.cage?.last_status?'janela liberada · último HTTP '+o.cage.last_status:'sem bloqueio registrado')+' · '+(o.rows||[]).length+' notas gerais de shows';
   ambiguities.replaceChildren(E('summary',`${o.ambiguousTotal||0} identidades ambíguas · revisão necessária`));
   for(const m of o.ambiguous||[]){
    const item=E('div');
    item.append(E('strong',m.title+' · '+m.date+' · '+m.notes+' registro(s)'));
    for(const e of m.events||[]){
     item.append(B(e.title+' · '+e.id,async()=>{
      try{
       await R.jcCall('sync',{events:[{id:e.id,title:e.title,company:e.company,date:e.date,kind:e.kind}]});
       await R.jcOpenEvent(e.id);
      }catch(err){sources.textContent=err.message;}
     }));
    }
    ambiguities.append(item);
   }
   const y=year.value;
   year.replaceChildren(new Option('Todos os anos',''));
   for(const n of [...new Set(rows.map(x=>String(x.date).slice(0,4)).filter(x=>/^\\d{4}$/.test(x)))].sort().reverse())year.add(new Option(n,n));
   year.value=[...year.options].some(x=>x.value===y)?y:'';
   page=0;
   draw();
  }catch(e){
   if(g===generation){
    const message=String(e?.message||e);
    state.textContent='Não foi possível carregar: '+(/abort|signal is aborted/i.test(message)?'consulta cancelada ou excedeu o tempo limite':message)+'.';
   }
  }
 }
 async function inspect(m){if(m.ratingType==='event'){
 const provider=showProvider(m),external=otherShowRating(m);
 inspector.replaceChildren(E('h3',external?'Nota editorial externa do show':'Nota geral do show'),E('strong',m.title),E('small',m.company.toUpperCase()+' · '+m.date));
 const score=E('input'),ref=E('input'),check=E('input'),msg=E('p','','jc-note');
 score.type='number';score.min='0';score.max='10';score.step='0.1';score.value=m.cage;ref.value=m.cageSource||'';check.type='checkbox';
 const ratingLabel=external?'Nota do evento · '+provider+' (0–10)':'CAGEMATCH do evento (0–10)';
 for(const [label,x] of [[ratingLabel,score],['Referência exata do evento (HTTPS)',ref],['Conferi a identidade e a nota',check]]){const l=E('label',label,'jc-field');l.append(x);inspector.append(l)}
 if(ref.value){try{const u=new URL(ref.value);if(u.protocol==='https:'){const a=E('a','Conferir fonte ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';inspector.append(a)}}catch{}}
 const save=B(external?'Salvar nota externa verificada':'Salvar nota geral verificada',async()=>{
  if(!check.checked||score.value===''){msg.textContent='Confirme os dados antes de salvar.';return}
  const value=Number(score.value);
  if(!Number.isFinite(value)||value<0||value>10||external&&!/^https:\/\/wrestlefile\.com\/events\/[a-z0-9-]+\/?$/i.test(ref.value.trim())){msg.textContent='Nota ou referência inválida.';return}
  save.disabled=true;
  try{
   if(external){
    await R.jojoAccount('community_notes1929_import',{rows:[{
     event_id:m.event_id,company:m.company,date:m.date,title:m.title,
     label:m.label||provider+' · avaliação editorial',cage:value,cageSource:ref.value.trim(),
     provider:provider,ratingType:'event'
    }],authorized:true});
   }else{
    await R.jojoAccount('community_sync1928_event_cage_set',{id:m.event_id,score:value,reference:ref.value.trim(),verified:true});
   }
   R.jcRefreshSummaries?.(true);msg.textContent='Nota geral salva com a referência informada.';await load();
  }catch(e){msg.textContent=e.message;}
  finally{save.disabled=false;}
 });
 const openEvent=B('Abrir evento',async()=>{try{await R.jcOpenEvent(m.event_id)}catch(e){msg.textContent=e.message}});
 inspector.append(save,openEvent,msg);return;
 }
 inspector.replaceChildren(E('h3','Painel de curadoria'),E('small',m.company.toUpperCase()+' · '+m.date),E('h3',m.title),E('strong',m.label));const fields={};for(const [name,title,initial] of [['stars','WON (estrelas)',m.stars],['source','Fonte WON (HTTPS)',m.source],['cage','CAGEMATCH (0–10)',m.cage],['cageSource','Referência exata da luta (HTTPS)',m.cageSource]]){const label=E('label',title,'jc-field'),x=E('input');x.value=initial??'';fields[name]=x;label.append(x);inspector.append(label);if(name==='source'||name==='cageSource'){try{const u=new URL(initial);if(u.protocol==='https:'){const a=E('a','Conferir fonte ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';inspector.append(a)}}catch{}}}
 const msg=E('p','','jc-note'),check=E('input');check.type='checkbox';const l=E('label','','jc-check');l.append(check,document.createTextNode('Conferi a identidade, valores e fontes autorizadas'));inspector.append(l);
 const save=B('Salvar notas verificadas',async()=>{if(!R.jojoIsAdmin()||!check.checked){msg.textContent='Confirme as referências primeiro.';return;}const row={company:m.company,date:m.date,title:m.title,label:m.label};for(const [k,ref] of [['stars','source'],['cage','cageSource']]){if(fields[k].value.trim()!==''){const n=Number(fields[k].value.replace(',','.'));if(!Number.isFinite(n)||n<0||n>10||k==='stars'&&n*4!==Math.round(n*4)){msg.textContent='Nota inválida.';return;}row[k]=n;row[ref]=fields[ref].value.trim();}}if(!('stars'in row)&&!('cage'in row)){msg.textContent='Informe uma nota.';return;}if(!confirm('Salvar esta importação verificada no histórico de notas? Vínculos e avaliações dos usuários não serão substituídos.'))return;save.disabled=true;try{await R.jojoAccount('community_notes1929_import',{rows:[row],authorized:true});msg.textContent='Importação registrada. Conflitos de vínculo continuam sujeitos a revisão.';await load();}catch(e){msg.textContent=e.message;}finally{save.disabled=false;}});save.classList.add('primary');
 const event=B('Abrir evento / gerenciar card',async()=>{event.disabled=true;try{if(!R.codes.includes(m.company))throw Error('Empresa sem catálogo local.');const a=await R.jl162Rows(m.company);const hits=a.filter(r=>exactEvent(m,{...r,_company:m.company},R.watchId({...r,_company:m.company})));if(hits.length!==1)throw Error(hits.length?'Evento ambíguo.':'Evento não localizado no catálogo.');openSync(R,{...hits[0],_company:m.company});}catch(e){msg.textContent=e.message;}finally{event.disabled=false;}});inspector.append(linkGroup(m,m.label,'notes'),save,event,msg);}
 function draw(){if(!loaded)return;for(const b of tabs.children){const k=b.dataset.noteTab;b.setAttribute('aria-pressed',String(k===tab));const counts={all:rows.length,won:rows.filter(m=>Number.isFinite(m.stars)).length,cage:rows.filter(m=>m.ratingType!=='event'&&Number.isFinite(m.cage)).length,shows:rows.filter(m=>m.ratingType==='event'&&!otherShowRating(m)).length,'external-shows':rows.filter(otherShowRating).length,legend:rows.filter(m=>m.ratingType!=='event'&&(m.stars>=5||m.cage>=9)).length};const names={all:'Todas as notas',won:'Notas WON',cage:'CAGEMATCH · Lutas',shows:'CAGEMATCH · Shows','external-shows':'Shows · outras fontes',legend:'Lutas lendárias'};b.textContent=names[k]+' ('+counts[k]+')';}const query=norm(q.value).replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);
 const hasMatchVideo=m=>Boolean(m.video_match||(m.video_scope==='match'&&m.video_url));
 const hasShowVideo=m=>Boolean(m.video_show||(m.video_scope==='show'&&m.video_url));
 const hasVideo=m=>hasMatchVideo(m)||hasShowVideo(m);
 const found=rows.filter(m=>(!query.length||query.every(w=>norm([m.title,m.label,m.date].join(' ')).replace(/[^\p{L}\p{N}]+/gu,' ').split(/\s+/).includes(w)))&&(!company.value||m.company===company.value)&&(!year.value||String(m.date).startsWith(year.value))&&(!won.value||Number.isFinite(m.stars)&&m.stars>=Number(won.value))&&(!cage.value||Number.isFinite(m.cage)&&m.cage>=Number(cage.value))&&(!video.value||video.value==='yes'&&hasVideo(m)||video.value==='no'&&!hasVideo(m))&&(tab==='all'||tab==='won'&&Number.isFinite(m.stars)||tab==='cage'&&m.ratingType!=='event'&&Number.isFinite(m.cage)||tab==='shows'&&m.ratingType==='event'&&!otherShowRating(m)||tab==='external-shows'&&otherShowRating(m)||tab==='legend'&&m.ratingType!=='event'&&(m.stars>=5||m.cage>=9))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));const size=20;page=Math.max(0,Math.min(page,Math.ceil(found.length/size)-1));state.textContent=(loadWarning?'Carregamento parcial: '+loadWarning+' · ':'')+found.length+' filtrados de '+rows.length+' registros disponíveis · página '+(page+1)+' de '+Math.max(1,Math.ceil(found.length/size));const t=E('table'),h=E('thead'),tr=E('tr');for(const col of ['Evento / data','Combate','WON',tab==='external-shows'?'Nota externa (0–10)':'CAGEMATCH / nota do show','Ações'])tr.append(E('th',col));h.append(tr);t.append(h);const body=E('tbody');for(const m of found.slice(page*size,(page+1)*size)){const row=E('tr'),ev=E('td'),name=E('td',(m.ratingType==='event'?'SHOW · '+(showProvider(m)||'CAGEMATCH')+' · ':'LUTA · ')+m.label),wr=E('td'),cr=E('td'),action=E('td');ev.append(E('strong',m.title),E('small',m.company.toUpperCase()+' · '+m.date));wr.append(E('span',m.wonState==='ambiguous'?'Revisar':fmt(m.stars)+(Number.isFinite(m.stars)?' ★':''),'rc6-won'));cr.append(E('span',m.cageState==='ambiguous'?'Revisar':fmt(m.cage)+(otherShowRating(m)?' /10':''),'rc6-cage'));if(otherShowRating(m)&&m.cageSource){try{const a=E('a','Fonte ↗');a.href=m.cageSource;a.target='_blank';a.rel='noopener noreferrer';name.append(' ',a)}catch{}}action.append(B('Editar',()=>inspect(m)),notesLink(R,m,state));action.classList.add('rc82-note-action');action.dataset.hasVideo=String(hasVideo(m));row.append(ev,name,wr,cr,action);body.append(row);}t.append(body);const nav=E('div','','rc6-pagination'),prev=B('‹ Anterior',()=>{page--;draw()}),next=B('Próxima ›',()=>{page++;draw()});prev.disabled=page===0;next.disabled=(page+1)*size>=found.length;nav.append(prev,next);left.replaceChildren(t,nav);if(!found.length)left.append(E('p',(tab==='shows'||tab==='external-shows')&&!rows.some(m=>m.ratingType==='event')?'Nenhuma nota geral verificada disponível. Notas individuais não são usadas como nota do show.':'Nenhuma nota neste filtro.'));}
 for(const x of [q,company,year,won,cage,video])x.addEventListener(x===q?'input':'change',()=>{page=0;draw()});return {load,ensure:()=>{if(!loaded)load();statusSync()}};
}
