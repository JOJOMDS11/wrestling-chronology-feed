// JOJO Library Admin — PPV catalog and JOJO WATCH event management.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const VENDAS = 'https://jojovendas.vercel.app';
  const root = $('jojoPpvAdminManager');
  const nav = $('jojoPpvAdminNav');
  if (!root || !nav) return;
  const PAGE_SIZE = 5, MEMBER_PAGE_SIZE = 10;
  const EVENT_METADATA_BASE = 'https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/main/';
  let eventMetadataCatalogPromise = null;
  let state = { events: [], products: [], grants: [], purchases: [], sessions: [] }, page = 1, editEventId = '', editProductId = '', members = [], memberPage = 1, selectedGrantMember = null, pendingProductEventTitle = '', pendingProductEventSelectId = 'jojoPpvProductEvent';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function token() {
    // account.js writes the authenticated member session to sessionStorage
    // and deliberately removes the localStorage copy. Keep localStorage only
    // as a compatibility fallback for older sessions.
    for (const store of [window.sessionStorage, window.localStorage]) {
      try {
        const s = JSON.parse(store.getItem('jojo_member_session_v2') || 'null');
        if (s && Number(s.expiresAt) > Date.now() && /^jm1_[A-Za-z0-9_-]{43}$/.test(s.token || '')) return s.token;
      } catch (_) {}
    }
    return '';
  }
  async function request(path, options={}) {
    const value=token(); if(!value) throw Error('Sua sessão JOJO Library expirou. Entre novamente.');
    const headers={...(options.headers||{}),Authorization:`Bearer ${value}`};
    if(options.body) headers['Content-Type']='application/json';
    const response=await fetch(`${VENDAS}${path}`,{...options,headers,mode:'cors',cache:'no-store'});
    const data=await response.json().catch(()=>({success:false,message:'Resposta inválida da JOJOVendas.'}));
    if(!response.ok||!data.success) throw Error(data.message||`Erro HTTP ${response.status}`);
    return data;
  }
  function dateTime(v) { if(!v)return '—';const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);const d=m?new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),12):new Date(v);return Number.isNaN(d.getTime())?'—':(m?d.toLocaleDateString('pt-BR'):d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'})); }
  function eventSearchText(e){return [e.title,e.company,e.show_name,e.event_date,e.event_type,e.official_url].join(' ').toLocaleLowerCase('pt-BR');}
  function fillEventSelect(select,searchId,entries,selected=''){
    if(!select)return;const q=($(searchId)?.value||'').trim().toLocaleLowerCase('pt-BR');
    let rows=entries.filter(e=>!q||eventSearchText(e).includes(q));
    const current=entries.find(e=>String(e.event_id)===String(selected));
    if(current&&!rows.some(e=>e.event_id===current.event_id))rows=[current,...rows];
    select.replaceChildren(new Option(rows.length?'Selecione o evento':'Nenhum evento corresponde à pesquisa',''));
    rows.forEach(e=>select.add(new Option(eventScheduleText(e),e.event_id)));
    if(rows.some(e=>String(e.event_id)===String(selected)))select.value=selected;
  }
  function prepareEventSearch(selectId,searchId,entriesFn,after){
    const select=$(selectId);if(!select)return null;let input=$(searchId);
    if(!input){input=document.createElement('input');input.id=searchId;input.type='search';input.className='jojo-ppv-event-search';input.placeholder='Pesquisar por nome, companhia, marca ou data…';input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';input.style.cssText='width:100%;margin:0 0 7px;padding:9px;border:1px solid #665477;border-radius:7px;background:#211b2b;color:#fff';select.parentElement.insertBefore(input,select);}
    const actionId=searchId+'CreateEvent';
    const syncCreateAction=()=>{
      const query=String(input.value||'').trim();
      const matches=query.length>=2&&entriesFn().some(e=>eventSearchText(e).includes(query.toLocaleLowerCase('pt-BR')));
      let action=$(actionId);
      if(['jojoPpvProductEvent','jojoPpvEditEvent'].includes(selectId)&&query.length>=2&&!matches){
        if(!action){action=document.createElement('button');action.type='button';action.id=actionId;action.className='jojo-ppv-create-event-from-search';select.insertAdjacentElement('afterend',action);}
        action.textContent='＋ Cadastrar evento novo: '+query;
        action.onclick=()=>{
          pendingProductEventTitle=query;
          pendingProductEventSelectId=selectId;
          openEventDialog(null);
          $('jojoPpvCompany').value='';
          $('jojoPpvShow').value='';
          $('jojoPpvTitle').value=query;
          $('jojoPpvEventFeedback').textContent='O nome foi preenchido. Informe empresa, show/brand, data e horário de Brasília e salve o evento.';
        };
      }else action?.remove();
    };
    if(input.dataset.bound!=='1'){
      input.dataset.bound='1';
      input.addEventListener('input',()=>{const keep=select.value;fillEventSelect(select,searchId,entriesFn(),keep);after?.();syncCreateAction();});
    }
    syncCreateAction();
    return input;
  }
  function httpsUrl(value){try{const u=new URL(String(value||''));return u.protocol==='https:'?u.href:''}catch(_){return ''}}

  function toInput(v) { if(!v)return '';const d=new Date(v);if(Number.isNaN(d.getTime()))return '';const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const x=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`; }
  function fromInput(v) { if(!v)return null;const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);if(!m)throw Error('Data/hora inválida.');return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`).toISOString(); }
  function eventDateInput(event){const date=String(event?.event_date||'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(date))return date;return event?.event_starts_at?toInput(event.event_starts_at).slice(0,10):'';}
  function eventTimeInput(event){return event?.event_starts_at?toInput(event.event_starts_at).slice(11,16):'';}
  function setOfferEventDateTime(prefix,event){const date=$(prefix+'Date'),time=$(prefix+'Time');if(date)date.value=eventDateInput(event);if(time)time.value=eventTimeInput(event);}
  function status(message, bad=false) { const el=$('jojoPpvAdminStatus'); if(el){el.textContent=message;el.dataset.error=bad?'true':'false';} }
  function openAdmin(){
    if (!token()) { status('Entre novamente na JOJO Library para administrar PPVs.',true); return; }
    root.hidden=false; root.scrollIntoView({behavior:'smooth',block:'start'}); load();
  }
  nav.addEventListener('click', event => { event.preventDefault(); event.stopImmediatePropagation(); openAdmin(); }, true);
  document.addEventListener('jojo:admin-ppv-open', openAdmin);
  document.querySelectorAll('[data-st-admin]:not(#jojoPpvAdminNav)').forEach(button=>button.addEventListener('click',()=>{root.hidden=true;},true));
  $('jojoPpvAdminRefresh')?.addEventListener('click',load);
  $('jojoPpvAdminSync')?.addEventListener('click',async()=>{
    const b=$('jojoPpvAdminSync');b.disabled=true;status('Importando eventos da JOJO Library…');
    try{const d=await request('/api/library/ppv-admin/sync',{method:'POST',body:'{}'});status(`${d.imported} evento(s) importado(s). ${d.note||''}`);await load()}
    catch(e){status(e.message,true)}finally{b.disabled=false}
  });
  $('jojoPpvNewEvent')?.addEventListener('click',()=>openEventDialog(null));
  $('jojoPpvCoverSearch')?.addEventListener('click',searchEventCovers);
  $('jojoPpvLookupEvent')?.addEventListener('click',searchEventMetadata);
  $('jojoPpvCreateOffer')?.addEventListener('change',syncEventOfferFields);
  $('jojoPpvEventOfferType')?.addEventListener('change',syncEventOfferFields);
  $('jojoPpvPoster')?.addEventListener('input',updateEventCoverPreview);
  $('jojoPpvWikipedia')?.addEventListener('change',()=>{const url=httpsUrl($('jojoPpvWikipedia').value);if(url)$('jojoPpvWikipedia').value=url;});

  $('jojoPpvEventCancel')?.addEventListener('click',()=> $('jojoPpvEventDialog').close());
  $('jojoPpvEventDialog')?.addEventListener('close',()=>{editEventId='';$('jojoPpvEventForm').reset()});
  ['jojoPpvCompany','jojoPpvShow','jojoPpvEventType'].forEach(id=>{
    $(id)?.addEventListener('input',()=>renderEventSubscriptionPicker(null,false));
    $(id)?.addEventListener('change',()=>renderEventSubscriptionPicker(null,false));
  });
  $('jojoPpvEventForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter||event.target.querySelector('[type=submit]');if(b)b.disabled=true;
    try{
      if(!$('jojoPpvCompany').value.trim())throw Error('Digite a empresa do evento.');
      if(!$('jojoPpvShow').value.trim())throw Error('Digite o nome do show ou brand.');
      if(!$('jojoPpvTitle').value.trim())throw Error('Digite o nome do evento.');
      if(!$('jojoPpvDate').value||!$('jojoPpvStarts').value)throw Error('Informe a data e o horário de Brasília do evento. A busca automática não inventa horários ausentes.');
      const payload={event_id:editEventId||null,company:$('jojoPpvCompany').value,show_name:$('jojoPpvShow').value,
        title:$('jojoPpvTitle').value,event_date:$('jojoPpvDate').value,event_starts_at:fromInput($('jojoPpvStarts').value),
        poster_url:$('jojoPpvPoster').value,official_url:$('jojoPpvOfficial').value,wikipedia_url:$('jojoPpvWikipedia')?.value||'',publish_at:fromInput($('jojoPpvPublish').value),
        access_open_at:fromInput($('jojoPpvOpen').value),access_close_at:fromInput($('jojoPpvClose').value),
        event_type:$('jojoPpvEventType').value,
        featured:$('jojoPpvFeatured').checked,display_order:Number($('jojoPpvOrder').value||0)};
      const d=await request('/api/library/ppv-admin/events/save',{method:'POST',body:JSON.stringify(payload)});
      const saved=d.event;
      if(!saved?.event_id)throw Error('A API não retornou o identificador do evento salvo.');
      editEventId=saved.event_id;
      const subscriptionLinks=[...($('jojoPpvEventSubscriptions')?.querySelectorAll('[data-event-subscription]')||[])]
        .filter(input=>input.checked!==(input.dataset.initialChecked==='true'))
        .map(input=>({product_id:input.dataset.eventSubscription,include:input.checked}));
      if(subscriptionLinks.length)await request('/api/library/ppv-admin/events/coverage',{method:'POST',body:JSON.stringify({event_id:saved.event_id,subscriptions:subscriptionLinks})});
      let createdEventOffer=false,createdFreeEventOffer=false;
      if($('jojoPpvCreateOffer')?.checked){
        const mode=$('jojoPpvEventOfferType').value,company=String(saved.company||payload.company||'').trim().toLowerCase(),showName=String(saved.show_name||payload.show_name||'').trim();
        const rawPrice=String($('jojoPpvEventOfferPrice').value||'').trim();
        if(!rawPrice)throw Error('Evento salvo. Informe o preço. Use 0,00 para liberar gratuitamente.');
        const price=Number(rawPrice.replace(',','.'));
        if(!company)throw Error('Evento salvo. Informe a empresa antes de criar a oferta.');
        if(!Number.isFinite(price)||price<0)throw Error('Evento salvo. O preço não pode ser negativo. Use R$ 0,00 para liberar gratuitamente.');
        const subscription=mode!=='single',months=Number($('jojoPpvEventOfferMonths').value||1);
        if(mode==='show'&&!showName)throw Error('Evento salvo. Informe programa/brand para criar esta assinatura.');
        if(subscription&&(!Number.isInteger(months)||months<1||months>120))throw Error('Evento salvo. A duração da assinatura deve ser de 1 a 120 meses.');
        const scope=mode==='single'?'event':mode==='company'?'company':'show';
        const scopeKey=mode==='single'?saved.event_id:mode==='company'?company:(company+':'+showName.toLowerCase());
        const offerName=mode==='single'?saved.title:mode==='company'?(company.toUpperCase()+' · Todos os shows'):(company.toUpperCase()+' · '+showName+' · Assinatura');
        const description=$('jojoPpvEventOfferDescription').value.trim()||(mode==='single'?'Acesso individual a '+saved.title+'.':'Assinatura de '+months+' mês(es) com acesso aos eventos futuros cadastrados para '+(mode==='company'?company.toUpperCase():(company.toUpperCase()+' · '+showName))+'.');
        await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
          name:offerName,description,billing_type:subscription?'subscription':'single',scope_type:scope,
          event_id:mode==='single'?saved.event_id:null,event_date:mode==='single'?String(saved.event_date||payload.event_date).slice(0,10):null,
          scope_key:scopeKey,price_brl:price,access_days:null,access_months:subscription?months:null,image_url:saved.poster_url||payload.poster_url||null
        })});
        createdEventOffer=true;createdFreeEventOffer=price===0;
      }
      const shouldSelectCreatedEvent=!!pendingProductEventTitle;
      pendingProductEventTitle='';
      $('jojoPpvEventDialog').close();await load();
      if(shouldSelectCreatedEvent){
        const targetId=pendingProductEventSelectId||'jojoPpvProductEvent';
        const searchId=targetId==='jojoPpvEditEvent'?'jojoPpvEditEventSearch':'jojoPpvProductEventSearch';
        const select=$(targetId),search=$(searchId);
        if(search)search.value='';
        const selected=state.events.find(e=>String(e.event_id)===String(saved.event_id));
        if(selected){fillEventSelect(select,searchId,[...futureEvents(),selected],saved.event_id);select.value=saved.event_id;setOfferEventDateTime(targetId,selected);if(targetId==='jojoPpvProductEvent')updateProductPreview();}
        pendingProductEventSelectId='jojoPpvProductEvent';
      }
      status(createdEventOffer
        ? (createdFreeEventOffer?'Evento salvo e oferta gratuita criada. Qualquer membro ativo da JOJO Library poderá liberar o acesso sem PIX. Configure/inicie a transmissão separadamente.':'Evento salvo e oferta criada. Configure/inicie a transmissão separadamente.')
        : (saved.watch_url?'Evento salvo. Link reservado: '+saved.watch_url:'Evento salvo. Configure JOJO_WATCH_URL no backend para gerar o endereço do Watch.'));
    }catch(e){$('jojoPpvEventFeedback').textContent=e.message}finally{if(b)b.disabled=false}
  });
  $('jojoPpvGrantCancel')?.addEventListener('click',()=> $('jojoPpvGrantDialog').close());
  $('jojoPpvGrantForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      if(!selectedGrantMember)throw Error('Selecione um membro da lista.');
      await request('/api/library/ppv-admin/grants/create',{method:'POST',body:JSON.stringify({
        member_id:selectedGrantMember.id,member_name:selectedGrantMember.name,
        event_id:$('jojoPpvGrantEvent').value,valid_until:null,note:'Cortesia administrativa concedida pelo painel JOJO Library'
      })});
      $('jojoPpvGrantDialog').close();await load();status(`Acesso concedido a ${selectedGrantMember.name}.`);
    }catch(e){$('jojoPpvGrantFeedback').textContent=e.message}finally{b.disabled=false}
  });
  $('jojoPpvAuditFilter')?.addEventListener('change',renderGrants);
  $('jojoPpvAuditSearch')?.addEventListener('input',renderGrants);
  $('jojoPpvMembersRefresh')?.addEventListener('click',loadMembers);
  $('jojoPpvMemberSearch')?.addEventListener('input',()=>{memberPage=1;renderMembers()});
  $('jojoPpvMemberPrev')?.addEventListener('click',()=>{memberPage=Math.max(1,memberPage-1);renderMembers()});
  $('jojoPpvMemberNext')?.addEventListener('click',()=>{memberPage=Math.min(Math.ceil(filteredMembers().length/MEMBER_PAGE_SIZE),memberPage+1);renderMembers()});
  $('jojoPpvMembersRows')?.addEventListener('click',event=>{
    const b=event.target.closest('[data-grant-member]');if(!b)return;
    selectedGrantMember=members.find(m=>String(m.id)===b.dataset.grantMember);if(!selectedGrantMember)return;
    $('jojoPpvGrantMemberLabel').textContent=`${selectedGrantMember.name} · ${selectedGrantMember.id}`;
    $('jojoPpvGrantFeedback').textContent='';$('jojoPpvGrantEvent').value='';$('jojoPpvGrantDialog').showModal();
  });
  function syncNewProductMode(){
    const scope=$('jojoPpvScope'),billing=$('jojoPpvBilling');
    if(!scope||!billing)return;
    const subscription=billing.value==='subscription';
    scope.value=subscription?'custom':'event';
    $('jojoPpvScopeWrap').hidden=true;
    $('jojoPpvEventWrap').hidden=subscription;
    $('jojoPpvEventDateWrap').hidden=subscription;
    $('jojoPpvScopeKeyWrap').hidden=true;
    $('jojoPpvCoverageWrap').hidden=true;
    $('jojoPpvProductEvent').required=!subscription;
    $('jojoPpvProductEventDate').required=!subscription;
    $('jojoPpvProductEventTime').required=!subscription;
    $('jojoPpvScopeKey').required=false;
    $('jojoPpvDaysWrap').hidden=subscription;
    $('jojoPpvMonthsWrap').hidden=!subscription;
    $('jojoPpvMonths').required=subscription;
    $('jojoPpvProductDescription').required=subscription;
    $('jojoPpvScopeScheduleHelp').textContent=subscription
      ? 'Crie o plano de assinatura primeiro. Depois ele aparecerá em “Assinaturas que cobrem este evento” ao cadastrar/editar um evento. Lá você poderá marcar quais assinaturas ativas incluem cada show. Empresa, show/brand, data e horário são digitados no cadastro do evento.'
      : 'Compra única: selecione um evento já cadastrado. Para criar um show novo, use “Novo evento” em Eventos e programação e informe empresa, show/brand, data e horário de Brasília.';
    updateProductPreview();
  }
  $('jojoPpvBilling')?.addEventListener('change',syncNewProductMode);
  syncNewProductMode();

  $('jojoPpvProductForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;if(b)b.disabled=true;
    try{
      syncNewProductMode();
      const billing=$('jojoPpvBilling').value;
      const scope=billing==='subscription'?'custom':'event';
      const rawPrice=String($('jojoPpvPrice').value||'').trim();
      if(!rawPrice)throw Error('Informe o preço. Use 0,00 para criar um plano gratuito.');
      const price=Number(rawPrice.replace(/\s/g,'').replace(',','.'));
      if(!Number.isFinite(price)||price<0)throw Error('O preço não pode ser negativo. R$ 0,00 é permitido e cria acesso gratuito.');
      const months=Number($('jojoPpvMonths').value||1);
      if(billing==='subscription'){
        if(!Number.isInteger(months)||months<1||months>120)throw Error('A duração da assinatura deve ser de 1 a 120 meses.');
        if(!$('jojoPpvProductDescription').value.trim())throw Error('Explique o que o comprador vai receber nesta assinatura.');
      }
      const selectedEvent=scope==='event'?state.events.find(e=>String(e.event_id)===$('jojoPpvProductEvent').value):null;
      const eventDate=scope==='event'?String($('jojoPpvProductEventDate').value||'').trim():'';
      const eventTime=scope==='event'?String($('jojoPpvProductEventTime').value||'').trim():'';
      if(scope==='event'&&!$('jojoPpvProductEvent').value)throw Error('Selecione um evento ou digite o nome na busca para cadastrar um novo.');
      if(scope==='event'&&!/^\d{4}-\d{2}-\d{2}$/.test(eventDate))throw Error('Escolha a data do evento no calendário.');
      if(scope==='event'&&!/^\d{2}:\d{2}$/.test(eventTime))throw Error('Escolha o horário de início em Brasília.');
      const eventStartsAt=scope==='event'?fromInput(eventDate+'T'+eventTime):null;
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        name:$('jojoPpvProductName').value.trim(),description:$('jojoPpvProductDescription').value.trim(),
        billing_type:billing,scope_type:scope,event_id:scope==='event'?$('jojoPpvProductEvent').value:null,
        event_date:scope==='event'?eventDate:null,event_starts_at:eventStartsAt,
        scope_key:billing==='subscription'?'coverage:events':null,
        coverage_rules:[],
        image_url:httpsUrl($('jojoPpvImage')?.value||'')||null,
        price_brl:price,access_days:billing==='subscription'?null:($('jojoPpvDays').value||null),
        access_months:billing==='subscription'?months:null
      })});
      event.target.reset();syncNewProductMode();await load();
      status(price===0
        ? (billing==='subscription'?'Plano de assinatura gratuito criado. Vincule-o aos shows no cadastro de cada evento.':'Oferta gratuita criada. Qualquer membro ativo da JOJO Library poderá liberar o acesso sem PIX.')
        : (billing==='subscription'?'Assinatura criada. Agora cadastre os eventos e marque este plano nas assinaturas ativas.':'Oferta criada e vinculada à programação.'));
    }catch(e){status(e.message,true)}finally{if(b)b.disabled=false}
  });
  ['jojoPpvProductName','jojoPpvProductEvent','jojoPpvProductEventDate','jojoPpvProductEventTime','jojoPpvScopeKey','jojoPpvPrice','jojoPpvDays','jojoPpvMonths','jojoPpvProductDescription','jojoPpvImage'].forEach(id=>{
    $(id)?.addEventListener('input',updateProductPreview);$(id)?.addEventListener('change',updateProductPreview);
  });
  $('jojoPpvProductEvent')?.addEventListener('change',()=>{
    const e=state.events.find(x=>String(x.event_id)===String($('jojoPpvProductEvent').value));
    setOfferEventDateTime('jojoPpvProductEvent',e);
    updateProductPreview();
  });

  $('jojoPpvEventsRows')?.addEventListener('click',async event=>{
    const end=event.target.closest('[data-end-event]');if(end){if(!confirm('Encerrar esta transmissão agora? O evento e o player ficarão encerrados para os espectadores.'))return;end.disabled=true;try{await request('/api/library/ppv-admin/events/control',{method:'POST',body:JSON.stringify({event_id:end.dataset.endEvent,action:'end'})});await load();status('Evento encerrado manualmente.')}catch(e){status(e.message,true);end.disabled=false}return;}
    const del=event.target.closest('[data-delete-event]');if(del){const item=state.events.find(x=>x.event_id===del.dataset.deleteEvent);if(!item)return;if(!confirm(`Excluir “${item.title}” da programação?\n\nO evento será arquivado, a venda e o Watch serão desativados, mas compras, cortesias e histórico serão preservados.`))return;del.disabled=true;try{await request('/api/library/ppv-admin/events/delete',{method:'POST',body:JSON.stringify({event_id:item.event_id})});await load();status('Evento excluído da programação. Histórico preservado.')}catch(e){status(e.message,true);del.disabled=false}return;}
    const edit=event.target.closest('[data-edit-event]');if(edit){openEventDialog(state.events.find(x=>x.event_id===edit.dataset.editEvent));return;}
    const copy=event.target.closest('[data-copy-watch]');if(copy){const item=state.events.find(x=>x.event_id===copy.dataset.copyWatch);if(!item?.watch_url)return status('Configure JOJO_WATCH_URL no backend para gerar o link.',true);try{await navigator.clipboard.writeText(item.watch_url);status('Link privado copiado. O endereço não substitui a autenticação.')}catch(_){status(item.watch_url)}return;}
    const configure=event.target.closest('[data-configure-watch]'),startNow=event.target.closest('[data-start-watch]'),legacy=event.target.closest('[data-open-watch]');
    const watchButton=configure||startNow||legacy;
    if(watchButton){const eventId=watchButton.dataset.configureWatch||watchButton.dataset.startWatch||watchButton.dataset.openWatch;watchButton.disabled=true;try{const d=await request('/api/library/ppv-admin/watch-ticket',{method:'POST',body:JSON.stringify({event_id:eventId})});if(!d.url)throw Error('Não foi possível gerar o acesso administrativo ao Watch.');const target=new URL(d.url);if(startNow)target.searchParams.set('configure','start');else target.searchParams.set('configure','edit');location.href=target.toString();}catch(e){status(e.message,true);watchButton.disabled=false}return;}
    const rotate=event.target.closest('[data-rotate-watch]');if(rotate){if(!confirm('Renovar este link invalidará o endereço anterior. Continuar?'))return;rotate.disabled=true;try{const d=await request('/api/library/ppv-admin/watch/rotate',{method:'POST',body:JSON.stringify({event_id:rotate.dataset.rotateWatch})});status(d.watch_url?`Novo link criado: ${d.watch_url}`:'Configure JOJO_WATCH_URL no backend.');await load()}catch(e){status(e.message,true)}finally{rotate.disabled=false}}
  });
  $('jojoPpvProductsRows')?.addEventListener('click',async event=>{
    const del=event.target.closest('[data-delete-product]');if(del){const p=state.products.find(x=>x.id===del.dataset.deleteProduct);if(!p)return;if(!confirm(`Excluir a oferta “${p.name}”?

Ela sairá do catálogo e não poderá receber novas compras. O histórico de pedidos e acessos será preservado.`))return;del.disabled=true;try{await request('/api/library/ppv-admin/products/delete',{method:'POST',body:JSON.stringify({product_id:p.id})});await load();status('Oferta excluída do catálogo. Histórico preservado.')}catch(e){status(e.message,true);del.disabled=false}return;}
    const toggle=event.target.closest('[data-toggle-product]');if(toggle){toggle.disabled=true;try{await request('/api/library/ppv-admin/products/toggle',{method:'POST',body:JSON.stringify({product_id:toggle.dataset.toggleProduct})});await load()}catch(e){status(e.message,true)}finally{toggle.disabled=false}return;}
    const edit=event.target.closest('[data-edit-product]');if(edit){const p=state.products.find(x=>x.id===edit.dataset.editProduct);if(p)openProductDialog(p)}
  });
  $('jojoPpvProductEditCancel')?.addEventListener('click',()=> $('jojoPpvProductDialog').close());
  $('jojoPpvProductEditForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      syncEditMode('init');
      const billing=$('jojoPpvEditBilling').value;
      const original=state.products.find(p=>String(p.id)===String(editProductId));
      const scope=billing==='single'?'event':(
        original?.billing_type==='subscription'&&['show','team','company','custom'].includes(original.scope_type)
          ? original.scope_type : 'custom'
      );
      const scopeKey=billing==='single'?null:(
        original?.billing_type==='subscription'?(original.scope_key||'coverage:events'):'coverage:events'
      );
      const coverageRules=billing==='subscription'&&original?.billing_type==='subscription'
        ? productCoverageRules(original) : [];
      const months=Number($('jojoPpvEditMonths').value||1);
      if(billing==='subscription'){
        if(!Number.isInteger(months)||months<1||months>120)throw Error('A duração da assinatura deve ser de 1 a 120 meses.');
        if(!$('jojoPpvEditDescription').value.trim())throw Error('Explique o que o comprador vai receber nesta assinatura.');
      }
      if(billing==='single'&&!$('jojoPpvEditEvent').value)throw Error('Selecione o evento para a compra única.');
      const selectedEvent=billing==='single'?state.events.find(e=>String(e.event_id)===$('jojoPpvEditEvent').value):null;
      const eventDate=billing==='single'?String($('jojoPpvEditEventDate').value||'').trim():'';
      const eventTime=billing==='single'?String($('jojoPpvEditEventTime').value||'').trim():'';
      if(billing==='single'&&!/^\d{4}-\d{2}-\d{2}$/.test(eventDate))throw Error('Escolha a data do evento no calendário.');
      if(billing==='single'&&!/^\d{2}:\d{2}$/.test(eventTime))throw Error('Escolha o horário de início em Brasília.');
      const eventStartsAt=billing==='single'?fromInput(eventDate+'T'+eventTime):null;
      const rawPrice=String($('jojoPpvEditPrice').value||'').trim();
      if(!rawPrice)throw Error('Informe o preço. Use 0,00 para criar uma oferta gratuita.');
      const price=Number(rawPrice.replace(/\s/g,'').replace(',','.'));
      if(!Number.isFinite(price)||price<0)throw Error('O preço não pode ser negativo. R$ 0,00 é permitido.');
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        product_id:editProductId,name:$('jojoPpvEditName').value.trim(),description:$('jojoPpvEditDescription').value.trim(),
        billing_type:billing,scope_type:scope,event_id:billing==='single'?$('jojoPpvEditEvent').value:null,
        event_date:billing==='single'?eventDate:null,event_starts_at:eventStartsAt,scope_key:scopeKey,coverage_rules:coverageRules,
        image_url:httpsUrl($('jojoPpvEditImage').value)||null,price_brl:price,
        access_days:billing==='subscription'?null:($('jojoPpvEditDays').value||null),
        access_months:billing==='subscription'?months:null
      })});
      $('jojoPpvProductDialog').close();await load();status('Oferta atualizada.');
    }catch(e){$('jojoPpvProductEditFeedback').textContent=e.message}finally{b.disabled=false}
  });
  $('jojoPpvProductDialog')?.addEventListener('close',()=>{editProductId='';$('jojoPpvProductEditForm').reset()});

  $('jojoPpvGrantsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-grant]');if(!b)return;if(!confirm('Revogar este acesso PPV? O histórico será preservado.'))return;try{await request('/api/library/ppv-admin/grants/revoke',{method:'POST',body:JSON.stringify({grant_id:b.dataset.revokeGrant})});await load();status('Acesso revogado.')}catch(e){status(e.message,true)}});
  $('jojoPpvSessionsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-session]');if(!b)return;if(!confirm('Encerrar esta sessão JOJO WATCH? O usuário precisará abrir o evento novamente.'))return;b.disabled=true;try{await request('/api/library/ppv-admin/sessions/revoke',{method:'POST',body:JSON.stringify({session_id:b.dataset.revokeSession})});await load();status('Sessão encerrada.')}catch(e){status(e.message,true);b.disabled=false}});
  $('jojoPpvEventPrev')?.addEventListener('click',()=>{page=Math.max(1,page-1);renderEvents()});
  $('jojoPpvEventNext')?.addEventListener('click',()=>{page=Math.min(Math.ceil(futureEvents().length/PAGE_SIZE),page+1);renderEvents()});

  function companyKey(e){return String(e.company||'').trim().toLowerCase();}
  function groupKey(e){return `${companyKey(e)}:${String(e.show_name||'').trim().toLowerCase()}`;}

  function coverageKey(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  function eventKind(e){
    const explicit=coverageKey(e?.event_type||e?.event_kind||'');
    if(['ppv','ple','premium live event'].includes(explicit))return 'ppv';
    if(['special','especial'].includes(explicit))return 'special';
    const text=coverageKey([e?.show_name,e?.title].join(' '));
    if(/\b(ppv|pay per view|premium live event|ple)\b/.test(text))return 'ppv';
    if(/\b(special|especial|especiais)\b/.test(text))return 'special';
    return 'weekly';
  }
  function productCoverageRules(p){return Array.isArray(p?.coverage_rules)?p.coverage_rules:[];}
  function coverageMatchesEvent(e,rules){
    const company=coverageKey(e?.company),show=coverageKey(e?.show_name),kind=eventKind(e),id=String(e?.event_id||'');
    const list=Array.isArray(rules)?rules:[];
    if(list.some(r=>r?.type==='exclude_event'&&String(r.event_id)===id))return false;
    return list.some(r=>{
      if(r?.type==='company')return company===coverageKey(r.company||r.value);
      if(r?.type==='show')return company===coverageKey(r.company)&&show===coverageKey(r.show_name||r.show);
      if(r?.type==='event_kind')return kind===String(r.event_type||r.value)&&(!r.company||company===coverageKey(r.company));
      if(r?.type==='event')return id===String(r.event_id);
      return false;
    });
  }
  function productCoversEvent(p,e){
    const rules=productCoverageRules(p),eventId=String(e?.event_id||'');
    if(rules.some(r=>r?.type==='exclude_event'&&String(r.event_id)===eventId))return false;
    if(rules.some(r=>r?.type==='event'&&String(r.event_id)===eventId))return true;
    const hasBroad=rules.some(r=>['company','show','event_kind'].includes(r?.type));
    if(hasBroad)return coverageMatchesEvent(e,rules);
    const company=coverageKey(e?.company),show=coverageKey(e?.show_name),scope=String(p?.scope_type||''),key=coverageKey(p?.scope_key);
    if(scope==='event')return String(p.event_id||'')===eventId;
    if(scope==='company')return key===company;
    if(scope==='show'||scope==='team')return key===coverageKey(String(e?.company||'')+':'+String(e?.show_name||''))||key===show;
    return false;
  }
  function collectCoverage(rootId,existing=[]){
    const root=$(rootId);let saved=[];try{saved=JSON.parse(root?.dataset.specialRules||'[]')}catch(_){}
    const rules=(Array.isArray(existing)&&existing.length?existing:saved).filter(r=>['event','exclude_event'].includes(r?.type));
    if(!root)return rules;
    root.querySelectorAll('[data-cov-type]:checked').forEach(input=>{
      const type=input.dataset.covType;
      if(type==='company')rules.push({type,company:input.dataset.company});
      else if(type==='show')rules.push({type,company:input.dataset.company,show_name:input.dataset.show});
      else if(type==='event_kind')rules.push({type,event_type:input.dataset.eventKind,...(input.dataset.company?{company:input.dataset.company}:{})});
    });
    return rules;
  }
  function renderCoveragePicker(rootId,selectedRules=[]){
    const root=$(rootId);if(!root)return;
    const events=state.events.filter(e=>!e.archived_at);
    const companies=new Map(),shows=new Map();
    events.forEach(e=>{
      const company=String(e.company||'').trim().toLowerCase();
      const show=String(e.show_name||'').trim();
      if(company&&!companies.has(company))companies.set(company,String(e.company||company).toUpperCase());
      if(company&&show){const key=company+':'+show.toLowerCase();if(!shows.has(key))shows.set(key,{company,companyLabel:String(e.company||company).toUpperCase(),show});}
    });
    const rules=Array.isArray(selectedRules)?selectedRules:[];
    root.dataset.specialRules=JSON.stringify(rules.filter(r=>['event','exclude_event'].includes(r?.type)));
    const isChecked=(type,company,value)=>rules.some(r=>r?.type===type&&coverageKey(r.company||'')===coverageKey(company||'')&&coverageKey(type==='show'?r.show_name||r.show:r.event_type||r.value)===coverageKey(value));
    const parts=[];
    parts.push('<div class="jojo-ppv-coverage-group"><b>Companhias inteiras</b><div class="jojo-ppv-coverage-grid">');
    [...companies].sort((a,b)=>a[1].localeCompare(b[1])).forEach(([company,label])=>{
      parts.push('<label class="jojo-ppv-coverage-option"><input type="checkbox" data-cov-type="company" data-company="'+esc(company)+'" '+(isChecked('company',company,company)?'checked':'')+'><span>'+esc(label)+' · tudo</span></label>');
    });
    parts.push('</div></div><div class="jojo-ppv-coverage-group"><b>Shows / brands individuais</b><div class="jojo-ppv-coverage-grid">');
    [...shows.values()].sort((a,b)=>a.companyLabel.localeCompare(b.companyLabel)||a.show.localeCompare(b.show)).forEach(item=>{
      parts.push('<label class="jojo-ppv-coverage-option"><input type="checkbox" data-cov-type="show" data-company="'+esc(item.company)+'" data-show="'+esc(item.show)+'" '+(isChecked('show',item.company,item.show)?'checked':'')+'><span>'+esc(item.companyLabel+' · '+item.show)+'</span></label>');
    });
    parts.push('</div></div><div class="jojo-ppv-coverage-group"><b>Categorias de evento</b><div class="jojo-ppv-coverage-grid">');
    [['weekly','Shows semanais · todas as empresas'],['ppv','PPVs · todas as empresas'],['special','Especiais · todas as empresas']].forEach(([kind,label])=>{
      parts.push('<label class="jojo-ppv-coverage-option"><input type="checkbox" data-cov-type="event_kind" data-event-kind="'+kind+'" '+(isChecked('event_kind','',kind)?'checked':'')+'><span>'+label+'</span></label>');
    });
    [...companies].sort((a,b)=>a[1].localeCompare(b[1])).forEach(([company,label])=>{
      [['ppv','PPVs / Premium Live Events'],['special','Especiais']].forEach(([kind,caption])=>{
        parts.push('<label class="jojo-ppv-coverage-option"><input type="checkbox" data-cov-type="event_kind" data-company="'+esc(company)+'" data-event-kind="'+kind+'" '+(isChecked('event_kind',company,kind)?'checked':'')+'><span>'+esc(label)+' · '+caption+'</span></label>');
      });
    });
    parts.push('</div></div>');
    root.innerHTML=parts.join('');
  }
  function renderEventSubscriptionPicker(item,preserve=true){
    const root=$('jojoPpvEventSubscriptions');if(!root)return;
    const existing=new Map([...root.querySelectorAll('[data-event-subscription]')].map(input=>[input.dataset.eventSubscription,{checked:input.checked,initial:input.dataset.initialChecked}]));
    const event=item||{event_id:editEventId,company:$('jojoPpvCompany')?.value,show_name:$('jojoPpvShow')?.value,title:$('jojoPpvTitle')?.value,event_type:$('jojoPpvEventType')?.value};
    const offers=state.products.filter(p=>p.billing_type==='subscription'&&p.active===true&&!p.deleted_at);
    if(!offers.length){root.innerHTML='<p class="jojo-ppv-admin-empty">Nenhum plano ativo criado ainda. Crie primeiro uma assinatura em “Ofertas e assinaturas”; depois ela aparecerá aqui para você marcar este evento.</p>';return;}
    root.innerHTML=offers.map(p=>{
      const initial=productCoversEvent(p,event);
      const saved=existing.get(String(p.id));
      const checked=preserve&&saved?saved.checked:initial;
      const baseline=preserve&&saved?saved.initial:String(initial);
      const scope=productCoverageLabel(p);
      return '<label class="jojo-ppv-coverage-option"><input type="checkbox" data-event-subscription="'+esc(p.id)+'" data-initial-checked="'+esc(baseline)+'" '+(checked?'checked':'')+'><span><b>'+esc(p.name)+'</b><small>'+esc(scope)+' · '+esc((Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}))+'</small></span></label>';
    }).join('');
  }
  function eventScheduleText(e){return `${dateTime(e.event_starts_at||e.event_date)} · ${e.title}`;}
  function matchingGroupEvents(key){return futureEvents().filter(e=>groupKey(e)===String(key||'').toLowerCase()).sort((a,b)=>new Date(a.event_starts_at||a.event_date)-new Date(b.event_starts_at||b.event_date));}
  function matchingCompanyEvents(key){return futureEvents().filter(e=>companyKey(e)===String(key||'').toLowerCase()).sort((a,b)=>new Date(a.event_starts_at||a.event_date)-new Date(b.event_starts_at||b.event_date));}
  function updateProductPreview(){
    if(!$('jojoPpvPreviewName'))return;
    const billing=$('jojoPpvBilling')?.value||'single';
    const subscription=billing==='subscription';
    const event=subscription?null:state.events.find(e=>e.event_id===$('jojoPpvProductEvent')?.value);
    const price=Number(String($('jojoPpvPrice')?.value||'0').replace(/\s/g,'').replace(',','.'));
    const days=$('jojoPpvDays')?.value,months=$('jojoPpvMonths')?.value||'1';
    const description=$('jojoPpvProductDescription')?.value.trim();
    const automatic=subscription
      ? 'Plano de assinatura. Depois de criar, selecione este plano nos eventos que ele deve liberar.'
      : (event?'Compra única: acesso ao evento '+event.title+', com início em '+eventScheduleText(event)+'.':'Selecione um evento para ver o que será liberado.');
    $('jojoPpvPreviewName').textContent=$('jojoPpvProductName').value.trim()||'Nome da oferta';
    $('jojoPpvPreviewDescription').textContent=description||automatic;
    $('jojoPpvPreviewBilling').textContent=subscription?'ASSINATURA':'COMPRA ÚNICA';
    $('jojoPpvPreviewScope').textContent=subscription?'PLANO VINCULADO A EVENTOS':'EVENTO INDIVIDUAL';
    $('jojoPpvPreviewTarget').textContent=subscription?'Eventos escolhidos no cadastro de cada show':(event?event.title:'Selecione um evento');
    $('jojoPpvPreviewPrice').textContent=Number.isFinite(price)?price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'R$ 0,00';
    $('jojoPpvPreviewValidity').textContent=subscription?'Duração: '+months+' mês(es) · '+(Number(months)*30)+' dias':(days?'Validade: '+days+' dia(s)':'Sem expiração');
    const poster=$('jojoPpvPreviewPoster');if(poster){const url=httpsUrl(event?.poster_url||event?.event_poster_url||'');poster.hidden=!url;poster.style.display=url?'block':'none';if(url){poster.src=url;poster.onerror=()=>{poster.hidden=true;poster.style.display='none';};}else poster.removeAttribute('src');}
    const schedule=$('jojoPpvPreviewSchedule');
    if(schedule){
      schedule.textContent=subscription
        ? 'Nenhum evento é incluído automaticamente. Ao cadastrar/editar um evento, marque as assinaturas ativas que devem liberar aquele show.'
        : (event?'Programação do evento: '+eventScheduleText(event):'A programação e o horário vêm do evento selecionado.');
    }
  }
  function fillGroupSelect(select, selected='', scope='show'){
    if(!select)return;
    if(scope==='company'){
      const companies=new Map();
      futureEvents().forEach(e=>{const key=companyKey(e);if(!key)return;if(!companies.has(key))companies.set(key,{label:String(e.company||key).toUpperCase(),count:0});companies.get(key).count++;});
      select.replaceChildren(new Option('Selecione a empresa — todos os shows',''));
      [...companies.entries()].sort((a,b)=>a[1].label.localeCompare(b[1].label)).forEach(([key,g])=>select.add(new Option(`${g.label} · Todos os shows (${g.count} evento(s) futuro(s))`,key)));
      if(companies.has(selected))select.value=selected;
      return;
    }
    const groups=new Map();
    futureEvents().forEach(e=>{
      const key=groupKey(e);if(!key||key.endsWith(':'))return;
      if(!groups.has(key))groups.set(key,{company:e.company||'',show:e.show_name||'',count:0,next:e.event_starts_at||e.event_date});
      groups.get(key).count++;
    });
    select.replaceChildren(new Option('Selecione o show / marca / grupo',''));
    [...groups.entries()].sort((a,b)=>a[1].company.localeCompare(b[1].company)||a[1].show.localeCompare(b[1].show)).forEach(([key,g])=>{
      const label=`${g.company.toUpperCase()} · ${g.show} (${g.count} evento(s) futuro(s))`;
      select.add(new Option(label,key));
    });
    if(groups.has(selected))select.value=selected;
  }
  function syncEditMode(){
    const scope=$('jojoPpvEditScope'),billing=$('jojoPpvEditBilling');if(!scope||!billing)return;
    const subscription=billing.value==='subscription';
    if(!subscription)scope.value='event';
    else if(scope.value==='event')scope.value='custom';
    $('jojoPpvEditScopeWrap').hidden=true;
    $('jojoPpvEditEventWrap').hidden=subscription;
    $('jojoPpvEditEventDateWrap').hidden=subscription;
    $('jojoPpvEditScopeKeyWrap').hidden=true;
    $('jojoPpvEditCoverageWrap').hidden=true;
    $('jojoPpvEditEvent').required=!subscription;
    $('jojoPpvEditEventDate').required=!subscription;
    $('jojoPpvEditEventTime').required=!subscription;
    $('jojoPpvEditScopeKey').required=false;
    $('jojoPpvEditDaysWrap').hidden=subscription;
    $('jojoPpvEditMonthsWrap').hidden=!subscription;
    $('jojoPpvEditDays').required=false;
    $('jojoPpvEditMonths').required=subscription;
    $('jojoPpvEditDescription').required=subscription;
  }
  $('jojoPpvEditBilling')?.addEventListener('change',()=>syncEditMode());
  $('jojoPpvEditEvent')?.addEventListener('change',()=>{const e=state.events.find(x=>String(x.event_id)===String($('jojoPpvEditEvent').value));setOfferEventDateTime('jojoPpvEditEvent',e);});
  function openProductDialog(p){
    editProductId=p.id;
    $('jojoPpvEditName').value=p.name||'';
    $('jojoPpvEditBilling').value=p.billing_type||'single';
    $('jojoPpvEditScope').value=p.scope_type||'event';
    if(p.billing_type==='subscription'&&$('jojoPpvEditScope').value==='event')$('jojoPpvEditScope').value='show';
    const select=$('jojoPpvEditEvent');
    const entries=[...futureEvents()];const linked=state.events.find(e=>e.event_id===p.event_id);
    if(linked&&!entries.some(e=>e.event_id===linked.event_id))entries.unshift(linked);
    prepareEventSearch('jojoPpvEditEvent','jojoPpvEditEventSearch',()=>{const list=[...futureEvents()];const current=state.events.find(e=>e.event_id===select.value);if(current&&!list.some(x=>x.event_id===current.event_id))list.unshift(current);return list;},()=>{const chosen=state.events.find(e=>e.event_id===select.value);$('jojoPpvEditEventDate').value=chosen?dateTime(chosen.event_starts_at||chosen.event_date):'';});
    fillEventSelect(select,'jojoPpvEditEventSearch',entries,p.event_id||'');
    fillGroupSelect($('jojoPpvEditScopeKey'),p.scope_key||'',p.scope_type||'show');
    $('jojoPpvEditPrice').value=(Number(p.price_cents||0)/100).toFixed(2);
    $('jojoPpvEditDays').value=p.billing_type==='subscription'?'':(p.access_days||'');
    $('jojoPpvEditMonths').value=p.billing_type==='subscription'?Math.max(1,Number(p.access_months||Math.ceil(Number(p.access_days||30)/30))):1;
    $('jojoPpvEditImage').value=p.image_url||'';
    setOfferEventDateTime('jojoPpvEditEvent',linked);
    $('jojoPpvEditDescription').value=p.description||'';
    $('jojoPpvEditCoverageOptions').dataset.specialRules=JSON.stringify(p.coverage_rules||[]);
    $('jojoPpvProductEditFeedback').textContent='';syncEditMode();$('jojoPpvProductDialog').showModal();
  }
  function filteredMembers(){const q=$('jojoPpvMemberSearch')?.value.trim().toLocaleLowerCase('pt-BR')||'';return members.filter(m=>!q||String(m.name||'').toLocaleLowerCase('pt-BR').includes(q)||String(m.id||'').toLocaleLowerCase('pt-BR').includes(q));}
  function renderMembers(){
    const rows=$('jojoPpvMembersRows');if(!rows)return;const list=filteredMembers(),max=Math.max(1,Math.ceil(list.length/MEMBER_PAGE_SIZE));memberPage=Math.min(memberPage,max);const part=list.slice((memberPage-1)*MEMBER_PAGE_SIZE,memberPage*MEMBER_PAGE_SIZE);rows.replaceChildren();
    if(!part.length){rows.innerHTML='<p class="jojo-ppv-admin-empty">Nenhum membro encontrado.</p>';}
    part.forEach(m=>{const item=document.createElement('article');item.className='jojo-ppv-member-row';const avatar=m.avatar&&/^https:\/\//i.test(m.avatar)?`<img src="${esc(m.avatar)}" alt="" loading="lazy">`:'<span class="jojo-ppv-member-initial">'+esc(String(m.name||'?').slice(0,1).toUpperCase())+'</span>';item.innerHTML=`<div class="jojo-ppv-member-avatar">${avatar}</div><div class="jojo-ppv-member-main"><strong>${esc(m.name||'Membro')}</strong><small>${esc(m.id)} · ${esc(m.role||'member')}${m.online?' · Online':''}</small></div><button type="button" data-grant-member="${esc(m.id)}">Conceder acesso</button>`;rows.append(item)});
    $('jojoPpvMemberPageLabel').textContent=`Página ${memberPage} de ${max} · ${list.length} membros`;$('jojoPpvMemberPrev').disabled=memberPage<=1;$('jojoPpvMemberNext').disabled=memberPage>=max;
  }
  async function loadMembers(){const label=$('jojoPpvMembersStatus');if(label)label.textContent='Carregando membros JOJO Library…';const button=$('jojoPpvMembersRefresh');if(button)button.disabled=true;try{const d=await request('/api/library/ppv-admin/members');members=Array.isArray(d.members)?d.members:[];memberPage=1;renderMembers();if(label)label.textContent=`${members.length} membro(s) disponível(is) para concessão de acesso.`;}catch(e){if(label)label.textContent=e.message;}finally{if(button)button.disabled=false}}

  function syncEventOfferFields(){
    const enabled=$('jojoPpvCreateOffer')?.checked===true,mode=$('jojoPpvEventOfferType')?.value||'single';
    const fields=$('jojoPpvEventOfferFields');if(fields)fields.hidden=!enabled;
    const months=$('jojoPpvEventOfferMonthsWrap');if(months)months.hidden=!enabled||mode==='single';
    const help=$('jojoPpvEventOfferHelp');
    if(help)help.textContent=mode==='company'?'Cria uma assinatura da empresa inteira: WWE · Todos os shows. Inclui os eventos futuros dessa empresa cadastrados no JOJO WATCH.':mode==='show'?'Cria uma assinatura somente desta brand/programa, por exemplo WWE · SmackDown.':'Cria uma compra única vinculada somente ao evento que você está cadastrando.';
  }
  function updateEventCoverPreview(){
    const input=$('jojoPpvPoster'),results=$('jojoPpvCoverResults');if(!input||!results)return;
    const url=httpsUrl(input.value);let preview=results.querySelector('[data-cover-preview]');
    if(!url){preview?.remove();return;}
    if(!preview){preview=document.createElement('img');preview.dataset.coverPreview='1';preview.alt='Prévia da capa selecionada';preview.style.cssText='display:block;max-width:240px;max-height:150px;object-fit:contain;margin:8px 0;border-radius:8px';results.prepend(preview);}
    preview.src=url;preview.onerror=()=>{preview.remove();};
  }
  function renderCoverResults(items,message){
    const root=$('jojoPpvCoverResults');if(!root)return;root.replaceChildren();
    if(message){const p=document.createElement('p');p.textContent=message;root.append(p);}
    for(const item of items){
      const card=document.createElement('article');card.style.cssText='display:grid;grid-template-columns:100px minmax(0,1fr);gap:10px;align-items:center;padding:9px;margin:8px 0;border:1px solid #59476d;border-radius:8px;background:#211b2b';
      const img=document.createElement('img');img.src=item.preview||item.url;img.alt='';img.loading='lazy';img.style.cssText='width:100px;height:76px;object-fit:contain;background:#100d18;border-radius:5px';
      const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small'),source=document.createElement('a'),choose=document.createElement('button');
      title.textContent=item.title||'Imagem';meta.textContent=[item.author,item.license].filter(Boolean).join(' · ')||'Licença/autoria não identificada; confira a página de origem.';
      source.textContent='Origem da imagem ↗';source.href=item.source||item.url;source.target='_blank';source.rel='noopener noreferrer';source.style.display='block';
      choose.type='button';choose.textContent='Usar esta capa';choose.addEventListener('click',()=>{$('jojoPpvPoster').value=item.url;updateEventCoverPreview();});
      info.append(title,meta,source,choose);card.append(img,info);root.append(card);
    }
  }
  async function searchEventCovers(){
    const button=$('jojoPpvCoverSearch'),title=$('jojoPpvTitle')?.value.trim(),wiki=httpsUrl($('jojoPpvWikipedia')?.value);
    if(!title&&!wiki)return renderCoverResults([],'Informe o nome do evento ou uma página da Wikipedia.');
    if(button)button.disabled=true;renderCoverResults([],'Buscando imagens na Wikimedia Commons…');
    const items=[];
    try{
      if(wiki){
        try{
          const u=new URL(wiki);if(!/^[a-z]{2,3}\.wikipedia\.org$/i.test(u.hostname)||!u.pathname.startsWith('/wiki/'))throw Error('URL Wikipedia inválida.');
          const page=decodeURIComponent(u.pathname.slice(6).replace(/_/g,' '));
          const api='https://'+u.hostname+'/w/api.php?action=query&titles='+encodeURIComponent(page)+'&prop=pageimages&format=json&pithumbsize=900&origin=*';
          const response=await fetch(api,{cache:'no-store'}),data=await response.json(),pages=Object.values(data.query?.pages||{});
          const image=pages.find(x=>x.thumbnail?.source)?.thumbnail?.source;
          if(image)items.push({url:image,preview:image,title:'Imagem principal da Wikipedia',source:wiki,author:'Wikipedia',license:'Verifique a licença na página de origem.'});
        }catch(e){console.warn('[PPV cover] Wikipedia:',e.message);}
      }
      const query=title||decodeURIComponent(new URL(wiki).pathname.slice(6).replace(/_/g,' '));
      const api='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(query+' filetype:bitmap')+'&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json&origin=*';
      const response=await fetch(api,{cache:'no-store'});if(!response.ok)throw Error('Wikimedia Commons indisponível.');const data=await response.json();
      for(const page of Object.values(data.query?.pages||{})){
        const info=page.imageinfo?.[0];if(!info?.url)continue;
        const meta=info.extmetadata||{},artist=String(meta.Artist?.value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
        const license=String(meta.LicenseShortName?.value||meta.UsageTerms?.value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
        items.push({url:info.url,preview:info.thumburl||info.url,title:page.title.replace(/^File:/,''),source:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(page.title.replace(/ /g,'_')),author:artist,license});
      }
      renderCoverResults(items,items.length?'Selecione uma imagem. Confira autoria e licença antes de salvar.':'Nenhuma imagem encontrada. Tente outro nome ou informe uma URL HTTPS.');
    }catch(e){renderCoverResults(items,'Busca indisponível: '+e.message);}
    finally{if(button)button.disabled=false;}
  }
  function normalizeMetadataText(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  async function loadEventMetadataCatalog(){
    if(!eventMetadataCatalogPromise){
      const files=['updates.json','config/schedule_exceptions.json','config/ppv_wikipedia_reference.json'];
      eventMetadataCatalogPromise=Promise.all(files.map(async file=>{
        const response=await fetch(EVENT_METADATA_BASE+file,{mode:'cors',credentials:'omit',cache:'force-cache'});
        if(!response.ok)throw Error('Catálogo '+file+' indisponível (HTTP '+response.status+').');
        const data=await response.json();return Array.isArray(data.events)?data.events:[];
      })).then(groups=>groups.flat()).catch(error=>{eventMetadataCatalogPromise=null;throw error;});
    }
    return eventMetadataCatalogPromise;
  }
  function metadataPoster(item){
    const sources=Array.isArray(item.sources)?item.sources:[];
    const source=sources.find(x=>httpsUrl(x.thumbnail||x.poster_url||x.poster));
    return httpsUrl(item.poster_url||item.poster||item.thumbnail||item.cover_url||item.card_url||source?.thumbnail||source?.poster_url||'');
  }
  function applyEventMetadata(item){
    $('jojoPpvCompany').value=String(item.company||'other').toLowerCase();
    $('jojoPpvShow').value=String(item.show||item.brand||'');
    $('jojoPpvTitle').value=String(item.title||item.name||'');
    const date=String(item.event_date||item.date||'').slice(0,10);
    if(/^\d{4}-\d{2}-\d{2}$/.test(date))$('jojoPpvDate').value=date;
    const start=item.event_starts_at||item.start_at||item.event_start||item.starts_at||'';
    if(start&&Number.isFinite(new Date(start).getTime()))$('jojoPpvStarts').value=toInput(start);
    const poster=metadataPoster(item);if(poster)$('jojoPpvPoster').value=poster;
    const official=httpsUrl(item.official_url||'');if(official)$('jojoPpvOfficial').value=official;
    const wiki=String(item.wikipedia_url||item.referenceUrl||item.reference_url||'');
    if(httpsUrl(wiki)&&/^[a-z]{2,3}\.wikipedia\.org$/i.test(new URL(wiki).hostname))$('jojoPpvWikipedia').value=wiki;
    updateEventCoverPreview();
    $('jojoPpvEventFeedback').textContent=start?'Dados encontrados. Confira os campos antes de salvar.':'Dados encontrados. A fonte não informa o horário; preencha o horário de Brasília antes de salvar.';
  }
  function renderEventMetadataMatches(rows,message){
    const root=$('jojoPpvEventLookupResults');if(!root)return;root.replaceChildren();
    if(message){const p=document.createElement('p');p.className='jojo-ppv-admin-help';p.textContent=message;root.append(p);}
    rows.forEach(item=>{
      const button=document.createElement('button');button.type='button';button.className='jojo-ppv-meta-choice';
      const when=String(item.event_date||item.date||'').slice(0,10);
      button.textContent=[item.company||'',item.title||item.name||'',when].filter(Boolean).join(' · ');
      button.addEventListener('click',()=>{applyEventMetadata(item);root.replaceChildren();});root.append(button);
    });
  }
  async function searchEventMetadata(){
    const button=$('jojoPpvLookupEvent'),query=String($('jojoPpvTitle')?.value||'').trim();
    if(query.length<3)return renderEventMetadataMatches([],'Digite pelo menos 3 caracteres do nome do show/PPV.');
    if(button)button.disabled=true;renderEventMetadataMatches([],'Buscando no catálogo atual e nas referências históricas…');
    try{
      const rows=await loadEventMetadataCatalog(),q=normalizeMetadataText(query),tokens=q.split(' ').filter(Boolean),matches=[];
      for(const item of rows){
        const title=normalizeMetadataText(item.title||item.name),show=normalizeMetadataText(item.show||item.brand),company=normalizeMetadataText(item.company),date=String(item.date||item.event_date||'').slice(0,10);
        const hay=[title,show,company,date].join(' ');let score=0;
        if(title===q)score=120;else if(title.startsWith(q))score=95;else if(title.includes(q))score=75;else if(tokens.every(token=>hay.includes(token)))score=45;
        if(score)matches.push({item,score,completeness:[item.official_url,item.thumbnail,item.poster,item.event_starts_at,item.referenceUrl].filter(Boolean).length});
      }
      matches.sort((a,b)=>b.score-a.score||b.completeness-a.completeness);
      const unique=new Map();
      for(const match of matches){const item=match.item,key=[String(item.company||''),String(item.date||item.event_date||''),normalizeMetadataText(item.title||item.name)].join('|');if(!unique.has(key))unique.set(key,item);}
      const result=[...unique.values()].slice(0,12);
      renderEventMetadataMatches(result,result.length?'Escolha o evento correto para preencher empresa, brand, data, capa e links. O horário não é inventado; confira antes de salvar.':'Nenhum evento correspondente. Tente parte do nome ou use a busca de capa.');
    }catch(error){renderEventMetadataMatches([],'Não foi possível consultar os catálogos: '+error.message);}
    finally{if(button)button.disabled=false;}
  }
  function openEventDialog(item){
    editEventId=item?.event_id||'';$('jojoPpvEventDialogTitle').textContent=item?'Editar evento':'Cadastrar evento';
    $('jojoPpvCompany').value=item?.company||'aew';$('jojoPpvShow').value=item?.show_name||'';$('jojoPpvTitle').value=item?.title||'';
    $('jojoPpvEventType').value=['weekly','ppv','special'].includes(item?.event_type)?item.event_type:'weekly';
    $('jojoPpvDate').value=item?.event_date?String(item.event_date).slice(0,10):'';$('jojoPpvStarts').value=toInput(item?.event_starts_at);
    $('jojoPpvPoster').value=item?.poster_url||'';$('jojoPpvWikipedia').value=item?.wikipedia_url||'';$('jojoPpvOfficial').value=item?.official_url||'';$('jojoPpvCoverResults')?.replaceChildren();$('jojoPpvEventLookupResults')?.replaceChildren();updateEventCoverPreview();
    $('jojoPpvPublish').value=toInput(item?.publish_at);$('jojoPpvOpen').value=toInput(item?.access_open_at);
    $('jojoPpvClose').value=toInput(item?.access_close_at);$('jojoPpvFeatured').checked=item?.featured===true;
    $('jojoPpvOrder').value=item?.display_order??0;$('jojoPpvEventFeedback').textContent='';
    $('jojoPpvCreateOffer').checked=false;$('jojoPpvCreateOfferWrap').hidden=!!item;$('jojoPpvEventOfferFields').hidden=true;
    $('jojoPpvEventOfferType').value='single';$('jojoPpvEventOfferPrice').value='1.00';$('jojoPpvEventOfferMonths').value='1';$('jojoPpvEventOfferDescription').value='';syncEventOfferFields();
    renderEventSubscriptionPicker(item,false);
    $('jojoPpvEventDialog').showModal();
  }
  function futureEvents(){const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const now=Date.now();return state.events.filter(e=>{if(e.event_starts_at){const t=new Date(e.event_starts_at).getTime();return Number.isFinite(t)&&t>=now;}const day=String(e.event_date||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(day)&&day>=today;});}
  function fillSelects(){
    const entries=futureEvents();
    prepareEventSearch('jojoPpvProductEvent','jojoPpvProductEventSearch',futureEvents,()=>{const chosen=state.events.find(e=>e.event_id===$('jojoPpvProductEvent').value);$('jojoPpvProductEventDate').value=chosen?dateTime(chosen.event_starts_at||chosen.event_date):'';updateProductPreview();});
    const select=$('jojoPpvProductEvent'),old=select.value;
    fillEventSelect(select,'jojoPpvProductEventSearch',entries,old);
    const chosen=state.events.find(e=>e.event_id===select.value);
    if(chosen&&!$('jojoPpvProductEventDate').value)setOfferEventDateTime('jojoPpvProductEvent',chosen);
    fillGroupSelect($('jojoPpvScopeKey'),$('jojoPpvScopeKey').value,$('jojoPpvScope').value);
    fillGroupSelect($('jojoPpvEditScopeKey'),$('jojoPpvEditScopeKey').value,$('jojoPpvEditScope').value);
    const activeOffers=state.products.filter(p=>p.active===true&&!p.deleted_at);
    const now=Date.now();
    const grantEntries=state.events.filter(e=>(!e.archived_at)&&(!e.access_close_at||new Date(e.access_close_at).getTime()>now)&&activeOffers.some(p=>productCoversEvent(p,e)));
    const grant=$('jojoPpvGrantEvent');
    if(grant){
      prepareEventSearch('jojoPpvGrantEvent','jojoPpvGrantEventSearch',()=>{const now=Date.now(),active=state.products.filter(p=>p.active===true&&!p.deleted_at);return state.events.filter(e=>!e.archived_at&&(!e.access_close_at||new Date(e.access_close_at).getTime()>now)&&active.some(p=>productCoversEvent(p,e)));},()=>{});
      const oldGrant=grant.value;
      fillEventSelect(grant,'jojoPpvGrantEventSearch',grantEntries,oldGrant);
    }
    updateProductPreview();
  }
  function renderEvents(){
    const future=futureEvents();const rows=$('jojoPpvEventsRows'),max=Math.max(1,Math.ceil(future.length/PAGE_SIZE));page=Math.min(page,max);
    const part=future.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    rows.innerHTML=part.length?'':'<p class="jojo-ppv-admin-empty">Nenhum evento futuro cadastrado. Importe novidades ou cadastre manualmente.</p>';
    part.forEach(e=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-event';
      const autoEnded=!!e.watch_ended_at||(e.access_close_at&&new Date(e.access_close_at).getTime()<=Date.now());
      const live=!!e.watch_enabled&&!autoEnded;
      article.innerHTML=`<div class="jojo-ppv-admin-event-image">${e.poster_url?`<img src="${esc(e.poster_url)}" alt="" loading="lazy">`:'🎟️'}</div><div class="jojo-ppv-admin-event-main"><strong>${esc(e.title)}</strong><small>${esc(e.company)} · ${esc(eventScheduleText(e))} · ${eventKind(e)==='ppv'?'PPV':eventKind(e)==='special'?'Especial':'Show semanal'} · ${e.featured?'⭐ Destaque':'Sem destaque'}</small><small>Publicação: ${e.publish_at?esc(dateTime(e.publish_at)):'Imediata'} · Venda: ${e.sale_enabled?'Publicada':'Rascunho'} · ${Number(e.product_count)||0} oferta(s)</small><small>${e.access_close_at?'Encerramento Brasília: '+esc(dateTime(e.access_close_at)):(e.watch_url?'Link Watch configurado':'Link Watch pendente de domínio-base')}</small></div><span class="jojo-ppv-live-state ${live?'is-live':''}">${autoEnded?'■ ENCERRADO':live?'● AO VIVO':'○ OFFLINE'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-event="${esc(e.event_id)}">Editar</button><button type="button" data-configure-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Configurar transmissão</button><button type="button" data-start-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>${live?'Abrir transmissão':'▶ Iniciar agora'}</button><button type="button" data-end-event="${esc(e.event_id)}" ${live?'':'disabled'}>Encerrar</button><button type="button" data-copy-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Copiar link</button><button type="button" data-rotate-watch="${esc(e.event_id)}">Gerar / renovar link</button><button type="button" data-delete-event="${esc(e.event_id)}">Excluir evento</button></div>`;
      rows.append(article);
    });
    $('jojoPpvEventPageLabel').textContent=`Página ${page} de ${max} · ${future.length} eventos futuros`;
    $('jojoPpvEventPrev').disabled=page<=1;$('jojoPpvEventNext').disabled=page>=max;
  }
  function productCoverageLabel(p){
    const rules=productCoverageRules(p);
    const labels=rules.map(r=>{
      if(r.type==='company')return String(r.company||'').toUpperCase()+' · todos os shows';
      if(r.type==='show')return String(r.company||'').toUpperCase()+' · '+String(r.show_name||r.show||'');
      if(r.type==='event_kind')return (r.company?String(r.company).toUpperCase()+' · ':'')+({weekly:'Shows semanais',ppv:'PPVs / Premium Live Events',special:'Especiais'}[r.event_type]||r.event_type);
      if(r.type==='event'){const e=state.events.find(item=>String(item.event_id)===String(r.event_id));return e?e.title:'Evento específico vinculado';}
      if(r.type==='exclude_event'){const e=state.events.find(item=>String(item.event_id)===String(r.event_id));return 'Exclui '+(e?e.title:'um evento');}
      return '';
    }).filter(Boolean);
    if(labels.length)return labels.join(' + ');
    if(p.scope_type==='company'&&p.scope_key)return String(p.scope_key).toUpperCase()+' · todos os shows';
    if(['show','team'].includes(p.scope_type)&&p.scope_key)return String(p.scope_key);
    return 'Nenhum evento associado ainda';
  }
  function renderProducts(){
    const rows=$('jojoPpvProductsRows');rows.innerHTML=state.products.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma oferta criada.</p>';
    state.products.forEach(p=>{const article=document.createElement('article');article.className='jojo-ppv-admin-row';article.innerHTML=`<div>${p.image_url?`<img src="${esc(p.image_url)}" alt="" style="width:64px;height:42px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:8px">`:''}<strong>${esc(p.name)}</strong><small>${esc(p.event_title||(p.scope_type==='custom'?productCoverageLabel(p):p.scope_type+': '+p.scope_key))} · ${(Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · ${p.billing_type==='subscription'?Math.max(1,Number(p.access_months||Math.ceil(Number(p.access_days||30)/30)))+' mês(es)':p.access_days?esc(p.access_days)+' dias':'Sem expiração'}</small></div><span class="${p.active?'is-active':'is-paused'}">${p.active?'Ativa':'Pausada'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-product="${esc(p.id)}">Editar</button><button type="button" data-toggle-product="${esc(p.id)}">${p.active?'Pausar':'Ativar'}</button><button type="button" data-delete-product="${esc(p.id)}">Excluir</button></div>`;rows.append(article)});
  }
  function auditCoverageRules(item){return Array.isArray(item?.entitlement_coverage_rules)&&item.entitlement_coverage_rules.length?item.entitlement_coverage_rules:(Array.isArray(item?.coverage_rules)?item.coverage_rules:[]);}
  function auditMatchesKind(item,kind){
    const rules=auditCoverageRules(item).filter(r=>r?.type!=='exclude_event');
    if(rules.some(r=>r.type==='event_kind'&&r.event_type===kind))return true;
    if(rules.some(r=>r.type==='company'))return true;
    if(rules.some(r=>r.type==='show'))return kind==='weekly';
    if(item.scope_type==='company')return true;
    if(item.scope_type==='show'||item.scope_type==='team')return kind==='weekly';
    return eventKind(item)===kind;
  }
  function auditCoverageText(item){
    const rules=auditCoverageRules(item);
    const labels=rules.map(r=>{
      if(r.type==='company')return String(r.company||'').toUpperCase()+' · todos';
      if(r.type==='show')return String(r.company||'').toUpperCase()+' · '+String(r.show_name||r.show||'');
      if(r.type==='event_kind')return (r.company?String(r.company).toUpperCase()+' · ':'')+({weekly:'Shows semanais',ppv:'PPVs',special:'Especiais'}[r.event_type]||r.event_type);
      if(r.type==='event')return 'Evento específico '+r.event_id;
      if(r.type==='exclude_event')return 'Exclui '+r.event_id;
      return '';
    }).filter(Boolean);
    return labels.join(' + ')||String(item.scope_type||'')+': '+String(item.scope_key||'');
  }
  function renderGrants(){
    const rows=$('jojoPpvGrantsRows');if(!rows)return;
    const filter=$('jojoPpvAuditFilter')?.value||'all';
    const query=String($('jojoPpvAuditSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
    const purchases=(state.purchases||[]).map(item=>({...item,_auditType:'purchase'}));
    const grants=(state.grants||[]).map(item=>({...item,_auditType:'access'}));
    let items=filter==='purchases'?purchases:filter==='access'?grants.filter(g=>g.status==='active'&&(!g.valid_until||new Date(g.valid_until).getTime()>Date.now())):
      filter==='manual'?grants.filter(g=>g.source==='manual'):
      filter==='ppv'?purchases.concat(grants).filter(item=>auditMatchesKind(item,'ppv')):
      filter==='weekly'?purchases.concat(grants).filter(item=>auditMatchesKind(item,'weekly')):
      purchases.concat(grants);
    if(query)items=items.filter(item=>[item.member_name,item.member_id,item.customer_email,item.event_title,item.product_name,item.scope_key,item.payment_id,item.order_id,item.id,item.source,item.note].join(' ').toLocaleLowerCase('pt-BR').includes(query));
    items.sort((x,y)=>new Date(y.paid_at||y.purchased_at||y.created_at||0)-new Date(x.paid_at||x.purchased_at||x.created_at||0));
    rows.innerHTML=items.length?'':'<p class="jojo-ppv-admin-empty">Nenhum registro corresponde ao filtro.</p>';
    items.forEach(item=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-row jojo-ppv-audit-card';
      if(item._auditType==='purchase'){
        const statusMap={paid:'Pagamento confirmado',pending:'PIX pendente',expired:'PIX expirado',failed:'Pagamento falhou'};
        const amount=Number(item.price_brl||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
        const bought=item.paid_at||item.purchased_at;
        const accessExpired=item.valid_until&&new Date(item.valid_until).getTime()<=Date.now();
        const accessLabel=item.access_status==='active'?(accessExpired?'Acesso expirado':'Acesso concedido'):item.access_status==='revoked'?'Acesso revogado':'Sem acesso entregue';
        const eventLabel=[item.company,item.show_name,item.event_title].filter(Boolean).join(' · ')||item.scope_key||'Assinatura geral';
        article.innerHTML='<div><strong>'+esc(item.member_name||item.member_id||'Membro sem identificação')+'</strong><small>'+esc(eventLabel)+' · '+esc(item.product_name||'Oferta removida')+'</small><small>'+esc(item.member_id||'')+' · '+esc(item.customer_email||'')+'</small><small>Compra: '+esc(dateTime(bought))+' · '+esc(amount)+'</small></div><span class="'+(item.order_status==='paid'?'is-active':'is-paused')+'">'+esc(statusMap[item.order_status]||item.order_status||'Pedido')+'</span><div class="jojo-ppv-admin-actions"><span>'+esc(accessLabel)+'</span></div><details class="jojo-ppv-audit-details"><summary>Ficha completa</summary><p>Pedido: '+esc(item.order_id||'—')+'</p><p>Pagamento Mercado Pago: '+esc(item.payment_id||'—')+'</p><p>Produto: '+esc(item.product_name||'—')+' · '+esc(item.billing_type||'—')+'</p><p>Evento / cobertura: '+esc(eventLabel)+'</p><p>Cobertura contratada: '+esc(auditCoverageText(item))+'</p><p>Tipo: '+esc(auditMatchesKind(item,'ppv')?'PPV / assinatura inclui PPV':auditMatchesKind(item,'weekly')?'Show semanal / assinatura inclui shows':'Especial')+'</p><p>Pagamento: '+esc(item.order_status||'—')+' · confirmado em '+esc(dateTime(item.paid_at))+'</p><p>Acesso: '+esc(accessLabel)+' · válido até '+esc(item.valid_until?dateTime(item.valid_until):'sem validade configurada')+'</p><p>ID do membro: '+esc(item.member_id||'—')+'</p><p>E-mail de recibo: '+esc(item.customer_email||'—')+'</p></details>';
      }else{
        const expired=item.valid_until&&new Date(item.valid_until).getTime()<=Date.now();
        const status=item.status==='revoked'?'Revogado':expired?'Expirado':'Ativo';
        const eventLabel=item.event_title||item.scope_key||'Cobertura da assinatura';
        article.innerHTML='<div><strong>'+esc(item.member_name||item.member_id||'Membro')+'</strong><small>'+esc(eventLabel)+' · '+esc(item.member_id||'')+'</small><small>'+esc(item.source==='manual'?'Cortesia / autorização manual':'Acesso de compra')+' · concedido em '+esc(dateTime(item.created_at||item.valid_from))+'</small></div><span class="'+(status==='Ativo'?'is-active':'is-paused')+'">'+esc(status)+'</span><div class="jojo-ppv-admin-actions">'+(item.status==='active'&&!expired?'<button type="button" data-revoke-grant="'+esc(item.id)+'">Revogar acesso</button>':'')+'</div><details class="jojo-ppv-audit-details"><summary>Ficha completa</summary><p>Autorização: '+esc(item.id||'—')+'</p><p>Origem: '+esc(item.source||'—')+' · Responsável: '+esc(item.created_by||'sistema')+'</p><p>Evento: '+esc(eventLabel)+'</p><p>Validade: '+esc(item.valid_until?dateTime(item.valid_until):'sem validade definida')+'</p><p>Observação: '+esc(item.note||'—')+'</p><p>Produto: '+esc(item.product_name||'—')+'</p><p>Cobertura: '+esc(auditCoverageText(item))+'</p></details>';
      }
      rows.append(article);
    });
  }
  function renderSessions(){
    const rows=$('jojoPpvSessionsRows');if(!rows)return;
    const active=state.sessions;rows.innerHTML=active.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma sessão ativa no momento.</p>';
    active.forEach(item=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-row';
      const created=item.created_at?new Date(item.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';
      const expires=item.expires_at?new Date(item.expires_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';
      const type=item.is_admin?'Sessão administrativa':'Visualização';
      article.innerHTML=`<div><strong>${esc(item.member_name||item.member_id)}</strong><small>${esc(item.event_title||'Sessão PPV geral')} · ${esc(item.member_id)} · ${type}</small><small>Início: ${esc(created)} · Expira: ${esc(expires)}</small></div><span class="${item.is_admin?'is-paused':'is-active'}">${item.is_admin?'Admin':'Ativa'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-revoke-session="${esc(item.session_id)}">Encerrar sessão</button></div>`;
      rows.append(article);
    });
  }
  async function load(){
    status('Carregando administração PPV…');
    try{const data=await request('/api/library/ppv-admin/dashboard');state={events:data.events||[],products:(data.products||[]).filter(p=>!p.deleted_at),grants:data.grants||[],purchases:data.purchases||[],sessions:data.sessions||[]};
      $('jojoPpvMetricEvents').textContent=futureEvents().length;$('jojoPpvMetricProducts').textContent=state.products.length;$('jojoPpvMetricAccess').textContent=state.grants.filter(x=>x.status==='active'&&(!x.valid_until||new Date(x.valid_until).getTime()>Date.now())).length;
      renderEvents();renderProducts();renderGrants();renderSessions();fillSelects();status(`Administração carregada · ${futureEvents().length} evento(s) futuro(s), ${state.products.length} oferta(s), ${state.sessions.filter(s=>s.is_admin!==true).length} sessão(ões) de visualização + ${state.sessions.filter(s=>s.is_admin===true).length} sessão(ões) administrativa(s).`);loadMembers();
    }catch(e){status(e.message,true);$('jojoPpvEventsRows').innerHTML=`<p class="jojo-ppv-admin-error">${esc(e.message)}</p>`}
  }
})();
