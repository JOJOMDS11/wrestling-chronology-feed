const E=(tag,text='',cls='')=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
};
const B=(text,run)=>{
  const n=E('button',text,'act secondary');n.type='button';n.onclick=run;return n;
};
const date=n=>n?new Date(n*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const api=(R,action,data={})=>R.jojoAccount('community_mega21_'+action,data);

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
  const heading=E('summary','Sincronização automática com a Biblioteca');
  const status=E('p','','jc-note'),history=E('div');
  status.setAttribute('role','status');
  const enabled=E('input');enabled.type='checkbox';
  const interval=E('select');
  for(const [seconds,label] of [[1800,'30 min'],[3600,'1 h'],[10800,'3 h'],[21600,'6 h']])
    interval.add(new Option(label,String(seconds)));
  const config=E('div','','rc5-card-actions');
  const on=E('label','Ativar sincronização');on.prepend(enabled);
  const every=E('label','Intervalo');every.append(interval);config.append(on,every);
  function paint(out){
    enabled.checked=out.enabled;interval.value=String(out.interval);
    const counts=Object.entries(out.counts||{}).map(([key,value])=>key+' '+value);
    status.textContent=[out.enabled?'Ativa':'Desativada',out.pendingRun?'Rodada solicitada':'',...counts,
      'Último ciclo '+date(out.lastAt),'Próxima avaliação '+date(out.nextAt)].filter(Boolean).join(' · ');
    history.replaceChildren();
    const quota=out.searchBudget;
    if(quota){
      const data=quota.observed||{};
      history.append(E('p',['Tavily',quota.dayReservations+'/'+quota.dayLimit+' reservas em 24 h',
        quota.monthReservations+'/'+quota.monthLimit+' reservas no mês',
        (data.completed||0)+' respostas · '+(data.failed||0)+' falhas',
        quota.state==='waiting'?'Liberação '+date(quota.nextAt):'',quota.state==='unavailable'?'Histórico indisponível':'',
        'Unidades do provedor não informadas'].filter(Boolean).join(' · '),'jc-note'));
    }
    for(const item of out.recent||[]){
      const detail=item.detail||{};
      const parts=[item.event_id,item.status,item.reason,date(item.when)];
      if(detail.added)parts.push(detail.added+' lutas inseridas como parciais');
      if(detail.linked_won||detail.linked_cage)parts.push((detail.linked_won||0)+' WON · '+(detail.linked_cage||0)+' CAGEMATCH');
      history.append(E('p',parts.join(' · '),'jc-note'));
    }
  }
  const run=(action,data=()=>({}))=>async()=>{try{paint(await api(R,action,data()));}catch(error){status.textContent=error.message;}};
  config.append(B('Salvar configuração',run('notes_config',()=>({enabled:enabled.checked,interval:Number(interval.value)}))),
    B('Sincronizar agora',run('notes_run')),B('Atualizar progresso',run('notes_status')));
  box.append(heading,config,status,history);
  box.addEventListener('toggle',()=>{if(box.open)run('notes_status')()});
  host.append(box);
  const show=E('details','','jc-panel'),info=E('p','','jc-note'),check=E('input');check.type='checkbox';
  const label=E('label','Ativar prioridade CAGEMATCH dos shows (até 2 eventos/hora)');label.prepend(check);
  const load=async(action='show_status',body={})=>{try{const d=await api(R,action,body);check.checked=d.enabled;info.textContent=[d.enabled?'Ativo':'Desativado',d.authorizedDirect?'Acesso direto autorizado na configuração':'Somente bases locais autorizadas; acesso direto desativado','Notas gerais cadastradas: '+d.totalSaved,'Próxima: '+date(d.nextAt),...Object.entries(d.counts||{}).map(([k,v])=>k+': '+v)].join(' · ');}catch(e){info.textContent=e.message;}};
  show.append(E('summary','Operação notas gerais · CAGEMATCH FREE'),label,B('Salvar configuração',()=>load('show_config',{enabled:check.checked})),B('Atualizar progresso',()=>load()),info);
  show.addEventListener('toggle',()=>{if(show.open)load();});host.append(show);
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
  kind.onchange=run('sources_status');box.append(controls,status,listing);
  box.addEventListener('toggle',()=>{if(box.open)run('sources_status')()});
  host.after(box);
}
