export function mountWatchParty(rt, root, options = {}) {
  const E = (tag, cls = '', value) => rt.el(tag, cls, value);
  const B = (label, fn, cls = 'act') => rt.jcButton(label, fn, cls);
  const api = (action, data = {}) => rt.jcCall('jojo_watchparty_' + action, data);
  const token = rt.jojoMemberSession?.token;
  let room = '', party = null, alive = true, busy = false, tab = 'chat', timer = null, listTimer = null;
  let catalog = null, catalogPromise = null, query = '', draft = '', extTitle = '', extUrl = '', follow = false, hostSyncAt = 0, activeItemKey = '', roomSignal = '';
  const shell = E('section', 'jwpm-panel'), head = E('header', 'jwpm-head');
  const status = E('p', 'jc-note', 'Crie uma sala ou entre com o código de um amigo.');
  const content = E('div', 'jwpm-content');
  status.setAttribute('role', 'status'); shell.append(head, status, content); root.replaceChildren(shell);
  const valid = () => alive && token === rt.jojoMemberSession?.token;
  const say = value => { status.textContent = String(value || ''); };
  function signalRoomState(active, data = null) {
    const key = active ? 'room:' + String(data?.room || room) : 'list';
    if (key === roomSignal) return;
    roomSignal = key;
    options.onRoomState?.({ active: !!active, room: active ? String(data?.room || room) : '', party: active ? data : null });
  }
  const stop = () => { clearTimeout(timer); clearTimeout(listTimer); };

  function addThumb(parent, raw, title) {
    const url = String(raw || '').trim();
    if (/^https:\/\//i.test(url)) {
      const img = E('img', 'jwpm-thumb');
      img.src = url;
      img.alt = title ? 'Capa: ' + title : 'Capa do conteúdo';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        img.replaceWith(E('span', 'jwpm-thumb-fallback', '🎬'));
      }, { once: true });
      parent.append(img);
    } else {
      parent.append(E('span', 'jwpm-thumb-fallback', '🎬'));
    }
  }

  async function getCatalog() {
    if (catalog) return catalog;
    if (catalogPromise) return catalogPromise;
    catalogPromise = (async () => {
      const rows = new Map();
      const add = list => (list || []).forEach(row => { if (row?.title && row?.date) { const id = rt.watchId(row); if (id) rows.set(id, row); } });
      add(rt.state?.rows); add(rt.stAllRows); add(rt.state?.updates);
      if (typeof rt.jl162Rows === 'function') {
        const parts = await Promise.all((rt.codes || []).map(code => rt.jl162Rows(code).catch(() => [])));
        parts.forEach(add);
      }
      catalog = [...rows.values()]; return catalog;
    })().finally(() => { catalogPromise = null; });
    return catalogPromise;
  }

  function sourceOf(row) {
    for (const source of row?.sources || []) { const url = rt.sourceUrl?.(source); if (url && /^https:\/\//i.test(url)) return url; }
    return '';
  }

  async function addEvent(row) {
    if (!room || busy) return; busy = true;
    try {
      const out = await api('queue_add', { room, type: 'event', event_id: rt.watchId(row), title: String(row.title || 'Show').slice(0, 180),
        company: String(row._company || row.company || '').slice(0, 50), event_date: String(row.date || '').slice(0, 10), source_url: sourceOf(row), cover_url: (rt.eventImage?.(row) || [])[0] || '' });
      renderParty(out.party); say('Show adicionado à fila.');
    } catch (error) { say(error.message); } finally { busy = false; }
  }

  async function addExternal(title, input) {
    if (!room || busy) return; let url;
    try { url = new URL(input.value.trim()); } catch (_) { say('Cole um link HTTPS válido do player.'); return; }
    if (url.protocol !== 'https:' || url.username || url.password) { say('Use um link HTTPS público, sem usuário ou senha.'); return; }
    busy = true;
    try { const out = await api('queue_add', { room, type: 'external', title: (title.value.trim() || url.hostname).slice(0, 180), source_url: url.href });
      extTitle = title.value; extUrl = input.value; renderParty(out.party); say('Link externo adicionado. Nenhum vídeo foi enviado ao servidor.');
    } catch (error) { say(error.message); } finally { busy = false; }
  }

  async function chooseItem(item) {
    if (!room || busy) return; busy = true; const id = room;
    try { const out = await api('queue_select', { room: id, item_id: item.id }); renderParty(out.party); }
    catch (error) { say(error.message); } finally { busy = false; }
  }

  async function sendMessage(input) {
    const text = input.value.trim(); if (!room || !text || busy) return; busy = true; draft = text;
    try { const out = await api('send', { room, text }); draft = ''; renderParty(out.party); }
    catch (error) { say(error.message); } finally { busy = false; }
  }

  async function syncPoint() {
    if (!room || !options.getSyncPoint) return;
    try { const timecode = await options.getSyncPoint(); const out = await api('syncpoint', { room, timecode }); renderParty(out.party); say('Sync Point compartilhado.'); }
    catch (error) { say(error.message); }
  }

  function applyRemote(sync) {
    if (!options.applyRemoteSync) return;
    const lag = Math.max(0, Math.min(15, Date.now() / 1000 - Number(sync.updated || 0)));
    Promise.resolve().then(() => options.applyRemoteSync({ position: Number(sync.position || 0) + (sync.playing ? lag : 0), playing: !!sync.playing })).catch(error => say(error.message));
  }

  async function refresh() {
    if (!valid() || !room) return; const id = room;
    try {
      const out = await api('state', { room: id }); if (!valid() || room !== id) return; renderParty(out.party);
      if (out.party.isHost && out.party.sync?.syncable && options.canSync?.() && options.getPlaybackSample && Date.now() - hostSyncAt > 3500) {
        const sample = await options.getPlaybackSample();
        if (valid() && room === id && sample && Number.isFinite(sample.position)) {
          hostSyncAt = Date.now(); const sync = await api('sync', { room: id, position: Math.max(0, Math.min(86400, sample.position)), playing: !!sample.playing });
          if (valid() && room === id) renderParty(sync.party);
        }
      }
    } catch (error) { if (room === id) say(error.message); }
    if (valid() && room === id) timer = setTimeout(refresh, document.hidden ? 9000 : 4500);
  }

  function renderParty(data) {
    if (!data || data.room !== room) return;
    const previousInput = content.querySelector('.jwpm-message-form input');
    const previousSearch = content.querySelector('.jwpm-search');
    if (previousInput) draft = previousInput.value;
    if (previousSearch) query = previousSearch.value;
    party = data;
    signalRoomState(true, data);
    const currentItem = (data.queue || []).find(item => item.current) || null;
    const nextItemKey = currentItem ? String(currentItem.id) + '|' + String(currentItem.source_url || '') : '';
    if (currentItem && nextItemKey !== activeItemKey) {
      activeItemKey = nextItemKey;
      Promise.resolve().then(() => options.onPlayItem?.(currentItem, room)).catch(error => say(error.message));
    } else if (!currentItem) activeItemKey = '';
    if (follow && data.sync?.syncable && !data.isHost) applyRemote(data.sync);
    head.replaceChildren(E('small', 'jc-kicker', 'JOJO WATCH PARTY'), E('h2', '', 'Sala de exibição · ' + (data.name || '')));
    say(data.members.length + ' online · Código ' + room.toUpperCase() + (data.isHost ? ' · Você é o anfitrião' : ''));
    const controls = E('div', 'jwpm-actions');
    controls.append(B('Copiar código', async () => { try { await navigator.clipboard.writeText(room); say('Código copiado: ' + room.toUpperCase()); } catch (_) { say('Código da sala: ' + room.toUpperCase()); } }),
      B('SALAS', showList), B('Sair da sala', async () => { const id = room; try { await api('leave', { room: id }); room = ''; party = null; showList(); } catch (error) { say(error.message); } }));
    if (data.isHost || rt.jojoIsAdmin()) controls.append(B('Encerrar sala', async () => { if (!confirm('Encerrar esta sala para todos?')) return; try { await api('close', { room }); room = ''; party = null; showList(); } catch (error) { say(error.message); } }));

    const tabs = E('nav', 'jwpm-tabs');
    tabs.append(B('CHAT', () => { tab = 'chat'; renderParty(party); }, 'act jwpm-tab' + (tab === 'chat' ? ' is-active' : '')),
      B('FILA', () => { tab = 'queue'; renderParty(party); }, 'act jwpm-tab' + (tab === 'queue' ? ' is-active' : '')));
    const views = E('div', 'jwpm-room-views');
    const chat = E('section', 'jwpm-view'); chat.hidden = tab !== 'chat';
    chat.append(E('p', 'jwpm-people', data.members.map(x => x.name + (x.id === data.hostId ? ' · host' : '')).join(' · ')));
    const messages = E('div', 'jwpm-messages');
    for (const msg of data.messages || []) {
      const line = E('article', 'jwpm-message'); line.append(E('strong', '', msg.name));
      line.append(E('p', '', Number.isInteger(msg.timecode) ? ('⏱ Sync Point · ' + String(Math.floor(msg.timecode / 60)).padStart(2, '0') + ':' + String(msg.timecode % 60).padStart(2, '0')) : msg.body));
      if (msg.member === rt.jojoMember?.id || data.isHost || rt.jojoIsAdmin()) line.append(B('Excluir', async () => { try { const out = await api('delete_message', { room, message_id: msg.id }); renderParty(out.party); } catch (error) { say(error.message); } }));
      messages.append(line);
    }
    if (!messages.childElementCount) messages.append(E('p', 'jc-note', 'Comece a conversa com seus amigos.'));
    const form = E('form', 'jwpm-message-form'), input = E('input'); input.maxLength = 500; input.required = true; input.placeholder = 'Converse com a sala…'; input.value = draft;
    const send = E('button', 'act primary', 'Enviar'); send.type = 'submit'; form.append(input, send); form.onsubmit = event => { event.preventDefault(); sendMessage(input); };
    chat.append(messages, form, E('p', 'jc-note', data.sync?.syncable && options.canSync?.() ? 'Player compatível com sincronização.' : 'Chat e fila funcionam mesmo sem sincronização automática.'), B('⏱ Enviar Sync Point', syncPoint, 'act'));
    if (data.sync?.syncable && options.canSync?.() && !data.isHost) chat.append(B(follow ? 'Parar de acompanhar' : 'Acompanhar anfitrião', () => { follow = !follow; if (follow && data.sync) applyRemote(data.sync); renderParty(party); }, 'act'));

    const queueView = E('section', 'jwpm-view'); queueView.hidden = tab !== 'queue';
    const queue = E('div', 'jwpm-queue');
    for (const item of data.queue || []) {
      const row = E('article', 'jwpm-queue-item'), meta = E('div', 'jwpm-queue-meta');
      addThumb(row, item.cover_url, item.title);
      meta.append(E('strong', '', item.title), E('small', 'jc-note', [item.type === 'external' ? 'Link externo' : 'Biblioteca', item.company, item.event_date].filter(Boolean).join(' · ')));
      if (item.current) meta.append(E('span', 'jwpm-current', 'TOCANDO'));
      const actions = E('div', 'jwpm-item-actions');
      if (data.isHost || rt.jojoIsAdmin() || item.current) actions.append(B(item.current && !data.isHost ? '▶ Abrir atual' : '▶ Assistir', () => item.current && !data.isHost ? options.onPlayItem?.(item, room) : chooseItem(item), 'act primary'));
      if (data.isHost || rt.jojoIsAdmin() || item.added_by === rt.jojoMember?.id) actions.append(B('Remover', async () => { try { const out = await api('queue_remove', { room, item_id: item.id }); renderParty(out.party); } catch (error) { say(error.message); } }, 'act'));
      row.append(meta, actions); queue.append(row);
    }
    if (!queue.childElementCount) queue.append(E('p', 'jc-note', 'A fila está vazia. Pesquise um show ou cole um link externo.'));
    const search = E('input'); search.type = 'search'; search.className = 'jwpm-search'; search.value = query; search.placeholder = 'Buscar shows na Biblioteca…';
    const results = E('div', 'jwpm-search-results');
    async function drawSearch() {
      results.replaceChildren(E('p', 'jc-note', 'Pesquisando catálogo…'));
      try { const rows = await getCatalog(), q = search.value.trim().toLowerCase(); const found = rows.filter(row => !q || [row.title, row._company || row.company, row.date].join(' ').toLowerCase().includes(q)).sort((a,b) => String(b.date).localeCompare(String(a.date))).slice(0,10); results.replaceChildren();
        for (const row of found) results.append((() => {
          const item = E('article', 'jwpm-search-result');
          const company = rt.names?.[row._company || row.company] || row._company || row.company || 'Wrestling';
          addThumb(item, (rt.eventImage?.(row) || [])[0] || '', row.title);
          const copy = E('div', 'jwpm-search-copy');
          copy.append(E('strong', '', row.title), E('small', 'jc-note', company + ' · ' + row.date));
          item.append(copy, B('＋ Adicionar à fila', () => addEvent(row), 'act'));
          return item;
        })());
        if (!found.length) results.append(E('p','jc-note','Nenhum show encontrado no catálogo.'));
      } catch (error) { results.replaceChildren(E('p','jc-note',error.message)); }
    }
    let debounce = null; search.addEventListener('input', () => { query = search.value; clearTimeout(debounce); debounce = setTimeout(drawSearch, 250); });
    const title = E('input'); title.className = 'jwpm-external-title'; title.maxLength = 180; title.placeholder = 'Nome do conteúdo (opcional)'; title.value = extTitle;
    const link = E('input'); link.className = 'jwpm-external-url'; link.type = 'url'; link.required = true; link.placeholder = 'https://site.com/player…'; link.value = extUrl;
    title.addEventListener('input', () => extTitle = title.value); link.addEventListener('input', () => extUrl = link.value);
    queueView.append(queue, E('h3', '', 'Buscar shows na Biblioteca'), search, results, E('h3', '', 'Adicionar player externo'), E('p', 'jc-note', 'O player carrega diretamente do site de origem. O JOJO não recebe nem hospeda o vídeo.'), title, link, B('＋ Adicionar link à fila', () => addExternal(title, link), 'act primary'));
    views.append(chat, queueView); content.replaceChildren(controls, tabs, views);
    if (query) drawSearch();
  }

  function renderList(rows = []) {
    signalRoomState(false);
    content.replaceChildren();
    head.replaceChildren(E('small', 'jc-kicker', 'JOJO WATCH PARTY'), E('h2', '', 'SALAS'));

    const name = E('input');
    name.maxLength = 60;
    name.placeholder = 'Nome da sala (ex.: NXT com amigos)';
    const create = B('＋ Criar sala', async () => {
      if (busy) return;
      busy = true;
      try {
        const out = await api('create', { name: name.value.trim() || 'Sala de exibição' });
        enter(out.party);
      } catch (error) {
        say(error.message);
      } finally {
        busy = false;
      }
    }, 'act primary');
    const createBox = E('section', 'jwpm-add-section jwpm-create-box');
    createBox.append(
      E('h3', '', 'Criar sala'),
      E('p', 'jc-note', 'Abra uma sala e compartilhe o código com seus amigos.'),
      name,
      create
    );

    const joinBox = E('form', 'jwpm-add-section jwpm-join-box');
    joinBox.append(
      E('h3', '', 'Entrar na sala de um amigo'),
      E('p', 'jc-note', 'Cole o código que o anfitrião compartilhou com você.')
    );
    const code = E('input');
    code.maxLength = 64;
    code.required = true;
    code.placeholder = 'Código da sala';
    code.autocomplete = 'off';
    code.spellcheck = false;
    const join = E('button', 'act primary', 'Entrar');
    join.type = 'submit';
    joinBox.append(code, join);
    joinBox.onsubmit = async event => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      try {
        const out = await api('join', { room: code.value.trim() });
        enter(out.party);
      } catch (error) {
        say(error.message);
      } finally {
        busy = false;
      }
    };

    const lobby = E('div', 'jwpm-lobby-grid');
    lobby.append(createBox, joinBox);

    const roomsHeading = E('div', 'jwpm-section-head');
    roomsHeading.append(E('h3', '', 'Salas abertas'), B('↻ Atualizar salas', loadList, 'act'));
    const list = E('div', 'jwpm-room-list');
    if (!rows.length) {
      list.append(E('p', 'jc-note jwpm-empty', 'Nenhuma sala aberta agora. Crie a sua ou entre com um código de convite.'));
    }
    for (const item of rows) {
      const row = E('article', 'jwpm-room-row');
      const icon = E('span', 'jwpm-room-icon', '🎬');
      const copy = E('div', 'jwpm-room-copy');
      copy.append(
        E('strong', '', item.name),
        E('small', 'jc-note', (item.host_name || 'Anfitrião') + ' · ' + item.online + ' online')
      );
      row.append(icon, copy, B('Entrar', async () => {
        try {
          const out = await api('join', { room: item.id });
          enter(out.party);
        } catch (error) {
          say(error.message);
        }
      }, 'act primary'));
      list.append(row);
    }
    content.append(lobby, roomsHeading, list);
  }
  async function loadList(){if(!valid()||room)return;try{const out=await api('list');if(valid()&&!room)renderList(out.rooms||[]);}catch(error){say(error.message);}if(valid()&&!room)listTimer=setTimeout(loadList,15000);}
  function enter(next){stop();room=next.room;party=next;follow=false;tab='chat';activeItemKey='';renderParty(next);refresh();}
  async function showList({leave=true}={}){stop();const previous=room;if(leave&&previous){try{await api('leave',{room:previous});}catch(error){say(error.message);return;}}room='';party=null;follow=false;activeItemKey='';options.onClearPlayer?.();try{const out=await api('list');renderList(out.rooms||[]);}catch(error){renderList([]);say(error.message);}if(valid()&&!room)listTimer=setTimeout(loadList,15000);}
  async function dispose({leave=true}={}){if(!alive)return;alive=false;stop();if(leave&&room&&token===rt.jojoMemberSession?.token){try{await api('leave',{room});}catch(_){}}}
  if(options.invite)api('join',{room:options.invite}).then(out=>{if(valid())enter(out.party);}).catch(error=>{say(error.message);showList();});else loadList();
  return {dispose,getRoom:()=>room,getParty:()=>party,refresh,showList};
}