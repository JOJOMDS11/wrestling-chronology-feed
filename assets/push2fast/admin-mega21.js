const E=(tag,text='',cls='')=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
};
const B=(text,run)=>{
  const n=E('button',text,'act secondary');n.type='button';n.onclick=run;return n;
};
const date=n=>n?new Date(n*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const api=(R,action,data={})=>{
  const payload={...data};
  if(action==='ratings_approve'){
    const memberToken=R.jojoMemberSession?.token;
    if(!/^jm1_[A-Za-z0-9_-]{43}$/.test(memberToken||'')){
      throw new Error('Sessão da JOJO Library ausente ou inválida. Entre novamente.');
    }
    // token continua reservado à prévia Ratings; member_token autentica a conta.
    payload.member_token=memberToken;
  }
  return R.jojoAccount('community_mega21_'+action,payload);
};

export function notesLink(R,item,status){
  return B('Vincular ao show',async()=>{
    try{
      await api(R,'notes_link',{event_id:item.event_id,title:item.title,company:item.company,date:item.date});
      status.textContent='Show na fila da sincronização da Biblioteca.';
    }catch(error){status.textContent=error.message;}
  });
}

export function mountNotesLibrary(R,host){
  const box=E('details','','jc-panel');
  const status=E('p','','jc-note'),history=E('div');
  status.setAttribute('role','status');
  const enabled=E('input');enabled.type='checkbox';
  const interval=E('select');
  for(const [seconds,label] of [[1800,'30 min'],[3600,'1 h'],[10800,'3 h'],[21600,'6 h']])
    interval.add(new Option(label,String(seconds)));
  const config=E('div','','rc5-card-actions');
  const on=E('label','Ativar sincronização');on.prepend(enabled);
  const every=E('label','Intervalo');every.append(interval);config.append(on,every);

  const progressPanel=E('section','','jc-inline-progress jc-panel');progressPanel.hidden=true;
  const progressBody=E('div');
  const progressTitle=E('h2','Sincronização com a Biblioteca');
  const progressText=E('p','','jc-note');progressText.setAttribute('role','status');progressText.setAttribute('aria-live','polite');
  const progressBar=E('progress');progressBar.max=100;progressBar.removeAttribute('value');
  progressBar.setAttribute('aria-label','Progresso da sincronização');
  const progressDetails=E('div');
  const progressClose=B('Ocultar progresso',()=>{progressPanel.hidden=true;});
  progressClose.disabled=true;
  progressBody.append(progressTitle,progressText,progressBar,progressDetails,progressClose);
  progressPanel.append(progressBody);
  const showProgress=()=>{progressPanel.hidden=false;progressPanel.scrollIntoView({behavior:'smooth',block:'nearest'});};

  const metric=(...values)=>{
    for(const value of values){
      if(value!==undefined&&value!==null&&value!==''&&Number.isFinite(Number(value)))return Number(value);
    }
    return null;
  };
  const snapshot=out=>{
    const work=out?.work||out?.queue||{},counts=out?.counts||{};
    return {
      queued:metric(work.queued,out?.queued,out?.pendingCount,out?.pendingToSync,counts.queued,counts.pending,counts.waiting),
      working:metric(work.working,out?.working,counts.working),
      done:metric(work.done,out?.done,counts.done,counts.completed),
      error:metric(work.error,out?.error,counts.error,counts.failed),
      requested:metric(out?.requested,out?.accepted,out?.scheduled,out?.queuedNow)
    };
  };
  const describe=s=>{
    const fields=[
      s.queued===null?'Na fila: não informado':'Na fila: '+s.queued,
      s.working===null?'Em execução: não informado':'Em execução: '+s.working,
      s.done===null?'Concluídas: não informado':'Concluídas: '+s.done,
      s.error===null?'Com falha: não informado':'Com falha: '+s.error
    ];
    return fields.join(' · ');
  };
  function paint(out){
    enabled.checked=!!out.enabled;
    interval.value=String(out.interval||1800);
    const counts=Object.entries(out.counts||{}).map(([key,value])=>key+' '+value);
    const s=snapshot(out);
    status.textContent=[
      out.enabled?'Ativa':'Desativada',out.pendingRun?'Rodada solicitada':'',
      describe(s),'Último ciclo '+date(out.lastAt),'Próxima avaliação '+date(out.nextAt)
    ].filter(Boolean).join(' · ');
    history.replaceChildren();
    const quota=out.searchBudget;
    if(quota){
      const data=quota.observed||{};
      history.append(E('p',['Tavily',quota.dayReservations+'/'+quota.dayLimit+' reservas em 24 h',
        quota.monthReservations+'/'+quota.monthLimit+' reservas no mês',
        (data.completed||0)+' respostas · '+(data.failed||0)+' falhas',
        (quota.attemptsStarted||0)+' inícios observados',
        (quota.legacyReservations||0)+' reservas antigas sem telemetria',
        ((data.orphan_reserved||0)+(data.unknown_after_start||0))+' sem desfecho observável',
        quota.state==='waiting'?'Liberação '+date(quota.nextAt):'',quota.state==='unavailable'?'Histórico indisponível':'',
        'Unidades do provedor não informadas'].filter(Boolean).join(' · '),'jc-note'));
    }
    if(counts.length)history.append(E('p','Contadores Oracle: '+counts.join(' · '),'jc-note'));
    for(const item of out.recent||[]){
      const detail=item.detail||{};
      const parts=[item.event_id,item.status,item.reason,date(item.when)];
      if(detail.added)parts.push(detail.added+' lutas inseridas como parciais');
      if(detail.linked_won||detail.linked_cage)parts.push((detail.linked_won||0)+' WON · '+(detail.linked_cage||0)+' CAGEMATCH');
      history.append(E('p',parts.join(' · '),'jc-note'));
    }
  }
  const run=(action,data=()=>({}))=>async()=>{
    try{paint(await api(R,action,data()));}
    catch(error){status.textContent=error.message;}
  };
  const saveConfig=B('Salvar configuração',async()=>{
    saveConfig.disabled=true;
    try{
      await api(R,'notes_config',{enabled:enabled.checked,interval:Number(interval.value)});
      paint(await api(R,'notes_status'));
    }catch(error){status.textContent=error.message;}
    finally{saveConfig.disabled=false;}
  });
  const updateProgress=B('Atualizar progresso',async()=>{
    updateProgress.disabled=true;
    progressTitle.textContent='Progresso da sincronização';
    progressText.textContent='Consultando os números atuais na Oracle…';
    progressBar.removeAttribute('value');progressDetails.replaceChildren();
    progressClose.disabled=true;
    showProgress();
    try{
      const out=await api(R,'notes_status');paint(out);
      const s=snapshot(out);
      progressBar.value=100;
      progressText.textContent='Estado atual da fila: '+describe(s);
      const saved=out.saved||{};
      progressDetails.append(E('p','Registros armazenados: WON '+(saved.won??'—')+
        ' · CAGEMATCH lutas '+(saved.cage_match??'—')+' · CAGEMATCH shows '+(saved.cage_show??'—'),'jc-note'));
    }catch(error){progressBar.value=0;progressText.textContent='Falha ao consultar: '+error.message;}
    finally{progressClose.disabled=false;updateProgress.disabled=false;}
  });
  const syncNow=B('Sincronizar agora',async()=>{
    syncNow.disabled=true;progressClose.disabled=true;
    progressTitle.textContent='Sincronização da Biblioteca';
    progressText.textContent='Conferindo quantos itens estão pendentes antes de iniciar…';
    progressBar.removeAttribute('value');progressDetails.replaceChildren();
    showProgress();
    try{
      const before=await api(R,'notes_status');paint(before);
      const prior=snapshot(before);
      progressText.textContent='Preparando a sincronização. '+describe(prior);
      const started=await api(R,'notes_run');
      const after=await api(R,'notes_status');paint(after);
      const current=snapshot(after),saved=after.saved||{};
      progressBar.value=100;
      const accepted=metric(started?.queuedNow,started?.requested,started?.accepted,started?.scheduled,started?.added);
      progressText.textContent=(accepted!==null
        ?'A Oracle aceitou '+accepted+' nova(s) consulta(s) para a fila.'
        :prior.queued!==null
          ?'A fila já tinha '+prior.queued+' consulta(s) pendente(s) antes do acionamento; a resposta não informou quantas novas foram adicionadas.'
          :'A solicitação foi enviada, mas a Oracle não informou a contagem exata de itens adicionados à fila.')+
        ' Estado após iniciar: '+describe(current)+'.';
      progressDetails.append(E('p','Totais armazenados: WON '+(saved.won??'—')+
        ' · CAGEMATCH lutas '+(saved.cage_match??'—')+' · CAGEMATCH shows '+(saved.cage_show??'—'),'jc-note'));
      progressDetails.append(E('p','Última execução: '+date(after.lastAt)+' · Próxima avaliação: '+date(after.nextAt),'jc-note'));
    }catch(error){progressBar.value=0;progressText.textContent='Falha ao iniciar a sincronização: '+error.message;}
    finally{progressClose.disabled=false;syncNow.disabled=false;}
  });
  const heading=E('summary','Sincronização automática com a Biblioteca');
  config.append(saveConfig,syncNow,updateProgress);
  box.append(heading,config,status,history,progressPanel);
  box.addEventListener('toggle',()=>{if(box.open)run('notes_status')()});
  host.append(box);

  const show=E('details','','jc-panel'),info=E('p','','jc-note'),check=E('input');check.type='checkbox';
  const label=E('label','Ativar CAGEMATCH · notas gerais e atualização local 3.7');label.prepend(check);
  const load=async(action='show_status',body={})=>{
    try{
      const d=await api(R,action,body);check.checked=!!d.enabled;
      info.textContent=[
        d.enabled?'Ativo':'Desativado',
        d.authorizedDirect?'Acesso direto autorizado na configuração':'Somente bases locais autorizadas; acesso direto desativado',
        'Notas gerais cadastradas: '+d.totalSaved,
        d.last?.state==='waiting_for_authorized_source'?'Aguardando fonte local autorizada':'',
        'Próxima busca inicial: '+date(d.nextAt),
        'Atualização 3.7: '+(d.refresh37?.last?.state||'aguardando primeira rodada'),
        'Próxima rodada: '+date(d.refresh37?.nextAt),
        'Eventos com fonte autorizada: '+(d.refresh37?.last?.eligible??'—'),
        'Sem fonte autorizada: '+(d.refresh37?.last?.withoutAuthorizedSource??'—'),
        'Fila local: '+(d.refresh37?.last?.queued??'—'),
        'Atualizadas: '+(d.refresh37?.last?.show_updated||0)+' shows / '+(d.refresh37?.last?.match_updated||0)+' lutas',
        ...Object.entries(d.counts||{}).map(([k,v])=>k+': '+v)
      ].join(' · ');
    }catch(e){info.textContent=e.message;}
  };
  show.append(E('summary','Operação CAGEMATCH · atualização 3.7'),
    E('p','Sem nota: 24h · até 7 dias: 2d · 8–30: 5d · 31–90: 14d · acima de 90: 30d. Meta conforme fontes autorizadas; até 15 eventos locais a cada 30 min.','jc-note'),
    label,B('Salvar configuração',()=>load('show_config',{enabled:check.checked})),B('Atualizar progresso',()=>load()),info);
  show.addEventListener('toggle',()=>{if(show.open)load();});host.append(show);
  mountRatingsFree(R,host);
}
function mountTrustedSources(R,box){
 const details=E('details'),form=E('form'),status=E('p','','jc-note'),select=E('select');
 status.setAttribute('role','status');select.setAttribute('aria-label','Fonte cadastrada');
 const fields={};
 details.append(E('summary','Fontes confiáveis da Biblioteca'),select,form,status);
 for(const [name,label,type] of [['url','Endereço HTTPS','url'],['label','Nome','text'],
                                  ['description','Descrição','text']]){
  const field=E('input'),caption=E('label',label+' ');field.type=type;
  field.required=name!=='description';field.maxLength={url:600,label:100,description:300}[name];
  caption.append(field);form.append(caption);fields[name]=field;
 }
 const mode=E('select'),modeLabel=E('label','Modo ');
 mode.append(new Option('Manual','manual'),new Option('Automático','automatic'),new Option('Desativado','disabled'));
 modeLabel.append(mode);form.append(modeLabel);
 const rights=E('input'),complete=E('input'),flags=E('div');
 for(const [input,label] of [[rights,'Direitos de distribuição confirmados'],[complete,'Shows completos confirmados']]){
  input.type='checkbox';const caption=E('label',label);caption.prepend(input);flags.append(caption);
 }
 const save=E('button','Salvar fonte','act');save.type='submit';
 form.append(flags,save);mode.onchange=()=>{flags.hidden=mode.value!=='automatic';};
 let entries=new Map();
 select.onchange=()=>{
  const row=entries.get(select.value)||{};
  for(const name of Object.keys(fields))fields[name].value=row[name]||'';
  mode.value=row.mode||'manual';rights.checked=complete.checked=false;mode.onchange();
 };
 async function refresh(){
  const state=await R.jojoAccount('community_mega40_sources');
  let published={links:[]};
  try{published=await R.pfReadJson('./config/sites_confiaveis.json');}catch{}
  entries=new Map((published.links||[]).filter(row=>row.url&&!row.arquivo).map(row=>
   [row.url,{url:row.url,label:row.nome,description:row.descricao,mode:row.ativo===false?'disabled':'manual'}]));
  for(const row of [...(state.rows||[])].reverse()){
   if(row.previous&&row.previous!==row.url)entries.delete(row.previous);
   entries.set(row.url,row);
  }
  select.replaceChildren(new Option('Nova fonte',''));
  for(const [url,row] of entries)select.add(new Option(row.label+' · '+row.mode,url));
  select.onchange();
 }
 form.onsubmit=async event=>{
  event.preventDefault();save.disabled=true;
  try{
   await R.jojoAccount('community_mega40_source_save',{
    previous:select.value,url:fields.url.value,label:fields.label.value,description:fields.description.value,
    mode:mode.value,rightsConfirmed:rights.checked,fullShowsConfirmed:complete.checked
   });
   status.textContent='Fonte registrada na Oracle. A próxima sincronização atualiza a configuração do GitHub.';
   await refresh();
  }catch(error){status.textContent=error.message;}
  finally{save.disabled=false;}
 };
 mode.onchange();
 details.addEventListener('toggle',()=>{if(details.open)refresh().catch(error=>{status.textContent=error.message;});});
 box.append(details);
}

export function mountSourceReview(R,host){
  const box=E('details','','jc-panel'),status=E('p','','jc-note'),listing=E('div'),kind=E('select');
  box.append(E('summary','Descoberta e revisão de fontes'));
  const toggle=E('input');toggle.type='checkbox';
  const label=E('label','Ativar descoberta local');label.prepend(toggle);
  kind.append(new Option('Todas as fontes',''),new Option('Metadados','metadata'),new Option('Vídeo','video'));
  kind.setAttribute('aria-label','Tipo de fonte');
  const controls=E('div','','rc5-card-actions');controls.append(label,kind);
  function paint(out){
    toggle.checked=out.enabled;
    status.textContent=[out.enabled?'Ativa':'Desativada',out.pending?'Rodada solicitada':'',
      'Última rodada '+date(out.lastAt),'Próxima '+date(out.nextAt),
      (out.last?.new||0)+' novas para revisão'].filter(Boolean).join(' · ');
    listing.replaceChildren();
    for(const item of out.rows||[]){
      const row=E('div','','mega21-party-row');
      row.append(E('strong',item.evidence?.label||new URL(item.url).hostname),
        E('small',[item.kind,item.state,(item.evidence?.years||[]).join(', ')].filter(Boolean).join(' · ')));
      const link=E('a','Ver fonte ↗');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link);
      row.append(B('Confirmar permissão',()=>{if(confirm('Confirma que há autorização documentada para o uso desta fonte?'))run('sources_review',{id:item.id,decision:'approved',authorized:true})()}),
        B('Recusar',run('sources_review',{id:item.id,decision:'rejected'})));
      listing.append(row);
    }
  }
  function run(action,data={}){
    return async()=>{try{paint(await api(R,action,{...data,kind:kind.value}));}catch(error){status.textContent=error.message;}};
  }
  controls.append(B('Salvar configuração',()=>run('sources_config',{enabled:toggle.checked})()),B('Solicitar rodada',run('sources_scan')),B('Atualizar',run('sources_status')));
  kind.onchange=run('sources_status');box.append(controls,status,listing);mountTrustedSources(R,box);
  box.addEventListener('toggle',()=>{if(box.open)run('sources_status')()});
  host.after(box);
}


