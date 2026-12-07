// JOJO Library — public PPV catalogue, owned access state and Watch entry.
(() => {
  'use strict';
  const VENDAS = 'https://jojovendas.vercel.app';
  const $ = id => document.getElementById(id);
  const panel = $('jojoPpvPanel'), content = $('jojoPpvContent'), tab = $('jojoPpvTab');
  if (!panel || !content || !tab) return;
  const PAGE_SIZE = 5;
  const requestedProductId = new URLSearchParams(location.search).get('ppv_product') || '';
  let products = [], accesses = [], page = 1, view = 'cards', categoryFilter = 'all', timer = null, refreshTimer = null;
  let favoriteCompanyState = window.__jojoFavoriteCompanies || {memberId:'',codes:[],labels:[],shows:[]};

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money = cents => (Number(cents || 0) / 100).toLocaleString('pt-BR', {style:'currency',currency:'BRL'});
  function memberToken() {
    try {
      const s = JSON.parse(sessionStorage.getItem('jojo_member_session_v2') || 'null');
      return s && s.expiresAt > Date.now() && /^jm1_[A-Za-z0-9_-]{43}$/.test(s.token || '') ? s.token : '';
    } catch (_) { return ''; }
  }

  function normCompany(value) {
    return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  }
  function eventKey(product) {
    return String(product.event_id || [product.company,product.event_title||product.name,product.event_date||product.event_starts_at].join('|')).trim();
  }
  function favoriteCompanyMatch(product) {
    const company=normCompany(product.company||product.company_name||product.company_code||'');
    const show=normCompany(product.show_name||product.show||product.scope_key||'');
    const codes=Array.isArray(favoriteCompanyState.codes)?favoriteCompanyState.codes:[];
    const labels=Array.isArray(favoriteCompanyState.labels)?favoriteCompanyState.labels:[];
    const shows=Array.isArray(favoriteCompanyState.shows)?favoriteCompanyState.shows:[];
    const companyMatch=company&&(codes.some(code=>company===normCompany(code)||company.includes(normCompany(code))) ||
      labels.some(label=>{const name=normCompany(label);return name&&(company===name||company.includes(name)||name.includes(company));}));
    const showMatch=show&&shows.some(value=>{const name=normCompany(value);return name&&(show===name||show.includes(name)||name.includes(show));});
    return !!(companyMatch||showMatch);
  }
  function updatePpvNavIndicator(markSeen=false) {
    // Count each new offer/product independently, not just one per event.
    const ids=[...new Set(products.filter(p=>p&&!isArchivedProduct(p)&&!p.isOwnedHistory&&!String(p.id||'').startsWith('owned-')).map(p=>String(p.id||eventKey(p))).filter(Boolean))];
    const memberId=String(favoriteCompanyState.memberId||window.__jojoFavoriteCompanies?.memberId||'');
    const key=memberId?'jojo_person_'+memberId+'_jojo_ppv_seen_v2':'';
    let seen={};
    if(key){
      try{seen=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch(_){seen={}}
      // Migrate the old event-level seen state without making old offers look new.
      if(!Object.keys(seen).length){
        let legacy={};
        try{legacy=JSON.parse(localStorage.getItem('jojo_person_'+memberId+'_jojo_ppv_seen_v1')||'{}')||{}}catch(_){legacy={}}
        if(Object.keys(legacy).length){
          products.filter(p=>p&&!isArchivedProduct(p)).forEach(product=>{
            const event=eventKey(product),id=String(product.id||event);
            if(event&&legacy[event])seen[id]=true;
          });
        }
      }
      // New offers remain unseen until the member actually opens the Store tab.
      if(markSeen){ids.forEach(id=>seen[id]=true);try{localStorage.setItem(key,JSON.stringify(seen))}catch(_){}}
      else if(Object.keys(seen).length){try{localStorage.setItem(key,JSON.stringify(seen))}catch(_){}}
    }
    const count=key?ids.filter(id=>!seen[id]).length:0;
    const live=products.some(p=>!isArchivedProduct(p)&&isLiveNow(p));
    tab.classList.toggle('jojo-ppv-tab-live',live);
    tab.classList.toggle('jojo-ppv-tab-new',count>0);
    let badge=tab.querySelector('.jojo-ppv-nav-count');
    if(count>0){
      if(!badge){badge=document.createElement('span');badge.className='jojo-ppv-nav-count';tab.append(badge);}
      badge.textContent=' ('+count+')';badge.hidden=false;
      tab.setAttribute('aria-label','Loja · '+count+' item(ns) novo(s)'+(live?' · há transmissão ao vivo':''));
    }else{
      if(badge)badge.remove();
      tab.setAttribute('aria-label',live?'Loja · há transmissão ao vivo':'Loja');
    }
  }

  function localDateOnly(value) {
    const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2])-1, Number(m[3]), 12, 0, 0);
  }
  function eventDate(product) {
    if (product.event_starts_at) {
      const d = new Date(product.event_starts_at);
      return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', {dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'});
    }
    const d = localDateOnly(product.event_date);
    return d ? d.toLocaleDateString('pt-BR') : '';
  }
  function accessFor(product) {
    const eventId = String(product.event_id || '');
    const scopeKey = String(product.scope_key || '').trim().toLowerCase();
    const matches=accesses.filter(a => {
      if (product.id && a.product_id && String(a.product_id)===String(product.id)) return true;
      if (eventId && String(a.event_id || '') === eventId) return true;
      if (String(a.scope_type || '') === String(product.scope_type || '') && String(a.scope_key || '').trim().toLowerCase() === scopeKey) return true;
      const rules=Array.isArray(a.coverage_rules)?a.coverage_rules:[];
      const company=normCompany(product.company||''),show=normCompany(product.show_name||''),kind=ppvEventKind(product);
      if(rules.some(r=>r?.type==='exclude_event'&&String(r.event_id)===eventId))return false;
      if(rules.some(r=>r?.type==='event'&&String(r.event_id)===eventId))return true;
      const hasBroad=rules.some(r=>['company','show','event_kind'].includes(r?.type));
      if(hasBroad)return rules.some(r=>{
        if(r?.type==='company')return company===normCompany(r.company||r.value);
        if(r?.type==='show')return company===normCompany(r.company)&&show===normCompany(r.show_name||r.show);
        if(r?.type==='event_kind')return kind===String(r.event_type||r.value)&&(!r.company||company===normCompany(r.company));
        return false;
      });
      const grantScope=String(a.scope_type||''),grantKey=normCompany(a.scope_key||'');
      if(grantScope==='company')return grantKey===company;
      if(grantScope==='show'||grantScope==='team')return grantKey===normCompany(String(product.company||'')+':'+String(product.show_name||''))||grantKey===show;
      return false;
    });
    const now=Date.now();
    return matches.find(a=>!a.valid_until||new Date(a.valid_until).getTime()>now)||matches[0]||null;
  }
  function ppvEventKind(product){
    const explicit=normCompany(product?.event_type||'');
    if(['ppv','ple','premium live event'].includes(explicit))return 'ppv';
    if(['special','especial'].includes(explicit))return 'special';
    const text=normCompany([product?.show_name,product?.event_title,product?.name].join(' '));
    if(/\b(ppv|pay per view|premium live event|ple)\b/.test(text))return 'ppv';
    if(/\b(special|especial|especiais)\b/.test(text))return 'special';
    return 'weekly';
  }
  function opensAt(product) { return product.access_open_at || product.event_starts_at || null; }
  function isLiveNow(product) {
    if (product.watch_enabled !== true) return false;
    const now=Date.now(), open=opensAt(product), close=product.access_close_at;
    if (open && Number.isFinite(new Date(open).getTime()) && now < new Date(open).getTime()) return false;
    if (close && Number.isFinite(new Date(close).getTime()) && now >= new Date(close).getTime()) return false;
    return true;
  }
  function isArchivedProduct(product) {
    if (!product?.event_id) return false;
    if (product.archived_at || product.watch_ended_at) return true;
    const close = product.access_close_at ? new Date(product.access_close_at).getTime() : NaN;
    return Number.isFinite(close) && close <= Date.now();
  }
  function stateFor(product) {
    const grant = accessFor(product);
    if (!grant) return Number(product.price_cents)===0 ? { owned:false, state:'free', grant:null } : { owned:false, state:'buy', grant:null };
    const open = opensAt(product);
    const closes = [product.access_close_at, grant.valid_until].filter(Boolean)
      .map(value=>({value,stamp:new Date(value).getTime()})).filter(item=>Number.isFinite(item.stamp)).sort((a,b)=>a.stamp-b.stamp);
    const close = closes[0]?.value || null;
    const now = Date.now();
    if (close && now >= new Date(close).getTime()) return {owned:true,state:'closed',grant,closesAt:close};
    if (open && now < new Date(open).getTime()) return {owned:true,state:'waiting',grant,opensAt:open,closesAt:close};
    if (product.watch_enabled) return {owned:true,state:'watch',grant,closesAt:close};
    return {owned:true,state:'owned',grant,closesAt:close};
  }
  function eventCountdown(product){
    const now=Date.now();
    if(product.archived_at||product.watch_ended_at||(product.access_close_at&&new Date(product.access_close_at).getTime()<=now))return 'Evento já realizado';
    if(product.event_starts_at){const stamp=new Date(product.event_starts_at).getTime();if(!Number.isFinite(stamp))return '';const diff=stamp-now;if(diff<=0)return 'Evento iniciado';const days=Math.ceil(diff/86400000);return days===1?'Falta 1 dia para o evento':`Faltam ${days} dias para o evento`;}
    const d=localDateOnly(product.event_date);if(!d)return '';const today=new Date();today.setHours(0,0,0,0);const eventDay=new Date(d.getFullYear(),d.getMonth(),d.getDate());eventDay.setHours(0,0,0,0);const days=Math.round((eventDay-today)/86400000);return days>1?`Faltam ${days} dias para o evento`:days===1?'Falta 1 dia para o evento':days===0?'É hoje!':'Evento já realizado';
  }
  function countdown(value) {
    if (!value) return '';
    const ms = new Date(value).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return 'Liberando…';
    const sec = Math.floor(ms/1000), days=Math.floor(sec/86400), hours=Math.floor(sec%86400/3600), mins=Math.floor(sec%3600/60), secs=sec%60;
    return `${days ? `${days}d ` : ''}${String(hours).padStart(2,'0')}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
  }
  function activate() {
    for (const id of ['jojoLivePanel','jojoLibraryPanel','j20Community','j20Profile','j20Info','stAdminPage']) {
      const el=$(id); if(el) el.hidden=true;
    }
    panel.hidden=false;
    tab.setAttribute('aria-pressed','true');
    updatePpvNavIndicator(true);
    document.querySelectorAll('.jojoTabs button').forEach(b=>{if(b!==tab)b.setAttribute('aria-pressed','false')});
    window.scrollTo({top:0,behavior:'instant'});
    loadCatalog();
  }
  tab.addEventListener('click',activate);
  for (const id of ['stHomeTab','jojoLibraryTab','jojoLiveTab','stListTab','j20CommunityTab','stTrustedTab','stAdminTab','j20InfoTab']) {
    $(id)?.addEventListener('click',()=>{panel.hidden=true;tab.setAttribute('aria-pressed','false')},{capture:true});
  }
  async function request(path, options={}) {
    const response=await fetch(`${VENDAS}${path}`,{...options,mode:'cors',cache:'no-store',headers:{...(options.headers||{})}});
    const data=await response.json().catch(()=>({success:false,message:'Resposta inválida da JOJOVendas.'}));
    if(!response.ok||!data.success)throw new Error(data.message||`Erro HTTP ${response.status}`);
    return data;
  }
  async function loadCatalog() {
    if (!memberToken()) {
      updatePpvNavIndicator(false);
      content.innerHTML='<div class="jojo-ppv-empty">Entre na sua conta JOJO Library para consultar ofertas e acessos PPV.</div>';
      return;
    }
    if(!panel.hidden)content.innerHTML='<p class="jojo-ppv-status">Carregando eventos e conferindo suas compras…</p>';
    try {
      const token=memberToken();
      const headers={Authorization:`Bearer ${token}`};
      const [catalog, mine, feed, central]=await Promise.all([
        request('/api/ppv/catalog'),
        request('/api/ppv/library/my-access',{headers}),
        fetch('./updates.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():({events:[]})).catch(()=>({events:[]})),
        fetch(VENDAS+'/api/library/events/catalog?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():({events:[]})).catch(()=>({events:[]}))
      ]);
      products=(catalog.products||[]).map(product=>({
        ...product,
        image_url:product.image_url||product.product_image_url||'',
        poster_url:product.poster_url||product.event_poster_url||product.product_image_url||product.image_url||''
      })); accesses=mine.access||[];
      // Keep purchased events visible even after an offer is paused or removed from the sale catalog.
      for(const access of accesses){
        if(!access.event_id || products.some(p=>String(p.event_id||'')===String(access.event_id)))continue;
        products.push({
          id:`owned-${access.id}`,event_id:access.event_id,name:access.product_name||access.event_title||'Acesso PPV',
          company:access.company||'',event_title:access.event_title||access.product_name||'Acesso PPV',description:access.product_description||access.note||'Acesso adquirido e vinculado à sua conta JOJO.',
          billing_type:access.billing_type||'single',scope_type:access.scope_type,scope_key:access.scope_key,
          price_cents:access.price_cents,image_url:access.image_url||access.product_image_url||'',
          poster_url:access.poster_url||access.event_poster_url||access.image_url||'',event_date:access.event_date,
          event_starts_at:access.event_starts_at,event_type:access.event_type,
          access_open_at:access.access_open_at,access_close_at:access.access_close_at,
          watch_enabled:access.watch_enabled,watch_ended_at:access.watch_ended_at,archived_at:access.archived_at,
          featured:access.featured,library_card_id:access.library_card_id||'',wikipedia_url:access.wikipedia_url||'',isOwnedHistory:true
        });
      }
      // Recover event artwork from the shared event feed when a PPV product has no saved cover.
      const eventRows=[...(Array.isArray(central?.events)?central.events:[]),...(Array.isArray(feed?.events)?feed.events:[])];
      for(const product of products){
        const eventId=String(product.event_id||'');
        const direct=eventRows.find(event=>eventId&&String(event.id||event.event_id||'')===eventId);
        const date=String(product.event_date||product.event_starts_at||'').slice(0,10);
        const company=normCompany(product.company||product.company_name||'');
        const title=normCompany(product.event_title||product.name||'');
        const linked=direct||eventRows.find(event=>{
          if(!date||String(event.date||event.event_date||'').slice(0,10)!==date)return false;
          if(company&&normCompany(event.company||'')!==company)return false;
          const candidate=normCompany(event.title||event.name||'');
          return !title||!candidate||title===candidate||title.includes(candidate)||candidate.includes(title);
        });
        const cover=product.poster_url||product.event_poster_url||product.image_url||product.thumbnail||product.cover_url||product.poster||linked?.poster_url||linked?.event_poster_url||linked?.poster||linked?.thumbnail||linked?.image_url||'';
        if(cover)product.poster_url=cover;
      }
      page=1;
      updatePpvNavIndicator(!panel.hidden);
      if(!panel.hidden)render();
      clearInterval(refreshTimer);
      refreshTimer=setInterval(()=>{if(!document.hidden)loadCatalog();},60000);
      if(requestedProductId){
        const selected=content.querySelector(`[data-product-id="${CSS.escape(requestedProductId)}"]`);
        selected?.scrollIntoView({behavior:'smooth',block:'center'});
      }
    } catch(error) {
      content.innerHTML=`<div class="jojo-ppv-empty">Não foi possível carregar PPVs e compras.<br><small>${esc(error.message)}</small><button type="button" id="jojoPpvRetry">Tentar novamente</button></div>`;
      $('jojoPpvRetry')?.addEventListener('click',loadCatalog);
    }
  }
  function eventOrderStamp(product) {
    const raw=product?.event_starts_at||product?.event_date||'';
    if(!raw)return Number.MAX_SAFE_INTEGER;
    const stamp=new Date(raw).getTime();
    return Number.isFinite(stamp)?stamp:Number.MAX_SAFE_INTEGER;
  }
  function orderedProducts(rows) {
    return rows.slice().sort((a,b)=>{
      const delta=eventOrderStamp(a)-eventOrderStamp(b);
      if(delta)return delta;
      if(!!a.featured!==!!b.featured)return a.featured?-1:1;
      return String(a.event_title||a.name||'').localeCompare(String(b.event_title||b.name||''),'pt-BR');
    });
  }
  function productCategory(product){
    if(product?.billing_type==='subscription')return 'subscription';
    const explicit=String(product?.event_type||product?.event_kind||'').toLowerCase();
    const text=[product?.event_title,product?.name,product?.description].join(' ').toLowerCase();
    return ['ppv','ple','premium_live_event','premium live event'].includes(explicit)||/\b(ppv|pay per view|premium live event|ple)\b/.test(text)?'ppv':'weekly';
  }
  function matchesCategory(product,key){
    if(key==='all')return true;
    if(key==='free')return Number(product?.price_cents||0)<=0;
    return productCategory(product)===key;
  }
  function render() {
    clearInterval(timer); content.replaceChildren();
    const activeProducts=orderedProducts(products.filter(product=>!isArchivedProduct(product)));
    const visibleProducts=activeProducts.filter(product=>matchesCategory(product,categoryFilter));
    const toolbar=document.createElement('div');toolbar.className='jojo-ppv-toolbar';
    const count=document.createElement('span');
    count.textContent=categoryFilter==='all'
      ?activeProducts.length+' oferta(s) disponível(is)'
      :visibleProducts.length+' de '+activeProducts.length+' oferta(s)';
    const toggles=document.createElement('div');toggles.className='jojo-ppv-view-toggle';
    const categories=[
      ['all','Todas',activeProducts.length],
      ['ppv','PPVs',activeProducts.filter(p=>productCategory(p)==='ppv').length],
      ['weekly','Semanais',activeProducts.filter(p=>productCategory(p)==='weekly').length],
      ['free','Grátis',activeProducts.filter(p=>Number(p.price_cents||0)<=0).length],
      ['subscription','Assinaturas',activeProducts.filter(p=>p.billing_type==='subscription').length]
    ];
    for(const [key,label,total] of categories){
      const b=document.createElement('button');b.type='button';b.textContent=label+' ('+total+')';
      b.setAttribute('aria-pressed',String(categoryFilter===key));
      b.addEventListener('click',()=>{categoryFilter=key;page=1;render();});
      toggles.append(b);
    }
    const viewToggles=document.createElement('div');viewToggles.className='jojo-ppv-view-toggle jojo-ppv-layout-toggle';
    for(const [mode,label] of [['cards','▦ Capas'],['list','☷ Lista']]){
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.setAttribute('aria-pressed',String(view===mode));
      b.addEventListener('click',()=>{view=mode;try{localStorage.setItem('jojo_ppv_view',view)}catch(_){}render();});
      viewToggles.append(b);
    }
    toolbar.append(count,toggles,viewToggles);content.append(toolbar);
    if(!visibleProducts.length){
      const empty=document.createElement('div');empty.className='jojo-ppv-empty';
      empty.textContent=categoryFilter==='all'
        ?'Ainda não há eventos ou assinaturas publicados.'
        :categoryFilter==='free'
          ?'Nenhuma oferta gratuita disponível no momento.'
          :categoryFilter==='subscription'
            ?'Nenhum plano de assinatura publicado no momento.'
            :categoryFilter==='ppv'
              ?'Nenhum PPV disponível no momento.'
              :'Nenhum show semanal disponível no momento.';
      content.append(empty);return;
    }
    const max=Math.max(1,Math.ceil(visibleProducts.length/PAGE_SIZE));page=Math.min(page,max);
    const slice=visibleProducts.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
    const grid=document.createElement('div');grid.className=view==='cards'?'jojo-ppv-grid':'jojo-ppv-list';
    slice.forEach(product=>grid.append(makeCard(product)));
    content.append(grid);
    const pager=document.createElement('nav');pager.className='jojo-ppv-pager';pager.setAttribute('aria-label','Paginação da Loja');
    const prev=document.createElement('button');prev.type='button';prev.textContent='← Anterior';prev.disabled=page<=1;prev.addEventListener('click',()=>{page--;render()});
    const label=document.createElement('span');label.textContent='Página '+page+' de '+max;
    const next=document.createElement('button');next.type='button';next.textContent='Próxima →';next.disabled=page>=max;next.addEventListener('click',()=>{page++;render()});
    pager.append(prev,label,next);content.append(pager);
    const note=document.createElement('p');note.className='jojo-ppv-legal';note.textContent='Ofertas pagas: acesso liberado após confirmação do Mercado Pago. Ofertas R$ 0,00: qualquer membro ativo da JOJO Library pode liberar sem pagamento.';content.append(note);
    timer=setInterval(updateCountdowns,1000);
  }

  function makeCard(product) {
    const state=stateFor(product), archived=isArchivedProduct(product), card=document.createElement('article');
    card.className=`jojo-ppv-card ${state.owned?'is-owned':''} ${product.featured?'is-featured':''} ${isLiveNow(product)?'is-live':''}`;
    card.dataset.productId=String(product.id||''); card.dataset.accessState=state.state;
    const cover=document.createElement('div');cover.className='jojo-ppv-cover';
    const isWorldsEnd=/worlds\s*end/i.test(`${product.event_title||''} ${product.name||''}`);
    const posterUrl=product.poster_url||product.event_poster_url||product.image_url||product.thumbnail||product.cover_url||product.poster||'';
    if(posterUrl){const img=document.createElement('img');img.src=posterUrl;img.alt=`Capa de ${product.event_title||product.name}`;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{img.remove();cover.textContent='JOJO PPV'};cover.append(img)}else cover.textContent='JOJO PPV';
    if(product.featured){const tag=document.createElement('span');tag.className='jojo-ppv-featured';tag.textContent='⭐ EM DESTAQUE';cover.append(tag)}
    if(isLiveNow(product)){const live=document.createElement('span');live.className='jojo-ppv-live-badge';live.textContent='● AO VIVO';cover.append(live)}
    const body=document.createElement('div');body.className='jojo-ppv-card-body';
    const title=document.createElement('h3');title.textContent=product.event_title||product.name;
    const details=document.createElement('p');details.className='jojo-ppv-meta';
    details.textContent=[product.company?String(product.company).toUpperCase():'',eventDate(product),product.billing_type==='subscription'?'Assinatura':'Compra única'].filter(Boolean).join(' · ');
    const description=document.createElement('p');description.className='jojo-ppv-description';description.textContent=product.description||'Acesso digital vinculado à sua conta JOJO.';
    const eventTimer=eventCountdown(product);if(eventTimer){const eventCountdownEl=document.createElement('p');eventCountdownEl.className='jojo-ppv-event-countdown';eventCountdownEl.dataset.eventCountdown=String(product.id||'');eventCountdownEl.textContent='⏳ '+eventTimer;body.append(eventCountdownEl);}
    const footer=document.createElement('div');footer.className='jojo-ppv-footer';
    const price=document.createElement('strong');price.className='jojo-ppv-price';price.textContent=product.isOwnedHistory?'Acesso ativo':Number(product.price_cents)===0?'GRÁTIS':money(product.price_cents);
    const action=document.createElement('button');action.type='button';action.className='jojo-ppv-action';action.dataset.action=state.state;
    if(archived&&!state.owned){action.textContent='Evento arquivado';action.disabled=true;}
    else if(state.state==='buy'){action.textContent='Comprar acesso';action.addEventListener('click',()=>beginCheckout(product,action));}
    else if(state.state==='free'){action.textContent='Acessar gratuitamente';action.addEventListener('click',()=>claimFreeAccess(product,action));}
    else if(state.state==='waiting'){action.textContent='Acesso adquirido';action.disabled=true;}
    else if(state.state==='watch'){action.textContent='▶ Assistir agora';action.addEventListener('click',()=>openWatch(product,action));}
    else if(state.state==='closed'){action.textContent='Acesso encerrado';action.disabled=true;}
    else {action.textContent='Acesso adquirido';action.disabled=true;}
    if(product.event_id||isWorldsEnd){const cardLink=document.createElement('button');cardLink.type='button';cardLink.className='jojo-ppv-card-link';cardLink.textContent='🥊 Ver card';cardLink.addEventListener('click',()=>document.dispatchEvent(new CustomEvent('jojo:ppv-view-card',{detail:{title:product.event_title||product.name||'',company:product.company|| (isWorldsEnd?'aew':''),event_date:product.event_date||'',event_starts_at:product.event_starts_at||'',library_card_id:product.library_card_id||''}})));footer.append(cardLink);}
    footer.append(price,action);body.append(title,details,description);
    const status=document.createElement('div');status.className='jojo-ppv-access-state';
    if(isLiveNow(product)){const live=document.createElement('span');live.className='jojo-ppv-live-inline';live.textContent='● TRANSMISSÃO AO VIVO AGORA';status.append(live);}
    if(state.state==='free'){status.innerHTML='<span class="jojo-ppv-owned-badge">✓ Gratuito para membros JOJO</span><small>Sem PIX e sem cobrança. Clique em “Acessar gratuitamente” para liberar na sua conta.</small>';}
    else if(state.state==='waiting'){status.innerHTML=`<span class="jojo-ppv-owned-badge">✓ Compra confirmada</span><span class="jojo-ppv-timer" data-countdown="${esc(state.opensAt)}">${esc(countdown(state.opensAt))}</span><small>Até a abertura do acesso</small>`;}
    else if(state.state==='watch')status.innerHTML=`<span class="jojo-ppv-owned-badge">✓ Acesso adquirido</span>${state.closesAt?`<span class="jojo-ppv-timer" data-access-countdown="${esc(state.closesAt)}">${esc(countdown(state.closesAt))}</span><small>Tempo restante do acesso</small>`:''}`;
    else if(state.state==='closed')status.innerHTML='<span class="jojo-ppv-closed-badge">Período de acesso encerrado</span>';
    else if(state.state==='owned')status.innerHTML=`<span class="jojo-ppv-owned-badge">✓ Compra confirmada</span>${state.closesAt?`<span class="jojo-ppv-timer" data-access-countdown="${esc(state.closesAt)}">${esc(countdown(state.closesAt))}</span><small>Tempo restante do acesso</small>`:'<small>A oferta está sem expiração configurada; não há contagem regressiva de término.</small>'}<small>O JOJO WATCH deste evento ainda está sendo configurado.</small>`;
    body.append(status,footer);
    if(view==='cards')card.append(cover,body);else card.append(body);
    return card;
  }
  function updateCountdowns(){
    updatePpvNavIndicator(false);
    const now=Date.now();
    let transition=false;
    content.querySelectorAll('[data-countdown],[data-access-countdown]').forEach(el=>{
      const value=el.dataset.countdown||el.dataset.accessCountdown;
      const end=new Date(value).getTime();
      el.textContent=countdown(value);
      if(Number.isFinite(end)&&end<=now)transition=true;
    });
    content.querySelectorAll('[data-event-countdown]').forEach(el=>{const product=products.find(p=>String(p.id||'')===el.dataset.eventCountdown);if(product)el.textContent='⏳ '+eventCountdown(product);});
    content.querySelectorAll('.jojo-ppv-card').forEach(card=>{
      const product=products.find(p=>String(p.id)===card.dataset.productId);
      if(product && (card.dataset.accessState!==stateFor(product).state || card.classList.contains('is-live')!==isLiveNow(product)))transition=true;
    });
    if(transition)render();
  }
  async function claimFreeAccess(product,button){
    const token=memberToken();
    if(!token){alert('Entre na sua conta JOJO Library para liberar o acesso gratuito.');return;}
    const old=button.textContent;button.disabled=true;button.textContent='Liberando acesso grátis…';
    try{
      const data=await request('/api/ppv/library/free-access',{
        method:'POST',
        headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
        body:JSON.stringify({product_id:product.id})
      });
      await loadCatalog();
      alert(data.already
        ? 'Este acesso gratuito já estava liberado na sua conta.'
        : 'Acesso gratuito liberado! Não foi gerado PIX nem cobrança. O botão de assistir ficará disponível conforme o horário e a configuração do JOJO WATCH.');
    }catch(error){
      alert(error.message||'Não foi possível liberar o acesso gratuito.');
      button.disabled=false;button.textContent=old;
    }
  }
  async function beginCheckout(product,button){
    const token=memberToken();if(!token){alert('Sua sessão JOJO Library não está válida. Saia e entre novamente.');return;}
    const old=button.textContent;button.disabled=true;button.textContent='Validando conta…';
    try{
      const response=await fetch(`${VENDAS}/api/ppv/session/exchange`,{method:'POST',mode:'cors',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,product_id:product.id})});
      const data=await response.json();if(!response.ok||!data.success||!data.checkout_url)throw new Error(data.message||'Não foi possível validar a conta.');
      location.href=data.checkout_url;
    }catch(error){alert(error.message||'Falha ao conectar com a JOJOVendas.');button.disabled=false;button.textContent=old;}
  }
  async function openWatch(product,button){
    const token=memberToken();if(!token){alert('Entre novamente na JOJO Library.');return;}
    const watchTab=window.open('about:blank','_blank');if(!watchTab){alert('Permita pop-ups para abrir o JOJO WATCH em outra aba.');return;}button.disabled=true;const old=button.textContent;button.textContent='Validando acesso…';
    try{
      const data=await request('/api/ppv/library/watch-ticket',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({event_id:product.event_id})});
      if(!data.url)throw new Error('Link de transmissão indisponível.');watchTab.location=data.url;
    }catch(error){try{watchTab.close()}catch(_){}alert(error.message||'Não foi possível abrir o JOJO WATCH.');button.disabled=false;button.textContent=old;}
  }
  window.addEventListener('jojo:favorite-companies',event=>{
    favoriteCompanyState=event.detail||{memberId:'',codes:[],labels:[],shows:[]};
    updatePpvNavIndicator(false);
    if(memberToken()&&!products.length)loadCatalog();
  });
  try{view=localStorage.getItem('jojo_ppv_view')==='list'?'list':'cards'}catch(_){}
  if(requestedProductId)activate();
  else if(memberToken())loadCatalog();
})();
