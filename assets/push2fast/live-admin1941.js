// Stitch: Transmissões — Gestão de Transmissões e Agenda. Admin-only view.
// Reuses the actual 1.9.40 form, state and permission-checked mutations.
export function createLiveAdmin1941(R, helpers) {
  // The runtime assigns R.$ after create_live; resolve it only at call time.
  const $=id=>R.$(id), node=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
  const btn=(text,fn,cls='')=>{const b=node('button','la41-btn '+cls,text);b.type='button';b.onclick=fn;return b};
  let tab='windows', state=null, status='all', company='all', period='all', controls=null, agenda=null, scheduleOpen=false;
  const fmt=(s,options)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',...options}).format(new Date(s*1000));
  const date=e=>e.date||(e.start?R.jojoLiveDate(0,new Date(e.start*1000)):'');
  const co=e=>String(R.jl13Company(e)||e.company||e.promotion||'').toUpperCase()||'—';
  const kind=e=>helpers.off(e,state)?'off':e.archived194||e.end&&e.end<=state.serverTime?'ended':e.start&&e.start<=state.serverTime&&state.serverTime<e.end&&state.active&&(state.current||[]).some(w=>w.id===e.id&&!w.test)?'live':'scheduled';
  const sources=e=>R.jl171Sources(e,state);
  const available=e=>sources(e).filter(s=>R.jlPlayerURL(s.url,s.player));
  const labels={off:'Não transmitir',ended:'Encerrado previsto',live:'Em horário de transmissão',scheduled:'Agendado'};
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
    const actions=node('div','la41-actions');heading.append(actions);actions.append(btn('↻ Recarregar agenda',()=>R.jojoLiveFetch()),btn('◉ Testar players',()=>R.jl17AdminTabs('sources')),btn('Watch Party',helpers.party),btn('+ Agendar nova transmissão',()=>{R.jl17AdminTabs('windows');scheduleOpen=true;syncVisibility();$('jlEvent').focus();},'la41-gold'));
    const oldClose=$('jl17AdminClose');oldClose.hidden=true;
    const settings=node('details','la41-settings');settings.append(node('summary','','Configurações da transmissão e agenda automática'));for(const id of ['jlSettings','jlCalendarInfo','jlTest','jlTestStop','jlRestore'])settings.append($(id));
    const schedule=$('jlWindow');schedule.classList.add('la41-new');const cancel=btn('Cancelar',()=>{scheduleOpen=false;syncVisibility()});schedule.append(cancel);
    const filters=node('div','la41-filters'),highlight=node('div','la41-highlight'),grid=node('div','la41-grid'),left=node('div','la41-left'),right=node('aside','la41-editor');
    const title=node('div','la41-table-head');title.append(node('h3','','Grade de exibições e cronograma de transmissão'),node('small','','Horários em Brasília (BRT)'));
    const scroll=node('div','la41-table-scroll'),table=node('table','la41-table'),thead=node('thead'),tr=node('tr');for(const col of ['Data e horário','Companhia','Evento / especial','Tipo de exibição','Fonte e player','Status','Ações'])tr.append(node('th','',col));thead.append(tr);const body=node('tbody');table.append(thead,body);scroll.append(table);left.append(title,scroll);const empty=node('div','la41-empty');left.append(empty);
    const placeholder=node('div','la41-placeholder');placeholder.append(node('h3','','Configuração de link e stream'),node('p','','Selecione um evento na grade para editar os links autorizados, testar a reprodução ou alterar a programação.'));
    right.append(placeholder,$('jl171Editor'));grid.append(left,right);agenda=node('section','la41-agenda');agenda.append(filters,highlight,schedule,grid);admin.prepend(agenda);admin.append(settings);controls={summary,filters,highlight,body,empty,placeholder,settings};
    $('jl171Close').addEventListener('click',()=>{controls.placeholder.hidden=false});
  }
  function syncVisibility(){if(!controls)return;agenda.hidden=tab!=='windows';$('jlWindow').hidden=tab!=='windows'||!scheduleOpen;controls.placeholder.hidden=!!R.jl171Editing;}
  function setTab(t){tab=t;if(!R.jojoIsAdmin())return;init();syncVisibility();}
  function edit(e){R.jl171Open(e);controls.placeholder.hidden=!!R.jl171Editing;}
  function render(d){if(!R.jojoIsAdmin())return;state=d;init();if(!controls)return;
    const windows=(d.windows||[]).filter(e=>!e.test);const keys=new Set(windows.map(e=>helpers.key(e.title,date(e))));const untimed=helpers.agenda(true).filter(e=>!e.start&&!keys.has(helpers.key(e.title,e.date)));const all=[...windows,...untimed];
    const now=d.serverTime,live=all.filter(e=>kind(e)==='live'),future=all.filter(e=>kind(e)==='scheduled'&&(!e.start||e.start>now));controls.summary.textContent=`${live.length} evento(s) em horário de transmissão · ${future.length} próximos eventos na grade · reprodução não verificada`;
    const filters=controls.filters;filters.replaceChildren();const group=node('div','la41-segment');for(const [k,name] of [['all','Todas'],['live','Em transmissão agora'],['scheduled','Agendadas'],['ended','Encerradas'],['off','Não transmitir']]){const b=btn(name,()=>{status=k;render(state)});b.setAttribute('aria-pressed',String(status===k));group.append(b)}filters.append(group,select('Companhia',[['all','Todas'],...[...new Set(all.map(co))].sort().map(x=>[x,x])],company,v=>{company=v;render(state)}),select('Período',[['all','Toda a grade'],['today','Hoje'],['week','Próximos 7 dias'],['month','Mês atual']],period,v=>{period=v;render(state)}));
    const hl=controls.highlight;hl.replaceChildren();hl.hidden=!live.length;for(const e of live){const r=node('div','la41-live-card');const info=node('div','la41-live-info');info.append(node('span','la41-live-label','EM HORÁRIO DE TRANSMISSÃO'),node('h3','',e.title),node('small','',`${R.jojoLiveDateTime(e.start)} — ${R.jojoLiveDateTime(e.end)} · ${sources(e).length} fontes cadastradas`));r.append(info,btn('◉ Monitorar player',()=>testSource(e)),btn('Editar parâmetros',()=>edit(e),'la41-purple'),helpers.broadcast(e,d));hl.append(r)}
    const today=R.jojoLiveDate(0),week=R.jojoLiveDate(7);const selected=all.filter(e=>(status==='all'||kind(e)===status)&&(company==='all'||co(e)===company)&&(period==='all'||period==='today'&&date(e)===today||period==='week'&&date(e)>=today&&date(e)<=week||period==='month'&&date(e).slice(0,7)===today.slice(0,7))).sort((a,b)=>date(a).localeCompare(date(b))||(a.start||0)-(b.start||0));
    controls.body.replaceChildren();controls.empty.textContent=selected.length?'':'Nenhum evento corresponde aos filtros.';controls.empty.hidden=!!selected.length;
    for(const e of selected){const tr=node('tr'),td=()=>node('td'),tim=td();tim.append(node('strong','',e.start?fmt(e.start,{weekday:'short',day:'2-digit',month:'2-digit'}):date(e).split('-').reverse().join('/')),node('small','la41-gold-text',e.start?fmt(e.start,{hour:'2-digit',minute:'2-digit'})+' BRT':'A confirmar'));const companyCell=td();companyCell.append(node('span','la41-company',co(e)));const eventCell=td();eventCell.append(node('strong','',e.title));if(e.end)eventCell.append(node('small','', 'Até '+R.jojoLiveDateTime(e.end)));const type=td();type.append(node('span','la41-purple-text',e.automatic?'● Automática':e.start?'● Manual':'● Horário a confirmar'));if(e.estimated||e.provisional)type.append(node('small','','Horário estimado'));if(e.publishedStart)type.append(node('small','','Início publicado'));const source=td(),ss=sources(e);source.append(node('strong','',ss.length?`${ss.length} fonte(s)`:'Sem link'),node('small','',ss.length?[...new Set(ss.map(s=>String(s.player||'externo').toUpperCase()))].join(' / '):'Pendente'));const stat=td(),k=kind(e);stat.append(node('span','la41-state la41-'+k,labels[k]));const actions=td(),wrap=node('div','la41-row-actions');if(e.start){wrap.append(btn('↗ Links',()=>edit(e)),btn('▶ Testar',()=>testSource(e)));if(!available(e).length)wrap.lastChild.disabled=true;}wrap.append(helpers.broadcast(e,d),override(e));if(e.start){wrap.append(btn(e.automatic?'Ignorar':'Remover',()=>{if(confirm('Remover este item da grade?'))R.jojoLiveAct('live_delete',{kind:'windows',id:e.id})}));}actions.append(wrap);tr.append(tim,companyCell,eventCell,type,source,stat,actions);controls.body.append(tr)}
    syncVisibility();
  }
  return {setTab,render};
}
