// Embedded JOJO Library login for JOJO WATCH.
// The individual access code is sent only to the JOJOVendas backend; it is never stored.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const LIBRARY = 'https://wrestling-collection.pwlover.workers.dev/';
  const QR_SCRIPT = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js';
  const $ = id => document.getElementById(id);
  const parts = location.pathname.split('/').filter(Boolean);
  const workersRoute = parts.length === 3 && parts[0] === 'e';
  const hostToken = String(workersRoute ? parts[1] : (location.hostname.split('.')[0] || '')).toLowerCase();
  const pathToken = String(workersRoute ? parts[2] : (parts[0] || ''));
  const sessionKey = `jojo_watch_session:${hostToken}:${pathToken}`;
  let accessPoll = null, accessToken = '', qrPromise = null;

  function message(text) {
    const target = $('jwGateMessage');
    if (target) target.textContent = text || '';
  }
  async function post(path, body) {
    const response = await fetch(`${API}${path}`, {
      method: 'POST', mode: 'cors', cache: 'no-store', credentials: 'omit',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({ success: false, message: 'Resposta inválida da JOJOVendas.' }));
    if (!response.ok || !data.success) {
      const error = new Error(data.message || `Erro HTTP ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }
  async function ensureQrCode() {
    if (window.QRCode?.toCanvas) return window.QRCode;
    if (!qrPromise) qrPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-jw-qrcode]');
      const script = existing || document.createElement('script');
      script.src = QR_SCRIPT;
      script.async = true;
      script.dataset.jwQrcode = '1';
      script.onload = () => window.QRCode?.toCanvas ? resolve(window.QRCode) : reject(new Error('Biblioteca de QR Code indisponível.'));
      script.onerror = () => reject(new Error('Não foi possível carregar o gerador de QR Code.'));
      if (!existing) document.head.append(script);
    });
    return qrPromise;
  }
  function makeOfferCard(offer, qr) {
    const card = document.createElement('article');
    card.className = 'jw-purchase-offer';
    const title = document.createElement('strong');
    title.textContent = String(offer.name || 'Acesso ao evento');
    const price = document.createElement('small');
    const cents = Number(offer.price_cents);
    price.textContent = Number.isFinite(cents) ? (cents / 100).toLocaleString('pt-BR', {style:'currency',currency:'BRL'}) : 'Oferta JOJOVENDAS';
    card.append(title, price);
    const canvas = document.createElement('canvas');
    canvas.className = 'jw-purchase-qr';
    canvas.width = 156; canvas.height = 156;
    canvas.setAttribute('aria-label', 'QR Code do checkout JOJOVENDAS');
    card.append(canvas);
    const link = document.createElement('a');
    link.href = offer.checkout_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.referrerPolicy = 'no-referrer';
    link.textContent = 'Abrir checkout oficial';
    card.append(link);
    qr.toCanvas(canvas, offer.checkout_url, {width:156,margin:1,errorCorrectionLevel:'M'}).catch(() => {
      const note = document.createElement('small');
      note.textContent = 'QR indisponível neste navegador. Use o link seguro acima.';
      card.insertBefore(note, link);
      canvas.hidden = true;
    });
    return card;
  }
  async function showPurchaseOffers(data) {
    const panel = $('jwPurchasePanel'), list = $('jwPurchaseOffers');
    if (!panel || !list) return;
    $('jwPurchaseTitle').textContent = data.event_title ? 'Você ainda não tem acesso a ' + data.event_title : 'Você ainda não tem acesso a este show';
    $('jwPurchaseDescription').textContent = 'Escolha uma oferta oficial e escaneie o QR Code com seu celular.';
    list.replaceChildren();
    panel.hidden = false;
    const offers = Array.isArray(data.purchase_offers) ? data.purchase_offers.filter(x => x && /^https:\/\//i.test(String(x.checkout_url||''))) : [];
    if (!offers.length) {
      const empty = document.createElement('p');
      empty.className = 'jw-purchase-empty';
      empty.textContent = 'Não há uma oferta ativa de compra vinculada a este show no momento. Entre em contato com a administração JOJO.';
      list.append(empty);
    } else {
      try {
        const qr = await ensureQrCode();
        offers.forEach(offer => list.append(makeOfferCard(offer, qr)));
      } catch (_) {
        for (const offer of offers) {
          const card=document.createElement('article');card.className='jw-purchase-offer';
          const title=document.createElement('strong');title.textContent=String(offer.name||'Acesso ao evento');
          const price=document.createElement('small'),cents=Number(offer.price_cents);
          price.textContent=Number.isFinite(cents)?(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'Oferta JOJOVENDAS';
          const link=document.createElement('a');link.href=offer.checkout_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Abrir checkout oficial';
          card.append(title,price,link);list.append(card);
        }
      }
    }
    const expiry=$('jwPurchaseExpiry');
    if(expiry)expiry.textContent='O QR Code abre o checkout oficial JOJOVENDAS. O acesso só é liberado após confirmação do pagamento pelo backend.';
    if(data.access_status_token)startAccessPolling(data.access_status_token);
  }
  function saveSession(sessionToken) {
    if (!/^[-A-Za-z0-9_]{40,100}$/.test(String(sessionToken || ''))) throw new Error('A JOJOVendas não retornou uma sessão de reprodução válida.');
    try {
      localStorage.removeItem(sessionKey);
      sessionStorage.setItem(sessionKey, sessionToken);
    } catch (_) {
      throw new Error('O navegador bloqueou o armazenamento da sessão. Permita o armazenamento nesta página e tente novamente.');
    }
  }
  async function redeemWatchTicket(ticket) {
    const redeemed = await post('/api/ppv/watch/redeem', {
      host_token: hostToken, path_token: pathToken, ticket
    });
    saveSession(redeemed.session_token);
    message('Compra confirmada e acesso liberado. Abrindo o player…');
    location.reload();
  }
  function startAccessPolling(statusToken) {
    clearInterval(accessPoll);
    accessToken = String(statusToken || '');
    if (!accessToken) return;
    const expiresAt = Date.now() + 30 * 60 * 1000;
    let checking = false;
    accessPoll = setInterval(async () => {
      if (checking || !accessToken) return;
      if (Date.now() >= expiresAt) {
        clearInterval(accessPoll); accessPoll = null; accessToken = '';
        const expiry = $('jwPurchaseExpiry');
        if (expiry) expiry.textContent = 'A verificação automática expirou. Faça login novamente para validar o acesso.';
        return;
      }
      checking = true;
      try {
        const data = await post('/api/ppv/watch/access-status', {
          host_token: hostToken, path_token: pathToken, access_status_token: accessToken
        });
        if (data.access && data.ticket) {
          clearInterval(accessPoll); accessPoll = null; accessToken = '';
          message('Pagamento confirmado pela JOJOVENDAS. Validando sua liberação…');
          await redeemWatchTicket(data.ticket);
        }
      } catch (error) {
        if (error.status === 410 || error.status === 401) {
          clearInterval(accessPoll); accessPoll = null; accessToken = '';
          const expiry = $('jwPurchaseExpiry');
          if (expiry) expiry.textContent = error.message || 'A autorização temporária expirou. Entre novamente.';
        }
      } finally { checking = false; }
    }, 9000);
  }

  const form = $('jwLoginForm');
  if (!form) return;
  const codeInput = $('jwLoginCode');
  const button = $('jwLoginSubmit');
  const toggle = $('jwToggleCodeVisibility');
  toggle?.addEventListener('click', () => {
    if (!codeInput) return;
    const visible = codeInput.type === 'password';
    codeInput.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? '◉' : '◌';
    toggle.setAttribute('aria-label', visible ? 'Ocultar código' : 'Mostrar código');
  });
  $('jwLibraryLogin')?.addEventListener('click', () => {
    const opened = window.open(LIBRARY, '_blank', 'noopener,noreferrer');
    if (!opened) message('Permita abrir uma nova aba para entrar na JOJO Library. Depois retorne aqui.');
    else message('Entre na JOJO Library e abra este evento pela aba PPVs.');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const code = String(codeInput?.value || '').trim();
    if (!/^[a-f0-9]{16}$/.test(hostToken) || !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken)) {
      message('Este endereço do JOJO WATCH é inválido. Confira o link recebido.');
      return;
    }
    if (!code || code.length > 128) {
      message('Digite seu código individual da JOJO Library.');
      codeInput?.focus();
      return;
    }

    button.disabled = true;
    message('Validando sua conta JOJO Library e conferindo a autorização deste evento…');
    try {
      const issued = await post('/api/ppv/watch/login', {
        host_token: hostToken, path_token: pathToken, code
      });
      clearInterval(accessPoll); accessPoll = null; accessToken = '';
      await redeemWatchTicket(issued.ticket);
    } catch (error) {
      codeInput.value = '';
      if (error.status === 403 && error.data?.code === 'PPV_ACCESS_REQUIRED') {
        message(error.message || 'Sua conta não possui acesso a este show.');
        await showPurchaseOffers(error.data);
      } else {
        message(error?.message || 'Não foi possível entrar no JOJO WATCH. Tente novamente.');
      }
      codeInput.focus();
    } finally {
      button.disabled = false;
    }
  });
  window.addEventListener('pagehide', () => { clearInterval(accessPoll); accessPoll = null; });
})();
