// Stitch: Transmissões — Gestão de Transmissões e Agenda. Admin-only view.
// Reuses the actual 1.9.40 form, state and permission-checked mutations.
function vkWatchSource(raw){try{let value=String(raw||'').trim();if(/^<iframe\b/i.test(value)){const match=value.match(/^<iframe\b[^>]*?\bsrc\s*=\s*([\"'])([^\"']+)\1[^>]*>\s*<\/iframe>$/i);if(!match)return null;value=match[2].replace(/&amp;/gi,'&')}const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;const host=u.hostname.toLowerCase();if(!['vkvideo.ru','www.vkvideo.ru','vk.ru','www.vk.ru'].includes(host))return null;let oid='',id='',time='',autoplay=false;const one=k=>{const values=u.searchParams.getAll(k);if(values.length>1)throw Error('duplicado');return values[0]||''};let m=u.pathname.match(/^\/video(-?\d+)_(\d+)\/?$/);if(m){oid=m[1];id=m[2];time=one('t');autoplay=one('autoplay')==='1'}else if(host.endsWith('vk.ru')&&u.pathname==='/video_ext.php'){oid=one('oid');id=one('id');time=one('t');autoplay=one('autoplay')==='1'}else return null;if(!/^-?\d{1,15}$/.test(oid)||!/^\d{1,20}$/.test(id)||time&&!/^(?=.{1,20}$)(?:\d{1,4}h)?(?:\d{1,2}m)?(?:\d{1,3}s)?$/.test(time)||time&&!/[hms]/.test(time))return null;const params=new URLSearchParams({oid,id,hd:'4'});if(time)params.set('t',time);if(autoplay)params.set('autoplay','1');return {id:oid+'_'+id,embed:'https://vk.ru/video_ext.php?'+params.toString()}}catch(_){return null}}
export function createLiveAdmin1941(R, helpers) {
  // The runtime assigns R.$ after create_live; resolve it only at call time.
  const $=id=>R.$(id), node=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
  const btn=(text,fn,cls='')=>{const b=node('button','la41-btn '+cls,text);b.type='button';b.onclick=fn;return b};
  let tab='windows', state=null, status='next', company='all', period='all', query='', searchInput=null, controls=null, agenda=null, scheduleOpen=false;
  const fmt=(s,options)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',...options}).format(new Date(s*1000));
  const date=e=>e.date||(e.start?R.jojoLiveDate(0,new Date(e.start*1000)):'');
  const co=e=>String(R.jl13Company(e)||e.company||e.promotion||'').toUpperCase()||'—';
  const kind=e=>helpers.off(e,state)?'off':e.archived194||e.end&&e.end<=state.serverTime?'ended':e.start&&e.start<=state.serverTime&&state.serverTime<e.end&&state.active&&(state.current||[]).some(w=>w.id===e.id&&!w.test)?'live':'scheduled';
  const sources=e=>R.jl171Sources(e,state);
  const available=e=>sources(e).filter(s=>R.jlPlayerURL(s.url,s.player)||!!vkSpec(s.url));
  const labels={off:'Não transmitir',ended:'Encerrado previsto',live:'Em horário de transmissão',scheduled:'Agendado'};
  const VENDAS_API='https://jojovendas.vercel.app';
  const ppvSourceTypes=new Set(['iframe','mp4','hls','dash']);
  const ppvSources=e=>available(e).filter(source=>ppvSourceTypes.has(String(source.player||'').toLowerCase())||!!vkWatchSource(source.url)).filter(source=>source.url).map(source=>{const vk=vkWatchSource(source.url);return vk?{...source,player:'iframe',url:vk.embed,label:source.label||'VK Video'}:source});
  function ppvMemberToken(){
    const token=R.jojoMemberSession?.token;
    if(token&&/^jm1_[A-Za-z0-9_-]{43}$/.test(token))return token;
    try{const session=JSON.parse(sessionStorage.getItem('jojo_member_session_v2')||'null');return session&&session.expiresAt>Date.now()&&/^jm1_[A-Za-z0-9_-]{43}$/.test(session.token||'')?session.token:''}catch(_){return ''}
  }
  async function ppvAdminApi(path,body){
    const token=ppvMemberToken();
    if(!token)throw Error('Sua sessão JOJO Library expirou. Entre novamente.');
    const response=await fetch(`${VENDAS_API}${path}`,{method:'POST',mode:'cors',cache:'no-store',headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body||{})});
    const data=await response.json().catch(()=>({success:false,message:'Resposta inválida da JOJOVendas.'}));
    if(!response.ok||!data.success)throw Error(data.message||`Falha HTTP ${response.status}`);
    return data;
  }
  function ppvField(label,input){const wrap=node('label','la41-ppv-field',label);wrap.append(input);return wrap}
  function ppvInput(type,value,min,max){const input=node('input');input.type=type;input.value=String(value);if(min!=null)input.min=String(min);if(max!=null)input.max=String(max);input.required=true;return input}
  function ppvDateIso(seconds){return new Date(Number(seconds)*1000).toISOString()}
  function createPpvLink(e){
    if(!R.jojoIsAdmin())return;
    const sources=ppvSources(e);
    if(!sources.length){alert('Este evento ainda não tem uma fonte incorporável. Primeiro abra “Editar / links”, adicione a URL HTTPS da fonte e escolha “Iframe autorizado” (para players incorporáveis) ou o formato direto correto. Depois volte aqui para gerar o link PPV. O endereço privado pode ser criado antes do início do evento.');return;}
    if(!e.start||!date(e)){alert('Informe a data e o horário previsto de início antes de gerar o link PPV.');return;}
    const dialog=node('dialog','jc-dialog la41-ppv-dialog');
    const form=node('form','jc-body');
    const heading=node('div','la41-ppv-heading');
    heading.append(node('small','la41-gold-text','JOJO LIBRARY · CENTRAL DE TRANSMISSÃO'),node('h2','','Criar link privado PPV'),node('p','muted',e.title));
    const source=node('select','la41-ppv-control');
    sources.forEach(item=>source.add(new Option(`${item.label} · ${String(item.player).toUpperCase()}`,item.id)));
    const before=ppvInput('number',15,0,240),duration=ppvInput('number',Number(e.durationMinutes||e.runtimeMinutes||240),30,720),price=ppvInput('number','1.00',1,10000),accessAfterMinutes=90;before.step='5';after.step='15';duration.step='15';price.step='0.01';
    const createOffer=node('input');createOffer.type='checkbox';createOffer.checked=true;
    const rights=node('input');rights.type='checkbox';rights.required=true;
    const rightsLabel=node('label','la41-ppv-rights');rightsLabel.append(rights,node('span','','Confirmo que tenho autorização para distribuir ou incorporar esta fonte neste evento.'));
    const offerLabel=node('label','la41-ppv-check');offerLabel.append(createOffer,node('span','','Criar uma oferta de compra única se o evento ainda não tiver uma oferta ativa.'));
    const status=node('p','la41-ppv-status','A transmissão será entregue diretamente pela fonte selecionada. A Oracle ficará responsável apenas pela autenticação e pelas permissões.');
    const result=node('section','la41-ppv-result');result.hidden=true;
    const link=node('input','la41-ppv-link');link.type='url';link.readOnly=true;link.setAttribute('aria-label','Link aleatório do JOJO WATCH');
    const resultActions=node('div','la41-ppv-result-actions');
    const copy=btn('Copiar link',async()=>{try{await navigator.clipboard.writeText(link.value);status.textContent='Link copiado.'}catch(_){link.select();status.textContent='Selecione e copie o link.'}},'la41-purple');
    const preview=btn('Abrir prévia',async()=>{
      let tab=null;try{tab=window.open('about:blank','_blank');if(tab)tab.opener=null;const ticket=await ppvAdminApi('/api/library/ppv-admin/watch-ticket',{event_id:result.dataset.eventId});if(!ticket.url)throw Error('Não foi possível gerar a prévia.');if(tab)tab.location.href=ticket.url;else status.textContent='Pop-up bloqueado. Use o link administrativo de prévia: '+ticket.url}catch(err){if(tab)tab.close();status.textContent=err.message}
    });
    const rotate=btn('Renovar endereço',async()=>{
      if(!confirm('Renovar o endereço encerra o link anterior. Continuar?'))return;
      rotate.disabled=true;try{const data=await ppvAdminApi('/api/library/ppv-admin/watch/rotate',{event_id:result.dataset.eventId});link.value=data.watch_url||'';status.textContent=link.value?'Novo endereço aleatório gerado.':'Endereço não retornado.'}catch(err){status.textContent=err.message}finally{rotate.disabled=false}
    });
    resultActions.append(copy,preview,rotate);result.append(link,resultActions);
    const submit=btn('Gerar link PPV',()=>{},'la41-gold');submit.type='submit';
    const close=btn('Fechar',()=>dialog.close());
    form.append(heading,ppvField('Player / fonte vinculada',source),ppvField('Liberar antes do início (minutos)',before),node('p','muted la41-ppv-grace-note','O JOJO WATCH permanece ativo por 90 minutos após o fim previsto do show. Ao terminar esse prazo, o endereço aleatório é apagado definitivamente.'),ppvField('Duração estimada do evento (minutos, se não houver término publicado)',duration),offerLabel,ppvField('Preço da oferta nova (R$)',price),rightsLabel,status,result,node('div','la41-ppv-footer', 'A URL é aleatória, mas não autoriza acesso sozinha. Cada espectador ainda precisa entrar na Library e ter uma compra/cortesia válida.'),node('div','la41-ppv-actions'));
    form.lastElementChild.append(submit,close);
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();if(submit.disabled)return;
      const chosen=sources.find(item=>item.id===source.value);
      if(!chosen||!rights.checked){status.textContent='Selecione uma fonte e confirme a autorização.';return}
      const openMinutes=Number(before.value),closeMinutes=accessAfterMinutes,durationMinutes=Number(duration.value),priceValue=Number(price.value);
      if(!Number.isInteger(openMinutes)||openMinutes<0||openMinutes>240||!Number.isInteger(durationMinutes)||durationMinutes<30||durationMinutes>720||!Number.isFinite(priceValue)||priceValue<1||priceValue>10000){status.textContent='Confira a janela de acesso, duração estimada e preço.';return}
      submit.disabled=true;status.textContent='Vinculando o player e gerando o endereço aleatório…';
      try{
        const start=Number(e.start),publishedEnd=Number(e.end),end=Number.isFinite(publishedEnd)&&publishedEnd>start?publishedEnd:start+durationMinutes*60,eventDate=date(e);
        const payload={
          live_event_id:String(e.id||''),live_source_id:String(chosen.id||''),source_label:String(chosen.label||'Player'),
          source_type:String(chosen.player||''),source_url:String(chosen.url||''),rights_confirmed:true,
          company:co(e).toLowerCase(),show_name:String(e.show_name||e.showName||e.show||e.promotion||'PPV'),
          title:String(e.title||''),event_date:eventDate,event_starts_at:ppvDateIso(start),
          access_open_at:ppvDateIso(start-openMinutes*60),access_close_at:ppvDateIso(end+closeMinutes*60),
          poster_url:String(e.poster_url||e.poster||e.thumbnail||''),create_offer:createOffer.checked,price_brl:priceValue
        };
        const data=await ppvAdminApi('/api/library/ppv-admin/live-link/create',payload);
        result.hidden=false;result.dataset.eventId=data.event_id||'';link.value=data.watch_url||'';
        if(!link.value)throw Error('Evento configurado, mas a URL não foi gerada. Confira JOJO_WATCH_DOMAIN na Vendas.');
        status.textContent=data.offer_created?'Link criado, player vinculado e oferta PIX criada.':data.active_offer?'Link criado e fonte vinculada. A oferta ativa existente foi preservada.':'Link criado e player vinculado. Crie uma oferta em Administração → Gerenciar PPVs para permitir compras.';
        submit.textContent='Link gerado';
      }catch(err){status.textContent=err.message||'Falha ao criar o link PPV.'}
      finally{submit.disabled=false}
    });
    dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  }
  function select(label,choices,value,change){const l=node('label','la41-filter'),s=node('select');l.append(node('span','',label),s);for(const [key,name] of choices)s.add(new Option(name,key));s.value=value;s.onchange=()=>change(s.value);return l;}
  function testSource(e){const ss=available(e);if(ss.length===1){helpers.preview(ss[0]);return} if(!ss.length){R.jl171Open(e);return} const d=node('dialog','jc-dialog la41-choice');d.append(node('h3','','Testar fonte · '+e.title),node('p','muted','Selecione um servidor autorizado. Este teste não ativa o evento.'));for(const s of ss)d.append(btn(s.label+' · '+s.player,()=>{d.close();helpers.preview(s)}));d.append(btn('Fechar',()=>d.close()));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal()}
  function override(e){
    const action=btn(e.manualOverride21?'Encerrar transmissão':'Iniciar agora',async()=>{
      if(e.manualOverride21){
        if(confirm('Encerrar a transmissão manual?'))await R.jojoLiveAct('live_manual21',{id:e.id,mode:'end'});
        return;
      }
      const list=available(e);
      if(!list.length)return;
      const dialog=node('dialog','jc-dialog'),form=node('form','jc-body');
      const source=node('select'),minutes=node('input'),rights=node('input');
      for(const s of list)source.add(new Option(s.label,s.id));
      minutes.type='number';minutes.min='15';minutes.max='480';minutes.value='120';minutes.required=true;
      rights.type='checkbox';rights.required=true;
      const opts=[['Fonte vinculada',source],['Duração em minutos',minutes],['Confirmo a autorização para transmitir agora',rights]];
      form.append(node('h3','','Iniciar transmissão · '+e.title));
      for(const [name,input] of opts){const label=node('label','jc-field',name);label.append(input);form.append(label);}
      const submit=node('button','act primary','Iniciar agora');submit.type='submit';
      form.append(submit,btn('Fechar',()=>dialog.close()));
      form.onsubmit=async ev=>{ev.preventDefault();submit.disabled=true;await R.jojoLiveAct('live_manual21',{id:e.id,mode:'start',source_id:source.value,minutes:Number(minutes.value),authorized:rights.checked});dialog.close()};
      dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
    });
    action.disabled=!e.manualOverride21&&(!e.start||!available(e).length);
    return action;
  }
  function init(){if(controls)return;const dialog=$('jl17AdminDialog'),admin=$('jlAdmin');if(!dialog||!admin)return;dialog.classList.add('la41-admin');
    const heading=dialog.querySelector('.jl17-admin-head');heading.querySelector('small').textContent='CENTRO DE OPERAÇÕES DE TRANSMISSÃO';heading.querySelector('h2').textContent='Central Administrativa de Transmissões e Agenda';
    const summary=node('p','la41-summary','Aguardando dados da Oracle…');heading.firstElementChild.append(summary);
    const actions=node('div','la41-actions');heading.append(actions);actions.append(btn('↻ Recarregar agenda',()=>R.jojoLiveFetch()),btn('◉ Testar players',()=>R.jl17AdminTabs('sources')),btn('Watch Party · AO VIVO',helpers.party),btn('+ Agendar nova transmissão',()=>{R.jl17AdminTabs('windows');scheduleOpen=true;syncVisibility();$('jlEvent').focus();},'la41-gold'));
    const oldClose=$('jl17AdminClose');oldClose.hidden=true;
    const settings=node('details','la41-settings');settings.append(node('summary','','Configurações da transmissão e agenda automática'));for(const id of ['jlSettings','jlCalendarInfo','jlTest','jlTestStop','jlRestore'])settings.append($(id));
    const schedule=$('jlWindow');schedule.classList.add('la41-new');const cancel=btn('Cancelar',()=>{scheduleOpen=false;syncVisibility()});schedule.append(cancel);
    const filters=node('div','la41-filters'),highlight=node('div','la41-highlight'),grid=node('div','la41-grid'),left=node('div','la41-left'),right=node('aside','la41-editor');searchInput=node('input','la41-search');searchInput.type='search';searchInput.placeholder='🔎 Pesquisar evento, companhia, data ou status…';searchInput.setAttribute('aria-label','Pesquisar eventos na Central');searchInput.addEventListener('input',()=>{query=searchInput.value.trim().toLocaleLowerCase('pt-BR');render(state)});
    const title=node('div','la41-table-head');title.append(node('h3','','Grade de exibições e cronograma de transmissão'),node('small','','Horários em Brasília (BRT)'));
    const scroll=node('div','la41-table-scroll'),table=node('table','la41-table'),thead=node('thead'),tr=node('tr');for(const col of ['Data e horário','Companhia','Evento / especial','Tipo de exibição','Fonte e player','Status','Ações'])tr.append(node('th','',col));thead.append(tr);const body=node('tbody');table.append(thead,body);scroll.append(table);left.append(title,scroll);const empty=node('div','la41-empty');left.append(empty);
    const placeholder=node('div','la41-placeholder');placeholder.append(node('h3','','Configuração de link e stream'),node('p','','Selecione um evento na grade para editar os links autorizados, testar a reprodução ou alterar a programação.'));
    right.append(placeholder,$('jl171Editor'));grid.append(left,right);agenda=node('section','la41-agenda');agenda.append(filters,highlight,schedule,grid);admin.prepend(agenda);admin.append(settings);controls={summary,filters,highlight,body,empty,placeholder,settings};
    $('jl171Close').addEventListener('click',()=>{controls.placeholder.hidden=false});
  }
  function syncVisibility(){if(!controls)return;agenda.hidden=tab!=='windows';$('jlWindow').hidden=tab!=='windows'||!scheduleOpen;controls.placeholder.hidden=!!R.jl171Editing;}
  function setTab(t){tab=t;if(!R.jojoIsAdmin())return;init();syncVisibility();}
  function edit(e){R.jl171Open(e);controls.placeholder.hidden=!!R.jl171Editing;}
  function editSchedule(e){
    if(!R.jojoIsAdmin()||!e?.id)return;
    const dialog=node('dialog','jc-dialog la41-ppv-dialog'),form=node('form','jc-body');
    const title=ppvInput('text',e.title||'');
    const company=ppvInput('text',e.company||e._company||R.jl13Company(e)||'');
    const start=ppvInput('datetime-local',e.start?new Date((Number(e.start)-10800)*1000).toISOString().slice(0,16):'');
    const end=ppvInput('datetime-local',e.end?new Date((Number(e.end)-10800)*1000).toISOString().slice(0,16):'');
    const status=node('p','la41-ppv-status','O ID do evento e as fontes vinculadas serão preservados.');
    const submit=btn('Salvar alterações',()=>{},'la41-gold');submit.type='submit';
    const close=btn('Cancelar',()=>dialog.close());
    form.append(node('h2','','Editar evento da Agenda'),node('p','muted',String(e.id)),ppvField('Nome do evento',title),ppvField('Companhia',company),ppvField('Início (horário de Brasília)',start),ppvField('Término (horário de Brasília)',end),status,node('div','la41-ppv-actions'));
    form.lastElementChild.append(submit,close);
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();if(submit.disabled)return;
      const a=Date.parse(start.value+'-03:00'),b=Date.parse(end.value+'-03:00');
      if(!title.value.trim()||title.value.trim().length>120||company.value.trim().length>60||!Number.isFinite(a)||!Number.isFinite(b)||b<=a||b-a>86400000){status.textContent='Confira o nome, a companhia e os horários. A duração máxima é 24 horas.';return}
      submit.disabled=true;status.textContent='Salvando evento na Oracle…';
      try{
        const ok=await R.jojoLiveAct('live_event_update',{id:String(e.id),title:title.value.trim(),company:company.value.trim(),start:Math.floor(a/1000),end:Math.floor(b/1000)});
        if(ok)dialog.close();else status.textContent=$('jlFeedback').textContent||'Não foi possível salvar o evento.';
      }finally{submit.disabled=false}
    });
    dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  }
  function render(d){if(!R.jojoIsAdmin())return;state=d;init();if(!controls)return;
    const windows=(d.windows||[]).filter(e=>!e.test);const keys=new Set(windows.map(e=>helpers.key(e.title,date(e))));const untimed=helpers.agenda(true).filter(e=>!e.start&&!keys.has(helpers.key(e.title,e.date)));const all=[...windows,...untimed];
    const now=d.serverTime,live=all.filter(e=>kind(e)==='live'),future=all.filter(e=>kind(e)==='scheduled'&&(!e.start||e.start>now));controls.summary.textContent=`${live.length} evento(s) em horário de transmissão · ${future.length} próximos eventos na grade · reprodução não verificada`;
    const filters=controls.filters;filters.replaceChildren();const group=node('div','la41-segment');for(const [k,name] of [['next','Próximo show'],['all','Todas'],['live','Em transmissão agora'],['scheduled','Agendadas'],['ended','Encerradas'],['off','Não transmitir']]){const b=btn(name,()=>{status=k;render(state)});b.setAttribute('aria-pressed',String(status===k));group.append(b)}filters.append(searchInput,group,select('Companhia',[['all','Todas'],...[...new Set(all.map(co))].sort().map(x=>[x,x])],company,v=>{company=v;render(state)}),select('Período',[['all','Toda a grade'],['today','Hoje'],['week','Próximos 7 dias'],['month','Mês atual']],period,v=>{period=v;render(state)}));
    const hl=controls.highlight;hl.replaceChildren();hl.hidden=!live.length;for(const e of live){const r=node('div','la41-live-card');const info=node('div','la41-live-info');info.append(node('span','la41-live-label','EM HORÁRIO DE TRANSMISSÃO'),node('h3','',e.title),node('small','',`${R.jojoLiveDateTime(e.start)} — ${R.jojoLiveDateTime(e.end)} · ${sources(e).length} fontes cadastradas`));const ppv=btn('🔗 Link PPV',()=>createPpvLink(e),'la41-purple');ppv.disabled=!e.start||!date(e);ppv.title=ppvSources(e).length?'Gerar link privado para este evento, inclusive antes do início.':'Clique para ver como cadastrar primeiro uma fonte incorporável autorizada.';r.append(info,btn('◉ Monitorar player',()=>testSource(e)),btn('Editar evento',()=>editSchedule(e),'la41-purple'),btn('Editar links',()=>edit(e)),helpers.broadcast(e,d),ppv);hl.append(r)}
    const today=R.jojoLiveDate(0),week=R.jojoLiveDate(7);const eligible=all.filter(e=>(company==='all'||co(e)===company)&&(period==='all'||period==='today'&&date(e)===today||period==='week'&&date(e)>=today&&date(e)<=week||period==='month'&&date(e).slice(0,7)===today.slice(0,7))&&(!query||[e.title,co(e),date(e),labels[kind(e)],kind(e)].join(' ').toLocaleLowerCase('pt-BR').includes(query))).sort((a,b)=>date(a).localeCompare(date(b))||(a.start||0)-(b.start||0));const selected=status==='next'?(()=>{const currentlyLive=eligible.filter(e=>kind(e)==='live');if(currentlyLive.length)return currentlyLive.slice(0,1);return eligible.filter(e=>kind(e)==='scheduled'&&e.start&&e.start>now).slice(0,1);})():eligible.filter(e=>status==='all'||kind(e)===status);
    controls.body.replaceChildren();controls.empty.textContent=selected.length?'':'Nenhum evento corresponde aos filtros.';controls.empty.hidden=!!selected.length;
    for(const e of selected){const tr=node('tr'),td=()=>node('td'),tim=td();tim.append(node('strong','',e.start?fmt(e.start,{weekday:'short',day:'2-digit',month:'2-digit'}):date(e).split('-').reverse().join('/')),node('small','la41-gold-text',e.start?fmt(e.start,{hour:'2-digit',minute:'2-digit'})+' BRT':'A confirmar'));const companyCell=td();companyCell.append(node('span','la41-company',co(e)));const eventCell=td();eventCell.append(node('strong','',e.title));if(e.end)eventCell.append(node('small','', 'Até '+R.jojoLiveDateTime(e.end)));const type=td();type.append(node('span','la41-purple-text',e.automatic?'● Automática':e.start?'● Manual':'● Horário a confirmar'));if(e.estimated||e.provisional)type.append(node('small','','Horário estimado'));if(e.publishedStart)type.append(node('small','','Início publicado'));const source=td(),ss=sources(e);source.append(node('strong','',ss.length?`${ss.length} fonte(s)`:'Sem link'),node('small','',ss.length?[...new Set(ss.map(s=>String(s.player||'externo').toUpperCase()))].join(' / '):'Pendente'));const stat=td(),k=kind(e);stat.append(node('span','la41-state la41-'+k,labels[k]));const actions=td(),wrap=node('div','la41-row-actions');wrap.append(btn('✎ Editar evento',()=>editSchedule(e),'la41-purple'),btn('↗ Links',()=>edit(e)));const test=btn('▶ Testar',()=>testSource(e));test.disabled=!available(e).length;wrap.append(test,helpers.broadcast(e,d),override(e));const ppv=btn('🔗 Link PPV',()=>createPpvLink(e),'la41-purple');ppv.disabled=!e.start||!date(e);ppv.title=ppvSources(e).length?'Gerar link privado para este evento, inclusive antes do início.':'Cadastre primeiro uma fonte incorporável autorizada em Links; clique para ver a orientação.';wrap.append(ppv);if(e.start){wrap.append(btn(e.automatic?'Ignorar':'Remover',()=>{if(confirm('Remover este item da grade?'))R.jojoLiveAct('live_delete',{kind:'windows',id:e.id})}));}actions.append(wrap);tr.append(tim,companyCell,eventCell,type,source,stat,actions);controls.body.append(tr)}
    syncVisibility();
  }
  return {setTab,render};
}
