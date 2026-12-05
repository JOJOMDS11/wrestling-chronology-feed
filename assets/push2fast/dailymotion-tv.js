/*
 * JOJO WATCH — Global Dailymotion Live TV mode.
 * Detects the generic /dailymotion/live/player/{channel}/{1|2|3} route on any
 * HTTPS host. It only controls the outer JOJO iframe; it never reads or edits
 * cross-origin iframe contents.
 */
(() => {
  'use strict';

  const ns = window.JOJO_DAILYMOTION_TV = window.JOJO_DAILYMOTION_TV || {};
  const ROUTE = /^\/dailymotion\/live\/player\/([A-Za-z0-9_-]{1,96})\/([1-3])\/?$/;
  const PLAYER_NUMBERS = [1, 2, 3];
  const IDLE_MS = 4500;

  function parseRoute(raw) {
    try {
      const url = new URL(String(raw || ''), location.href);
      if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null;
      const match = url.pathname.match(ROUTE);
      if (!match) return null;
      const channelId = match[1];
      const selected = Number(match[2]);
      const pathPrefix = url.pathname.replace(/[1-3]\/?$/, '');
      const urlFor = playerNumber => {
        const number = Number(playerNumber);
        if (!PLAYER_NUMBERS.includes(number)) return '';
        const next = new URL(url.href);
        next.pathname = pathPrefix + number;
        return next.href;
      };
      return {
        origin: url.origin,
        channelId,
        selected,
        urlFor,
        urls: { 1: urlFor(1), 2: urlFor(2), 3: urlFor(3) }
      };
    } catch (_) {
      return null;
    }
  }

  // The immersive layout belongs to a TV runtime, not to every browser that opens a Dailymotion route.
  // The native JOJO Android TV app uses an Android WebView; Smart-TV browsers expose their platform in the UA.
  // An explicit query marker is also supported for future native shells without changing event URL paths.
  function isTvRuntime() {
    const search = String(location.search || '');
    if (/(?:^|[?&])jojo_tv=1(?:&|$)/i.test(search)) return true;

    const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
    const tvUserAgent = /Android\s*TV|Google\s*TV|SMART-TV|SmartTV|Tizen|webOS|Web0S|HbbTV|BRAVIA|SHIELD\s+Android\s+TV|AFT[A-Z0-9]*|MiTV|Viera|NetCast/i;
    if (tvUserAgent.test(ua)) return true;

    // Android WebView is how the JOJO TV app hosts this page. Ordinary desktop browsers
    // and Android Chrome/Safari do not satisfy this check.
    return /\bAndroid\b/i.test(ua) && /;\s*wv\)/i.test(ua);
  }

  // A separate marker keeps the original TV layout for every TV runtime,
  // even when the current source is not a Dailymotion live route.
  if (document.body) document.body.classList.toggle('jw-tv-runtime', isTvRuntime());

  // Exposed for deterministic regression tests and diagnostics only.
  ns.parseRoute = parseRoute;
  ns.isTvRuntime = isTvRuntime;

  const stage = document.getElementById('jwStage');
  const frame = document.getElementById('jwFrame');
  if (!stage || !frame || !document.body) return;

  let activeRoute = null;
  let controls = null;
  let playerButtons = [];
  let fullscreenButton = null;
  let focusIndex = 0;
  let idleTimer = null;
  let active = false;

  function allButtons() {
    return [...playerButtons, fullscreenButton].filter(Boolean);
  }

  function updatePlayerButtons() {
    playerButtons.forEach(button => {
      const selected = Number(button.dataset.player) === activeRoute?.selected;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-active', selected);
    });
  }

  function updateFullscreenButton() {
    if (!fullscreenButton) return;
    const inFullscreen = document.fullscreenElement === stage || document.webkitFullscreenElement === stage;
    fullscreenButton.textContent = inFullscreen ? 'Sair da tela cheia' : 'Tela cheia';
    fullscreenButton.setAttribute('aria-pressed', String(inFullscreen));
  }

  function focusButton(index) {
    const buttons = allButtons();
    if (!buttons.length) return;
    focusIndex = (index + buttons.length) % buttons.length;
    buttons[focusIndex].focus();
  }

  function hideControls() {
    if (!active || !controls) return;
    stage.dataset.dmControls = 'hidden';
  }

  function showControls(resetTimer = true, moveFocus = false) {
    if (!active || !controls) return;
    stage.dataset.dmControls = 'visible';
    if (moveFocus) focusButton(focusIndex);
    if (resetTimer) {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(hideControls, IDLE_MS);
    }
  }

  function createControls() {
    if (controls) return;
    controls = document.createElement('div');
    controls.id = 'jwDmTvControls';
    controls.className = 'jw-dm-tv-controls';
    controls.setAttribute('role', 'toolbar');
    controls.setAttribute('aria-label', 'Controles JOJO TV para Dailymotion');

    const topLine = document.createElement('div');
    topLine.className = 'jw-dm-tv-topline';
    const brand = document.createElement('strong');
    brand.className = 'jw-dm-tv-brand';
    brand.textContent = 'JOJO TV';
    const hint = document.createElement('span');
    hint.className = 'jw-dm-tv-hint';
    hint.textContent = 'Setas: navegar · OK: selecionar · Voltar: mostrar players';
    topLine.append(brand, hint);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'jw-dm-tv-buttons';
    playerButtons = PLAYER_NUMBERS.map(number => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'jw-dm-tv-button';
      button.dataset.player = String(number);
      button.textContent = 'Player ' + number;
      button.setAttribute('aria-label', 'Selecionar Player ' + number);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => switchPlayer(number));
      button.addEventListener('focus', () => {
        focusIndex = number - 1;
        showControls(true);
      });
      buttonRow.append(button);
      return button;
    });

    fullscreenButton = document.createElement('button');
    fullscreenButton.type = 'button';
    fullscreenButton.className = 'jw-dm-tv-button jw-dm-tv-fullscreen';
    fullscreenButton.textContent = 'Tela cheia';
    fullscreenButton.setAttribute('aria-label', 'Alternar tela cheia');
    fullscreenButton.addEventListener('click', toggleFullscreen);
    fullscreenButton.addEventListener('focus', () => {
      focusIndex = 3;
      showControls(true);
    });
    buttonRow.append(fullscreenButton);

    controls.append(topLine, buttonRow);
    stage.append(controls);
    stage.tabIndex = 0;
    updateFullscreenButton();
  }

  function activate(route) {
    activeRoute = route;
    if (!active) {
      active = true;
      document.body.classList.add('jw-dailymotion-tv');
      stage.classList.add('jw-dm-tv-stage');
      createControls();
    }
    focusIndex = route.selected - 1;
    updatePlayerButtons();
    updateFullscreenButton();
    showControls(true);
  }

  function deactivate() {
    if (!active) return;
    active = false;
    activeRoute = null;
    clearTimeout(idleTimer);
    idleTimer = null;
    document.body.classList.remove('jw-dailymotion-tv');
    stage.classList.remove('jw-dm-tv-stage');
    delete stage.dataset.dmControls;
    if (controls && controls.parentNode) controls.parentNode.removeChild(controls);
    controls = null;
    playerButtons = [];
    fullscreenButton = null;
  }

  function inspectFrame() {
    // A Dailymotion source can also be watched on a desktop. Only TV runtimes get the immersive shell.
    if (!isTvRuntime()) {
      deactivate();
      return;
    }
    if (frame.hidden) {
      deactivate();
      return;
    }
    const raw = frame.getAttribute('src') || frame.src || '';
    const parsed = parseRoute(raw);
    if (parsed) activate(parsed);
    else deactivate();
  }

  function switchPlayer(number) {
    if (!activeRoute || !PLAYER_NUMBERS.includes(Number(number))) return;
    const nextNumber = Number(number);
    if (nextNumber === activeRoute.selected) {
      showControls(true, true);
      return;
    }
    const nextUrl = activeRoute.urlFor(nextNumber);
    if (!nextUrl) return;
    activeRoute.selected = nextNumber;
    updatePlayerButtons();
    focusIndex = nextNumber - 1;
    showControls(true, true);
    // Reusing the single existing iframe navigates away from the previous
    // player before the new independent player URL is loaded.
    frame.src = nextUrl;
  }

  async function toggleFullscreen() {
    showControls(true);
    try {
      if (document.fullscreenElement === stage || document.webkitFullscreenElement === stage) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (stage.requestFullscreen) {
        await stage.requestFullscreen();
      } else if (stage.webkitRequestFullscreen) {
        stage.webkitRequestFullscreen();
      } else {
        fullscreenButton.textContent = 'Tela cheia indisponível';
      }
    } catch (_) {
      if (fullscreenButton) fullscreenButton.textContent = 'Tela cheia bloqueada';
    }
    updateFullscreenButton();
    showControls(true);
  }

  function isBackKey(event) {
    return ['Escape', 'Backspace', 'BrowserBack', 'GoBack', 'XF86Back'].includes(event.key) ||
      [4, 8, 27, 10009, 461].includes(event.keyCode);
  }

  function onRemoteKey(event) {
    if (!active) return;
    const key = event.key || '';
    if (isBackKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      showControls(true);
      // First Back exits fullscreen (when active) and always returns focus to
      // the player selector instead of navigating away from the event.
      if (document.fullscreenElement === stage || document.webkitFullscreenElement === stage) {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
      const current = Math.max(0, (activeRoute?.selected || 1) - 1);
      focusButton(current);
      return;
    }

    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      const buttons = allButtons();
      const delta = key === 'ArrowRight' ? 1 : -1;
      focusButton((focusIndex + delta + buttons.length) % buttons.length);
      showControls(true);
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      focusButton(focusIndex === 3 ? Math.max(0, (activeRoute?.selected || 1) - 1) : 3);
      showControls(true);
      return;
    }
    if (['Enter', 'NumpadEnter', 'OK', 'Select', ' '].includes(key) || [13, 23, 66].includes(event.keyCode)) {
      event.preventDefault();
      event.stopPropagation();
      const button = allButtons()[focusIndex];
      // Call Fullscreen directly from the real key event so browsers that
      // require transient user activation accept the remote's OK command.
      if (button === fullscreenButton) toggleFullscreen();
      else if (button) button.click();
      showControls(true);
    }
  }

  function onActivity() {
    if (active) showControls(true);
  }

  const observer = new MutationObserver(inspectFrame);
  observer.observe(frame, { attributes: true, attributeFilter: ['src', 'hidden'] });
  frame.addEventListener('load', inspectFrame);
  window.addEventListener('keydown', onRemoteKey, true);
  window.addEventListener('pointermove', onActivity, { passive: true });
  window.addEventListener('pointerdown', onActivity, { passive: true });
  window.addEventListener('touchstart', onActivity, { passive: true });
  window.addEventListener('mousemove', onActivity, { passive: true });
  document.addEventListener('fullscreenchange', updateFullscreenButton);
  document.addEventListener('webkitfullscreenchange', updateFullscreenButton);

  // If the source was already assigned before this script ran, detect it now.
  inspectFrame();
})();
