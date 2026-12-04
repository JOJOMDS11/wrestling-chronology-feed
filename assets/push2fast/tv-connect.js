// JOJO TV phone pairing approval. The member code is submitted once over HTTPS
// and is never put in a URL, local storage, cookies, or console output.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const params = new URLSearchParams(location.search);
  const userCode = String(params.get('code') || '').trim().toUpperCase();
  // Remove the one-time pairing code from the visible URL and browser history.
  if (window.history && window.history.replaceState) window.history.replaceState(null, '', location.pathname);
  const form = document.getElementById('pairForm');
  const input = document.getElementById('memberCode');
  const button = document.getElementById('approveButton');
  const status = document.getElementById('status');
  const shownCode = document.getElementById('deviceCode');
  const heading = document.getElementById('heading');

  function setStatus(message, state = '') {
    status.textContent = message;
    status.dataset.state = state;
  }

  if (!/^[A-Z0-9-]{6,16}$/.test(userCode)) {
    heading.textContent = 'QR Code inválido ou expirado';
    shownCode.textContent = '—';
    form.classList.add('hidden');
    setStatus('Volte à JOJO TV e gere um novo QR Code de conexão.', 'error');
    return;
  }
  shownCode.textContent = userCode;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const memberCode = String(input.value || '').trim();
    if (!memberCode || memberCode.length > 128) {
      setStatus('Digite seu código individual da JOJO Library.', 'error');
      input.focus();
      return;
    }
    button.disabled = true;
    setStatus('Validando sua conta e vinculando a televisão…');
    try {
      const response = await fetch(`${API}/api/tv/pair/approve`, {
        method: 'POST',
        mode: 'cors',
        cache: 'no-store',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
        body: JSON.stringify({ user_code: userCode, member_code: memberCode }),
      });
      const data = await response.json().catch(() => ({ success: false }));
      if (!response.ok || !data.success || data.status !== 'approved') {
        const message = data.message || (response.status === 404 || response.status === 405
          ? 'O pareamento de TVs ainda não foi habilitado na JOJOVendas.'
          : `Não foi possível aprovar esta TV (HTTP ${response.status}).`);
        throw new Error(message);
      }
      input.value = '';
      form.classList.add('hidden');
      heading.textContent = 'TV conectada com sucesso';
      setStatus('Aprovado! Volte à televisão. Ela concluirá o vínculo automaticamente.', 'success');
    } catch (error) {
      input.value = '';
      input.focus();
      setStatus(error && error.message ? error.message : 'Falha ao conectar. Gere outro QR Code e tente novamente.', 'error');
    } finally {
      // Clear the sensitive credential whether the request succeeds or fails.
      input.value = '';
      button.disabled = false;
    }
  });
})();
