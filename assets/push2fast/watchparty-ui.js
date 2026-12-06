export function mountWatchParty(rt, root, options = {}) {
  const E = (tag, cls = '', value) => rt.el(tag, cls, value);
  const B = (label, fn, cls = 'act') => rt.jcButton(label, fn, cls);
  const api = (action, data = {}) => rt.jcCall('jojo_watchparty_' + action, data);
  const token = rt.jojoMemberSession?.token;
  const schedulePrefix = '[[JOJO_WATCHPARTY_SCHEDULE]]'; // leitura de horários antigos, sem gravar novos ao criar sala
  let room = '', party = null, alive = true, busy = false, tab = 'chat', timer = null, listTimer = null;
  let catalog = null, catalogPromise = null, query = '', draft = '', follow = false, hostSyncAt = 0, activeItemKey = '', roomSignal = '', searchRenderGeneration = 0, searchPageState = 1, searchCompany = '', searchYear = '', searchPpvOnly = false;
  let autoAdvanceBusy = false;
  const shell = E('section', 'jwpm-panel'), head = E('header', 'jwpm-head');
  shell.classList.toggle('jwpm-chat-only', options.chatOnly === true);
  const status = E('p', 'jc-note', 'Crie uma sala ou entre com o código de um amigo.');
  const content = E('div', 'jwpm-content');
  status.setAttribute('role', 'status'); shell.append(head, status, content); root.replaceChildren(shell);
  const valid = () => alive && token === rt.jojoMemberSession?.token;
  const say = value => { status.textContent = String(value || ''); };
  const publishInviteCount = count => { try { options.onInviteCount?.(Math.max(0, Number(count) || 0)); } catch (_) {} };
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

  async function addEvent(row, sourceOverride = '') {
    if (!room || busy) return; busy = true;
    try {
      const source = String(sourceOverride || row?._partySourceUrl || sourceOf(row) || '');
      const out = await api('queue_add', { room, type: 'event', event_id: rt.watchId(row), title: String(row.title || 'Show').slice(0, 180),
        company: String(row._company || row.company || '').slice(0, 50), event_date: String(row.date || '').slice(0, 10), source_url: source, cover_url: (rt.eventImage?.(row) || [])[0] || '' });
      const state = out.party;
      const queued = (state?.queue || []).find(item =>
        String(item.event_id || '') === String(rt.watchId(row)) &&
        (!source || String(item.source_url || '') === source)
      );
      if (state && !(state.queue || []).some(item => item.current) && queued?.id != null) {
        const selected = await api('queue_select', { room, item_id: queued.id });
        renderParty(selected.party);
      } else renderParty(state);
      say('Show adicionado à fila.');
    } catch (error) { say(error.message); } finally { busy = false; }
  }

  function canAddExternal() { return Boolean(party?.isHost || rt.jojoIsAdmin()); }

  async function addExternal(title, input) {
    if (!canAddExternal()) { say('Somente o anfitrião da sala pode adicionar links externos.'); return false; }
    if (!room || busy) return false;
    let url;
    try { url = new URL(input.value.trim()); } catch (_) { say('Cole um link HTTPS válido do player.'); return false; }
    if (url.protocol !== 'https:' || url.username || url.password) { say('Use um link HTTPS público, sem usuário ou senha.'); return false; }
    busy = true;
    try {
      const out = await api('queue_add', { room, type: 'external', title: (title.value.trim() || url.hostname).slice(0, 180), source_url: url.href });
      renderParty(out.party); say('Link externo adicionado à fila.');
      return true;
    } catch (error) { say(error.message); return false; }
    finally { busy = false; }
  }

  function openAddLinkDialog() {
    if (!canAddExternal()) { say('Somente o anfitrião da sala pode adicionar links externos.'); return; }
    if (!room) { say('Entre em uma sala antes de adicionar um link.'); return; }
    const body = rt.jcDialog?.('jwpmAddExternalDialog', 'Adicionar link à fila');
    if (!body) { say('O formulário de links não está disponível.'); return; }
    const dialog = body.closest?.('dialog');
    const form = E('form', 'jwpm-add-section jwpm-external-dialog-form');
    const title = E('input'); title.maxLength = 180; title.placeholder = 'Nome do conteúdo (opcional)';
    const input = E('input'); input.type = 'url'; input.required = true; input.placeholder = 'https://site.com/player…';
    const submit = E('button', 'act primary', '＋ Adicionar link à fila'); submit.type = 'submit';
    const note = E('p', 'jc-note', 'O anfitrião da sala pode adicionar links externos. O JOJO não hospeda o vídeo.');
    form.append(note, title, input, submit);
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      const ok = await addExternal(title, input);
      if (ok) dialog?.close();
      submit.disabled = false;
    };
    body.replaceChildren(form);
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

  async function inviteMember(memberId) {
    const id = String(memberId || '');
    if (!room || !id || id === String(rt.jojoMember?.id || '') || busy) return;
    try {
      const out = await api('invite', { room, member_id: id });
      if (out.party) renderParty(out.party);
      say(out.message || 'Convite para a sala enviado.');
    } catch (error) { say(error.message); }
  }

  async function sendGif(gif) {
    if (!room || !gif?.id || busy) return;
    busy = true;
    try {
      const out = await api('send_gif', { room, gif_id: String(gif.id) });
      if (out.party) renderParty(out.party);
      rt.$?.('jwpmGifPicker')?.close?.();
    } catch (error) { say(error.message); }
    finally { busy = false; }
  }

  async function openGifPicker() {
    const dialog = rt.jcDialog?.('jwpmGifPicker', 'GIFs da sala');
    if (!dialog) { say('O seletor de GIFs não está disponível neste modo.'); return; }
    dialog.replaceChildren(E('p', 'jc-note', 'Carregando GIFs autorizados…'));
    try {
      const data = await rt.jcCall('gifs');
      if (!valid()) return;
      const gifs = Array.isArray(data.gifs) ? data.gifs : [];
      const search = E('input', 'jwpm-gif-search');
      search.type = 'search'; search.placeholder = 'Buscar GIF…';
      const grid = E('div', 'jwpm-gif-grid');
      function draw() {
        const q = search.value.trim().toLowerCase();
        const rows = gifs.filter(g => String((g.label || '') + ' ' + (g.keywords || '')).toLowerCase().includes(q)).slice(0, 60);
        grid.replaceChildren();
        for (const gif of rows) {
          const button = B('', () => sendGif(gif), 'act jwpm-gif-choice');
          const img = E('img', 'jwpm-gif-thumb'); img.src = gif.url; img.alt = gif.label || 'GIF'; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          button.append(img);
          if (gif.label) button.append(E('small', '', gif.label));
          grid.append(button);
        }
        if (!grid.childElementCount) grid.append(E('p', 'jc-note', 'Nenhum GIF encontrado.'));
      }
      search.addEventListener('input', draw);
      dialog.replaceChildren(search, grid);
      draw();
    } catch (error) { dialog.replaceChildren(E('p', 'jc-note', error.message)); }
  }

  async function syncPoint() {
    if (!room || !options.getSyncPoint) return;
    try { const timecode = await options.getSyncPoint(); const out = await api('syncpoint', { room, timecode }); renderParty(out.party); say('Sync Point compartilhado.'); }
    catch (error) { say(error.message); }
  }

  async function syncNow() {
    if (!room || !party?.isHost) return;
    if (!options.canSync?.() || !options.getPlaybackSample) {
      say('O player atual não permite enviar a posição automaticamente. Use um vídeo direto ou um player compatível.');
      return;
    }
    try {
      const sample = await options.getPlaybackSample();
      if (!sample || !Number.isFinite(Number(sample.position))) throw new Error('Não foi possível ler a posição do player atual.');
      const out = await api('sync', { room, position: Math.max(0, Math.min(86400, Number(sample.position))), playing: !!sample.playing });
      hostSyncAt = Date.now();
      renderParty(out.party);
      say('Posição atual enviada para todos na sala.');
    } catch (error) { say(error.message); }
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
    let drawSearchAfterRender = null;
    const previousInput = content.querySelector('.jwpm-message-form input');
    const previousSearch = content.querySelector('.jwpm-search');
    if (previousInput) draft = previousInput.value;
    if (previousSearch) query = previousSearch.value;
    party = data;
    signalRoomState(true, data);
    root.closest('.jwpm-page')?.classList.add('is-room');

    const currentItem = (data.queue || []).find(item => item.current) || null;
    const nextItemKey = currentItem ? String(currentItem.id) + '|' + String(currentItem.source_url || '') : '';
    if (currentItem && nextItemKey !== activeItemKey) {
      activeItemKey = nextItemKey;
      autoAdvanceBusy = false;
      const onPlaybackEnded = () => {
        if (autoAdvanceBusy || !room || room !== String(data.room || room) || activeItemKey !== nextItemKey || (!data.isHost && !rt.jojoIsAdmin())) return;
        const queueRows = Array.isArray(data.queue) ? data.queue : [];
        const currentIndex = queueRows.findIndex(item => String(item.id) === String(currentItem.id));
        const nextItem = currentIndex >= 0
          ? queueRows.slice(currentIndex + 1).find(item => !item.current)
          : queueRows.find(item => !item.current);
        if (!nextItem) {
          say('Fim da fila da Watch Party.');
          return;
        }
        autoAdvanceBusy = true;
        Promise.resolve(chooseItem(nextItem))
          .catch(error => say('Não foi possível avançar para o próximo vídeo: ' + error.message))
          .finally(() => { autoAdvanceBusy = false; });
      };
      if (!options.chatOnly) {
        Promise.resolve().then(() => options.onPlayItem?.(currentItem, room, { onEnded: onPlaybackEnded }))
          .catch(error => say(error.message));
      }
    } else if (!currentItem) {
      activeItemKey = '';
      autoAdvanceBusy = false;
    }
    if (follow && data.sync?.syncable && !data.isHost) applyRemote(data.sync);

    const privacy = data.is_private || data.isPrivate ? 'SALA PRIVADA' : 'SALA PÚBLICA';
    const scheduleRow = (data.messages || []).find(msg => String(msg.body || '').startsWith(schedulePrefix));
    const scheduleRaw = scheduleRow ? String(scheduleRow.body || '').slice(schedulePrefix.length).trim() : '';
    const scheduleDate = scheduleRaw ? new Date(scheduleRaw) : null;
    const scheduleLabel = scheduleDate && Number.isFinite(scheduleDate.getTime())
      ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(scheduleDate)
      : '';
    head.replaceChildren(E('small', 'jc-kicker', 'JOJO WATCH PARTY · ' + privacy),
      E('h2', '', 'Sala de exibição · ' + (data.name || '')),
      ...(scheduleLabel ? [E('p', 'jwpm-schedule-note', '🗓 Horário marcado · ' + scheduleLabel + ' (Brasília)')] : []));
    say((data.members || []).length + ' online · Código ' + room.toUpperCase() + (data.isHost ? ' · Você é o anfitrião' : ''));

    const controls = E('div', 'jwpm-actions');
    controls.append(
      B('Copiar código', async () => {
        try { await navigator.clipboard.writeText(room); say('Código copiado: ' + room.toUpperCase()); }
        catch (_) { say('Código da sala: ' + room.toUpperCase()); }
      }),
      B('SALAS', showList),
      B('Sair da sala', async () => {
        const id = room;
        try { await api('leave', { room: id }); room = ''; party = null; showList(); }
        catch (error) { say(error.message); }
      })
    );
    if (data.isHost || rt.jojoIsAdmin()) controls.append(B('Encerrar sala', async () => {
      if (!confirm('Encerrar esta sala para todos?')) return;
      try { await api('close', { room }); room = ''; party = null; showList(); }
      catch (error) { say(error.message); }
    }));

    const views = E('div', 'jwpm-room-views');
    const chat = E('section', 'jwpm-view jwpm-chat-view');
    chat.append(E('h3', '', 'CHAT DA SALA'));

    const roster = E('div', 'jwpm-people');
    const inviteTargets = Array.isArray(data.onlineMembers) ? data.onlineMembers : (data.members || []);
    if (inviteTargets.length) roster.append(E('strong', 'jwpm-roster-title', 'CONVIDAR MEMBROS · TOQUE NO NOME OU EM CONVIDAR'));
    for (const person of inviteTargets) {
      const memberId = person.id ?? person.member_id;
      const name = String(person.name || person.member_name || 'Membro');
      const row = E('div', 'jwpm-person');
      row.append(B(name + (String(memberId) === String(data.hostId) ? ' · host' : ''), () => inviteMember(memberId), 'jwpm-member-link'));
      if (memberId != null && String(memberId) !== String(rt.jojoMember?.id || '')) {
        row.append(B('Convidar', () => inviteMember(memberId), 'act jwpm-invite-button'));
      }
      roster.append(row);
    }
    const messages = E('div', 'jwpm-messages');
    for (const msg of data.messages || []) {
      if (String(msg.body || '').startsWith(schedulePrefix)) continue;
      const line = E('article', 'jwpm-message');
      const author = E('div', 'jwpm-message-author');
      author.append(B(msg.name || 'Membro', () => inviteMember(msg.member), 'jwpm-member-link'));
      if (msg.member != null && String(msg.member) !== String(rt.jojoMember?.id || '')) {
        author.append(B('Convidar', () => inviteMember(msg.member), 'act jwpm-invite-button'));
      }
      line.append(author);
      if (msg.gif?.url) {
        const img = E('img', 'jwpm-message-gif');
        img.src = msg.gif.url; img.alt = msg.gif.label || 'GIF'; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
        line.append(img);
      } else {
        line.append(E('p', '', Number.isInteger(msg.timecode)
          ? ('⏱ Sync Point · ' + String(Math.floor(msg.timecode / 60)).padStart(2, '0') + ':' + String(msg.timecode % 60).padStart(2, '0'))
          : (msg.body || '')));
      }
      if (msg.member === rt.jojoMember?.id || data.isHost || rt.jojoIsAdmin()) {
        line.append(B('Excluir', async () => {
          try { const out = await api('delete_message', { room, message_id: msg.id }); renderParty(out.party); }
          catch (error) { say(error.message); }
        }));
      }
      messages.append(line);
    }
    if (!messages.childElementCount) messages.append(E('p', 'jc-note', 'Comece a conversa com seus amigos.'));

    const form = E('form', 'jwpm-message-form');
    const input = E('input'); input.maxLength = 500; input.required = true;
    input.placeholder = 'Converse com a sala…'; input.value = draft;
    const gifButton = B('GIF', openGifPicker, 'act jwpm-gif-button');
    const send = E('button', 'act primary', 'Enviar'); send.type = 'submit';
    const syncButton = B('⏱ Sync Point', syncPoint, 'act jwpm-sync-button');
    form.append(input, gifButton, send, syncButton);
    form.onsubmit = event => { event.preventDefault(); sendMessage(input); };
    const localSyncAvailable = Boolean(options.canSync?.() && options.getPlaybackSample);
    chat.append(roster, messages, form,
      E('p', 'jc-note', localSyncAvailable
        ? (data.sync?.syncable
          ? 'Sincronização ativa: o anfitrião está compartilhando a posição do player.'
          : 'Player compatível com sincronização. Aguardando o anfitrião ativar para os amigos.')
        : 'Chat e fila funcionam mesmo sem sincronização automática.'));
    if (data.isHost) {
      const syncActive = Boolean(data.sync?.syncable);
      const hostSync = B(syncActive ? '⏱ Enviar posição aos amigos' : '⏱ Ativar sincronização para amigos', syncNow, 'act jwpm-host-sync-button');
      hostSync.disabled = !localSyncAvailable;
      hostSync.title = !localSyncAvailable
        ? 'O player atual não permite sincronização automática.'
        : syncActive
          ? 'Compartilha a posição e o estado atual do player com os participantes.'
          : 'Ative a sincronização; os amigos verão a opção de acompanhar quando o primeiro ponto for enviado.';
      chat.append(hostSync);
    } else {
      const syncAvailable = Boolean(data.sync?.syncable && localSyncAvailable);
      const syncLabel = follow ? 'Parar de acompanhar'
        : syncAvailable ? '⏱ Sync disponível · Sincronizar com anfitrião'
        : data.sync?.syncable ? '⚠ Player sem suporte a sincronização'
        : '⏳ Aguardando o anfitrião ativar';
      const followButton = B(syncLabel, () => {
        if (!syncAvailable && !follow) return;
        follow = !follow;
        if (follow && data.sync) applyRemote(data.sync);
        renderParty(party);
      }, 'act jwpm-follow-button');
      followButton.disabled = !syncAvailable && !follow;
      followButton.title = syncAvailable
        ? 'Acompanhe automaticamente a posição compartilhada pelo anfitrião.'
        : data.sync?.syncable
          ? 'O player aberto neste dispositivo não permite sincronização.'
          : 'O anfitrião precisa ativar a sincronização primeiro.';
      chat.append(followButton);
    }

    const pendingInvites = Array.isArray(data.pendingInvites) ? data.pendingInvites : [];
    publishInviteCount(pendingInvites.length);
    if (pendingInvites.length) {
      const notice = E('section', 'jwpm-invitation-notice');
      notice.append(E('strong', '', pendingInvites.length === 1 ? 'CONVITE RECEBIDO' : 'CONVITES RECEBIDOS'));
      notice.append(E('p', 'jc-note', pendingInvites.slice(0, 3).map(item =>
        (item.name || 'Sala') + ' · convidado por ' + (item.invited_by_name || 'um membro')
      ).join('  |  ')));
      notice.append(B('Ver convites recebidos', showList, 'act primary'));
      chat.append(notice);
    }

    if (!options.chatOnly) {
    const queueView = E('section', 'jwpm-view jwpm-queue-view');
    queueView.append(E('h3', '', 'FILA DA SALA'));
    const queue = E('div', 'jwpm-queue');
    for (const item of data.queue || []) {
      const row = E('article', 'jwpm-queue-item'), meta = E('div', 'jwpm-queue-meta');
      addThumb(row, item.cover_url, item.title);
      meta.append(E('strong', '', item.title), E('small', 'jc-note',
        [item.type === 'external' ? 'Link externo' : 'Biblioteca', item.company, item.event_date].filter(Boolean).join(' · ')));
      if (item.current) meta.append(E('span', 'jwpm-current', 'TOCANDO'));
      const actions = E('div', 'jwpm-item-actions');
      if (data.isHost || rt.jojoIsAdmin() || item.current) {
        actions.append(B(item.current && !data.isHost ? '▶ Abrir atual' : '▶ Assistir',
          () => item.current && !data.isHost ? options.onPlayItem?.(item, room) : chooseItem(item), 'act primary'));
      }
      if (data.isHost || rt.jojoIsAdmin() || item.added_by === rt.jojoMember?.id) {
        actions.append(B('Remover', async () => {
          try { const out = await api('queue_remove', { room, item_id: item.id }); renderParty(out.party); }
          catch (error) { say(error.message); }
        }, 'act'));
      }
      row.append(meta, actions); queue.append(row);
    }
    if (!queue.childElementCount) queue.append(E('p', 'jc-note', 'A fila está vazia. Pesquise um show ou cole um link externo.'));

    const searchTitle = E('h3', '', query ? 'Resultados da busca' : 'Mais recentes · últimos 10 shows anteriores com vídeo');
    const filters = E('div', 'jwpm-catalog-filters');
    const companyLine = E('div', 'jwpm-filter-line'), companyOptions = E('div', 'jwpm-filter-options');
    const yearLine = E('div', 'jwpm-filter-line'), yearOptions = E('div', 'jwpm-filter-options');
    const typeLine = E('div', 'jwpm-filter-line'), typeOptions = E('div', 'jwpm-filter-options');
    companyLine.append(E('small', 'jwpm-filter-label', 'COMPANHIA'), companyOptions);
    yearLine.append(E('small', 'jwpm-filter-label', 'ANO'), yearOptions);
    typeLine.append(E('small', 'jwpm-filter-label', 'TIPO'), typeOptions);
    filters.append(companyLine, yearLine, typeLine);
    const search = E('input'); search.type = 'search'; search.className = 'jwpm-search';
    search.value = query; search.placeholder = 'Buscar shows antigos com vídeo…';
    const results = E('div', 'jwpm-search-results');
    let searchPage = searchPageState;
    const searchPagination = E('div', 'jwpm-search-pagination');
    const previousPage = B('← Anterior', () => { if (searchPage > 1) { searchPage--; drawSearch(); } }, 'act');
    const pageLabel = E('span', 'jwpm-page-label', 'Página 1');
    const nextPage = B('Próxima →', () => { searchPage++; drawSearch(); }, 'act');
    searchPagination.append(previousPage, pageLabel, nextPage);

    async function drawSearch() {
      const generation = ++searchRenderGeneration;
      results.replaceChildren(E('p', 'jc-note', 'Carregando catálogo…'));
      try {
        const rows = await getCatalog();
        if (generation !== searchRenderGeneration || !results.isConnected) return;
        const q = search.value.trim().toLowerCase();
        const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
        const part = key => dateParts.find(value => value.type === key)?.value || '';
        const today = part('year') + '-' + part('month') + '-' + part('day');
        const historical = rows.filter(row => {
          const date = String(row?.date || '');
          return /^\d{4}-\d{2}-\d{2}$/.test(date) && date < today &&
            Boolean(rt.jlHasVideo?.(row)) && Boolean(sourceOf(row));
        }).sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')) || String(a.title || '').localeCompare(String(b.title || '')));
        const companyCodes = [...new Set(historical.map(row => String(row._company || row.company || '').trim()).filter(Boolean))].sort();
        const years = [...new Set(historical.map(row => String(row.date || '').slice(0,4)).filter(x => /^\d{4}$/.test(x)))].sort((a,b) => b.localeCompare(a));
        function drawChips(container, values, selected, allLabel, labelOf, setSelected) {
          container.replaceChildren();
          const entries = [{ value: '', label: allLabel }, ...values.map(value => ({ value, label: labelOf(value) }))];
          for (const entry of entries) {
            const active = entry.value === selected;
            const button = B(entry.label, () => {
              if (selected === entry.value) return;
              setSelected(entry.value); searchPage = 1; searchPageState = 1; drawSearch();
            }, 'act jwpm-filter-chip' + (active ? ' is-active' : ''));
            button.setAttribute('aria-pressed', String(active));
            container.append(button);
          }
        }
        drawChips(companyOptions, companyCodes, searchCompany, 'Todas', code => rt.names?.[code] || code.toUpperCase(), value => { searchCompany = value; });
        drawChips(yearOptions, years, searchYear, 'Todos', value => value, value => { searchYear = value; });
        drawChips(typeOptions, ['ppv'], searchPpvOnly ? 'ppv' : '', 'Todos os tipos', () => 'Somente PPVs', value => { searchPpvOnly = value === 'ppv'; });
        const isPpv = row => {
          if (rt.isPpv?.(row) === true) return true;
          const kind = String(row.event_type || row.event_kind || '').toLowerCase();
          const title = String(row.title || '');
          return ['ppv','ple','premium live event'].includes(kind) || /\b(ppv|pay per view|premium live event|ple)\b/i.test(title);
        };
        const filtered = historical.filter(row =>
          (!searchCompany || String(row._company || row.company || '') === searchCompany) &&
          (!searchYear || String(row.date || '').startsWith(searchYear)) &&
          (!searchPpvOnly || isPpv(row))
        );
        const found = q ? filtered.filter(row => [row.title, row._company || row.company, row.date].join(' ').toLowerCase().includes(q)) : filtered.slice(0,10);
        const totalPages = q ? Math.max(1, Math.ceil(found.length / 15)) : 1;
        searchPage = Math.max(1, Math.min(searchPage, totalPages)); searchPageState = searchPage;
        const pageRows = q ? found.slice((searchPage - 1) * 15, searchPage * 15) : found;
        results.replaceChildren();
        for (const row of pageRows) {
          const item = E('article', 'jwpm-search-result');
          const company = rt.names?.[row._company || row.company] || row._company || row.company || 'Wrestling';
          addThumb(item, (rt.eventImage?.(row) || [])[0] || '', row.title);
          const copy = E('div', 'jwpm-search-copy');
          copy.append(E('strong', '', row.title), E('small', 'jc-note', company + ' · ' + row.date));
          item.append(copy, B('＋ Adicionar à fila', () => addEvent(row), 'act'));
          results.append(item);
        }
        if (!found.length) results.append(E('p', 'jc-note', 'Nenhum show encontrado no catálogo.'));
        searchTitle.textContent = searchPpvOnly
          ? (q ? 'Resultados · PPVs anteriores com vídeo' : 'Mais recentes · últimos 10 PPVs anteriores com vídeo')
          : (q ? 'Resultados · shows anteriores com vídeo' : 'Mais recentes · últimos 10 shows anteriores com vídeo');
        searchPagination.hidden = !q;
        pageLabel.textContent = 'Página ' + searchPage + ' de ' + totalPages + ' · 15 por página';
        previousPage.disabled = searchPage <= 1;
        nextPage.disabled = searchPage >= totalPages;
      } catch (error) { if (generation === searchRenderGeneration && results.isConnected) results.replaceChildren(E('p', 'jc-note', error.message)); }
    }
    drawSearchAfterRender = drawSearch;
    let debounce = null;
    search.addEventListener('input', () => { query = search.value; searchPage = 1; searchPageState = 1; clearTimeout(debounce); debounce = setTimeout(drawSearch, 250); });

    queueView.append(queue, searchTitle, filters, search, results, searchPagination);
    views.append(queueView, chat);
  } else {
    views.append(chat);
  }
    content.replaceChildren(controls, views);
    if (!options.chatOnly) drawSearchAfterRender?.();
  }

  function renderList(rows = []) {
    signalRoomState(false);
    root.closest('.jwpm-page')?.classList.remove('is-room');
    content.replaceChildren();
    head.replaceChildren(E('small', 'jc-kicker', 'JOJO WATCH PARTY'), E('h2', '', 'Criar sala ou entrar com código'));

    const createBox = E('form', 'jwpm-add-section jwpm-create-box');
    const name = E('input'); name.maxLength = 60; name.required = true;
    name.placeholder = 'Nome da Watch Party (ex.: Sexta de SmackDown)';
    name.setAttribute('aria-label', 'Nome da Watch Party');
    const nameLabel = E('label', 'jwpm-create-label');
    nameLabel.append(E('span', '', 'NOME DA SALA'), name);
    const privacy = E('select'); privacy.className = 'jwpm-room-privacy';
    privacy.add(new Option('Privada · acesso por código', 'private'));
    privacy.add(new Option('Pública · aparece na lista de salas', 'public'));
    privacy.setAttribute('aria-label', 'Visibilidade da sala');
    const privacyLabel = E('label', 'jwpm-create-label');
    privacyLabel.append(E('span', '', 'VISIBILIDADE'), privacy);
    const password = E('input'); password.type = 'password'; password.maxLength = 128;
    password.autocomplete = 'new-password'; password.placeholder = 'Senha opcional para sala privada';
    password.setAttribute('aria-label', 'Senha da Watch Party');
    const passwordLabel = E('label', 'jwpm-create-label');
    passwordLabel.append(E('span', '', 'SENHA (OPCIONAL)'), password);
    privacy.addEventListener('change', () => {
      if (privacy.value === 'public') { password.value = ''; password.disabled = true; }
      else password.disabled = false;
    });
    const create = E('button', 'act primary', '＋ Nova Watch Party'); create.type = 'submit';
    createBox.append(
      E('h3', '', 'Nova Watch Party'),
      E('p', 'jc-note', 'Crie a sala pelo nome. Escolha pública ou privada; salas privadas podem ter senha. Depois de abrir, selecione um vídeo do acervo.'),
      nameLabel, privacyLabel, passwordLabel,
      create
    );
    createBox.onsubmit = async event => {
      event.preventDefault();
      if (busy) return;
      busy = true; create.disabled = true;
      try {
        if (privacy.value === 'public' && password.value.trim()) throw new Error('Salas públicas não usam senha. Escolha “Privada” para proteger a sala.');
        const secret = password.value.trim();
        if (secret && secret.length < 4) throw new Error('A senha deve ter pelo menos 4 caracteres.');
        const created = await api('create', {
          name: name.value.trim() || 'Watch Party',
          is_private: privacy.value !== 'public',
          password: secret
        });
        const nextParty = created.party;
        const roomId = String(nextParty?.room || '');
        if (!roomId) throw new Error('A Oracle criou a sala, mas não retornou o código.');
        enter(nextParty);
        say('Sala criada. Agora escolha um vídeo do acervo na fila e compartilhe o código com seus amigos.');
      } catch (error) {
        say(error.message);
      } finally {
        busy = false; create.disabled = false;
      }
    };

    const joinBox = E('form', 'jwpm-add-section jwpm-join-box');
    const code = E('input'); code.maxLength = 64; code.required = true;
    code.placeholder = 'Código da sala'; code.autocomplete = 'off'; code.spellcheck = false;
    const joinPassword = E('input'); joinPassword.type = 'password'; joinPassword.maxLength = 128;
    joinPassword.autocomplete = 'current-password'; joinPassword.placeholder = 'Senha (se a sala exigir)';
    const join = E('button', 'act primary', 'Entrar na sala'); join.type = 'submit';
    joinBox.append(E('h3', '', 'Entrar em uma sala'), E('p', 'jc-note', 'Cole o código compartilhado pelo anfitrião.'),
      code, joinPassword, join);
    joinBox.onsubmit = async event => {
      event.preventDefault();
      if (busy) return;
      busy = true; join.disabled = true;
      try {
        const out = await api('join', { room: code.value.trim(), password: joinPassword.value });
        enter(out.party);
      } catch (error) { say(error.message); }
      finally { busy = false; join.disabled = false; }
    };

    const lobby = E('div', 'jwpm-lobby-grid');
    lobby.append(createBox, joinBox);

    const incomingInvites = rows.filter(item => item && item.invited);
    publishInviteCount(incomingInvites.length);
    const publicRooms = rows.filter(item => item && !item.invited);
    let invitationPanel = null;
    if (incomingInvites.length) {
      invitationPanel = E('section', 'jwpm-invites-received');
      const invitationHeading = E('div', 'jwpm-section-head');
      invitationHeading.append(E('h3', '', 'CONVITES RECEBIDOS'),
        E('span', 'jwpm-invite-count', String(incomingInvites.length) + ' pendente(s)'));
      const invitationList = E('div', 'jwpm-room-list');
      for (const item of incomingInvites) {
        const row = E('article', 'jwpm-room-row jwpm-invite-room-row');
        const icon = E('span', 'jwpm-room-icon', '✉️');
        const copy = E('div', 'jwpm-room-copy');
        copy.append(E('strong', '', item.name),
          E('small', 'jc-note', (item.host_name || 'Anfitrião') + ' · convite de ' +
            (item.invited_by_name || 'um membro') + ' · ' + item.online + ' online'));
        const accept = B('ACEITAR CONVITE', async () => {
          if (busy) return;
          busy = true; accept.disabled = true;
          try {
            const out = await api('join', { room: item.id });
            enter(out.party);
            say('Convite aceito. Você entrou em ' + (item.name || 'sala') + '.');
          } catch (error) { say(error.message); }
          finally { busy = false; accept.disabled = false; }
        }, 'act primary');
        row.append(icon, copy, accept);
        invitationList.append(row);
      }
      invitationPanel.append(invitationHeading, invitationList);
    }

    const roomsHeading = E('div', 'jwpm-section-head');
    roomsHeading.append(E('h3', '', 'Salas públicas'), B('↻ Atualizar salas', loadList, 'act'));
    const list = E('div', 'jwpm-room-list');
    if (!publicRooms.length) list.append(E('p', 'jc-note jwpm-empty', 'Nenhuma sala pública aberta no momento.'));
    for (const item of publicRooms) {
      const row = E('article', 'jwpm-room-row');
      const icon = E('span', 'jwpm-room-icon', item.has_password ? '🔒' : '🎬');
      const copy = E('div', 'jwpm-room-copy');
      copy.append(E('strong', '', item.name),
        E('small', 'jc-note', (item.host_name || 'Anfitrião') + ' · ' + item.online + ' online'));
      row.append(icon, copy, B('Entrar', async () => {
        try {
          let password = '';
          if (item.has_password || item.requires_password) {
            password = window.prompt('Senha da sala:') || '';
            if (!password) return;
          }
          const out = await api('join', { room: item.id, password });
          enter(out.party);
        } catch (error) { say(error.message); }
      }, 'act primary'));
      list.append(row);
    }
    if (invitationPanel) content.append(lobby, invitationPanel, roomsHeading, list);
    else content.append(lobby, roomsHeading, list);
    say('Crie sua sala ou entre com o código recebido.');
  }
  async function loadList(){if(!valid()||room)return;try{const out=await api('list');if(valid()&&!room)renderList(out.rooms||[]);}catch(error){say(error.message);}if(valid()&&!room)listTimer=setTimeout(loadList,15000);}
  function enter(next) {
    stop(); room = next.room; party = next; follow = false; tab = 'chat'; activeItemKey = '';
    renderParty(next); refresh();
    if (options.prefillEvent) {
      const pending = options.prefillEvent; options.prefillEvent = null;
      Promise.resolve().then(() => addEvent(pending.row || pending, pending.source_url || pending._partySourceUrl || ''));
    }
  }
  async function showList({leave=true}={}){stop();const previous=room;if(leave&&previous){try{await api('leave',{room:previous});}catch(error){say(error.message);return;}}room='';party=null;follow=false;activeItemKey='';options.onClearPlayer?.();try{const out=await api('list');renderList(out.rooms||[]);}catch(error){renderList([]);say(error.message);}if(valid()&&!room)listTimer=setTimeout(loadList,15000);}
  async function dispose({leave=true}={}){if(!alive)return;alive=false;stop();if(leave&&room&&token===rt.jojoMemberSession?.token){try{await api('leave',{room});}catch(_){}}}
  if(options.invite)api('join',{room:options.invite}).then(out=>{if(valid())enter(out.party);}).catch(error=>{say(error.message);showList();});else loadList();
  return {dispose,getRoom:()=>room,getParty:()=>party,refresh,showList,openAddLink:openAddLinkDialog};
}