// Embedded JOJO Library login for JOJO WATCH.
// The individual access code is sent only to the JOJOVendas backend; it is never stored.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const $ = id => document.getElementById(id);
  const parts = location.pathname.split('/').filter(Boolean);
  const workersRoute = parts.length === 3 && parts[0] === 'e';
  const hostToken = String(workersRoute ? parts[1] : (location.hostname.split('.')[0] || '')).toLowerCase();
  const pathToken = String(workersRoute ? parts[2] : (parts[0] || ''));
  const sessionKey = `jojo_watch_session:${hostToken}:${pathToken}`;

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

  const form = $('jwLoginForm');
  if (!form) return;
  const codeInput = $('jwLoginCode');
  const button = $('jwLoginSubmit');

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
      // The backend performs Oracle login, checks the event entitlement, and returns
      // a 90-second, single-use ticket. No Oracle member token reaches this browser.
      const issued = await post('/api/ppv/watch/login', {
        host_token: hostToken, path_token: pathToken, code
      });
      const redeemed = await post('/api/ppv/watch/redeem', {
        host_token: hostToken, path_token: pathToken, ticket: issued.ticket
      });
      if (!/^[-A-Za-z0-9_]{40,100}$/.test(String(redeemed.session_token || ''))) {
        throw new Error('A JOJOVendas não retornou uma sessão de reprodução válida.');
      }
      try {
        // Remove a sessão antiga do localStorage para ela não ter prioridade sobre o login recém-validado.
        localStorage.removeItem(sessionKey);
        sessionStorage.setItem(sessionKey, redeemed.session_token);
      } catch (_) { throw new Error('O navegador bloqueou o armazenamento da sessão. Permita o armazenamento nesta página e tente novamente.'); }
      codeInput.value = '';
      message('Login confirmado. Abrindo o player…');
      // Reload lets the original player script resume using its established session key.
      location.reload();
    } catch (error) {
      codeInput.value = '';
      codeInput.focus();
      message(error?.message || 'Não foi possível entrar no JOJO WATCH. Tente novamente.');
    } finally {
      button.disabled = false;
    }
  });
})();
