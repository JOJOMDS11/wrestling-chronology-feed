// JOJO Library — PAY-PER-VIEWS integration (frontend only).
// The JOJO member token is sent only to the JojoVendas backend over HTTPS;
// the backend validates it against Oracle and issues a one-time entry ticket.
(() => {
  'use strict';
  const VENDAS = 'https://jojovendas.vercel.app';
  const $ = (id) => document.getElementById(id);
  const panel = $('jojoPpvPanel');
  const content = $('jojoPpvContent');
  const tab = $('jojoPpvTab');
  if (!panel || !content || !tab) return;
  const requestedProductId = new URLSearchParams(location.search).get('ppv_product') || '';

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const money = (cents) => (Number(cents) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const sessionToken = () => {
    try {
      const session = JSON.parse(localStorage.getItem('jojo_member_session_v2') || 'null');
      return session && session.expiresAt > Date.now() && /^jm1_[A-Za-z0-9_-]{43}$/.test(session.token || '') ? session.token : '';
    } catch (_) { return ''; }
  };

  function activate() {
    for (const id of ['jojoLivePanel', 'jojoLibraryPanel', 'j20Community', 'j20Profile', 'j20Info', 'stAdminPage']) {
      const element = $(id);
      if (element) element.hidden = true;
    }
    panel.hidden = false;
    tab.setAttribute('aria-pressed', 'true');
    document.querySelectorAll('.jojoTabs button').forEach((button) => {
      if (button !== tab) button.setAttribute('aria-pressed', 'false');
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    loadCatalog();
  }
  tab.addEventListener('click', activate);

  // Deixa a navegação original da JOJO assumir o controle e fecha o painel PPV.
  for (const id of ['stHomeTab', 'jojoLibraryTab', 'jojoLiveTab', 'stListTab', 'j20CommunityTab', 'stTrustedTab', 'stAdminTab', 'j20InfoTab']) {
    $(id)?.addEventListener('click', () => {
      panel.hidden = true;
      tab.setAttribute('aria-pressed', 'false');
    }, { capture: true });
  }

  async function loadCatalog() {
    content.innerHTML = '<p class="jojo-ppv-status">Carregando ofertas disponíveis...</p>';
    try {
      const response = await fetch(`${VENDAS}/api/ppv/catalog`, { cache: 'no-store', mode: 'cors' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Catálogo indisponível.');
      renderProducts(data.products || []);
    } catch (error) {
      content.innerHTML = `<div class="jojo-ppv-empty">Não foi possível carregar as ofertas agora.<br><small>${esc(error.message)}</small><button type="button" id="jojoPpvRetry">Tentar novamente</button></div>`;
      $('jojoPpvRetry')?.addEventListener('click', loadCatalog);
    }
  }

  function renderProducts(products) {
    content.replaceChildren();
    if (!products.length) {
      content.innerHTML = '<div class="jojo-ppv-empty">Ainda não há eventos ou assinaturas publicados para venda.</div>';
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'jojo-ppv-grid';
    for (const product of products) {
      const card = document.createElement('article');
      card.className = 'jojo-ppv-card';
      card.dataset.productId = String(product.id || '');
      if (requestedProductId && String(product.id) === requestedProductId) card.classList.add('jojo-ppv-card--featured');
      const cover = document.createElement('div');
      cover.className = 'jojo-ppv-cover';
      if (product.poster_url) {
        const image = document.createElement('img');
        image.src = product.poster_url; image.alt = ''; image.loading = 'lazy';
        image.onerror = () => { image.remove(); cover.textContent = 'JOJO PPV'; };
        cover.append(image);
      } else cover.textContent = 'JOJO PPV';
      const body = document.createElement('div'); body.className = 'jojo-ppv-card-body';
      const title = document.createElement('h3'); title.textContent = product.name;
      const details = document.createElement('p'); details.className = 'jojo-ppv-meta';
      details.textContent = [product.event_title, product.event_date, product.billing_type === 'subscription' ? 'Assinatura' : 'Compra única'].filter(Boolean).join(' · ');
      const description = document.createElement('p'); description.className = 'jojo-ppv-description'; description.textContent = product.description || 'Acesso digital vinculado à sua conta JOJO.';
      const footer = document.createElement('div'); footer.className = 'jojo-ppv-footer';
      const price = document.createElement('strong'); price.textContent = money(product.price_cents);
      const buy = document.createElement('button'); buy.type = 'button'; buy.textContent = 'Comprar acesso';
      buy.addEventListener('click', () => beginCheckout(product, buy));
      footer.append(price, buy); body.append(title, details, description, footer); card.append(cover, body); grid.append(card);
    }
    content.append(grid);
    if (requestedProductId) {
      const selected = grid.querySelector(`[data-product-id="${CSS.escape(requestedProductId)}"]`);
      if (selected) {
        const notice = document.createElement('p');
        notice.className = 'jojo-ppv-selected-note';
        notice.textContent = 'Você escolheu este evento na JOJOVendas. Confira a oferta destacada e clique em “Comprar acesso” para continuar.';
        content.insertBefore(notice, grid);
        selected.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    const note = document.createElement('p'); note.className = 'jojo-ppv-legal';
    note.textContent = 'O pagamento é processado pela JojoVendas. Acesso liberado somente após confirmação do Mercado Pago. A reprodução será conectada ao player PPV em uma etapa própria.';
    content.append(note);
  }

  async function beginCheckout(product, button) {
    const token = sessionToken();
    if (!token) {
      alert('Sua sessão JOJO Library não está válida. Saia e entre novamente para comprar.');
      return;
    }
    const old = button.textContent; button.disabled = true; button.textContent = 'Validando conta...';
    try {
      const response = await fetch(`${VENDAS}/api/ppv/session/exchange`, {
        method: 'POST', mode: 'cors', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, product_id: product.id })
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.checkout_url) throw new Error(data.message || 'Não foi possível validar a conta.');
      location.href = data.checkout_url;
    } catch (error) {
      alert(error.message || 'Falha ao conectar com a JojoVendas.');
      button.disabled = false; button.textContent = old;
    }
  }
  // Link vindo da vitrine principal da JOJOVendas: abrir direto a aba PPVs.
  if (requestedProductId) activate();

})();
