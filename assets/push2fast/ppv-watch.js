// JOJO WATCH static player shell. The page is served at the edge; all video bytes
// are requested by the viewer's browser directly from the authorized provider.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const LIBRARY = 'https://jojomds11.github.io/wrestling-chronology-feed';
  const $ = id => document.getElementById(id);
  const routeParts = location.pathname.split('/').filter(Boolean);
  const freeWorkersRoute = routeParts.length === 3 && routeParts[0] === 'e';
  const hostToken = String(freeWorkersRoute ? routeParts[1] : (location.hostname.split('.')[0] || '')).toLowerCase();
  const pathToken = String(freeWorkersRoute ? routeParts[2] : (routeParts[0] || ''));
  const sessionKey = `jojo_watch_session:${hostToken}:${pathToken}`;
  let sessionToken = '', eventInfo = null, activeHls = null, activeDash = null, pollTimer = null, countdownTimer = null;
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
    if (eventInfo.access_state === 'closed') return showClosed();
    if (eventInfo.access_state === 'waiting') return showWaiting(eventInfo);
    if (data.player) return mountPlayer(data.player);
    stopPlayer(); $('jwStatusTitle').textContent = 'Player em configuração';
    $('jwStatusText').textContent = 'O administrador ainda não vinculou uma fonte autorizada.';
    setState('EM CONFIGURAÇÃO');
  }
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
    try { await loadEvent(); } catch (error) { handleError(error); }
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
  $('jwRefresh').addEventListener('click', async () => { $('jwRefresh').disabled = true; try { await loadEvent(); } catch (error) { handleError(error); } finally { $('jwRefresh').disabled = false; } });
  $('jwStop').addEventListener('click', () => { stopPlayer(); showPlayerMessage('Reprodução parada neste dispositivo.'); setState('PARADO'); });
  window.addEventListener('pagehide', () => { clearInterval(pollTimer); clearInterval(countdownTimer); stopPlayer(); });
  start();
})();
