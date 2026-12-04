// JOJO Library Admin — PPV catalog and JOJO WATCH event management.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const VENDAS = 'https://jojovendas.vercel.app';
  const root = $('jojoPpvAdminManager');
  const nav = $('jojoPpvAdminNav');
  if (!root || !nav) return;
  const PAGE_SIZE = 5, MEMBER_PAGE_SIZE = 10;
  let state = { events: [], products: [], grants: [], sessions: [] }, page = 1, editEventId = '', editProductId = '', members = [], memberPage = 1, selectedGrantMember = null;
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
  function toInput(v) { if(!v)return '';const d=new Date(v);if(Number.isNaN(d.getTime()))return '';const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const x=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`; }
  function fromInput(v) { if(!v)return null;const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);if(!m)throw Error('Data/hora inválida.');return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`).toISOString(); }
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
  $('jojoPpvEventCancel')?.addEventListener('click',()=> $('jojoPpvEventDialog').close());
  $('jojoPpvEventDialog')?.addEventListener('close',()=>{editEventId='';$('jojoPpvEventForm').reset()});
  $('jojoPpvEventForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      if(!$('jojoPpvDate').value||!$('jojoPpvStarts').value)throw Error('Informe a data e o horário do evento.');
      const payload={event_id:editEventId||null,company:$('jojoPpvCompany').value,show_name:$('jojoPpvShow').value,
        title:$('jojoPpvTitle').value,event_date:$('jojoPpvDate').value,event_starts_at:fromInput($('jojoPpvStarts').value),
        poster_url:$('jojoPpvPoster').value,official_url:$('jojoPpvOfficial').value,publish_at:fromInput($('jojoPpvPublish').value),
        access_open_at:fromInput($('jojoPpvOpen').value),access_close_at:fromInput($('jojoPpvClose').value),
        featured:$('jojoPpvFeatured').checked,display_order:Number($('jojoPpvOrder').value||0)};
      const d=await request('/api/library/ppv-admin/events/save',{method:'POST',body:JSON.stringify(payload)});
      $('jojoPpvEventDialog').close();await load();
      status(d.event?.watch_url?`Evento salvo. Link reservado: ${d.event.watch_url}`:'Evento salvo. Configure JOJO_WATCH_URL no backend para gerar o endereço do Watch.');
    }catch(e){$('jojoPpvEventFeedback').textContent=e.message}finally{b.disabled=false}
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
  function syncNewProductMode(changedBy='init'){
    const scope=$('jojoPpvScope'),billing=$('jojoPpvBilling');
    if(!scope||!billing)return;
    if(changedBy==='scope') billing.value=scope.value==='event'?'single':'subscription';
    else if(changedBy==='billing') scope.value=billing.value==='single'?'event':(scope.value==='event'?'show':scope.value);
    else if(scope.value==='event') billing.value='single';
    else billing.value='subscription';
    const eventMode=scope.value==='event',sub=billing.value==='subscription';
    $('jojoPpvEventWrap').hidden=!eventMode;
    $('jojoPpvEventDateWrap').hidden=!eventMode;
    $('jojoPpvScopeKeyWrap').hidden=eventMode;
    $('jojoPpvProductEvent').required=eventMode;
    $('jojoPpvProductEventDate').required=false;
    $('jojoPpvScopeKey').required=!eventMode;
    $('jojoPpvDaysWrap').hidden=sub;
    $('jojoPpvMonthsWrap').hidden=!sub;
    $('jojoPpvMonths').required=sub;
    $('jojoPpvProductDescription').required=sub;
    $('jojoPpvScopeScheduleHelp').textContent = scope.value==='team'
      ? 'Este grupo cobre os eventos futuros associados à empresa/show selecionado. O calendário atual não possui cadastro individual de elenco de equipes.'
      : scope.value==='show'
        ? 'A assinatura cobre os próximos eventos cadastrados para esta marca/show durante o período contratado. Datas e horários vêm da programação.'
        : 'A compra única libera somente o evento selecionado, na data e horário cadastrados em Eventos e programação.';
    updateProductPreview();
  }
  $('jojoPpvScope')?.addEventListener('change',()=>syncNewProductMode('scope'));
  $('jojoPpvBilling')?.addEventListener('change',()=>syncNewProductMode('billing'));
  syncNewProductMode('init');

  $('jojoPpvProductForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;if(b)b.disabled=true;
    try{
      syncNewProductMode('init');
      const scope=$('jojoPpvScope').value,billing=$('jojoPpvBilling').value;
      const price=Number(String($('jojoPpvPrice').value).replace(',','.'));
      if(!Number.isFinite(price)||price<1)throw Error('O preço mínimo da oferta é R$ 1,00.');
      if(billing==='single'&&!$('jojoPpvProductEvent').value)throw Error('Selecione o evento para a compra única.');
      if(billing==='subscription'){
        if(!$('jojoPpvScopeKey').value)throw Error('Selecione o show/marca ou grupo que a assinatura vai cobrir.');
        const months=Number($('jojoPpvMonths').value);
        if(!Number.isInteger(months)||months<1||months>120)throw Error('A duração da assinatura deve ser de 1 a 120 meses.');
        if(!$('jojoPpvProductDescription').value.trim())throw Error('Explique o que o comprador vai receber nesta assinatura.');
      }
      const months=Number($('jojoPpvMonths').value||1);
      // The current backend and payment-delivery flow use access_days. One month = 30 days.
      const accessDays=billing==='subscription'?months*30:($('jojoPpvDays').value||null);
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        name:$('jojoPpvProductName').value.trim(),description:$('jojoPpvProductDescription').value.trim(),
        billing_type:billing,scope_type:scope,event_id:scope==='event'?$('jojoPpvProductEvent').value:null,
        scope_key:scope==='event'?null:$('jojoPpvScopeKey').value,
        price_brl:$('jojoPpvPrice').value,access_days:accessDays
      })});
      event.target.reset();syncNewProductMode('init');await load();status('Oferta criada e vinculada à programação.');
    }catch(e){status(e.message,true)}finally{if(b)b.disabled=false}
  });
  ['jojoPpvProductName','jojoPpvProductEvent','jojoPpvScopeKey','jojoPpvPrice','jojoPpvDays','jojoPpvMonths','jojoPpvProductDescription'].forEach(id=>{
    $(id)?.addEventListener('input',updateProductPreview);$(id)?.addEventListener('change',updateProductPreview);
  });
  $('jojoPpvProductEvent')?.addEventListener('change',()=>{
    const e=state.events.find(x=>x.event_id===$('jojoPpvProductEvent').value);
    $('jojoPpvProductEventDate').value=e?dateTime(e.event_starts_at||e.event_date):'';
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
      const scope=$('jojoPpvEditScope').value,billing=$('jojoPpvEditBilling').value;
      if(billing==='subscription'){
        const months=Number($('jojoPpvEditMonths').value);
        if(!Number.isInteger(months)||months<1||months>120)throw Error('A duração da assinatura deve ser de 1 a 120 meses.');
        if(!$('jojoPpvEditDescription').value.trim())throw Error('Explique o que o comprador vai receber nesta assinatura.');
      }
      if(billing==='single'&&!$('jojoPpvEditEvent').value)throw Error('Selecione o evento para a compra única.');
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        product_id:editProductId,name:$('jojoPpvEditName').value.trim(),description:$('jojoPpvEditDescription').value.trim(),
        billing_type:$('jojoPpvEditBilling').value,scope_type:scope,event_id:scope==='event'?$('jojoPpvEditEvent').value:null,
        scope_key:scope==='event'?null:$('jojoPpvEditScopeKey').value.trim(),price_brl:$('jojoPpvEditPrice').value,
        access_days:$('jojoPpvEditBilling').value==='subscription'?String(Number($('jojoPpvEditMonths').value||1)*30):($('jojoPpvEditDays').value||null)
      })});
      $('jojoPpvProductDialog').close();await load();status('Oferta atualizada.');
    }catch(e){$('jojoPpvProductEditFeedback').textContent=e.message}finally{b.disabled=false}
  });
  $('jojoPpvProductDialog')?.addEventListener('close',()=>{editProductId='';$('jojoPpvProductEditForm').reset()});

  $('jojoPpvGrantsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-grant]');if(!b)return;if(!confirm('Revogar este acesso PPV? O histórico será preservado.'))return;try{await request('/api/library/ppv-admin/grants/revoke',{method:'POST',body:JSON.stringify({grant_id:b.dataset.revokeGrant})});await load();status('Acesso revogado.')}catch(e){status(e.message,true)}});
  $('jojoPpvSessionsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-session]');if(!b)return;if(!confirm('Encerrar esta sessão JOJO WATCH? O usuário precisará abrir o evento novamente.'))return;b.disabled=true;try{await request('/api/library/ppv-admin/sessions/revoke',{method:'POST',body:JSON.stringify({session_id:b.dataset.revokeSession})});await load();status('Sessão encerrada.')}catch(e){status(e.message,true);b.disabled=false}});
  $('jojoPpvEventPrev')?.addEventListener('click',()=>{page=Math.max(1,page-1);renderEvents()});
  $('jojoPpvEventNext')?.addEventListener('click',()=>{page=Math.min(Math.ceil(futureEvents().length/PAGE_SIZE),page+1);renderEvents()});

  function groupKey(e){return `${String(e.company||'').trim().toLowerCase()}:${String(e.show_name||'').trim().toLowerCase()}`;}
  function eventScheduleText(e){return `${dateTime(e.event_starts_at||e.event_date)} · ${e.title}`;}
  function matchingGroupEvents(key){return futureEvents().filter(e=>groupKey(e)===String(key||'').toLowerCase()).sort((a,b)=>new Date(a.event_starts_at||a.event_date)-new Date(b.event_starts_at||b.event_date));}
  function updateProductPreview(){
    if(!$('jojoPpvPreviewName'))return;
    const scope=$('jojoPpvScope')?.value||'event',billing=$('jojoPpvBilling')?.value||'single';
    const event=state.events.find(e=>e.event_id===$('jojoPpvProductEvent')?.value);
    const key=$('jojoPpvScopeKey')?.value||'';
    const groupEvents=scope==='event'?(event?[event]:[]):matchingGroupEvents(key);
    const target=scope==='event'?(event?event.title:'Selecione um evento'):($('jojoPpvScopeKey')?.selectedOptions?.[0]?.textContent||'Selecione um grupo');
    const price=Number(String($('jojoPpvPrice')?.value||'0').replace(',','.'));
    const days=$('jojoPpvDays')?.value,months=$('jojoPpvMonths')?.value||'1';
    const description=$('jojoPpvProductDescription')?.value.trim();
    const automatic=scope==='event'
      ? (event?`Compra única: acesso ao evento ${event.title}, com início em ${eventScheduleText(event)}.`:'Selecione um evento para ver o que será liberado.')
      : `Assinatura de ${months} mês(es): acesso aos ${groupEvents.length} evento(s) futuro(s) cadastrados para ${target}. O período é calculado em blocos de 30 dias por mês.`;
    $('jojoPpvPreviewName').textContent=$('jojoPpvProductName').value.trim()||'Nome da oferta';
    $('jojoPpvPreviewDescription').textContent=description||automatic;
    $('jojoPpvPreviewBilling').textContent=billing==='subscription'?'ASSINATURA':'COMPRA ÚNICA';
    $('jojoPpvPreviewScope').textContent=scope==='event'?'EVENTO INDIVIDUAL':scope==='show'?'SHOW / MARCA':'TIME / GRUPO';
    $('jojoPpvPreviewTarget').textContent=target;
    $('jojoPpvPreviewPrice').textContent=Number.isFinite(price)?price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'R$ 0,00';
    $('jojoPpvPreviewValidity').textContent=billing==='subscription'?`Duração: ${months} mês(es) · ${Number(months)*30} dias`:(days?`Validade: ${days} dia(s)`:'Sem expiração');
    const schedule=$('jojoPpvPreviewSchedule');
    if(schedule){
      if(!groupEvents.length)schedule.textContent='Nenhum evento futuro encontrado para este grupo.';
      else schedule.innerHTML='<strong>Programação incluída</strong><ul>'+groupEvents.slice(0,12).map(e=>`<li>${esc(eventScheduleText(e))}</li>`).join('')+'</ul>'+(groupEvents.length>12?`<small>+ ${groupEvents.length-12} evento(s) futuro(s)</small>`:'');
    }
  }
  function fillGroupSelect(select, selected=''){
    if(!select)return;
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
  function syncEditMode(changedBy='init'){
    const scope=$('jojoPpvEditScope'),billing=$('jojoPpvEditBilling');if(!scope||!billing)return;
    if(changedBy==='scope')billing.value=scope.value==='event'?'single':'subscription';
    else if(changedBy==='billing')scope.value=billing.value==='single'?'event':(scope.value==='event'?'show':scope.value);
    else if(scope.value==='event')billing.value='single';else billing.value='subscription';
    const eventMode=scope.value==='event',sub=billing.value==='subscription';
    $('jojoPpvEditEventWrap').hidden=!eventMode;$('jojoPpvEditEventDateWrap').hidden=!eventMode;$('jojoPpvEditScopeKeyWrap').hidden=eventMode;
    $('jojoPpvEditEvent').required=eventMode;$('jojoPpvEditEventDate').required=false;$('jojoPpvEditScopeKey').required=!eventMode;
    $('jojoPpvEditDaysWrap').hidden=sub;$('jojoPpvEditMonthsWrap').hidden=!sub;
    $('jojoPpvEditDays').required=false;$('jojoPpvEditMonths').required=sub;$('jojoPpvEditDescription').required=sub;
  }
  $('jojoPpvEditScope')?.addEventListener('change',()=>syncEditMode('scope'));
  $('jojoPpvEditBilling')?.addEventListener('change',()=>syncEditMode('billing'));
  $('jojoPpvEditEvent')?.addEventListener('change',()=>{const e=state.events.find(x=>x.event_id===$('jojoPpvEditEvent').value);$('jojoPpvEditEventDate').value=e?dateTime(e.event_starts_at||e.event_date):'';});
  function openProductDialog(p){
    editProductId=p.id;
    $('jojoPpvEditName').value=p.name||'';
    $('jojoPpvEditBilling').value=p.billing_type||'single';
    $('jojoPpvEditScope').value=p.scope_type||'event';
    if(p.billing_type==='subscription'&&$('jojoPpvEditScope').value==='event')$('jojoPpvEditScope').value='show';
    const select=$('jojoPpvEditEvent');select.replaceChildren(new Option('Selecione o evento',''));
    const entries=[...futureEvents()];const linked=state.events.find(e=>e.event_id===p.event_id);
    if(linked&&!entries.some(e=>e.event_id===linked.event_id))entries.unshift(linked);
    entries.forEach(e=>select.add(new Option(`${eventScheduleText(e)}${futureEvents().some(x=>x.event_id===e.event_id)?'':' · passado (vínculo atual)'}`,e.event_id)));
    select.value=p.event_id||'';
    fillGroupSelect($('jojoPpvEditScopeKey'),p.scope_key||'');
    $('jojoPpvEditPrice').value=(Number(p.price_cents||0)/100).toFixed(2);
    $('jojoPpvEditDays').value=p.billing_type==='subscription'?'':(p.access_days||'');
    $('jojoPpvEditMonths').value=p.billing_type==='subscription'?Math.max(1,Math.ceil(Number(p.access_days||30)/30)):1;
    $('jojoPpvEditImage').value=p.image_url||'';
    $('jojoPpvEditEventDate').value=linked?dateTime(linked.event_starts_at||linked.event_date):'';
    $('jojoPpvEditDescription').value=p.description||'';
    $('jojoPpvProductEditFeedback').textContent='';syncEditMode('init');$('jojoPpvProductDialog').showModal();
  }
  function filteredMembers(){const q=$('jojoPpvMemberSearch')?.value.trim().toLocaleLowerCase('pt-BR')||'';return members.filter(m=>!q||String(m.name||'').toLocaleLowerCase('pt-BR').includes(q)||String(m.id||'').toLocaleLowerCase('pt-BR').includes(q));}
  function renderMembers(){
    const rows=$('jojoPpvMembersRows');if(!rows)return;const list=filteredMembers(),max=Math.max(1,Math.ceil(list.length/MEMBER_PAGE_SIZE));memberPage=Math.min(memberPage,max);const part=list.slice((memberPage-1)*MEMBER_PAGE_SIZE,memberPage*MEMBER_PAGE_SIZE);rows.replaceChildren();
    if(!part.length){rows.innerHTML='<p class="jojo-ppv-admin-empty">Nenhum membro encontrado.</p>';}
    part.forEach(m=>{const item=document.createElement('article');item.className='jojo-ppv-member-row';const avatar=m.avatar&&/^https:\/\//i.test(m.avatar)?`<img src="${esc(m.avatar)}" alt="" loading="lazy">`:'<span class="jojo-ppv-member-initial">'+esc(String(m.name||'?').slice(0,1).toUpperCase())+'</span>';item.innerHTML=`<div class="jojo-ppv-member-avatar">${avatar}</div><div class="jojo-ppv-member-main"><strong>${esc(m.name||'Membro')}</strong><small>${esc(m.id)} · ${esc(m.role||'member')}${m.online?' · Online':''}</small></div><button type="button" data-grant-member="${esc(m.id)}">Conceder acesso</button>`;rows.append(item)});
    $('jojoPpvMemberPageLabel').textContent=`Página ${memberPage} de ${max} · ${list.length} membros`;$('jojoPpvMemberPrev').disabled=memberPage<=1;$('jojoPpvMemberNext').disabled=memberPage>=max;
  }
  async function loadMembers(){const label=$('jojoPpvMembersStatus');if(label)label.textContent='Carregando membros JOJO Library…';const button=$('jojoPpvMembersRefresh');if(button)button.disabled=true;try{const d=await request('/api/library/ppv-admin/members');members=Array.isArray(d.members)?d.members:[];memberPage=1;renderMembers();if(label)label.textContent=`${members.length} membro(s) disponível(is) para concessão de acesso.`;}catch(e){if(label)label.textContent=e.message;}finally{if(button)button.disabled=false}}

  function openEventDialog(item){
    editEventId=item?.event_id||'';$('jojoPpvEventDialogTitle').textContent=item?'Editar evento':'Cadastrar evento';
    $('jojoPpvCompany').value=item?.company||'aew';$('jojoPpvShow').value=item?.show_name||'';$('jojoPpvTitle').value=item?.title||'';
    $('jojoPpvDate').value=item?.event_date?String(item.event_date).slice(0,10):'';$('jojoPpvStarts').value=toInput(item?.event_starts_at);
    $('jojoPpvPoster').value=item?.poster_url||'';$('jojoPpvOfficial').value=item?.official_url||'';
    $('jojoPpvPublish').value=toInput(item?.publish_at);$('jojoPpvOpen').value=toInput(item?.access_open_at);
    $('jojoPpvClose').value=toInput(item?.access_close_at);$('jojoPpvFeatured').checked=item?.featured===true;
    $('jojoPpvOrder').value=item?.display_order??0;$('jojoPpvEventFeedback').textContent='';$('jojoPpvEventDialog').showModal();
  }
  function futureEvents(){const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const now=Date.now();return state.events.filter(e=>{if(e.event_starts_at){const t=new Date(e.event_starts_at).getTime();return Number.isFinite(t)&&t>=now;}const day=String(e.event_date||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(day)&&day>=today;});}
  function fillSelects(){
    const entries=futureEvents();
    const select=$('jojoPpvProductEvent'),old=select.value;
    select.replaceChildren(new Option('Selecione o evento',''));
    entries.forEach(e=>select.add(new Option(eventScheduleText(e),e.event_id)));
    if(entries.some(e=>e.event_id===old))select.value=old;
    const chosen=state.events.find(e=>e.event_id===select.value);
    $('jojoPpvProductEventDate').value=chosen?dateTime(chosen.event_starts_at||chosen.event_date):'';
    fillGroupSelect($('jojoPpvScopeKey'),$('jojoPpvScopeKey').value);
    fillGroupSelect($('jojoPpvEditScopeKey'),$('jojoPpvEditScopeKey').value);
    const activeOffers=state.products.filter(p=>p.active===true&&!p.deleted_at);
    const now=Date.now();
    const grantEntries=state.events.filter(e=>(!e.access_close_at||new Date(e.access_close_at).getTime()>now)&&activeOffers.some(p=>
      String(p.event_id||'')===String(e.event_id)||
      (['show','team'].includes(p.scope_type)&&String(p.scope_key||'').trim().toLowerCase()===groupKey(e))
    ));
    const grant=$('jojoPpvGrantEvent');
    if(grant){
      const oldGrant=grant.value;
      grant.replaceChildren(new Option(grantEntries.length?'Selecione um PPV à venda':'Nenhum PPV ativo cobre eventos futuros',''));
      grantEntries.forEach(e=>grant.add(new Option(eventScheduleText(e),e.event_id)));
      if(grantEntries.some(e=>e.event_id===oldGrant))grant.value=oldGrant;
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
      article.innerHTML=`<div class="jojo-ppv-admin-event-image">${e.poster_url?`<img src="${esc(e.poster_url)}" alt="" loading="lazy">`:'🎟️'}</div><div class="jojo-ppv-admin-event-main"><strong>${esc(e.title)}</strong><small>${esc(e.company)} · ${esc(eventScheduleText(e))} · ${e.featured?'⭐ Destaque':'Sem destaque'}</small><small>Publicação: ${e.publish_at?esc(dateTime(e.publish_at)):'Imediata'} · Venda: ${e.sale_enabled?'Publicada':'Rascunho'} · ${Number(e.product_count)||0} oferta(s)</small><small>${e.access_close_at?'Encerramento Brasília: '+esc(dateTime(e.access_close_at)):(e.watch_url?'Link Watch configurado':'Link Watch pendente de domínio-base')}</small></div><span class="jojo-ppv-live-state ${live?'is-live':''}">${autoEnded?'■ ENCERRADO':live?'● AO VIVO':'○ OFFLINE'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-event="${esc(e.event_id)}">Editar</button><button type="button" data-configure-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Configurar transmissão</button><button type="button" data-start-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>${live?'Abrir transmissão':'▶ Iniciar agora'}</button><button type="button" data-end-event="${esc(e.event_id)}" ${live?'':'disabled'}>Encerrar</button><button type="button" data-copy-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Copiar link</button><button type="button" data-rotate-watch="${esc(e.event_id)}">Gerar / renovar link</button><button type="button" data-delete-event="${esc(e.event_id)}">Excluir evento</button></div>`;
      rows.append(article);
    });
    $('jojoPpvEventPageLabel').textContent=`Página ${page} de ${max} · ${future.length} eventos futuros`;
    $('jojoPpvEventPrev').disabled=page<=1;$('jojoPpvEventNext').disabled=page>=max;
  }
  function renderProducts(){
    const rows=$('jojoPpvProductsRows');rows.innerHTML=state.products.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma oferta criada.</p>';
    state.products.forEach(p=>{const article=document.createElement('article');article.className='jojo-ppv-admin-row';article.innerHTML=`<div>${p.image_url?`<img src="${esc(p.image_url)}" alt="" style="width:64px;height:42px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:8px">`:''}<strong>${esc(p.name)}</strong><small>${esc(p.event_title||p.scope_type+': '+p.scope_key)} · ${(Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · ${p.billing_type==='subscription'?Math.max(1,Math.ceil(Number(p.access_days||30)/30))+' mês(es)':p.access_days?esc(p.access_days)+' dias':'Sem expiração'}</small></div><span class="${p.active?'is-active':'is-paused'}">${p.active?'Ativa':'Pausada'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-product="${esc(p.id)}">Editar</button><button type="button" data-toggle-product="${esc(p.id)}">${p.active?'Pausar':'Ativar'}</button><button type="button" data-delete-product="${esc(p.id)}">Excluir</button></div>`;rows.append(article)});
  }
  function renderGrants(){
    const rows=$('jojoPpvGrantsRows');rows.innerHTML=state.grants.length?'':'<p class="jojo-ppv-admin-empty">Nenhum acesso registrado.</p>';
    state.grants.forEach(g=>{const article=document.createElement('article');article.className='jojo-ppv-admin-row';article.innerHTML=`<div><strong>${esc(g.member_name||g.member_id)}</strong><small>${esc(g.event_title||g.scope_key)} · ${esc(g.member_id)} · ${esc(g.source)}</small></div><span class="${g.status==='active'?'is-active':'is-paused'}">${g.status==='active'?'Ativo':'Revogado'}</span><div class="jojo-ppv-admin-actions">${g.status==='active'?`<button type="button" data-revoke-grant="${esc(g.id)}">Revogar</button>`:''}</div>`;rows.append(article)});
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
    try{const data=await request('/api/library/ppv-admin/dashboard');state={events:data.events||[],products:(data.products||[]).filter(p=>!p.deleted_at),grants:data.grants||[],sessions:data.sessions||[]};
      $('jojoPpvMetricEvents').textContent=futureEvents().length;$('jojoPpvMetricProducts').textContent=state.products.length;$('jojoPpvMetricAccess').textContent=state.grants.filter(x=>x.status==='active').length;
      renderEvents();renderProducts();renderGrants();renderSessions();fillSelects();status(`Administração carregada · ${futureEvents().length} evento(s) futuro(s), ${state.products.length} oferta(s), ${state.sessions.filter(s=>s.is_admin!==true).length} sessão(ões) de visualização + ${state.sessions.filter(s=>s.is_admin===true).length} sessão(ões) administrativa(s).`);loadMembers();
    }catch(e){status(e.message,true);$('jojoPpvEventsRows').innerHTML=`<p class="jojo-ppv-admin-error">${esc(e.message)}</p>`}
  }
})();
