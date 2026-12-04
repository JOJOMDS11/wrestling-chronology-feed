// JOJO WATCH static player shell. The page is served at the edge; all video bytes
// are requested by the viewer's browser directly from the authorized provider.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const LIBRARY = 'https://jojomds11.github.io/wrestling-chronology-feed';
  const $ = id => document.getElementById(id);
  // workers.dev serves /e/<host-token>/<path-token>; its hostname is fixed
  // and must never be mistaken for the per-event host token.
  const routeParts = location.pathname.split('/').filter(Boolean);
  const workersRoute = routeParts.length === 3 && routeParts[0] === 'e';
  const hostToken = String(workersRoute ? routeParts[1] : (location.hostname.split('.')[0] || '')).toLowerCase();
  const pathToken = String(workersRoute ? routeParts[2] : (routeParts[0] || ''));
  const sessionKey = `jojo_watch_session:${hostToken}:${pathToken}`;
  let sessionToken = '', eventInfo = null, activeHls = null, activeDash = null, pollTimer = null, countdownTimer = null, chatTimer = null, roomTimer = null, activeRoomId = ''; 
  try { sessionToken = sessionStorage.getItem(sessionKey) || ''; } catch (_) {}

  function showGate(message) {
    stopPlayer();
    $('jwGate').hidden = false;
    $('jwApp').hidden = true;
    $('jwGateMessage').textContent = message || 'Abra o evento pela aba PPVs da JOJO Library.';
  }
  function showPlayerMessage(message) { $('jwPlayerMessage').textContent = message || ''; }
  function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
    if (options.body) headers['Content-Type'] = 'application/json';
    return fetch(`${API}${path}`, { ...options, headers, mode: 'cors', cache: 'no-store' }).then(async response => {
      const data = await response.json().catch(() => ({ success: false, message: 'Resposta inválida da JOJOVendas.' }));
      if (!response.ok || !data.success) {
        const error = new Error(data.message || `Erro HTTP ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }
      return data;
    });
  }
  function formatDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
  }
  function toBrasiliaInput(value) {
    if (!value) return '';
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
    const x=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`;
  }
  function fromBrasiliaInput(value) {
    if(!value)return null;const m=String(value).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
    if(!m)throw new Error('Horário de encerramento inválido.');return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`).toISOString();
  }
  function stopPlayer() {
    if (activeHls) { try { activeHls.destroy(); } catch (_) {} activeHls = null; }
    if (activeDash) { try { activeDash.reset(); } catch (_) {} activeDash = null; }
    const video = $('jwVideo');
    video.pause(); video.removeAttribute('src'); video.load(); video.hidden = true;
    $('jwPlayerTools').querySelectorAll('.jw-quality').forEach(el => el.remove());
    const frame = $('jwFrame'); frame.removeAttribute('src'); frame.hidden = true;
    $('jwPlaceholder').hidden = false;
  }
  function setState(label, kind) {
    const pill = $('jwState'); pill.textContent = label; pill.className = `jw-state${kind ? ` ${kind}` : ''}`;
  }
  function formatCountdown(value) {
    const ms = new Date(value).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return 'Liberando…';
    const sec = Math.floor(ms / 1000), days = Math.floor(sec / 86400), hours = Math.floor(sec % 86400 / 3600), mins = Math.floor(sec % 3600 / 60), secs = sec % 60;
    return `${days ? `${days}d ` : ''}${String(hours).padStart(2,'0')}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
  }
  function showWaiting(event) {
    stopPlayer();
    $('jwStatusTitle').textContent = 'Sua compra está confirmada';
    $('jwStatusText').textContent = 'A transmissão será liberada no horário programado.';
    const releaseAt = event.access_open_at || event.event_starts_at;
    $('jwCountdown').textContent = releaseAt ? formatCountdown(releaseAt) : '';
    setState('AGUARDANDO');
    clearInterval(countdownTimer);
    if (releaseAt) countdownTimer = setInterval(() => {
      $('jwCountdown').textContent = formatCountdown(releaseAt);
      if (new Date(releaseAt).getTime() <= Date.now()) { clearInterval(countdownTimer); loadEvent().catch(handleError); }
    }, 1000);
  }
  function showClosed() {
    stopPlayer(); clearInterval(countdownTimer);
    $('jwStatusTitle').textContent = 'Período de acesso encerrado';
    $('jwStatusText').textContent = 'A janela de reprodução deste evento terminou.';
    $('jwCountdown').textContent = '';
    setState('ENCERRADO', 'closed');
  }
  function loadScript(url, globalName, valid) {
    if (valid()) return Promise.resolve(window[globalName]);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script'); script.src = url; script.crossOrigin = 'anonymous';
      script.onload = () => valid() ? resolve(window[globalName]) : reject(new Error('Biblioteca do player indisponível.'));
      script.onerror = () => reject(new Error('Não foi possível carregar o módulo de reprodução.'));
      document.head.append(script);
    });
  }
  async function mountPlayer(player) {
    stopPlayer(); clearInterval(countdownTimer);
    $('jwPlaceholder').hidden = true;
    $('jwCountdown').textContent = '';
    const type = String(player.type || '').toLowerCase(), url = String(player.url || '');
    let parsed;
    try { parsed = new URL(url); } catch (_) { throw new Error('A fonte cadastrada possui uma URL inválida.'); }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.hash) throw new Error('A fonte não passou pela validação HTTPS.');
    if (type === 'iframe') {
      const frame = $('jwFrame'); frame.hidden = false; frame.title = eventInfo?.title || 'JOJO WATCH player';
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; frame.allowFullscreen = true;
      frame.referrerPolicy = ['player.vimeo.com','geo.dailymotion.com','rumble.com','www.rumble.com'].includes(parsed.hostname) ? 'strict-origin-when-cross-origin' : 'no-referrer';
      frame.src = url;
      showPlayerMessage('Player incorporado carregado.'); setState('PLAYER CARREGADO', 'live'); return;
    }
    if (!['mp4','hls','dash'].includes(type)) throw new Error('Tipo de player não suportado nesta tela.');
    const video = $('jwVideo'); video.hidden = false; video.controls = true; video.playsInline = true; video.preload = 'metadata';
    if (type !== 'mp4') video.crossOrigin = 'anonymous';
    video.onerror = () => showPlayerMessage('Falha na fonte. Confira CORS, disponibilidade e permissões no provedor.');
    video.onplaying = () => { showPlayerMessage('Reproduzindo diretamente da fonte autorizada.'); setState('REPRODUZINDO', 'live'); };
    if (type === 'mp4') { video.src = url; setState('MP4 PRONTO', 'live'); showPlayerMessage('Clique em Play para iniciar.'); return; }
    if (type === 'hls') {
      if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = url; setState('HLS PRONTO', 'live'); showPlayerMessage('HLS nativo pronto. Clique em Play.'); return; }
      const Hls = await loadScript('https://cdn.jsdelivr.net/npm/hls.js@1.6.13/dist/hls.min.js', 'Hls', () => !!window.Hls);
      if (!Hls.isSupported()) throw new Error('Este navegador não oferece suporte a HLS.');
      const hls = new Hls({ enableWorker: true }); activeHls = hls;
      hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) showPlayerMessage(`Falha HLS: ${data.details || 'erro de reprodução'}.`); });
      const quality = document.createElement('select');
      quality.className = 'jw-quality'; quality.setAttribute('aria-label', 'Qualidade do vídeo');
      quality.append(new Option('Qualidade automática', '-1')); quality.disabled = true;
      $('jwPlayerTools').append(quality);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        hls.levels.forEach((level, index) => quality.append(new Option(
          level.height ? `${level.height}p` : `${Math.round(level.bitrate / 1000)} kbps`, String(index)
        )));
        quality.disabled = false; setState('HLS PRONTO', 'live'); showPlayerMessage('Fonte HLS pronta. Clique em Play.');
      });
      quality.addEventListener('change', () => { hls.currentLevel = Number(quality.value); });
      hls.loadSource(url); hls.attachMedia(video); return;
    }
    const dashUrl = `${LIBRARY}/assets/vendor/dashjs-5.2.1/dash.mediaplayer.min.js`;
    const dashjs = await loadScript(dashUrl, 'dashjs', () => !!window.dashjs?.MediaPlayer);
    if (!window.MediaSource) throw new Error('DASH indisponível neste navegador.');
    const dash = dashjs.MediaPlayer().create(); activeDash = dash;
    dash.updateSettings({ streaming: { retryAttempts: { MPD: 1, MediaSegment: 1, InitializationSegment: 1 } } });
    dash.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => { setState('DASH PRONTO', 'live'); showPlayerMessage('Fonte DASH pronta. Clique em Play.'); });
    dash.on(dashjs.MediaPlayer.events.ERROR, () => showPlayerMessage('Falha na fonte DASH. Confira disponibilidade, CORS e autorização.'));
    dash.initialize(video, url, false);
  }
  async function paintEvent(data) {
    eventInfo = data.event;
    $('jwApp').hidden = false; $('jwGate').hidden = true;
    $('jwTitle').textContent = eventInfo.title || 'JOJO WATCH';
    $('jwDescription').textContent = eventInfo.description || '';
    $('jwMeta').textContent = eventInfo.event_starts_at ? `Evento: ${formatDate(eventInfo.event_starts_at)}` : '';
    const poster = $('jwPoster');
    if (eventInfo.poster_url) { poster.src = eventInfo.poster_url; poster.hidden = false; poster.onerror = () => { poster.hidden = true; }; }
    else { poster.removeAttribute('src'); poster.hidden = true; }
    $('jwAccount').textContent = data.is_admin ? 'Administrador JOJO' : 'Conta JOJO validada';
    $('jwAdminOpen').hidden = !data.is_admin;
    if (data.is_admin && data.admin_config) {
      const c=data.admin_config;$('jwAdminTitle').value=c.title||'';$('jwAdminDescription').value=c.description||'';$('jwAdminPoster').value=c.poster_url||'';$('jwAdminType').value=c.source_type||'iframe';$('jwAdminUrl').value=c.source_url||'';$('jwAdminAutoEnd').value=toBrasiliaInput(c.auto_end_at);$('jwAdminChat').checked=c.chat_enabled!==false;$('jwAdminEnabled').checked=c.watch_enabled===true;
    }
    if (eventInfo.access_state === 'closed') { showClosed(); }
    else if (eventInfo.access_state === 'waiting') showWaiting(eventInfo);
    else if (data.player) await mountPlayer(data.player);
    else { stopPlayer(); $('jwStatusTitle').textContent = 'Player em configuração'; $('jwStatusText').textContent = 'O administrador ainda não vinculou uma fonte autorizada.'; setState('EM CONFIGURAÇÃO'); }
    if(data.chat_enabled){$('jwChatColumn').hidden=false;loadChat();clearInterval(chatTimer);chatTimer=setInterval(loadChat,5000);}else{$('jwChatColumn').hidden=true;$('jwChatStatus').textContent='Chat desativado';}
    loadReactions();loadRooms();
  }
  async function loadChat() {
    try {
      const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/chat`);const box=$('jwChatMessages');box.replaceChildren();
      (d.messages||[]).forEach(item=>{const row=document.createElement('article');row.className='jw-chat-message';const name=document.createElement('strong');name.textContent=item.member_name||item.name||'Membro JOJO';const msg=document.createElement('p');msg.textContent=item.message||item.text||'';const time=document.createElement('time');const stamp=item.created_at||item.at;time.textContent=stamp?(typeof stamp==='number'?new Date(stamp*1000):new Date(stamp)).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}):'';const avatarUrl=item.avatar||(d.avatars||{})[item.avatarKey];if(avatarUrl){const avatar=document.createElement('img');avatar.alt='';avatar.loading='lazy';avatar.referrerPolicy='no-referrer';avatar.src=avatarUrl;avatar.className='jw-chat-avatar';row.append(avatar);}if(item.gif&&item.gif.url){const gif=document.createElement('img');gif.alt=item.gif.label||'GIF';gif.loading='lazy';gif.referrerPolicy='no-referrer';gif.src=item.gif.url;gif.className='jw-chat-gif';row.append(name,gif,time);}else row.append(name,msg,time);box.append(row);});
      if(!d.messages?.length){const empty=document.createElement('p');empty.textContent='Seja o primeiro a conversar.';box.append(empty);}box.scrollTop=box.scrollHeight;$('jwChatStatus').textContent='Conectado';
    }catch(e){$('jwChatStatus').textContent=e.message;}
  }
  async function loadReactions(){try{const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/reactions`);$('jwReactionGoodCount').textContent=d.counts?.good||0;$('jwReactionLagCount').textContent=d.counts?.lag||0;$('jwReactionGood').classList.toggle('is-selected',d.mine==='good');$('jwReactionLag').classList.toggle('is-selected',d.mine==='lag');$('jwReactionStatus').textContent=d.mine?'Seu voto foi registrado.':'Um voto por conta; você pode trocar.';}catch(e){$('jwReactionStatus').textContent=e.message;}}
  async function voteReaction(reaction){try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/reactions`,{method:'POST',body:JSON.stringify({reaction})});await loadReactions();}catch(e){$('jwReactionStatus').textContent=e.message;}}
  async function loadRooms(){try{const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/rooms`);const box=$('jwRoomList');box.replaceChildren();(d.rooms||[]).forEach(room=>{const b=document.createElement('button');b.type='button';b.textContent=`${room.room_name} · ${room.member_count}`;b.dataset.roomId=room.id;b.setAttribute('aria-pressed',String(activeRoomId===room.id));box.append(b);});if(!(d.rooms||[]).some(r=>r.id===activeRoomId)){activeRoomId='';$('jwRoomPanel').hidden=true;}}catch(e){$('jwRoomNotice').textContent=e.message;}}
  async function loadRoomMessages(){if(!activeRoomId)return;try{const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/rooms/${encodeURIComponent(activeRoomId)}/messages`);const box=$('jwRoomMessages');box.replaceChildren();(d.messages||[]).forEach(item=>{const row=document.createElement('article');row.className='jw-chat-message';const name=document.createElement('strong');name.textContent=item.member_name||'Membro JOJO';const msg=document.createElement('p');msg.textContent=item.message||'';row.append(name,msg);box.append(row);});box.scrollTop=box.scrollHeight;}catch(e){$('jwRoomNotice').textContent=e.message;}}
  $('jwChatForm').addEventListener('submit',async e=>{e.preventDefault();const message=$('jwChatInput').value.trim();if(!message)return;const b=e.submitter;b.disabled=true;try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/chat`,{method:'POST',body:JSON.stringify({message})});$('jwChatInput').value='';await loadChat();}catch(err){$('jwChatStatus').textContent=err.message;}finally{b.disabled=false;}});
  $('jwReactionGood').addEventListener('click',()=>voteReaction('good'));$('jwReactionLag').addEventListener('click',()=>voteReaction('lag'));
  $('jwRoomCreate').addEventListener('submit',async e=>{e.preventDefault();const name=$('jwRoomName').value.trim();if(!name)return;const b=e.submitter;b.disabled=true;try{const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/rooms`,{method:'POST',body:JSON.stringify({name})});activeRoomId=d.room.id;$('jwRoomName').value='';$('jwRoomNotice').textContent='Convite para seus amigos: '+d.invite_code;try{await navigator.clipboard.writeText(d.invite_code);$('jwRoomNotice').textContent='Código de convite copiado: '+d.invite_code;}catch(_){}$('jwRoomPanel').hidden=false;$('jwRoomTitle').textContent=d.room.room_name;await loadRooms();await loadRoomMessages();clearInterval(roomTimer);roomTimer=setInterval(loadRoomMessages,4000);}catch(err){$('jwRoomNotice').textContent=err.message;}finally{b.disabled=false;}});
  $('jwRoomJoin').addEventListener('submit',async e=>{e.preventDefault();const invite_code=$('jwRoomCode').value.trim();if(!invite_code)return;const b=e.submitter;b.disabled=true;try{const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/rooms/join`,{method:'POST',body:JSON.stringify({invite_code})});activeRoomId=d.room.id;$('jwRoomCode').value='';$('jwRoomPanel').hidden=false;$('jwRoomTitle').textContent=d.room.room_name;await loadRooms();await loadRoomMessages();clearInterval(roomTimer);roomTimer=setInterval(loadRoomMessages,4000);}catch(err){$('jwRoomNotice').textContent=err.message;}finally{b.disabled=false;}});
  $('jwRoomList').addEventListener('click',async e=>{const b=e.target.closest('[data-room-id]');if(!b)return;activeRoomId=b.dataset.roomId;$('jwRoomPanel').hidden=false;$('jwRoomTitle').textContent=b.textContent;await loadRooms();await loadRoomMessages();clearInterval(roomTimer);roomTimer=setInterval(loadRoomMessages,4000);});
  $('jwRoomChat').addEventListener('submit',async e=>{e.preventDefault();const message=$('jwRoomInput').value.trim();if(!message||!activeRoomId)return;const b=e.submitter;b.disabled=true;try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/rooms/${encodeURIComponent(activeRoomId)}/messages`,{method:'POST',body:JSON.stringify({message})});$('jwRoomInput').value='';await loadRoomMessages();}catch(err){$('jwRoomNotice').textContent=err.message;}finally{b.disabled=false;}});
  $('jwAdminOpen').addEventListener('click',()=>$('jwAdminDialog').showModal());$('jwAdminClose').addEventListener('click',()=>$('jwAdminDialog').close());
  $('jwAdminForm').addEventListener('submit',async e=>{e.preventDefault();$('jwAdminFeedback').textContent='Salvando player…';try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/admin`,{method:'POST',body:JSON.stringify({title:$('jwAdminTitle').value,description:$('jwAdminDescription').value,poster_url:$('jwAdminPoster').value,source_type:$('jwAdminType').value,source_url:$('jwAdminUrl').value,rights_confirmed:$('jwAdminRights').checked,chat_enabled:$('jwAdminChat').checked,watch_enabled:$('jwAdminEnabled').checked,auto_end_at:fromBrasiliaInput($('jwAdminAutoEnd').value)})});$('jwAdminFeedback').textContent='Configurações salvas.';$('jwAdminRights').checked=false;await loadEvent();}catch(err){$('jwAdminFeedback').textContent=err.message;}});
  $('jwAdminEnd').addEventListener('click',async()=>{if(!confirm('Encerrar o evento agora para todos os espectadores?'))return;try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/end`,{method:'POST',body:'{}'});$('jwAdminFeedback').textContent='Evento encerrado.';await loadEvent();}catch(err){$('jwAdminFeedback').textContent=err.message;}});
  async function loadEvent() {
    const data = await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}`);
    await paintEvent(data);
  }
  function handleError(error) {
    if ([401,403,410].includes(error?.status)) {
      try { sessionStorage.removeItem(sessionKey); } catch (_) {}
      sessionToken = ''; showGate(error.message || 'Sua sessão ou autorização expirou. Volte à JOJO Library.'); return;
    }
    showGate(error?.message || 'Não foi possível abrir esta transmissão.');
  }
  async function redeemTicket(ticket) {
    const response = await fetch(`${API}/api/ppv/watch/redeem`, {
      method: 'POST', mode: 'cors', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host_token: hostToken, path_token: pathToken, ticket })
    });
    const data = await response.json().catch(() => ({ success: false, message: 'Resposta inválida da JOJOVendas.' }));
    if (!response.ok || !data.success) { const error = new Error(data.message || 'Não foi possível abrir a sessão.'); error.status = response.status; throw error; }
    sessionToken = data.session_token;
    try { sessionStorage.setItem(sessionKey, sessionToken); } catch (_) {}
  }
  async function start() {
    if (!/^[a-f0-9]{16}$/.test(hostToken) || !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken)) return showGate('Endereço do evento inválido.');
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    const ticket = hash.get('ticket');
    if (ticket) {
      history.replaceState(null, '', location.pathname + location.search);
      try { await redeemTicket(ticket); } catch (error) { return handleError(error); }
    }
    if (!sessionToken) return showGate('Abra o evento pela aba PPVs da sua conta JOJO Library.');
    try {
      await loadEvent();
      const mode=new URLSearchParams(location.search).get('configure');
      if(isAdmin && mode==='edit') $('jwAdminDialog').showModal();
      if(isAdmin && mode==='start') {
        if($('jwAdminUrl').value.trim()) { await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/start`,{method:'POST',body:'{}'});history.replaceState(null,'',location.pathname);await loadEvent(); }
        else { $('jwAdminEnabled').checked=true; $('jwAdminDialog').showModal(); $('jwAdminFeedback').textContent='Adicione e salve a fonte autorizada para iniciar a transmissão.'; }
      }
    } catch (error) { if(error.status===409){$('jwAdminDialog').showModal();$('jwAdminFeedback').textContent=error.message;}else handleError(error); }
    clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (document.hidden || !sessionToken) return;
      try {
        const data = await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}`);
        if (data.event?.access_state === 'closed') showClosed();
        else if (!data.player && data.event?.access_state === 'waiting') showWaiting(data.event);
      } catch (error) {
        if ([401,403,410].includes(error?.status)) handleError(error);
        else showPlayerMessage('Não foi possível revalidar a sessão agora. A reprodução atual continua; tentando novamente.');
      }
    }, 90000);
  }
  $('jwRefresh').addEventListener('click', async () => { $('jwRefresh').disabled = true; try { await loadEvent(); if(eventInfo && new URLSearchParams(location.search).get('configure')==='start' && $('jwAdminOpen') && !$('jwAdminOpen').hidden){await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/start`,{method:'POST',body:'{}'});history.replaceState(null,'',location.pathname);await loadEvent();} } catch (error) { handleError(error); } finally { $('jwRefresh').disabled = false; } });
  $('jwLibraryLogin').addEventListener('click',()=>{
    if(!/^[a-f0-9]{16}$/.test(hostToken)||!/^[A-Za-z0-9_-]{20,64}$/.test(pathToken))return showGate('Endereço do evento inválido.');
    const payload=`${hostToken}.${pathToken}`;
    location.href=`https://wrestling-collection.pwlover.workers.dev/#jojo-watch-login=${encodeURIComponent(payload)}`;
  });
  $('jwLibraryReturn').addEventListener('click',async()=>{
    const button=$('jwLibraryReturn');button.disabled=true;
    try{
      if(!sessionToken)throw new Error('Entre primeiro no JOJO WATCH para voltar mantendo sua conta conectada.');
      const data=await api('/api/ppv/watch/return-ticket',{method:'POST',body:JSON.stringify({host_token:hostToken,path_token:pathToken})});
      if(!data.ticket)throw new Error('Não foi possível preparar o retorno seguro à JOJO Library.');
      location.href=`https://wrestling-collection.pwlover.workers.dev/#jojo-watch-return=${encodeURIComponent(data.ticket)}`;
    }catch(error){showPlayerMessage(error.message||'Não foi possível voltar à Library.');button.disabled=false;}
  });
  $('jwStop').addEventListener('click', () => { stopPlayer(); showPlayerMessage('Reprodução parada neste dispositivo.'); setState('PARADO'); });
  window.addEventListener('pagehide', () => { clearInterval(pollTimer); clearInterval(countdownTimer); clearInterval(chatTimer); clearInterval(roomTimer); stopPlayer(); });
  start();
})();