function mountRatingsFree(R,host){
  const panel=E('details','','jc-panel'),stat=E('p','','jc-note'),recent=E('div'),sources=E('div'),report=E('p','','jc-note'),list=E('div');
  report.setAttribute('role','status');report.setAttribute('aria-live','polite');
  function showResult(message,kind='info'){
    report.textContent=message;
    report.dataset.state=kind;
    report.setAttribute('role',kind==='error'?'alert':'status');
    report.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  const publishPanel=E('section','','jc-inline-progress jc-panel');publishPanel.hidden=true;
  const publishBody=E('div');
  const publishTitle=E('h2','PUBLICAÇÃO DIRETA · WON E BASES LOCAIS');
  const publishText=E('p','','jc-note');publishText.setAttribute('role','status');publishText.setAttribute('aria-live','polite');
  const publishBar=E('progress');publishBar.max=100;publishBar.removeAttribute('value');
  publishBar.setAttribute('aria-label','Progresso da publicação das notas');
  const publishRows=E('div');
  const publishClose=B('Ocultar progresso',()=>{publishPanel.hidden=true;});publishClose.disabled=true;
  publishBody.append(publishTitle,publishText,publishBar,publishRows,publishClose);
  publishPanel.append(publishBody);
  const showPublishProgress=()=>{publishPanel.hidden=false;publishPanel.scrollIntoView({behavior:'smooth',block:'nearest'});};
  panel.append(E('summary','Operação Ratings FREE · WON e bases locais'));
  const won=E('input');won.type='checkbox';const local=E('input');local.type='checkbox';
  const wl=E('label','WON Wikipédia · até 5 shows / 30 min');wl.prepend(won);
  const ll=E('label','Publicar evidências locais aprovadas');ll.prepend(local);
  const controls=E('div','','rc5-card-actions');controls.append(wl,ll);
  const publishDirect=B('PUBLICAR DIRETO',publishExisting);
  controls.append(B('Salvar configuração',saveConfig),publishDirect,B('Atualizar progresso',load));
  const words={identity:'Identidade divergente',conflict:'Valores conflitantes',reference:'Referência inválida',match_reference_missing:'Sem referência individual CAGEMATCH',invalid:'Nota inválida',ambiguous_event:'Evento duplicado/ambíguo: exige vinculação manual',missing_event:'Evento não localizado no catálogo',missing_match:'Luta não localizada no card',not_realized:'Evento ainda não realizado',no_reference:'Sem referência verificável'};
  const dict=(o={})=>Object.entries(o).map(([k,v])=>(words[k]||k)+': '+v).join(' · ');
  async function load(){try{
    const d=await api(R,'ratings_status');won.checked=d.won.enabled;local.checked=d.local.enabled;
    const t=d.won.totals||{};
    stat.textContent=[d.paused?'Pausa global ativa':'', 'WON '+(d.won.enabled?'ativo':'desativado'), 'Shows consultados '+(t.processed||0),'Notas citadas '+(t.found||0),'Novas vinculadas '+(t.linked||0),'Revisão '+(t.review||0),'Chamadas Wikimedia '+(t.calls||0),'Tavily 0 · Serper 0','Próxima elegibilidade '+date(d.won.nextAt),'Última rodada '+date(d.won.lastAt),d.won.last?.state||'Ainda sem rodada','Aprovações locais '+d.local.approvals,'Vínculos locais '+dict(d.local.linked),'Shows CAGEMATCH: '+d.show.totalSaved+' cadastrados; '+d.show.inbox+' na base de importação'].filter(Boolean).join(' · ');
    recent.replaceChildren();for(const r of d.won.recent||[]){const a=r.detail||{};recent.append(E('p',[r.event_id,r.state,(a.mentions||0)+' citadas',(a.linked||0)+' novas',(a.review||0)+' revisão',a.page?'Wikipédia: '+a.page:''].filter(Boolean).join(' · '),'jc-note'));}
    for(const receipt of d.receipts||[]){
      const row=E('p',[date(receipt.checked),receipt.title,receipt.label,receipt.score+'★',receipt.provider,receipt.match_id].join(' · '),'jc-note');
      row.dataset.ratingValue='';
      const link=E('a','Fonte ↗');link.href=receipt.source;link.target='_blank';link.rel='noopener noreferrer';
      row.append(' ',link,' ',B('Ver card',()=>R.jcOpenEvent(receipt.event_id)));recent.append(row);
    }
  }catch(e){stat.textContent=e.message;}}
  async function config(kind,enabled){try{await api(R,'ratings_config',{kind,enabled});await load();}catch(e){stat.textContent=e.message;}}
  const duplicates=E('details','','jc-panel'),summary=E('summary','Prévia de possíveis eventos duplicados'),dupeRows=E('div');
  let dupeOffset=0;
  async function audit(target){
    try{
      const out=await R.jojoAccount('community_mega30_event_duplicates',{offset:target});
      dupeOffset=out.offset;
      dupeRows.replaceChildren(E('p',out.total+' grupos no catálogo atual.'));
      for(const item of out.rows){
        const group=E('details');
        group.append(E('summary',item.date+' · '+item.title));
        for(const event of item.events){
          group.append(E('p',[event.title,event.id,event.alias?'Alias comprovado para '+event.alias:'Revisão',
            ...Object.entries(event.dependencies||{}).map(([name,count])=>name+' '+count)].join(' · '),'jc-note'));
        }
        dupeRows.append(group);
      }
      next.disabled=out.offset+15>=out.total;prev.disabled=out.offset===0;
    }catch(error){dupeRows.textContent=error.message;}
  }
  const prev=B('Anterior',()=>audit(Math.max(0,dupeOffset-15))),next=B('Próxima',()=>audit(dupeOffset+15));
  prev.disabled=true;next.disabled=true;
  duplicates.append(summary,dupeRows,prev,next);
  duplicates.addEventListener('toggle',()=>{if(duplicates.open)audit(dupeOffset)});
  host.append(duplicates);
  const source=E('select'),field=E('select');for(const x of ['wrestlingbi','historical_won','extra_csv','cache','authorized_export'])source.add(new Option(x,x));for(const [x,y] of [['won','WON'],['cage','CAGEMATCH lutas']])field.add(new Option(y,x));
  const doc=E('input');doc.type='text';doc.maxLength=800;doc.minLength=16;doc.required=true;doc.autocomplete='off';doc.placeholder='Referência da autorização/licença dos dados';doc.setAttribute('aria-label','Documento de permissão de reuso');
  const docLabel=E('label','Referência da autorização/licença (obrigatória; mínimo de 16 caracteres)');docLabel.append(doc);
  const docHint=E('p','Informe uma referência real do documento que comprova a permissão de reutilização. Sem esse registro, a aprovação não será enviada.','jc-note');
  const confirmUse=E('input');confirmUse.type='checkbox';const cl=E('label','Conferi a procedência e possuo permissão documentada de reutilização');cl.prepend(confirmUse);
  let preview=null;
  const linkedCount=status=>{
    const won=Number(status?.won?.totals?.linked)||0;
    const local=Object.values(status?.local?.linked||{}).reduce((sum,value)=>{
      if(Number.isFinite(Number(value)))return sum+Number(value);
      if(value&&typeof value==='object')return sum+(Number(value.linked)||Number(value.count)||0);
      return sum;
    },0);
    return won+local;
  };
  const approval=B('Aprovar lote conferido',async()=>{
    if(!preview){showResult('Gere primeiro a prévia do lote.','error');return;}
    if(!(Number(preview.pending)>0)){showResult('A prévia não contém evidências pendentes para aprovação.','error');return;}
    if(!confirmUse.checked){showResult('Marque a confirmação de procedência e de permissão documentada antes de aprovar.','error');return;}
    const authorization=doc.value.trim();
    if(authorization.length<16){showResult('Preencha “Referência da autorização/licença” com pelo menos 16 caracteres. O campo está vazio ou curto demais.','error');doc.focus();return;}
    approval.disabled=true;
    const reviewed=preview;
    report.textContent='Validando lote e registrando a aprovação…';
    try{
      const result=await api(R,'ratings_approve',{source:reviewed.source,field:reviewed.field,token:reviewed.token,document:authorization,confirmed:true});
      const approved=Number(result.approvedNow)||0;
      const linked=Number(result.publishedNow)||0;
      const publicationResults=Array.isArray(result.publishResults)?result.publishResults:[];
      const deferred=publicationResults.filter(x=>!['published','no_new_link'].includes(x.state));
      preview=null;confirmUse.checked=false;doc.value='';
      if(linked>0){
        report.textContent='✅ Aprovação e publicação direta concluídas: '+approved+' evidência(s) aprovada(s), '+linked+' nova(s) nota(s) vinculada(s) aos cards.';
        if(deferred.length)report.textContent+=' Alguns eventos ficaram sem publicação imediata: '+deferred.map(x=>x.event_id+' ('+x.state+')').join(', ')+'.';
      }else{
        const blocked=Object.entries(reviewed.blocked||{}).filter(([,count])=>Number(count)>0).map(([key,count])=>(words[key]||key)+': '+count).join(' · ');
        const states=publicationResults.map(x=>x.event_id+' ('+x.state+')').join(', ');
        report.textContent='⚠️ '+approved+' evidência(s) aprovada(s), mas nenhuma nota nova foi confirmada nos cards. '+(states?'Resultado por evento: '+states+'. ':'')+(blocked?'Bloqueios da prévia: '+blocked+'. ':'')+'As aprovações foram preservadas; use “PUBLICAR DIRETO” para tentar novamente.';
      }
      showResult(report.textContent,linked>0&&deferred.length===0?'success':'warning');
      await load();
    }catch(e){showResult('Falha ao aprovar/publicar o lote: '+(e?.message||String(e)),'error');}
    finally{approval.disabled=!preview||!(preview.pending>0);}
  });
  approval.disabled=true;
  function invalidate(){preview=null;approval.disabled=true;confirmUse.checked=false;doc.value='';list.replaceChildren();report.textContent='';}
  source.onchange=invalidate;field.onchange=invalidate;
  async function saveConfig(){
    const save=controls.querySelector('button');
    if(save)save.disabled=true;
    try{
      await api(R,'ratings_config',{kind:'won',enabled:won.checked});
      await api(R,'ratings_config',{kind:'local',enabled:local.checked});
      await load();
      report.textContent='Configuração WON e bases locais salva na Oracle.';
    }catch(error){showResult('Falha ao salvar configuração: '+error.message,'error');}
    finally{if(save)save.disabled=false;}
  }
  async function publishExisting(){
    publishDirect.disabled=true;publishClose.disabled=true;
    publishTitle.textContent='PUBLICAÇÃO DIRETA · FILA POR SHOW';
    publishText.textContent='Consultando as aprovações existentes e preparando a fila…';
    publishBar.value=0;publishRows.replaceChildren();
    showPublishProgress();
    let totalLinked=0,processed=0,failures=0;
    try{
      const plan=await api(R,'ratings_publish_plan');
      if(plan.state==='local_disabled'||plan.state==='paused'){
        publishText.textContent=plan.state==='local_disabled'
          ?'Publicação não iniciada: ative “Publicar evidências locais aprovadas” e salve a configuração.'
          :'Publicação não iniciada: a pausa global está ativa.';
        publishBar.value=0;report.textContent=publishText.textContent;
        showResult(report.textContent,'warning');
        return;
      }
      const events=Array.isArray(plan.events)?plan.events:[];
      const total=events.length;
      const plannedNotes=Number(plan.notesTotal)||events.reduce((sum,item)=>sum+(Number(item.approved)||0),0);
      if(!total){
        publishText.textContent='Nenhum show com aprovação local pendente para publicação. Estado: '+(plan.state||'sem resultado')+'.';
        publishBar.value=100;report.textContent=publishText.textContent;
        showResult(report.textContent,'warning');
        return;
      }
      publishText.textContent='Fila preparada: '+total+' show(s) e '+plannedNotes+
        ' evidência(s) aprovada(s). Publicando um show por vez na Oracle…';
      for(const item of events){
        const current=processed+1;
        publishText.textContent='Show '+current+' de '+total+': '+item.event_id+
          ' · '+(Number(item.approved)||0)+' evidência(s) na fila…';
        try{
          const out=await api(R,'ratings_publish_event',{event_id:item.event_id});
          const results=Array.isArray(out.results)?out.results:[];
          const detail=results.find(row=>String(row.event_id)===String(item.event_id))||results[0]||{};
          const linked=Number(out.linkedNow)||Number(detail.linkedNow)||0;
          const state=detail.state||out.state||'unknown';
          totalLinked+=linked;
          if(!['published','no_new_link','done'].includes(state))failures++;
          publishRows.append(E('p',[
            item.event_id,state,linked+' nota(s) efetivamente vinculada(s)',
            Number(item.approved||0)+' aprovada(s)',
            detail.reason||detail.error||''
          ].filter(Boolean).join(' · '),'jc-note'));
          if(out.state==='local_disabled'||out.state==='paused'){
            publishText.textContent=out.state==='local_disabled'
              ?'A publicação foi interrompida: as bases locais foram desativadas.'
              :'A publicação foi interrompida pela pausa global.';
            processed++;
            publishBar.value=Math.round(processed/total*100);
            break;
          }
        }catch(error){
          failures++;
          publishRows.append(E('p',item.event_id+' · falha: '+(error?.message||String(error)),'jc-note'));
        }
        processed++;
        publishBar.value=Math.round(processed/total*100);
        publishText.textContent=processed+' de '+total+' shows processados · '+totalLinked+
          ' nota(s) vinculada(s) · '+failures+' show(s) com falha ou revisão.';
      }
      await load();
      if(processed>=total){
        publishText.textContent='Fila concluída: '+processed+' show(s) processados · '+
          totalLinked+' nota(s) nova(s) confirmadas nos cards · '+failures+' resultado(s) que exigem revisão.';
      }
      report.textContent=publishText.textContent;
      showResult(report.textContent,totalLinked>0&&failures===0?'success':'warning');
    }catch(error){
      publishText.textContent='Falha ao preparar ou processar a fila: '+(error?.message||String(error));
      showResult(publishText.textContent,'error');
    }finally{
      publishClose.disabled=false;publishDirect.disabled=false;
    }
  }
  const previewBtn=B('Prévia do lote',async()=>{
    invalidate();
    try{
      preview=await api(R,'ratings_preview',{source:source.value,field:field.value});
      const blocked=dict(preview.blocked);
      report.textContent=preview.pending+' elegível(is) ainda não aprovado(s)'+(blocked?' · Bloqueios: '+blocked:'');
      for(const r of preview.sample||[]){
        const row=E('p',[r.date,r.event,r.label,r.score].join(' · '),'jc-note');
        const a=E('a',' Fonte ↗');a.href=r.reference;a.target='_blank';a.rel='noopener noreferrer';row.append(a);list.append(row);
      }
      approval.disabled=!(preview.pending>0);
    }catch(e){report.textContent='Falha na prévia: '+e.message;}
  });
  sources.append(E('h4','Revisão em lote por fonte e tipo de nota'),E('p','A licença do software não concede por si só direitos sobre dados de terceiros. Nenhuma fonte em review_required é liberada automaticamente. IDs internos dos CSVs não são referências CAGEMATCH.','jc-note'),source,field,previewBtn,report,list,docLabel,docHint,cl,approval);
  panel.append(controls,stat,recent,sources,publishPanel);panel.addEventListener('toggle',()=>{if(panel.open)load();});host.append(panel);

  const showsPanel=E('details','','jc-panel'),showsSummary=E('summary','Notas de show importadas · preencher catálogo'),showsStatus=E('p','','jc-note'),showsList=E('div');
  let importedShows=[];
  showsStatus.setAttribute('role','status');
  const showReload=B('Atualizar shows',loadImportedShows);
  const showFill=B('Preencher shows selecionados',fillSelectedShows);
  const showActions=E('div','','rc5-card-actions');showActions.append(showReload,showFill);
  function showKey(item){return String(item.event_id||item.id||'');}
  async function loadImportedShows(){
    showReload.disabled=true;showsStatus.textContent='Consultando os shows importados na Oracle…';
    try{
      const out=await R.jojoAccount('community_rc9_ratings_rows');
      const rows=Array.isArray(out.rows)?out.rows:[];
      const unique=new Map();
      for(const item of rows){
        if(item.ratingType!=='event')continue;
        const id=showKey(item);if(!id)continue;
        if(!unique.has(id))unique.set(id,item);
      }
      importedShows=[...unique.values()].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
      showsStatus.textContent=importedShows.length+' show(s) já importados. Selecione quais deseja enviar para preenchimento do catálogo.';
      showsList.replaceChildren();
      if(!importedShows.length)showsList.append(E('p','Nenhum registro de nota geral de show foi retornado pela Oracle.','jc-note'));
      for(const item of importedShows){
        const row=E('div','','mega21-party-row');
        const check=E('input');check.type='checkbox';check.dataset.showId=showKey(item);
        const name=E('strong',item.title||item.label||showKey(item));
        const meta=E('small',[
          String(item.company||'').toUpperCase(),item.date,
          Number.isFinite(Number(item.cage))?'CAGEMATCH '+item.cage+'/10':'Nota de show importada'
        ].filter(Boolean).join(' · '));
        const text=E('div');text.append(name,meta);
        row.append(check,text,B('Preencher',()=>fillShows([item])));
        showsList.append(row);
      }
    }catch(error){showsStatus.textContent='Falha ao consultar shows importados: '+error.message;}
    finally{showReload.disabled=false;}
  }
  async function fillShows(items){
    const events=items.map(item=>({
      id:showKey(item),title:item.title||item.label||'',company:item.company||'',
      date:item.date||'',kind:item.kind||''
    })).filter(item=>item.id);
    if(!events.length){showsStatus.textContent='Nenhum show válido foi selecionado.';return;}
    showFill.disabled=true;showReload.disabled=true;
    showsStatus.textContent='Enviando '+events.length+' show(s) para preenchimento do catálogo…';
    try{
      const out=await R.jcCall('sync',{events});
      const accepted=Number(out.queued??out.accepted??out.requested);
      showsStatus.textContent=(Number.isFinite(accepted)?accepted:events.length)+
        ' show(s) enviado(s) para preenchimento. A operação foi aceita pela Oracle.';
      if(out.message)showsStatus.textContent+=' '+out.message;
    }catch(error){showsStatus.textContent='Falha ao solicitar preenchimento: '+error.message;}
    finally{showFill.disabled=false;showReload.disabled=false;}
  }
  function fillSelectedShows(){
    const selected=[...showsList.querySelectorAll('input[type="checkbox"]:checked')]
      .map(input=>importedShows.find(item=>showKey(item)===input.dataset.showId)).filter(Boolean);
    return fillShows(selected);
  }
  showsPanel.append(showsSummary,
    E('p','Lista de shows com notas gerais já importadas. Use “Preencher” para um show ou selecione vários.','jc-note'),
    showActions,showsStatus,showsList);
  showsPanel.addEventListener('toggle',()=>{if(showsPanel.open)loadImportedShows();});
  host.append(showsPanel);

  // CAGEMATCH Top 100 browser export + one-confirmation batch import.
  const cagematchPanel=E('details','','jc-panel');
  const cagematchSummary=E('summary','Importação em lote do CAGEMATCH · Top 100 PPVs');
  const cagematchStatus=E('p','','jc-note');
  const cagematchProgress=E('progress');
  cagematchProgress.max=20;cagematchProgress.value=0;cagematchProgress.hidden=true;
  cagematchStatus.setAttribute('role','status');cagematchStatus.setAttribute('aria-live','polite');
  const cagematchRows=E('div');
  const cagematchFile=E('input');cagematchFile.type='file';cagematchFile.accept='.json,application/json';
  cagematchFile.setAttribute('aria-label','Arquivo JSON exportado do CAGEMATCH');
  const cagematchFileLabel=E('label','1) Selecione o JSON exportado do CAGEMATCH ');cagematchFileLabel.append(cagematchFile);
  const cagematchScan=B('2) Analisar até 20 PPVs',scanCagematch);
  const cagematchImport=B('3) Importar todas as correspondências seguras',importCagematchBatch);
  cagematchImport.disabled=true;
  const cagematchReload=B('Ver última análise',loadCagematchLast);
  const cagematchControls=E('div','','rc5-card-actions');
  cagematchControls.append(cagematchFileLabel,cagematchScan,cagematchImport,cagematchReload);
  let cagematchLastResult=null;

  function paintCagematch(out){
    cagematchLastResult=out||null;
    const counts=out?.counts||{};
    cagematchStatus.textContent=[
      'Fonte: CAGEMATCH · média da comunidade',
      'Linhas válidas '+(out?.totalIndexRecords||0)+' / até 100',
      'Correspondências seguras '+(counts.found||0),
      'Casos ambíguos '+(counts.review_required||0),
      'Fora do Top 100 '+(counts.not_in_top100||0),
      'Exportação indisponível '+(counts.unavailable||0),
      'Última análise '+(out?.checkedAt||'—'),
      out?.auditWarning||''
    ].filter(Boolean).join(' · ');
    cagematchRows.replaceChildren();
    const found=(out?.rows||[]).filter(item=>item.state==='found');
    cagematchImport.disabled=!found.length;
    cagematchImport.textContent='3) Importar '+found.length+' correspondência(s) segura(s) em lote';
    for(const item of out?.rows||[]){
      const row=E('div','','mega21-party-row');
      row.append(E('strong',item.title||item.event_id||'Show sem título'));
      const meta=E('small',[
        String(item.company||'').toUpperCase(),item.date,
        item.state==='found'
          ?'CAGEMATCH '+Number(item.score).toFixed(2)+'/10 · '+item.votes+' votos · entra no lote'
          :item.state==='review_required'?'Correspondência ambígua · fica fora do lote automático'
          :item.state==='not_in_top100'?'Fora do Top 100 consultado; não significa sem nota no CAGEMATCH'
          :item.state==='unavailable'?'Exportação CAGEMATCH indisponível'
          :item.state
      ].filter(Boolean).join(' · '));
      row.append(meta,E('p',item.reason||'','jc-note'));
      if(item.state==='found'){
        const sourceLink=E('a','Abrir evento no CAGEMATCH ↗');
        sourceLink.href=item.sourceUrl;sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';
        row.append(sourceLink);
      } else if(item.state==='review_required'){
        for(const candidate of item.candidates||[]){
          const possible=E('p',candidate.title+' · '+candidate.date+' · '+candidate.rating+'/10 · '+candidate.votes+' votos','jc-note');
          const link=E('a','Abrir candidato ↗');
          link.href=candidate.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
          possible.append(' ',link);row.append(possible);
        }
      }
      cagematchRows.append(row);
    }
    if(!(out?.rows||[]).length)cagematchRows.append(E('p','Nenhum resultado disponível ainda.','jc-note'));
  }

  async function loadCagematchLast(){
    cagematchReload.disabled=true;
    try{
      const out=await api(R,'ratings_cagematch_stats_last');
      if(out?.state==='done'||out?.state==='unavailable')paintCagematch(out);
      else cagematchStatus.textContent='Nenhuma análise CAGEMATCH executada ainda.';
    }catch(error){cagematchStatus.textContent='Falha ao consultar a última análise: '+error.message;}
    finally{cagematchReload.disabled=false;}
  }

  const cmNorm=value=>String(value||'').normalize('NFKD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[\u200b-\u200d\ufeff]/g,'')
    .toLowerCase().replace(/\b(?:19|20)\d{2}\b/g,' ')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function cmIsPpv(item){
    try{if(typeof R.isPpv==='function'&&R.isPpv(item))return true;}catch{}
    return /\b(?:ppv|ple|pay per view|premium live event)\b/i.test(
      String([item.show,item.title,item.description,item.kind].join(' ')));
  }
  function cmRatedKey(item){
    return [String(item.company||item._company||'').toLowerCase(),
      String(item.date||'').slice(0,10),cmNorm(item.title||item.label)].join('|');
  }
  function isCagematchEventRating(item){
    const evidence=[
      item.provider,item.source,item.sourceName,item.ratingSource,item.label,
      item.cageSource,item.sourceUrl,item.url
    ].join(' ').toLowerCase();
    return evidence.includes('cagematch');
  }
  async function buildCagematchSample(){
    const sourceCompanies=['wwe','tna','wcw','njpw','ecw','stardom','nxt','aew',
      'ajpw','noah','roh','nwa','aaa','ddt','cmll','dragongate','tjpw','gcw','wxw','mlw','ovw'];
    const companies=sourceCompanies.filter(code=>Array.isArray(R.codes)&&R.codes.includes(code));
    if(!companies.length)throw new Error('Nenhum catálogo compatível está disponível neste runtime.');
    const existing=await R.jojoAccount('community_rc9_ratings_rows');
    const ratedIds=new Set(),ratedKeys=new Set();
    for(const item of existing.rows||[]){
      if(item.ratingType!=='event'||!isCagematchEventRating(item))continue;
      if(item.event_id||item.id)ratedIds.add(String(item.event_id||item.id));
      ratedKeys.add(cmRatedKey(item));
    }
    const byCompany=[];
    let loaded=0;
    for(const code of companies){
      cagematchStatus.textContent='Carregando catálogo '+(R.names?.[code]||code)+' ('+(loaded+1)+'/'+companies.length+')…';
      let fetchedRows=await R.fetchCompany(code);
      if(typeof R.mergeUpdates==='function')fetchedRows=R.mergeUpdates(code,fetchedRows);
      if(typeof R.mergeManualPpvs==='function')fetchedRows=R.mergeManualPpvs(code,fetchedRows);
      const rows=(Array.isArray(fetchedRows)?fetchedRows:[]).map(item=>({...item,_company:item._company||item.company||code}));
      const eligible=rows.filter(item=>{
        const company=String(item._company||item.company||code).toLowerCase();
        const id=String(item.id||'');
        const key=cmRatedKey({...item,company});
        return cmIsPpv(item)&&item.title&&/^\d{4}-\d{2}-\d{2}$/.test(String(item.date||''))&&
          (!id||!ratedIds.has(id))&&!ratedKeys.has(key);
      }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
      byCompany.push({code,rows:eligible});
      loaded++;
    }
    const selected=[],used=new Set();
    const add=(code,item)=>{
      if(!item)return;
      const id=String(item.id||R.watchId?.({...item,_company:code})||'');
      const key=code+'|'+String(item.date)+'|'+cmNorm(item.title);
      if(used.has(key)||!item.title||!item.date)return;
      used.add(key);
      selected.push({id,company:code,title:String(item.title),date:String(item.date).slice(0,10)});
    };
    for(const group of byCompany)add(group.code,group.rows[0]);
    for(const group of [...byCompany].reverse()){
      if(selected.length>=20)break;
      add(group.code,group.rows[group.rows.length-1]);
    }
    for(let index=1;selected.length<20&&index<Math.max(...byCompany.map(group=>group.rows.length),0);index++){
      for(const group of byCompany){
        if(selected.length>=20)break;
        add(group.code,group.rows[index]);
      }
    }
    return selected.slice(0,20);
  }

  async function scanCagematch(){
    cagematchScan.disabled=true;cagematchReload.disabled=true;cagematchImport.disabled=true;
    cagematchProgress.hidden=false;cagematchProgress.removeAttribute('value');
    cagematchRows.replaceChildren();
    cagematchStatus.textContent='Lendo a exportação do navegador e preparando até 20 PPVs sem nota CAGEMATCH…';
    try{
      const file=cagematchFile.files?.[0];
      if(!file)throw new Error('Primeiro exporte o Top 100 PPVs no CAGEMATCH e selecione o arquivo JSON aqui.');
      const exported=JSON.parse(await file.text());
      const records=Array.isArray(exported)?exported:exported.records;
      if(!Array.isArray(records))throw new Error('O JSON não contém a lista de eventos do CAGEMATCH.');
      const events=await buildCagematchSample();
      if(!events.length)throw new Error('Não encontrei PPVs sem nota CAGEMATCH nos catálogos.');
      cagematchProgress.max=events.length;cagematchProgress.value=0;
      cagematchStatus.textContent='Comparando '+events.length+' PPVs locais com '+records.length+' linhas exportadas do Top 100…';
      const out=await api(R,'ratings_cagematch_stats_scan',{events,records});
      cagematchProgress.value=events.length;
      paintCagematch(out);
      if(events.length<20)cagematchStatus.textContent+=' · Apenas '+events.length+' PPVs elegíveis foram encontrados.';
    }catch(error){
      cagematchProgress.value=0;
      cagematchStatus.textContent='Falha ao analisar exportação CAGEMATCH: '+error.message;
    }finally{cagematchScan.disabled=false;cagematchReload.disabled=false;}
  }

  async function importCagematchBatch(){
    const found=(cagematchLastResult?.rows||[]).filter(item=>item.state==='found');
    const rows=[],seen=new Set();
    for(const item of found){
      const eventUrl=String(item?.sourceUrl||'');
      const eventId=String(item?.cagematchEventId||'');
      const eventKey=String(item?.event_id||'');
      if(!eventKey||!Number.isFinite(Number(item.score))||
        Number(item.score)<0||Number(item.score)>10||
        !Number.isFinite(Number(item.votes))||Number(item.votes)<0||
        !/^\d+$/.test(eventId)||
        !/^https:\/\/www\.cagematch\.net\/\?id=1&nr=\d+$/.test(eventUrl)||seen.has(eventId))continue;
      seen.add(eventId);
      rows.push({
        event_id:item.event_id,company:item.company,date:item.date,title:item.title,
        label:'CAGEMATCH · média da comunidade · '+item.votes+' votos',
        cage:Number(item.score),cageSource:eventUrl,cageVotes:Number(item.votes),cageChecked:true,
        provider:'CAGEMATCH',ratingType:'event',cagematchEventId:eventId
      });
    }
    if(!rows.length){cagematchStatus.textContent='Não há correspondências seguras válidas para importar.';return;}
    const ambiguous=(cagematchLastResult?.rows||[]).filter(item=>item.state==='review_required').length;
    if(!confirm('Importar '+rows.length+' notas comunitárias CAGEMATCH em um único lote?'+
      (ambiguous?' '+ambiguous+' caso(s) ambíguo(s) ficarão separados para revisão.':'')+
      ' Nenhuma nota será pedida individualmente.'))return;
    cagematchImport.disabled=true;cagematchScan.disabled=true;
    cagematchStatus.textContent='Enviando '+rows.length+' notas em uma única operação…';
    try{
      const result=await R.jojoAccount('community_notes1929_import',{rows,authorized:true});
      const count=[result?.importedNow,result?.accepted,result?.imported,result?.count].find(value=>Number.isFinite(Number(value)));
      cagematchStatus.textContent='Lote enviado: '+(count===undefined?rows.length:Number(count))+
        ' nota(s) comunitária(s) processada(s) em uma única operação. Atualize a lista de notas para conferir os registros.';
      cagematchImport.textContent='Lote enviado · '+rows.length+' notas';
      await load();
    }catch(error){
      cagematchStatus.textContent='Falha ao importar o lote: '+error.message;
      cagematchImport.disabled=false;
    }finally{cagematchScan.disabled=false;}
  }

  cagematchPanel.append(cagematchSummary,
    E('p','Fluxo em lote: abra o Top 100 – only Pay Per Views no CAGEMATCH, use o favorito exportador e selecione o JSON aqui. A Library compara até 20 PPVs sem nota. Um único comando importa todas as correspondências de alta confiança; casos ambíguos ficam à parte. Média e votos são os da comunidade CAGEMATCH.','jc-note'),
    cagematchControls,cagematchProgress,cagematchStatus,cagematchRows);
  cagematchPanel.addEventListener('toggle',()=>{if(cagematchPanel.open)loadCagematchLast();});
  host.append(cagematchPanel);
}
