import { mountWatchParty } from './watchparty-ui.js?v=20261206subscriptioneventflow2';

// JOJO WATCH static player shell. The page is served at the edge; all video bytes
// are requested by the viewer's browser directly from the authorized provider.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const LIBRARY = 'https://wrestling-collection.pwlover.workers.dev';
  const $ = id => document.getElementById(id);
  // workers.dev serves /e/<host-token>/<path-token>; its hostname is fixed
  // and must never be mistaken for the per-event host token.
  const routeParts = location.pathname.split('/').filter(Boolean);
  const workersRoute = routeParts.length === 3 && routeParts[0] === 'e';
  const hostToken = String(workersRoute ? routeParts[1] : (location.hostname.split('.')[0] || '')).toLowerCase();
  const pathToken = String(workersRoute ? routeParts[2] : (routeParts[0] || ''));
  const sessionKey = `jojo_watch_session:${hostToken}:${pathToken}`;
  let sessionToken = '', eventInfo = null, memberId = '', isAdmin = false, activeHls = null, activeDash = null, pollTimer = null, countdownTimer = null, chatTimer = null, fallbackWatchTimer = null, sessionHeartbeatTimer = null, activePlayers = [], activePlayerId = '', mountedPlayerKey = '', playerLoadEpoch = 0, autoFallbackEnabled = true, fallbackPending = false, chatHidden = false, theaterEnabled = false, partyMount = null, partyBasePlayer = null, partyBaseFallback = true, partyActive = false, partyCatalogRows = [], partyInvitePollTimer = null, partyInvitePollBusy = false;
  const fallbackTried = new Set();
  const playerKey = p => p ? `${String(p.id||'')}|${String(p.type||'')}|${String(p.url||'')}` : '';
  const deviceStorageKey = 'jojo_watch_device_v1';
  function getDeviceId() {
    try {
      let id=localStorage.getItem(deviceStorageKey);
      if (!/^[a-f0-9]{64}$/i.test(id||'')) {
        const bytes=new Uint8Array(32); crypto.getRandomValues(bytes);
        id=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
        localStorage.setItem(deviceStorageKey,id);
      }
      return id;
    } catch (_) { return ''; }
  }
  const deviceId=getDeviceId();
  try { sessionToken = sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey) || ''; } catch (_) {}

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
    if (deviceId) headers['X-JOJO-Device-ID'] = deviceId;
    if (options.body) headers['Content-Type'] = 'application/json';
    return fetch(`${API}${path}`, { ...options, headers, mode: 'cors', cache: 'no-store' }).then(async response => {
      const data = await response.json().catch(() => ({ success: false, message: 'Resposta inválida da JOJOVendas.' }));
      if (!response.ok || !data.success) {
        const error = new Error(data.message || `Erro HTTP ${response.status}`);
        error.status = response.status;
        error.data = data;
        if (data.code === 'DEVICE_BINDING') handleError(error);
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
    clearInterval(fallbackWatchTimer); fallbackWatchTimer = null;
    mountedPlayerKey = '';
    const stage = $('jwStage'); if (stage) stage.classList.remove('jlPlaying');
    if (activeHls) { try { activeHls.destroy(); } catch (_) {} activeHls = null; }
    if (activeDash) { try { activeDash.reset(); } catch (_) {} activeDash = null; }
    const video = $('jwVideo');
    video.pause(); video.removeAttribute('src'); video.load(); video.hidden = true;
    $('jwPlayerTools').querySelectorAll('.jw-quality').forEach(el => el.remove());
    const frame = $('jwFrame'); frame.removeAttribute('src'); frame.hidden = true;
    $('jwPlaceholder').hidden = false;
    updatePlaybackMetrics();
  }
  function setState(label, kind) {
    const pill = $('jwState'); if(pill){pill.textContent = label; pill.className = 'jw-state'+(kind ? ' '+kind : '');}
    const pc = $('jwStatePC'); if(pc){pc.textContent=label;pc.className='jw-state'+(kind ? ' '+kind : '');}
    const side = $('jwSidebarEventStatus'); if (side) side.textContent = label;
    updatePlaybackMetrics();
  }
  function clockLabel(value) {
    if(!Number.isFinite(value)||value<0)return '--:--';
    const seconds=Math.floor(value),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),rest=seconds%60;
    return hours ? String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+':'+String(rest).padStart(2,'0') : String(minutes).padStart(2,'0')+':'+String(rest).padStart(2,'0');
  }
  function updatePlaybackMetrics() {
    const time=$('jwPlaybackTime'),state=$('jwPlaybackState'),kind=$('jwPlaybackKind'),progress=$('jwPlaybackProgress'),video=$('jwVideo'),frame=$('jwFrame');
    if(!time||!state||!kind||!progress||!video||!frame)return;
    const player=activePlayers.find(item=>item.id===activePlayerId)||activePlayers.find(item=>item.primary)||null;
    kind.textContent=player ? String(player.label||player.type||'FONTE').toUpperCase() : 'FONTE AGUARDANDO';
    if(!video.hidden){
      const duration=Number(video.duration),current=Number(video.currentTime),ready=Number(video.readyState)||0;
      time.textContent=clockLabel(current)+(Number.isFinite(duration)&&duration>0?' / '+clockLabel(duration):'');
      state.textContent=video.ended?'ENCERRADO':video.paused?(ready<2?'CARREGANDO':'PAUSADO'):'REPRODUZINDO';
      progress.hidden=!(Number.isFinite(duration)&&duration>0);
      progress.value=Number.isFinite(duration)&&duration>0&&Number.isFinite(current)?Math.min(1,Math.max(0,current/duration)):0;
    }else if(!frame.hidden){
      time.textContent='TEMPO INDISPONÍVEL';state.textContent='PLAYER INCORPORADO';progress.hidden=true;progress.value=0;
    }else{
      time.textContent='--:--';state.textContent=$('jwStatePC')?.textContent||'PLAYER AGUARDANDO';progress.hidden=true;progress.value=0;
    }
  }
  ['timeupdate','durationchange','loadedmetadata','playing','pause','waiting','ended','emptied'].forEach(name=>$('jwVideo')?.addEventListener(name,updatePlaybackMetrics));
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
  function tryAutoFallback(failedPlayer, reason, loadId) {
    if (!autoFallbackEnabled || fallbackPending || loadId !== playerLoadEpoch) return false;
    const next = activePlayers.find(player => player.id !== failedPlayer.id && !fallbackTried.has(player.id));
    if (!next) {
      showPlayerMessage('A fonte ' + (failedPlayer.label || 'selecionada') + ' falhou (' + reason + '). Não há outra alternativa disponível; escolha outro servidor.');
      setState('FALHA NA FONTE', 'closed');
      return false;
    }
    fallbackPending = true;
    showPlayerMessage('Falha em ' + failedPlayer.label + ' (' + reason + '). Tentando automaticamente ' + next.label + '…');
    setState('ALTERNANDO FONTE');
    activePlayerId = next.id;
    drawPlayerChoices();
    window.setTimeout(() => {
      if (loadId !== playerLoadEpoch) return;
      mountPlayer(next, { fallback: true }).catch(error => {
        if (loadId === playerLoadEpoch) {
          if (!tryAutoFallback(next, error.message, loadId)) {
            showPlayerMessage(error.message || 'A fonte alternativa também falhou.');
            setState('FALHA NA FONTE', 'closed');
          }
        }
      });
    }, 900);
    return true;
  }
  async function mountPlayer(player, options = {}) {
    const loadId = ++playerLoadEpoch;
    fallbackPending = false;
    if (!options.fallback) fallbackTried.clear();
    fallbackTried.add(player.id);
    stopPlayer(); clearInterval(countdownTimer);
    $('jwPlaceholder').hidden = true;
    $('jwCountdown').textContent = '';
    const type = String(player.type || '').toLowerCase(), url = String(player.url || '');
    let parsed;
    try { parsed = new URL(url); } catch (_) { throw new Error('A fonte cadastrada possui uma URL inválida.'); }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.hash) throw new Error('A fonte não passou pela validação HTTPS.');
    const sourceLabel=$('jwSourceLabel');if(sourceLabel)sourceLabel.textContent=String(player.label||type).toUpperCase();
    const playbackKind=$('jwPlaybackKind');if(playbackKind)playbackKind.textContent=String(type).toUpperCase();
    updatePlaybackMetrics();
    if (type === 'iframe' || type === 'youtube') {
      const frame = $('jwFrame'); frame.hidden = false; frame.title = eventInfo?.title || 'JOJO WATCH player';
      if (type === 'youtube') frame.removeAttribute('sandbox');
      else frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.src = type === 'youtube' ? youtubeEmbedUrl(url) : url;
      mountedPlayerKey = playerKey(player); $('jwStage').classList.add('jlPlaying');
      showPlayerMessage('Player incorporado carregado. A maioria dos iframes não permite detectar falhas internas automaticamente; use os servidores alternativos se necessário.');
      setState('PLAYER CARREGADO', 'live'); return;
    }
    if (!['mp4','hls','dash'].includes(type)) throw new Error('Tipo de player não suportado nesta tela.');
    const video = $('jwVideo'); video.hidden = false; video.controls = true; video.playsInline = true; video.preload = 'metadata';
    if (type !== 'mp4') video.crossOrigin = 'anonymous';
    const fail = reason => {
      if (loadId !== playerLoadEpoch) return;
      if (!tryAutoFallback(player, reason, loadId)) showPlayerMessage('Falha na fonte: ' + reason + '. Confira CORS, disponibilidade e permissões.');
    };
    video.onerror = () => fail('erro de reprodução');
    video.onplaying = () => {
      if (loadId !== playerLoadEpoch) return;
      showPlayerMessage('Reproduzindo diretamente da fonte autorizada.');
      setState('REPRODUZINDO', 'live');
      clearInterval(fallbackWatchTimer);
      let lastTime = video.currentTime, lastAdvanceAt = Date.now();
      fallbackWatchTimer = setInterval(() => {
        if (loadId !== playerLoadEpoch) { clearInterval(fallbackWatchTimer); fallbackWatchTimer = null; return; }
        if (video.paused || video.seeking || video.ended) { lastTime = video.currentTime; lastAdvanceAt = Date.now(); return; }
        if (video.currentTime > lastTime + 0.08) { lastTime = video.currentTime; lastAdvanceAt = Date.now(); }
        else if (Date.now() - lastAdvanceAt > 25000) {
          clearInterval(fallbackWatchTimer); fallbackWatchTimer = null;
          fail('vídeo sem avanço por 25 segundos');
        }
      }, 5000);
    };
    if (type === 'mp4') {
      video.src = url; mountedPlayerKey = playerKey(player); $('jwStage').classList.add('jlPlaying');
      setState('MP4 PRONTO', 'live'); showPlayerMessage('Clique em Play para iniciar.'); return;
    }
    if (type === 'hls') {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url; mountedPlayerKey = playerKey(player); $('jwStage').classList.add('jlPlaying');
        setState('HLS PRONTO', 'live'); showPlayerMessage('HLS nativo pronto. Clique em Play.'); return;
      }
      const Hls = await loadScript('https://cdn.jsdelivr.net/npm/hls.js@1.6.13/dist/hls.min.js', 'Hls', () => !!window.Hls);
      if (loadId !== playerLoadEpoch) return;
      if (!Hls.isSupported()) throw new Error('Este navegador não oferece suporte a HLS.');
      const hls = new Hls({ enableWorker: true }); activeHls = hls;
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (loadId !== playerLoadEpoch || !data.fatal) return;
        fail('falha HLS: ' + String(data.details || 'erro de reprodução'));
      });
      const quality = document.createElement('select');
      quality.className = 'jw-quality'; quality.setAttribute('aria-label', 'Qualidade do vídeo');
      quality.append(new Option('Qualidade automática', '-1')); quality.disabled = true;
      $('jwPlayerTools').append(quality);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (loadId !== playerLoadEpoch) return;
        hls.levels.forEach((level, index) => quality.append(new Option(
          level.height ? String(level.height) + 'p' : String(Math.round(level.bitrate / 1000)) + ' kbps', String(index)
        )));
        quality.disabled = false; setState('HLS PRONTO', 'live'); showPlayerMessage('Fonte HLS pronta. Clique em Play.');
      });
      quality.addEventListener('change', () => { hls.currentLevel = Number(quality.value); });
      hls.loadSource(url); hls.attachMedia(video);
      mountedPlayerKey = playerKey(player); $('jwStage').classList.add('jlPlaying'); return;
    }
    const dashUrl = LIBRARY + '/assets/vendor/dashjs-5.2.1/dash.mediaplayer.min.js';
    const dashjs = await loadScript(dashUrl, 'dashjs', () => !!window.dashjs?.MediaPlayer);
    if (loadId !== playerLoadEpoch) return;
    if (!window.MediaSource) throw new Error('DASH indisponível neste navegador.');
    const dash = dashjs.MediaPlayer().create(); activeDash = dash;
    dash.updateSettings({ streaming: { retryAttempts: { MPD: 1, MediaSegment: 1, InitializationSegment: 1 } } });
    dash.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
      if (loadId !== playerLoadEpoch) return;
      setState('DASH PRONTO', 'live'); showPlayerMessage('Fonte DASH pronta. Clique em Play.');
    });
    dash.on(dashjs.MediaPlayer.events.ERROR, () => {
      if (loadId === playerLoadEpoch) fail('falha DASH');
    });
    dash.initialize(video, url, false); mountedPlayerKey = playerKey(player); $('jwStage').classList.add('jlPlaying');
  }
  function detectPlayerType(rawType, rawUrl) {
    const type=String(rawType||'auto').toLowerCase(), url=String(rawUrl||'').trim();
    if(type!=='auto') return type;
    try {
      const u=new URL(url), host=u.hostname.toLowerCase(), path=u.pathname.toLowerCase();
      if(['youtu.be','youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host)) return 'youtube';
      if(/\.m3u8$/i.test(path)) return 'hls';
      if(/\.(mp4|m4v|webm|mov|ogv)$/i.test(path)) return 'mp4';
      if(/\.mpd$/i.test(path)) return 'dash';
      return 'iframe';
    } catch (_) { return 'iframe'; }
  }
  function youtubeEmbedUrl(raw) {
    const u=new URL(raw); let id='';
    const host=u.hostname.toLowerCase();
    if(host==='youtu.be') id=u.pathname.split('/').filter(Boolean)[0]||'';
    else if(u.pathname==='/watch') id=u.searchParams.get('v')||'';
    else id=(u.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/)||[])[1]||'';
    if(!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error('URL do YouTube inválida. Cole o link de um vídeo, Short ou transmissão.');
    const params=new URLSearchParams({enablejsapi:'1',playsinline:'1',origin:location.origin});
    const start=u.searchParams.get('start')||u.searchParams.get('t')||'';
    if(/^\d+$/.test(start)) params.set('start',start);
    else if(start){const parts=start.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);if(parts)params.set('start',String((Number(parts[1])||0)*3600+(Number(parts[2])||0)*60+(Number(parts[3])||0)));}
    return 'https://www.youtube-nocookie.com/embed/'+id+'?'+params.toString();
  }
  function normalizePartySource(raw) {
    const u=new URL(raw), host=u.hostname.toLowerCase(), path=u.pathname;
    const ytHosts=['youtu.be','youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'];
    if(ytHosts.includes(host)) return {type:'youtube',url:u.href};
    let match;
    if((host==='dai.ly'||host==='www.dailymotion.com'||host==='dailymotion.com') &&
       (match=(host.endsWith('dailymotion.com')?path.match(/^\/(?:video|embed\/video)\/([A-Za-z0-9]+)(?:_|\/|$)/):path.match(/^\/([A-Za-z0-9]+)\/?$/)))) {
      return {type:'iframe',url:'https://www.dailymotion.com/embed/video/'+match[1]};
    }
    if((host==='ok.ru'||host==='www.ok.ru') && (match=path.match(/^\/video(?:embed)?\/(\d{6,20})\/?$/))) {
      return {type:'iframe',url:'https://ok.ru/videoembed/'+match[1]};
    }
    if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host) && (match=path.match(/\/(?:video\/)?(\d{6,14})(?:\/|$)/))) {
      const embed=new URL('https://player.vimeo.com/video/'+match[1]);
      const unlisted=path.match(/^\/(\d{6,14})\/([A-Za-z0-9]+)\/?$/);
      if(unlisted)embed.searchParams.set('h',unlisted[2]);
      return {type:'iframe',url:embed.href};
    }
    if(['archive.org','www.archive.org'].includes(host) && (match=path.match(/^\/(?:details|embed)\/([A-Za-z0-9_.-]+)\/?$/))) {
      return {type:'iframe',url:'https://archive.org/embed/'+encodeURIComponent(match[1])};
    }
    return {type:detectPlayerType('auto',u.href),url:u.href};
  }
  function normalizePlayers(rows, fallback) {
    const list = Array.isArray(rows) ? rows : [];
    const clean = list.map((p, i) => ({
      id: String(p.id || ('player-' + (i+1))),
      label: String(p.label || p.name || ('Servidor ' + (i+1))).slice(0, 80),
      type: detectPlayerType(p.type || p.player || 'auto', p.url),
      url: String(p.url || '').trim(),
      primary: p.primary === true,
      auto_fallback: p.auto_fallback !== false
    })).filter(p => ['iframe','youtube','hls','mp4','dash'].includes(p.type) && /^https:\/\//i.test(p.url));
    if (clean.length) {
      let primary = clean.find(p => p.primary);
      if (!primary && fallback && fallback.url) {
        primary = clean.find(p => p.url === fallback.url && p.type === String(fallback.type || 'iframe').toLowerCase());
        if (primary) primary.primary = true;
        else {
          primary = { id:'legacy-primary', label:'Fonte principal', type:detectPlayerType(fallback.type || 'auto', fallback.url), url:fallback.url, primary:true, auto_fallback:true };
          clean.unshift(primary);
        }
      }
      if (!primary) clean[0].primary = true;
      clean.sort((a,b) => Number(b.primary) - Number(a.primary));
    } else if (fallback && fallback.url) {
      clean.push({ id:'default', label:'Servidor principal', type:detectPlayerType(fallback.type || 'auto', fallback.url), url:fallback.url, primary:true, auto_fallback:true });
    }
    return clean;
  }
  function drawPlayerChoices() {
    const box = $('jwPlayerChoices'); if (!box) return;
    box.replaceChildren();
    box.hidden = activePlayers.length < 2;
    activePlayers.forEach(player => {
      const button = document.createElement('button'); button.type='button';
      button.className='jw-player-choice' + (player.id === activePlayerId ? ' is-active' : '');
      button.textContent=(player.primary ? '★ Principal · ' : 'Alternativa · ') + player.label;
      button.setAttribute('aria-pressed',String(player.id===activePlayerId));
      button.addEventListener('click', async () => {
        if (player.id === activePlayerId) return;
        activePlayerId=player.id; drawPlayerChoices();
        try { await mountPlayer(player); }
        catch (error) { if(!tryAutoFallback(player,error.message,playerLoadEpoch)){showPlayerMessage(error.message);setState('FALHA NA FONTE','closed');} }
      });
      box.append(button);
    });
  }
  function makeAdminSourceRow(source = {}, index = 0) {
    const row=document.createElement('div');row.className='jw-admin-source-row';
    const label=document.createElement('input');label.type='text';label.maxLength=80;label.placeholder='Nome da fonte alternativa';label.value=source.label||('Alternativa ' + (index+1));label.dataset.sourceField='label';label.setAttribute('aria-label','Nome da fonte alternativa');
    const type=document.createElement('select');type.dataset.sourceField='type';type.setAttribute('aria-label','Tipo da fonte alternativa');
    for(const [value,text] of [['auto','Detecção automática'],['youtube','YouTube'],['iframe','Iframe'],['hls','HLS'],['mp4','MP4'],['dash','DASH']])type.add(new Option(text,value));
    type.value=source.type||'auto';
    const url=document.createElement('input');url.type='url';url.maxLength=1500;url.placeholder='https://…';url.value=source.url||'';url.dataset.sourceField='url';url.setAttribute('aria-label','URL HTTPS da fonte alternativa');
    const remove=document.createElement('button');remove.type='button';remove.className='jw-admin-remove-source';remove.textContent='Remover';remove.addEventListener('click',()=>row.remove());
    row.append(label,type,url,remove);return row;
  }
  function drawAdminSources(rows = []) {
    const box=$('jwAdminPlayers');if(!box)return;box.replaceChildren();
    rows.filter(p=>!p.primary).forEach((p,i)=>box.append(makeAdminSourceRow(p,i)));
  }
  function collectAdminPlayers() {
    const mainUrl=$('jwAdminUrl').value.trim();
    const alternatives=[...$('jwAdminPlayers').querySelectorAll('.jw-admin-source-row')].map(row=>({
      label:row.querySelector('[data-source-field="label"]').value.trim(),
      type:row.querySelector('[data-source-field="type"]').value,
      url:row.querySelector('[data-source-field="url"]').value.trim(),
      primary:false
    })).filter(p=>p.url);
    if(alternatives.length&&!mainUrl)throw new Error('Preencha a Fonte autorizada HTTPS principal antes de adicionar alternativas.');
    const autoFallback=$('jwAdminAutoFallback')?.checked!==false;
    const players=[];
    if(mainUrl)players.push({id:'player-1',label:$('jwAdminPrimaryLabel').value.trim()||'Principal',type:$('jwAdminType').value||'auto',url:mainUrl,primary:true,auto_fallback:autoFallback});
    alternatives.forEach((p,i)=>players.push({...p,id:'player-'+(i+2),auto_fallback:autoFallback}));
    if(players.length>24)throw new Error('O limite é de 24 fontes por evento.');
    return players;
  }
  function setChatVisibility(hidden) {
    chatHidden=!!hidden;
    const column=$('jwChatColumn'),button=$('jwChatToggle');
    column.hidden=chatHidden;
    $('jwLiveGrid').classList.toggle('jw-chat-hidden',chatHidden);
    button.textContent=chatHidden?'Mostrar chat':'Esconder chat';
    button.setAttribute('aria-expanded',String(!chatHidden));
    if(!chatHidden&&eventInfo?.access_state!=='closed')loadChat();
  }
  function setTheaterMode(enabled) {
    theaterEnabled=!!enabled;
    document.body.classList.toggle('jw-theater',theaterEnabled);
    const button=$('jwTheater');
    button.textContent=theaterEnabled?'Sair do modo teatro':'Modo teatro';
    button.setAttribute('aria-pressed',String(theaterEnabled));
  }
  function setSidebarTab(tab) {
    const names=['chat','activeRoom','rooms','status'];
    for(const name of names){
      const button=$('jwTab'+name[0].toUpperCase()+name.slice(1));
      const panel=$('jw'+name[0].toUpperCase()+name.slice(1)+'Panel');
      if(button){button.classList.toggle('is-active',name===tab);button.setAttribute('aria-pressed',String(name===tab));}
      if(panel)panel.hidden=name!==tab;
    }
    if(tab==='chat'&&!document.hidden)loadChat();
    if(tab==='rooms'){
      if(partyMount?.getRoom?.())partyMount.showList().catch(error=>{const root=$('jwPartyMount');if(root)root.textContent=error.message;});
      else mountPpvWatchParty(memberId).catch(error=>{const root=$('jwPartyMount');if(root)root.textContent=error.message;});
    }
  }
  async function loadPpvPartyCatalog(){
    if(partyCatalogRows.length)return partyCatalogRows;
    const response=await fetch('https://jojomds11.github.io/wrestling-chronology-feed/updates.json',{cache:'no-store',credentials:'omit'});
    if(!response.ok)throw new Error('Não foi possível carregar a Biblioteca para pesquisar shows.');
    const data=await response.json();
    partyCatalogRows=Array.isArray(data.events)?data.events.filter(row=>row&&row.id&&row.title&&row.date):[];
    return partyCatalogRows;
  }
  async function clearPartyPlayback(){
    if(!partyActive)return;
    partyActive=false;
    autoFallbackEnabled=partyBaseFallback;
    const previous=partyBasePlayer;
    partyBasePlayer=null;
    $('jwPartySourceLink')?.classList.remove('is-active');
    if(previous){activePlayerId=previous.id;drawPlayerChoices();await mountPlayer(previous);}
    else{stopPlayer();setState('PLAYER PRONTO');}
  }
  async function playPpvPartyItem(item){
    const raw=String(item?.source_url||'').trim();
    if(!raw)throw new Error('O item da fila não tem uma fonte HTTPS cadastrada.');
    let parsed;try{parsed=new URL(raw);}catch(_){throw new Error('Link externo inválido.');}
    if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.hash)throw new Error('A fonte precisa ser HTTPS pública e sem credenciais.');
    if(!partyActive){partyBasePlayer=activePlayers.find(p=>p.id===activePlayerId)||activePlayers.find(p=>p.primary)||activePlayers[0]||null;partyBaseFallback=autoFallbackEnabled;}
    partyActive=true;autoFallbackEnabled=false;
    $('jwPlayerChoices').hidden=true;
    const link=$('jwPartySourceLink');if(link){link.href=parsed.href;link.classList.add('is-active');}
    const normalized=normalizePartySource(parsed.href);
    await mountPlayer({id:'jw-party-'+String(item.id),label:String(item.title||'Watch Party'),type:normalized.type,url:normalized.url,primary:true});
    showPlayerMessage('Watch Party: '+String(item.title||'item da fila')+'. Se o fornecedor bloquear a incorporação, use “Abrir fonte da sala”.');
  }
  function setPpvPartyInviteCount(count) {
    const tab = $('jwTabRooms');
    if (!tab) return;
    const pending = Math.max(0, Number(count) || 0);
    tab.textContent = pending ? 'SALAS (' + pending + ')' : 'SALAS';
    tab.classList.toggle('jwpm-has-pending-invites', pending > 0);
    tab.setAttribute('aria-label', pending ? 'Salas, ' + pending + ' convite(s) pendente(s)' : 'Salas');
    tab.title = pending ? pending + ' convite(s) pendente(s) · abrir SALAS' : 'Abrir salas e convites';
  }

  async function refreshPpvPartyInvites() {
    const token = sessionToken;
    if (!token || !hostToken || !pathToken || partyInvitePollBusy) return;
    partyInvitePollBusy = true;
    try {
      const data = await api('/api/ppv/watch/' + encodeURIComponent(hostToken) + '/' +
        encodeURIComponent(pathToken) + '/community', {
          method: 'POST',
          body: JSON.stringify({ action: 'jojo_watchparty_list', payload: {} })
        });
      if (token !== sessionToken) return;
      const rooms = Array.isArray(data?.result?.rooms) ? data.result.rooms : [];
      setPpvPartyInviteCount(rooms.filter(item => item && item.invited).length);
    } catch (_) {
      // Invitation polling must not interrupt playback or spam the player status.
    } finally {
      partyInvitePollBusy = false;
    }
  }

  async function mountPpvWatchParty(currentMemberId){
    if(partyMount)return partyMount;
    if(!sessionToken)throw new Error('Sua sessão JOJO WATCH expirou. Entre novamente.');
    const root=$('jwPartyMount');if(!root)throw new Error('Área SALAS não encontrada nesta página.');
    const rows=await loadPpvPartyCatalog().catch(error=>{root.textContent=error.message;return [];});
    memberId=String(currentMemberId||memberId||'');
    const runtime={
      el(tag,cls='',value){const node=document.createElement(tag);if(cls)node.className=cls;if(value!==undefined&&value!==null)node.textContent=String(value);return node;},
      jcButton(label,fn,cls='act'){const button=document.createElement('button');button.type='button';button.className=cls;button.textContent=label;button.addEventListener('click',fn);return button;},
      jcCall(action,payload={}){return api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/community`,{method:'POST',body:JSON.stringify({action,payload})}).then(data=>{const result=data.result||{};if(result.success===false)throw new Error(result.message||'A Oracle recusou a ação da Watch Party.');return result;});},
      jojoMemberSession:{token:sessionToken},
      jojoMember:{id:/^\\d+$/.test(memberId)?Number(memberId):memberId},
      jojoIsAdmin:()=>isAdmin,
      state:{rows,updates:rows},
      stAllRows:rows,
      codes:[],
      names:{wwe:'WWE',aew:'AEW',nxt:'NXT',tna:'TNA',roh:'ROH',njpw:'NJPW',wcw:'WCW',ecw:'ECW',lucha:'Lucha Underground'},
      watchId:row=>String(row.id||''),
      sourceUrl:source=>String(source?.url||source?.source_url||''),
      eventImage:row=>[row.thumbnail||row.poster_url||row.cover_url].filter(Boolean)
    };
    partyMount=mountWatchParty(runtime,root,{
      chatOnly:true,
      onRoomState:({active,room,party})=>{
        const activeRoot=$('jwPartyActiveMount'),roomsPanel=$('jwRoomsPanel'),empty=$('jwActiveRoomEmpty'),summary=$('jwActiveRoomSummary'),roomTitle=$('jwActiveRoomTitle'),roomCode=$('jwActiveRoomCode'),roomMeta=$('jwActiveRoomMeta');
        if(active){
          if(activeRoot&&root.parentElement!==activeRoot)activeRoot.append(root);
          if(empty)empty.hidden=true;
          if(summary)summary.hidden=false;
          if(roomTitle)roomTitle.textContent=party?.name||'Sala ativa';
          if(roomCode)roomCode.textContent=String(room||'').toUpperCase();
          if(roomMeta)roomMeta.textContent=(party?.host_name||'Anfitrião')+' · '+(party?.members?.length||0)+' online';
          if(!document.body.classList.contains('jw-tv-runtime'))setSidebarTab('activeRoom');
        }else{
          if(roomsPanel&&root.parentElement!==roomsPanel)roomsPanel.append(root);
          if(empty)empty.hidden=false;
          if(summary)summary.hidden=true;
          if($('jwActiveRoomPanel')&&!$('jwActiveRoomPanel').hidden)setSidebarTab('rooms');
        }
      },
      onInviteCount:setPpvPartyInviteCount,
      onPlayItem:playPpvPartyItem,
      onClearPlayer:clearPartyPlayback,
      canSync:()=>!$('jwVideo').hidden&&$('jwVideo').readyState>=1&&Number.isFinite($('jwVideo').currentTime),
      getPlaybackSample:async()=>{const video=$('jwVideo');if(video.hidden||video.readyState<2||video.seeking||!Number.isFinite(video.currentTime))return null;return {position:video.currentTime,playing:!video.paused&&!video.ended};},
      getSyncPoint:async()=>{const video=$('jwVideo');if(video.hidden||video.readyState<1||!Number.isFinite(video.currentTime))throw new Error('O player atual não permite ler a posição.');return Math.floor(video.currentTime);},
      applyRemoteSync:async sample=>{const video=$('jwVideo');if(video.hidden||video.readyState<2)throw new Error('Carregue um vídeo direto e pressione Play para liberar a sincronização.');if(Math.abs(video.currentTime-sample.position)>2)video.currentTime=Math.min(sample.position,Number.isFinite(video.duration)?video.duration:sample.position);if(sample.playing&&video.paused)await video.play();else if(!sample.playing&&!video.paused)video.pause();}
    });
    return partyMount;
  }

  async function paintEvent(data) {
    eventInfo = data.event;
    memberId = String(data.member_id || memberId || '');
    isAdmin = data.is_admin === true;
    $('jwApp').hidden = false; $('jwGate').hidden = true;
    $('jwTitle').textContent = eventInfo.title || 'JOJO WATCH';
    if ($('jwTitleLive')) $('jwTitleLive').textContent = eventInfo.title || 'JOJO WATCH';
    if ($('jwTitleLiveTV')) $('jwTitleLiveTV').textContent=eventInfo.title||'JOJO WATCH';
    if ($('jwSessionLabelPC')) $('jwSessionLabelPC').textContent=$('jwSessionLabel').textContent||'Sessão vinculada à sua conta JOJO';
    $('jwDescription').textContent = eventInfo.description || '';
    $('jwMeta').textContent = eventInfo.event_starts_at ? `Evento: ${formatDate(eventInfo.event_starts_at)}` : '';
    const poster = $('jwPoster');
    if (eventInfo.poster_url) { poster.src = eventInfo.poster_url; poster.hidden = false; poster.onerror = () => { poster.hidden = true; }; }
    else { poster.removeAttribute('src'); poster.hidden = true; }
    const canAdmin = isAdmin || data.can_admin === true;
    $('jwAccount').textContent = isAdmin ? 'Administrador JOJO' : canAdmin ? 'Administrador JOJO · controles disponíveis' : 'Conta JOJO validada';
    $('jwAdminOpen').hidden = !canAdmin;
    const previouslySelectedId = activePlayerId;
    const previousMountedKey = mountedPlayerKey;
    const sourceRows = Array.isArray(data.players) && data.players.length ? data.players : (eventInfo.watch_players || []);
    activePlayers = normalizePlayers(sourceRows, data.player);
    const primaryPlayer = activePlayers.find(p=>p.primary) || activePlayers[0] || null;
    const selectedPlayer = activePlayers.find(p => p.id === previouslySelectedId) || primaryPlayer || null;
    activePlayerId = selectedPlayer?.id || '';
    autoFallbackEnabled = primaryPlayer?.auto_fallback !== false;
    if (isAdmin && data.admin_config) {
      const c=data.admin_config;
      $('jwAdminTitle').value=c.title||'';
      $('jwAdminDescription').value=c.description||'';
      $('jwAdminPoster').value=c.poster_url||'';
      $('jwAdminPrimaryLabel').value=primaryPlayer?.label||'Principal';
      $('jwAdminType').value=primaryPlayer?.type||c.source_type||'iframe';
      $('jwAdminUrl').value=primaryPlayer?.url||c.source_url||'';
      $('jwAdminAutoEnd').value=toBrasiliaInput(c.auto_end_at);
      $('jwAdminChat').checked=c.chat_enabled!==false;
      $('jwAdminEnabled').checked=c.watch_enabled===true;
      $('jwAdminAutoFallback').checked=autoFallbackEnabled;
      drawAdminSources(activePlayers.filter(p=>!p.primary));
    }
    drawPlayerChoices();
    if (eventInfo.access_state === 'closed') { if (previousMountedKey || $('jwState').textContent !== 'ENCERRADO') showClosed(); }
    else if (eventInfo.access_state === 'waiting') { if (previousMountedKey || $('jwState').textContent !== 'AGUARDANDO') showWaiting(eventInfo); }
    else if (selectedPlayer) { if (previousMountedKey !== playerKey(selectedPlayer)) { try { await mountPlayer(selectedPlayer); } catch(error) { if(!tryAutoFallback(selectedPlayer,error.message,playerLoadEpoch)){showPlayerMessage(error.message);setState('FALHA NA FONTE','closed');} } } }
    else if (data.player) { if (previousMountedKey !== playerKey(data.player)) { try { await mountPlayer(data.player); } catch(error) { showPlayerMessage(error.message);setState('FALHA NA FONTE','closed'); } } }
    else { if (previousMountedKey) stopPlayer(); $('jwStatusTitle').textContent = 'Player em configuração'; $('jwStatusText').textContent = 'O administrador ainda não vinculou uma fonte autorizada.'; setState('EM CONFIGURAÇÃO'); }
    if(data.chat_enabled){
      $('jwChatToggle').hidden=false;$('jwChatColumn').hidden=chatHidden;$('jwLiveGrid').classList.toggle('jw-chat-hidden',chatHidden);
      $('jwChatToggle').textContent=chatHidden?'Mostrar chat':'Esconder chat';$('jwChatToggle').setAttribute('aria-expanded',String(!chatHidden));
      if(!chatHidden)loadChat();clearInterval(chatTimer);chatTimer=setInterval(()=>{if(!document.hidden)loadChat();},5000);
    }else{chatHidden=true;$('jwChatColumn').hidden=true;$('jwChatToggle').hidden=true;$('jwChatStatus').textContent='Chat desativado pelo administrador.';$('jwLiveGrid').classList.add('jw-chat-hidden');}
    loadReactions();
    const sideStatus=$('jwSidebarEventStatus');if(sideStatus)sideStatus.textContent=$('jwState').textContent||'Conectando…';
  }
  function chatText(value) {
    const p=document.createElement('p'), text=String(value||''), re=/https?:\/\/[^\s<>"']+/gi;
    let last=0, match;
    while((match=re.exec(text))!==null){
      p.append(document.createTextNode(text.slice(last,match.index)));
      const raw=match[0];
      try { const u=new URL(raw); if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error(); const a=document.createElement('a');a.href=u.href;a.textContent=raw;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';p.append(a); }
      catch(_){p.append(document.createTextNode(raw));}
      last=match.index+raw.length;
    }
    p.append(document.createTextNode(text.slice(last)));return p;
  }
  function renderChatGif(g) {
    const box=document.createElement('div');box.className='jc-chatgif';
    const autoplay=localStorage.getItem('jojo_watch_gif_autoplay')!=='off';
    const show=()=>{
      const img=document.createElement('img');img.alt=g.label||'GIF';img.loading='lazy';img.referrerPolicy='no-referrer';
      img.onerror=()=>img.replaceWith(document.createTextNode('GIF indisponível'));
      img.src=g.url;
      const fav=document.createElement('button');fav.type='button';fav.className='act';fav.textContent='♡';
      fav.addEventListener('click',async()=>{fav.disabled=true;try{await communityAction('gif_favorite',{id:g.id,enabled:true});fav.textContent='♥';}catch(e){$('jwChatStatus').textContent=e.message;}finally{fav.disabled=false;}});
      box.replaceChildren(img,fav);
    };
    if(autoplay)show();else{const b=document.createElement('button');b.type='button';b.className='act';b.textContent='▶ Mostrar GIF · '+(g.label||'GIF');b.addEventListener('click',show);box.append(b);}
    return box;
  }
  async function loadChat(forceScroll=false) {
    try {
      const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/chat`),box=$('jwChatMessages');
      const bottom=box.scrollHeight-box.scrollTop-box.clientHeight<40;
      const signature=JSON.stringify([d.messages||[],d.avatars||{}]);
      if(box.dataset.signature!==signature){
        box.replaceChildren();
        (d.messages||[]).forEach(item=>{
          const row=document.createElement('div');row.className='jojoChatLine';
          const stamp=item.at??item.created_at,when=stamp?(typeof stamp==='number'?new Date(stamp*1000):new Date(stamp)).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}):'';
          const meta=document.createElement('small');meta.textContent=(item.name||item.member_name||'Membro JOJO')+(when?' · '+when:'');row.append(meta);
          if(item.gif?.url)row.append(renderChatGif(item.gif));else row.append(chatText(item.text||item.message||''));
          const avatarUrl=item.avatar||(d.avatars||{})[item.avatarKey];
          if(avatarUrl){const avatar=document.createElement('img');avatar.alt='';avatar.loading='lazy';avatar.referrerPolicy='no-referrer';avatar.src=avatarUrl;avatar.className='jojoChatAvatar';row.prepend(avatar);}
          if(isAdmin && item.id){const del=document.createElement('button');del.type='button';del.className='act';del.textContent='Excluir';del.addEventListener('click',async()=>{if(!confirm('Excluir mensagem?'))return;del.disabled=true;try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/chat`,{method:'POST',body:JSON.stringify({delete_id:item.id})});await loadChat();}catch(err){$('jwChatStatus').textContent=err.message;}finally{del.disabled=false;}});row.append(del);}
          box.append(row);
        });
        box.dataset.signature=signature;
        if(bottom||forceScroll)box.scrollTop=box.scrollHeight;
      }
      if(!d.messages?.length && !box.childElementCount){const empty=document.createElement('p');empty.textContent='Seja o primeiro a conversar.';box.append(empty);}
      const online=Array.isArray(d.online)?d.online:[];
      $('jwChatStatus').textContent='Conectado como '+(d.name||'membro JOJO')+' · Online: '+online.map(m=>m.name).join(', ');
      const onlineLabel=$('jwCommunityOnline');if(onlineLabel)onlineLabel.textContent=online.length+' online';
      const onlineTv=$('jwCommunityOnlineTV');if(onlineTv)onlineTv.textContent=online.length+' online';
    }catch(e){$('jwChatStatus').textContent=e.message;}
  }
  async function communityAction(action,payload={}) {
    const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/community`,{method:'POST',body:JSON.stringify({action,payload})});
    return d.result||d;
  }
  async function sendChat(message) {
    const value=String(message||'').trim();if(!value)return;
    await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/chat`,{method:'POST',body:JSON.stringify({message:value})});
    await loadChat(true);
  }
  async function sendChatGifId(id) {
    if(!id)throw new Error('GIF inválido.');
    await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/chat`,{method:'POST',body:JSON.stringify({action:'send_gif',id})});
    await loadChat(true);
  }
  function closeGifPicker(){const panel=document.getElementById('jc193Gif');if(panel)panel.remove();$('jwGifOpen')?.setAttribute('aria-expanded','false');}
  async function renderGiphyPicker(root) {
    const pane=document.createElement('section');pane.className='jc-panel jc191-giphy';
    const credit=document.createElement('a');credit.href='https://giphy.com/';credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent='Powered by GIPHY';pane.append(credit);root.prepend(pane);
    try {
      const {key}=await communityAction('giphy_status');
      if(!key){const note=document.createElement('p');note.className='jc-note';note.textContent='Busca online aguardando configuração gratuita pelo Admin. Catálogo local abaixo.';pane.append(note);return;}
      const bar=document.createElement('form');bar.className='jc191-giphy-search';const input=document.createElement('input');input.placeholder='Procurar GIFs…';input.setAttribute('aria-label','Procurar GIFs no GIPHY');const submit=document.createElement('button');submit.type='submit';submit.className='act primary';submit.textContent='Buscar';bar.append(input,submit);
      const tags=document.createElement('div');tags.className='jl182-audit-actions';const grid=document.createElement('div');grid.className='jc-gifs jc191-giphy-grid';const preview=document.createElement('div');preview.className='jc193-gif-preview';preview.hidden=true;const msg=document.createElement('p');msg.className='jc-note';const more=document.createElement('button');more.type='button';more.className='act';more.textContent='Mais resultados';more.hidden=true;pane.append(bar,tags,msg,grid,more,preview);
      let gen=0,query='',offset=0;
      const search=async(q,start=0)=>{const n=++gen;query=String(q||'').trim().slice(0,100)||'wrestling reactions';offset=start;input.value=query;submit.disabled=true;more.hidden=true;msg.textContent='Buscando…';if(!start)grid.replaceChildren();try{const params=new URLSearchParams({api_key:key,q:query,limit:'24',offset:String(offset),rating:'pg-13',lang:'en'});const response=await fetch('https://api.giphy.com/v1/gifs/search?'+params,{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error(response.status===429?'Limite gratuito atingido. Tente novamente mais tarde.':'GIPHY indisponível (HTTP '+response.status+').');const data=await response.json();if(n!==gen||!root.isConnected)return;const rows=data.data||[];for(const gif of rows){const url=gif.images?.fixed_height?.url||gif.images?.original?.url,still=gif.images?.fixed_height_still?.url;if(!url||!gif.id)continue;const tile=document.createElement('button');tile.type='button';tile.className='jc191-gif-tile';const img=document.createElement('img');img.loading='lazy';img.referrerPolicy='no-referrer';img.alt=gif.title||'GIF';img.src=localStorage.getItem('jojo_watch_gif_autoplay')==='off'&&still?still:url;tile.append(img);tile.addEventListener('click',async()=>{preview.replaceChildren();preview.hidden=false;const title=document.createElement('strong');title.textContent=gif.title||'GIF';const big=document.createElement('img');big.src=url;big.alt=gif.title||'GIF';big.referrerPolicy='no-referrer';const send=document.createElement('button');send.type='button';send.className='act primary';send.textContent='Enviar GIF';send.addEventListener('click',async()=>{send.disabled=true;try{const registered=await communityAction('giphy_register',{gif_id:gif.id,label:(gif.title||'GIF').slice(0,75),url});await sendChatGifId(registered.id);rememberGif(registered.id);closeGifPicker();}catch(e){msg.textContent=e.message;}finally{send.disabled=false;}});preview.append(title,big,send);});grid.append(tile);}msg.textContent=rows.length?'Escolha um GIF para pré-visualizar.':'Nenhum GIF encontrado.';more.hidden=!(rows.length&&offset+rows.length<(data.pagination?.total_count||0));}catch(e){if(n===gen)msg.textContent=e.message;}finally{if(n===gen)submit.disabled=false;}};
      bar.addEventListener('submit',e=>{e.preventDefault();search(input.value);});more.addEventListener('click',()=>search(query,offset+24));
      for(const tag of ['WWE','AEW','TNA','NJPW','WCW','ECW','Reações','Memes']){const b=document.createElement('button');b.type='button';b.className='act';b.textContent='#'+tag;b.addEventListener('click',()=>search(tag==='Reações'?'wrestling reaction':tag==='Memes'?'wrestling meme':tag+' wrestling'));tags.append(b);}
      await search('wrestling reactions');
    }catch(e){const note=document.createElement('p');note.className='jc-note';note.textContent=e.message;pane.append(note);}
  }
  function rememberGif(id){const key='jojo_watch_gif_recent_'+hostToken;let rows=[];try{rows=JSON.parse(localStorage.getItem(key)||'[]');}catch(_){}localStorage.setItem(key,JSON.stringify([id,...rows.filter(x=>x!==id)].slice(0,30)));}
  async function openGifPicker(){
    const form=$('jwChatForm');if(!form)return;if(document.getElementById('jc193Gif')){closeGifPicker();return;}
    const panel=document.createElement('div');panel.className='jc193-gif-panel';panel.id='jc193Gif';const head=document.createElement('div');head.className='jc193-gif-head';const title=document.createElement('strong');title.textContent='GIFs';const close=document.createElement('button');close.type='button';close.className='act';close.textContent='✕';close.addEventListener('click',closeGifPicker);head.append(title,close);const root=document.createElement('div');root.className='jc193-gif-content';panel.append(head,root);form.before(panel);panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeGifPicker();$('jwGifOpen')?.focus();}});$('jwGifOpen').setAttribute('aria-expanded','true');const loading=document.createElement('p');loading.textContent='Carregando catálogo…';root.append(loading);
    try {
      const data=await communityAction('gifs');if(!root.isConnected)return;root.replaceChildren();
      const controls=document.createElement('div');controls.className='jc-filters';
      const qLabel=document.createElement('label');qLabel.className='jc-field';qLabel.textContent='Procurar GIFs';const q=document.createElement('input');qLabel.append(q);
      const catLabel=document.createElement('label');catLabel.className='jc-field';catLabel.textContent='Categoria';const cat=document.createElement('select');for(const [value,label] of [['','Todos'],['fav','Favoritos'],['recent','Recentes'],...['WWE','AEW','TNA','NJPW','WCW','ECW','Reações','Memes','Comemorações'].map(x=>[x,x])])cat.add(new Option(label,value));catLabel.append(cat);
      const autoLabel=document.createElement('label');autoLabel.className='jc-check';const auto=document.createElement('input');auto.type='checkbox';auto.checked=localStorage.getItem('jojo_watch_gif_autoplay')!=='off';autoLabel.append(auto,document.createTextNode('Reproduzir GIFs automaticamente'));auto.addEventListener('change',()=>localStorage.setItem('jojo_watch_gif_autoplay',auto.checked?'on':'off'));controls.append(qLabel,catLabel,autoLabel);
      const grid=document.createElement('div');grid.className='jc-gifs';const preview=document.createElement('div');preview.className='jc-panel';const local=document.createElement('details');local.className='jc193-local-gif';const summary=document.createElement('summary');summary.textContent='Favoritos, recentes e catálogo local';local.append(summary,controls,grid,preview);root.append(local);
      const recentKey='jojo_watch_gif_recent_'+hostToken;let recent=[];try{recent=JSON.parse(localStorage.getItem(recentKey)||'[]');}catch(_){}const gifs=Array.isArray(data.gifs)?data.gifs:[],favorites=Array.isArray(data.favorites)?data.favorites:[];
      const draw=()=>{grid.replaceChildren();const query=q.value.toLowerCase();const rows=gifs.filter(g=>(!cat.value||(cat.value==='fav'&&favorites.includes(g.id))||(cat.value==='recent'&&recent.includes(g.id))||cat.value===g.category)&&[g.label,g.keywords,g.category].join(' ').toLowerCase().includes(query));for(const gif of rows){const card=document.createElement('div');card.className='jc-gif';const send=document.createElement('button');send.type='button';send.className='act';if(auto.checked){const img=document.createElement('img');img.alt=gif.label;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=gif.url;send.append(img);}const label=document.createElement('span');label.textContent=gif.label;send.append(label);send.addEventListener('click',async()=>{send.disabled=true;try{await sendChatGifId(gif.id);recent=[gif.id,...recent.filter(x=>x!==gif.id)].slice(0,30);localStorage.setItem(recentKey,JSON.stringify(recent));closeGifPicker();}catch(e){$('jwChatStatus').textContent=e.message;}finally{send.disabled=false;}});const fav=document.createElement('button');fav.type='button';fav.className='act';fav.textContent=favorites.includes(gif.id)?'♥':'♡';fav.addEventListener('click',async()=>{fav.disabled=true;try{const enabled=!favorites.includes(gif.id);await communityAction('gif_favorite',{id:gif.id,enabled});if(enabled)favorites.push(gif.id);else favorites.splice(favorites.indexOf(gif.id),1);draw();}catch(e){$('jwChatStatus').textContent=e.message;}finally{fav.disabled=false;}});card.append(send,fav);grid.append(card);}if(!rows.length){const empty=document.createElement('p');empty.textContent='Nenhum GIF neste filtro. O administrador pode adicionar GIFs autorizados gratuitamente.';grid.append(empty);}};
      q.addEventListener('input',draw);cat.addEventListener('change',draw);draw();await renderGiphyPicker(root);
    }catch(e){root.replaceChildren();const note=document.createElement('p');note.className='jc-note';note.textContent=e.message;root.append(note);}
  }
  async function loadReactions(){
    try{
      const d=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/reactions`);
      const good=d.counts?.good||0,lag=d.counts?.lag||0,mine=d.mine||'';
      for(const id of ['jwReactionGoodCount','jwReactionGoodCountPC'])if($(id))$(id).textContent=String(good);
      for(const id of ['jwReactionLagCount','jwReactionLagCountPC'])if($(id))$(id).textContent=String(lag);
      for(const id of ['jwReactionGood','jwReactionGoodPC'])if($(id)){$(id).classList.toggle('is-selected',mine==='good');$(id).setAttribute('aria-pressed',String(mine==='good'));}
      for(const id of ['jwReactionLag','jwReactionLagPC'])if($(id)){$(id).classList.toggle('is-selected',mine==='lag');$(id).setAttribute('aria-pressed',String(mine==='lag'));}
      const message=d.mine?'Seu voto foi registrado.':'Um voto por conta; você pode trocar.';
      if($('jwReactionStatus'))$('jwReactionStatus').textContent=message;
      if($('jwReactionStatusPC'))$('jwReactionStatusPC').textContent=message;
    }catch(e){if($('jwReactionStatus'))$('jwReactionStatus').textContent=e.message;if($('jwReactionStatusPC'))$('jwReactionStatusPC').textContent=e.message;}
  }
  async function voteReaction(reaction){try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/reactions`,{method:'POST',body:JSON.stringify({reaction})});await loadReactions();}catch(e){$('jwReactionStatus').textContent=e.message;}}
  $('jwChatInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('jwChatForm')?.requestSubmit();}});
  $('jwTabChat')?.addEventListener('click',()=>setSidebarTab('chat'));
  $('jwTabActiveRoom')?.addEventListener('click',()=>setSidebarTab('activeRoom'));
  $('jwTabRooms')?.addEventListener('click',()=>setSidebarTab('rooms'));
  $('jwTabStatus')?.addEventListener('click',()=>setSidebarTab('status'));
  $('jwChatInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('jwChatForm')?.requestSubmit();}});
  $('jwChatForm').addEventListener('submit',async e=>{e.preventDefault();const message=$('jwChatInput').value.trim();if(!message)return;const b=e.submitter;b.disabled=true;try{await sendChat(message);$('jwChatInput').value='';}catch(err){$('jwChatStatus').textContent=err.message;}finally{b.disabled=false;}});
  $('jwGifOpen')?.addEventListener('click',openGifPicker);
  $('jwReactionGood').addEventListener('click',()=>voteReaction('good'));$('jwReactionLag').addEventListener('click',()=>voteReaction('lag'));
  $('jwReactionGoodPC')?.addEventListener('click',()=>voteReaction('good'));$('jwReactionLagPC')?.addEventListener('click',()=>voteReaction('lag'));
  $('jwAdminOpen').addEventListener('click',async()=>{
    const button=$('jwAdminOpen');
    if(!isAdmin){
      button.disabled=true;
      const oldLabel=button.textContent;
      button.textContent='Validando administrador…';
      try{
        await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/admin-activate`,{method:'POST',body:'{}'});
        await loadEvent();
      }catch(error){
        $('jwAdminFeedback').textContent=error.message||'Não foi possível validar os privilégios administrativos.';
        return;
      }finally{
        button.disabled=false;
        button.textContent=oldLabel;
      }
    }
    $('jwAdminDialog').showModal();
  });
  window.addEventListener('pagehide',()=>{if(partyMount){partyMount.dispose({leave:true});partyMount=null;}});
  $('jwAdminClose').addEventListener('click',()=>$('jwAdminDialog').close());
  $('jwAdminCloseTop')?.addEventListener('click',()=>$('jwAdminDialog').close());
  $('jwChatToggle')?.addEventListener('click',()=>setChatVisibility(!chatHidden));
  $('jwTheater')?.addEventListener('click',()=>setTheaterMode(!theaterEnabled));
  $('jwAdminAddPlayer').addEventListener('click',()=>{const box=$('jwAdminPlayers');if(box.querySelectorAll('.jw-admin-source-row').length>=23){$('jwAdminFeedback').textContent='O limite é de 24 fontes por evento.';return;}box.append(makeAdminSourceRow({},box.querySelectorAll('.jw-admin-source-row').length));});
  $('jwAdminForm').addEventListener('submit',async e=>{
    e.preventDefault();const button=e.submitter;button.disabled=true;$('jwAdminFeedback').textContent='Validando e salvando as fontes no PostgreSQL…';
    try{
      const players=collectAdminPlayers(),primary=players.find(p=>p.primary)||null;
      if($('jwAdminEnabled').checked&&!primary)throw new Error('Cadastre a fonte principal antes de ativar a transmissão.');
      if(players.length&&!$('jwAdminRights').checked)throw new Error('Confirme que possui autorização para distribuir/incorporar todas as fontes.');
      const payload={title:$('jwAdminTitle').value,description:$('jwAdminDescription').value,poster_url:$('jwAdminPoster').value,
        source_type:primary?.type||$('jwAdminType').value,source_url:primary?.url||'',players,auto_fallback:$('jwAdminAutoFallback').checked,
        rights_confirmed:$('jwAdminRights').checked,chat_enabled:$('jwAdminChat').checked,watch_enabled:$('jwAdminEnabled').checked,
        auto_end_at:fromBrasiliaInput($('jwAdminAutoEnd').value)};
      await api('/api/ppv/watch/'+encodeURIComponent(hostToken)+'/'+encodeURIComponent(pathToken)+'/admin',{method:'POST',body:JSON.stringify(payload)});
      autoFallbackEnabled=$('jwAdminAutoFallback').checked;
      $('jwAdminFeedback').textContent='Configurações e '+players.length+' fonte(s) salvas no backend.';
      $('jwAdminRights').checked=false;await loadEvent();
    }catch(err){$('jwAdminFeedback').textContent=err.message||'Não foi possível salvar as configurações.';}
    finally{button.disabled=false;}
  });
  $('jwAdminEnd').addEventListener('click',async()=>{if(!confirm('Encerrar o evento agora para todos os espectadores?'))return;try{await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/end`,{method:'POST',body:'{}'});$('jwAdminFeedback').textContent='Evento encerrado.';await loadEvent();}catch(err){$('jwAdminFeedback').textContent=err.message;}});
  async function loadEvent() {
    const data = await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}`);
    try { const playerData=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/players`); data.players=playerData.players||[]; } catch (_) {}
    try {
      const adminStatus=await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/admin-status`);
      data.can_admin=adminStatus.can_admin===true;
    } catch (_) {
      data.can_admin=data.is_admin===true;
    }
    await paintEvent(data);
  }
  function startSessionHeartbeat() {
    clearInterval(sessionHeartbeatTimer);
    if (!sessionToken) return;
    // A browser Watch session is alive only while this page is active.
    // The backend uses this signal to release abandoned viewer slots.
    sessionHeartbeatTimer = setInterval(async () => {
      if (!sessionToken) return;
      try {
        await api('/api/ppv/watch/heartbeat', { method: 'POST', body: '{}' });
      } catch (error) {
        if ([401,403,410].includes(error?.status)) handleError(error);
      }
    }, 30000);
  }
  function closeViewerSession() {
    const token = sessionToken;
    if (!token) return;
    // keepalive lets the server release this exact browser session on tab close.
    try {
      fetch(`${API}/api/ppv/watch/close`, {
        method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: '{}'
      }).catch(() => {});
    } catch (_) {}
  }
  function handleError(error) {
    if ([401,403,410].includes(error?.status)) {
      try { localStorage.removeItem(sessionKey); sessionStorage.removeItem(sessionKey); } catch (_) {}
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
    try { localStorage.setItem(sessionKey, sessionToken); sessionStorage.removeItem(sessionKey); } catch (_) {}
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
      startSessionHeartbeat();
      clearInterval(partyInvitePollTimer);
      refreshPpvPartyInvites();
      partyInvitePollTimer = setInterval(() => { if (!document.hidden) refreshPpvPartyInvites(); }, 15000);
      const mode=new URLSearchParams(location.search).get('configure');
      if(isAdmin && mode==='edit') $('jwAdminDialog').showModal();
      if(isAdmin && mode==='start') {
        if($('jwAdminUrl').value.trim() || activePlayers.some(p=>p.primary)) { await api(`/api/ppv/watch/${encodeURIComponent(hostToken)}/${encodeURIComponent(pathToken)}/start`,{method:'POST',body:'{}'});history.replaceState(null,'',location.pathname);await loadEvent(); }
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
    location.href='https://wrestling-collection.pwlover.workers.dev/';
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
  window.addEventListener('pagehide', event => { clearInterval(pollTimer); clearInterval(countdownTimer); clearInterval(chatTimer); clearInterval(roomTimer); clearInterval(fallbackWatchTimer); clearInterval(partyInvitePollTimer); if (!event.persisted) { closeViewerSession(); clearInterval(sessionHeartbeatTimer); stopPlayer(); } });
  start();
})();
