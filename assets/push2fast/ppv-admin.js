// JOJO Library Admin — PPV catalog and JOJO WATCH event management.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const VENDAS = 'https://jojovendas.vercel.app';
  const root = $('jojoPpvAdminManager');
  if (!root) return;
  const PAGE_SIZE = 5;
  let state = { events: [], products: [], grants: [], sessions: [] }, page = 1, editEventId = '';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function token() {
    try { const s=JSON.parse(sessionStorage.getItem('jojo_member_session_v2')||'null'); return s&&s.expiresAt>Date.now()&&/^jm1_[A-Za-z0-9_-]{43}$/.test(s.token||'')?s.token:''; }
    catch (_) { return ''; }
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
  function toInput(v) { if(!v)return '';const d=new Date(v);if(Number.isNaN(d.getTime()))return '';return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; }
  function fromInput(v) { return v ? new Date(v).toISOString() : null; }
  function status(message, bad=false) { const el=$('jojoPpvAdminStatus'); if(el){el.textContent=message;el.dataset.error=bad?'true':'false';} }
  document.addEventListener('jojo:admin-ppv-open', () => {
    if (!token()) { status('Entre novamente na JOJO Library para administrar PPVs.',true); return; }
    root.hidden=false;
    load();
  });
  $('jojoPpvQuickCreate')?.addEventListener('click',()=>{
    if(document.body.classList.contains('jojo-member-not-admin')) return;
    document.dispatchEvent(new Event('jojo:admin-ppv-quick-create'));
  });
  $('jojoPpvAdminRefresh')?.addEventListener('click',load);
  $('jojoPpvAdminSync')?.addEventListener('click',async()=>{
    const b=$('jojoPpvAdminSync');b.disabled=true;status('Importando eventos da JOJO Library…');
    try{const d=await request('/api/library/ppv-admin/sync',{method:'POST',body:'{}'});status(`${d.imported} evento(s) importado(s). ${d.note||''}`);await load()}
    catch(e){status(e.message,true)}finally{b.disabled=false}
  });
  $('jojoPpvNewEvent')?.addEventListener('click',()=>openEventDialog(null));
  $('jojoPpvEventCancel')?.addEventListener('click',()=> $('jojoPpvEventDialog').close());
  $('jojoPpvEventDialog')?.addEventListener('close',()=>{editEventId='';$('jojoPpvEventForm').reset()});
  function parseWikipediaUrl(raw){
    try{const u=new URL(String(raw||'').trim());if(u.protocol!=='https:'||u.username||u.password||u.port||!/^([a-z]{2,3})\.wikipedia\.org$/i.test(u.hostname)||!u.pathname.startsWith('/wiki/'))return null;const lang=u.hostname.split('.')[0].toLowerCase();const title=decodeURIComponent(u.pathname.slice(6)).replace(/_/g,' ').trim();if(!title||title.length>240)return null;return {lang,title,url:u.href};}catch(_){return null;}
  }
  async function loadLibraryCards(preferredId=''){
    const company=$('jojoPpvCompany').value.trim().toLowerCase(),date=$('jojoPpvDate').value,select=$('jojoPpvLibraryCard'),hint=$('jojoPpvWikiStatus');
    select.replaceChildren(new Option('Carregando cards da Biblioteca…',''));
    if(!window.jojoGetPpvLibraryCards){select.replaceChildren(new Option('Consulta da Biblioteca indisponível',''));hint.textContent='Atualize o site e tente novamente.';return;}
    try{const cards=await window.jojoGetPpvLibraryCards(company,date);select.replaceChildren(new Option(cards.length?'Selecione o card exato':'Nenhum card encontrado para esta empresa e data',''));
      for(const card of cards)select.add(new Option(`${card.title} · ${card.date}`,card.id));
      if(preferredId&&cards.some(c=>String(c.id)===String(preferredId)))select.value=String(preferredId);
      else if(cards.length===1)select.value=String(cards[0].id);
      hint.textContent=cards.length===1?'Um único card corresponde à empresa e data; ele foi selecionado automaticamente. Confira antes de salvar.':cards.length?`${cards.length} cards encontrados. Selecione o evento correto; nenhum será associado automaticamente quando houver ambiguidade.`:'Nenhum card nesta data. Confira empresa/data ou cadastre o evento na Biblioteca primeiro.';
    }catch(e){select.replaceChildren(new Option('Falha ao consultar cards',''));hint.textContent='Consulta da Biblioteca: '+e.message;}
  }
  $('jojoPpvWikiLookup')?.addEventListener('click',async()=>{
    const button=$('jojoPpvWikiLookup'),parsed=parseWikipediaUrl($('jojoPpvWikipedia').value);if(!parsed){$('jojoPpvWikiStatus').textContent='Cole um link HTTPS de uma página /wiki/ da Wikipédia.';return;}
    button.disabled=true;$('jojoPpvWikiStatus').textContent='Consultando a Wikipédia gratuitamente…';
    try{const endpoint=`https://${parsed.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(parsed.title)}`;const response=await fetch(endpoint,{mode:'cors',cache:'no-store',headers:{Accept:'application/json'}});if(!response.ok)throw Error(`Wikipédia respondeu HTTP ${response.status}`);const data=await response.json();
      if(data.title&&!$('jojoPpvEventTitle').value.trim())$('jojoPpvEventTitle').value=data.title;
      if(data.thumbnail?.source&&!$('jojoPpvPoster').value.trim())$('jojoPpvPoster').value=data.thumbnail.source;
      if(data.content_urls?.desktop?.page&&!$('jojoPpvOfficial').value.trim())$('jojoPpvOfficial').value=data.content_urls.desktop.page;
      $('jojoPpvWikipedia').value=data.content_urls?.desktop?.page||parsed.url;
      await loadLibraryCards();
      $('jojoPpvWikiStatus').textContent=(data.title?`Wikipédia: ${data.title}. `:'Dados básicos não disponíveis. ')+$('jojoPpvWikiStatus').textContent;
    }catch(e){$('jojoPpvWikiStatus').textContent='Não foi possível consultar a Wikipédia: '+e.message+' · Você ainda pode selecionar o card manualmente.';await loadLibraryCards().catch(()=>{});}finally{button.disabled=false;}
  });
  $('jojoPpvCompany')?.addEventListener('change',()=>loadLibraryCards($('jojoPpvLibraryCard').value));
  $('jojoPpvDate')?.addEventListener('change',()=>loadLibraryCards($('jojoPpvLibraryCard').value));
  $('jojoPpvEventForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      const payload={event_id:editEventId||null,company:$('jojoPpvCompany').value,show_name:$('jojoPpvShow').value,
        title:$('jojoPpvEventTitle').value,event_date:$('jojoPpvDate').value,event_starts_at:fromInput($('jojoPpvStarts').value),
        poster_url:$('jojoPpvPoster').value,official_url:$('jojoPpvOfficial').value,wikipedia_url:$('jojoPpvWikipedia').value,library_card_id:$('jojoPpvLibraryCard').value||null,publish_at:fromInput($('jojoPpvPublish').value),
        access_open_at:fromInput($('jojoPpvOpen').value),access_close_at:fromInput($('jojoPpvClose').value),
        featured:$('jojoPpvFeatured').checked,display_order:Number($('jojoPpvOrder').value||0)};
      const d=await request('/api/library/ppv-admin/events/save',{method:'POST',body:JSON.stringify(payload)});
      $('jojoPpvEventDialog').close();await load();
      status(d.event?.watch_url?`Evento salvo. Link reservado: ${d.event.watch_url}`:'Evento salvo. Configure JOJO_WATCH_DOMAIN para gerar o endereço do Watch.');
    }catch(e){$('jojoPpvEventFeedback').textContent=e.message}finally{b.disabled=false}
  });
  $('jojoPpvGrantForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      await request('/api/library/ppv-admin/grants/create',{method:'POST',body:JSON.stringify({
        member_id:$('jojoPpvGrantMemberId').value.trim(),member_name:$('jojoPpvGrantMemberName').value.trim(),
        event_id:$('jojoPpvGrantEvent').value,valid_until:fromInput($('jojoPpvGrantUntil').value),note:$('jojoPpvGrantNote').value.trim()
      })});
      $('jojoPpvGrantForm').reset();await load();status('Acesso manual concedido e registrado.');
    }catch(e){status(e.message,true)}finally{b.disabled=false}
  });
  $('jojoPpvProductForm')?.addEventListener('submit',async event=>{
    event.preventDefault();const b=event.submitter;b.disabled=true;
    try{
      const scope=$('jojoPpvScope').value;
      await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({
        name:$('jojoPpvProductName').value,description:$('jojoPpvProductDescription').value,
        billing_type:$('jojoPpvBilling').value,scope_type:scope,event_id:scope==='event'?$('jojoPpvProductEvent').value:null,
        scope_key:scope==='event'?null:$('jojoPpvScopeKey').value,price_brl:$('jojoPpvPrice').value,
        access_days:$('jojoPpvDays').value||null,poster_url:$('jojoPpvProductPoster').value.trim()||null
      })});
      event.target.reset();$('jojoPpvScope').dispatchEvent(new Event('change'));$('jojoPpvProductFold').open=false;await load();status('Oferta criada. Configure a publicação e confirme a vitrine.');
    }catch(e){status(e.message,true)}finally{b.disabled=false}
  });
  $('jojoPpvScope')?.addEventListener('change',()=>{
    const eventMode=$('jojoPpvScope').value==='event';$('jojoPpvEventWrap').hidden=!eventMode;$('jojoPpvScopeKeyWrap').hidden=eventMode;
    $('jojoPpvProductEvent').required=eventMode;$('jojoPpvScopeKey').required=!eventMode;
  });
  $('jojoPpvEventsRows')?.addEventListener('click',async event=>{
    const edit=event.target.closest('[data-edit-event]');if(edit){openEventDialog(state.events.find(x=>x.event_id===edit.dataset.editEvent));return;}
    const copy=event.target.closest('[data-copy-watch]');if(copy){const item=state.events.find(x=>x.event_id===copy.dataset.copyWatch);if(!item?.watch_url)return status('Configure JOJO_WATCH_DOMAIN no backend para gerar o link.',true);try{await navigator.clipboard.writeText(item.watch_url);status('Link privado copiado. O endereço não substitui a autenticação.')}catch(_){status(item.watch_url)}return;}
    const openWatch=event.target.closest('[data-open-watch]');if(openWatch){openWatch.disabled=true;try{const d=await request('/api/library/ppv-admin/watch-ticket',{method:'POST',body:JSON.stringify({event_id:openWatch.dataset.openWatch})});if(!d.url)throw Error('Não foi possível gerar o acesso administrativo ao Watch.');location.href=d.url}catch(e){status(e.message,true);openWatch.disabled=false}return;}
    const rotate=event.target.closest('[data-rotate-watch]');if(rotate){if(!confirm('Renovar este link invalidará o endereço anterior. Continuar?'))return;rotate.disabled=true;try{const d=await request('/api/library/ppv-admin/watch/rotate',{method:'POST',body:JSON.stringify({event_id:rotate.dataset.rotateWatch})});status(d.watch_url?`Novo link criado: ${d.watch_url}`:'Configure JOJO_WATCH_DOMAIN no backend.');await load()}catch(e){status(e.message,true)}finally{rotate.disabled=false}}
  });
  $('jojoPpvProductsRows')?.addEventListener('click',async event=>{
    const toggle=event.target.closest('[data-toggle-product]');if(toggle){toggle.disabled=true;try{await request('/api/library/ppv-admin/products/toggle',{method:'POST',body:JSON.stringify({product_id:toggle.dataset.toggleProduct})});await load()}catch(e){status(e.message,true)}finally{toggle.disabled=false}return;}
    const edit=event.target.closest('[data-edit-product]');if(edit){const p=state.products.find(x=>x.id===edit.dataset.editProduct);if(!p)return;
      const name=prompt('Nome da oferta:',p.name);if(name===null)return;
      const description=prompt('Descrição:',p.description||'');if(description===null)return;
      const price=prompt('Preço em reais (ex.: 1.00):',(Number(p.price_cents)/100).toFixed(2));if(price===null)return;
      const days=prompt('Validade em dias (vazio = sem expiração):',p.access_days||'');if(days===null)return;
      const poster=prompt('Foto da oferta (URL HTTPS; deixe vazio para usar a capa do evento):',p.poster_url||'');if(poster===null)return;
      const scopeType=p.scope_type;
      try{await request('/api/library/ppv-admin/products/save',{method:'POST',body:JSON.stringify({product_id:p.id,name,description,billing_type:p.billing_type,scope_type:scopeType,event_id:p.event_id,scope_key:p.scope_key,price_brl:price,access_days:days||null,poster_url:poster.trim()||null})});await load();status('Oferta atualizada.')}catch(e){status(e.message,true)}
    }
  });
  $('jojoPpvGrantsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-grant]');if(!b)return;if(!confirm('Revogar este acesso PPV? O histórico será preservado.'))return;try{await request('/api/library/ppv-admin/grants/revoke',{method:'POST',body:JSON.stringify({grant_id:b.dataset.revokeGrant})});await load();status('Acesso revogado.')}catch(e){status(e.message,true)}});
  $('jojoPpvSessionsRows')?.addEventListener('click',async event=>{const b=event.target.closest('[data-revoke-session]');if(!b)return;if(!confirm('Encerrar esta sessão JOJO WATCH? O usuário precisará abrir o evento novamente.'))return;b.disabled=true;try{await request('/api/library/ppv-admin/sessions/revoke',{method:'POST',body:JSON.stringify({session_id:b.dataset.revokeSession})});await load();status('Sessão encerrada.')}catch(e){status(e.message,true);b.disabled=false}});
  $('jojoPpvEventPrev')?.addEventListener('click',()=>{page=Math.max(1,page-1);renderEvents()});
  $('jojoPpvEventNext')?.addEventListener('click',()=>{page=Math.min(Math.ceil(state.events.length/PAGE_SIZE),page+1);renderEvents()});

  function openEventDialog(item){
    editEventId=item?.event_id||'';$('jojoPpvEventDialogTitle').textContent=item?'Editar evento':'Cadastrar evento';
    $('jojoPpvCompany').value=item?.company||'aew';$('jojoPpvShow').value=item?.show_name||'';$('jojoPpvEventTitle').value=item?.title||'';
    $('jojoPpvDate').value=item?.event_date?String(item.event_date).slice(0,10):'';$('jojoPpvStarts').value=toInput(item?.event_starts_at);
    $('jojoPpvPoster').value=item?.poster_url||'';$('jojoPpvOfficial').value=item?.official_url||'';$('jojoPpvWikipedia').value=item?.wikipedia_url||'';$('jojoPpvLibraryCard').replaceChildren(new Option('Carregando card associado…',''));loadLibraryCards(item?.library_card_id||'');
    $('jojoPpvPublish').value=toInput(item?.publish_at);$('jojoPpvOpen').value=toInput(item?.access_open_at);
    $('jojoPpvClose').value=toInput(item?.access_close_at);$('jojoPpvFeatured').checked=item?.featured===true;
    $('jojoPpvOrder').value=item?.display_order??0;$('jojoPpvEventFeedback').textContent='';$('jojoPpvEventDialog').showModal();
  }
  function fillSelects(){
    const entries=state.events;
    const select=$('jojoPpvProductEvent'),old=select.value;select.replaceChildren(new Option('Selecione o evento',''));
    entries.forEach(e=>select.add(new Option(`${String(e.event_date||'').slice(0,10)} · ${e.title}`,e.event_id)));
    if(entries.some(e=>e.event_id===old))select.value=old;
    const grant=$('jojoPpvGrantEvent');if(grant){const oldGrant=grant.value;grant.replaceChildren(new Option('Selecione o evento',''));entries.forEach(e=>grant.add(new Option(`${String(e.event_date||'').slice(0,10)} · ${e.title}`,e.event_id)));if(entries.some(e=>e.event_id===oldGrant))grant.value=oldGrant;}
  }
  function renderEvents(){
    const rows=$('jojoPpvEventsRows'),max=Math.max(1,Math.ceil(state.events.length/PAGE_SIZE));page=Math.min(page,max);
    const part=state.events.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    rows.innerHTML=part.length?'':'<p class="jojo-ppv-admin-empty">Nenhum evento cadastrado. Importe novidades ou cadastre manualmente.</p>';
    part.forEach(e=>{
      const article=document.createElement('article');article.className='jojo-ppv-admin-event';
      article.innerHTML=`<div class="jojo-ppv-admin-event-image">${e.poster_url?`<img src="${esc(e.poster_url)}" alt="" loading="lazy">`:'🎟️'}</div><div class="jojo-ppv-admin-event-main"><strong>${esc(e.title)}</strong><small>${esc(e.company)} · ${esc(dateTime(e.event_starts_at||e.event_date))} · ${e.featured?'⭐ Destaque':'Sem destaque'}</small><small>Publicação: ${e.publish_at?esc(dateTime(e.publish_at)):'Imediata'} · Venda: ${e.sale_enabled?'Publicada':'Rascunho'} · ${Number(e.product_count)||0} oferta(s)</small><small>${e.watch_url?'Link Watch: '+esc(e.watch_url):'Link Watch pendente de domínio-base'}</small></div><div class="jojo-ppv-admin-actions"><button type="button" data-edit-event="${esc(e.event_id)}">Editar</button><button type="button" data-copy-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Copiar link</button><button type="button" data-open-watch="${esc(e.event_id)}" ${e.watch_url?'':'disabled'}>Abrir controles</button><button type="button" data-rotate-watch="${esc(e.event_id)}">Gerar / renovar link</button></div>`;
      rows.append(article);
    });
    $('jojoPpvEventPageLabel').textContent=`Página ${page} de ${max} · ${state.events.length} eventos`;
    $('jojoPpvEventPrev').disabled=page<=1;$('jojoPpvEventNext').disabled=page>=max;
  }
  function renderProducts(){
    const rows=$('jojoPpvProductsRows');rows.innerHTML=state.products.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma oferta criada.</p>';
    state.products.forEach(p=>{const article=document.createElement('article');article.className='jojo-ppv-admin-row';article.innerHTML=`<div><strong>${esc(p.name)}</strong><small>${esc(p.event_title||p.scope_type+': '+p.scope_key)} · ${(Number(p.price_cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · ${p.access_days?esc(p.access_days)+' dias':'Sem expiração'}</small></div><span class="${p.active?'is-active':'is-paused'}">${p.active?'Ativa':'Pausada'}</span><div class="jojo-ppv-admin-actions"><button type="button" data-edit-product="${esc(p.id)}">Editar</button><button type="button" data-toggle-product="${esc(p.id)}">${p.active?'Pausar':'Ativar'}</button></div>`;rows.append(article)});
  }
  function renderGrants(){
    const rows=$('jojoPpvGrantsRows');rows.innerHTML=state.grants.length?'':'<p class="jojo-ppv-admin-empty">Nenhum acesso registrado.</p>';
    state.grants.forEach(g=>{const article=document.createElement('article');article.className='jojo-ppv-admin-row';article.innerHTML=`<div><strong>${esc(g.member_name||g.member_id)}</strong><small>${esc(g.event_title||g.scope_key)} · ${esc(g.member_id)} · ${esc(g.source)}</small></div><span class="${g.status==='active'?'is-active':'is-paused'}">${g.status==='active'?'Ativo':'Revogado'}</span><div class="jojo-ppv-admin-actions">${g.status==='active'?`<button type="button" data-revoke-grant="${esc(g.id)}">Revogar</button>`:''}</div>`;rows.append(article)});
  }
  function renderSessions(){
    const rows=$('jojoPpvSessionsRows');if(!rows)return;
    rows.innerHTML=state.sessions.length?'':'<p class="jojo-ppv-admin-empty">Nenhuma sessão ativa no momento.</p>';
    state.sessions.forEach(item=>{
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
    try{const data=await request('/api/library/ppv-admin/dashboard');state={events:data.events||[],products:data.products||[],grants:data.grants||[],sessions:data.sessions||[]};
      $('jojoPpvMetricEvents').textContent=state.events.length;$('jojoPpvMetricProducts').textContent=state.products.length;$('jojoPpvMetricAccess').textContent=state.grants.filter(x=>x.status==='active').length;
      renderEvents();renderProducts();renderGrants();renderSessions();fillSelects();status(`Administração carregada · ${state.events.length} evento(s), ${state.products.length} oferta(s), ${state.sessions.length} sessão(ões) ativa(s).`);
    }catch(e){status(e.message,true);$('jojoPpvEventsRows').innerHTML=`<p class="jojo-ppv-admin-error">${esc(e.message)}</p>`}
  }
})();
