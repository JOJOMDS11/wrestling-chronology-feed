// JOJO TV phone pairing approval with QR-link and manual TV-code entry.
(() => {
  'use strict';
  const API = 'https://jojovendas.vercel.app';
  const params = new URLSearchParams(location.search);
  let userCode = '';
  const form = document.getElementById('pairForm');
  const qrForm = document.getElementById('qrForm');
  const qrInput = document.getElementById('tvCodeInput');
  const pairStep = document.getElementById('pairStep');
  const memberInput = document.getElementById('memberCode');
  const button = document.getElementById('approveButton');
  const continueButton = document.getElementById('continueButton');
  const status = document.getElementById('status');
  const shownCode = document.getElementById('deviceCode');
  const heading = document.getElementById('heading');

  function normalizeTvCode(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  }
  function formattedTvCode(raw) {
    return raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
  }
  function setStatus(message, state = '') {
    status.textContent = message;
    status.dataset.state = state;
  }
  function activateCode(raw, fromUrl = false) {
    const normalized = normalizeTvCode(raw);
    if (normalized.length !== 8) {
      setStatus('O código da TV precisa ter 8 letras ou números. Confira a tela da televisão.', 'error');
      qrInput.focus();
      return false;
    }
    userCode = normalized;
    shownCode.textContent = formattedTvCode(normalized);
    qrForm.classList.add('hidden');
    pairStep.classList.remove('hidden');
    heading.textContent = 'Conectar esta TV à sua conta';
    setStatus(fromUrl
      ? 'QR Code reconhecido. Agora digite seu código individual da JOJO Library.'
      : 'Código da TV informado. Agora digite seu código individual da JOJO Library.');
    memberInput.focus();
    return true;
  }

  const fromUrl = params.get('code') || '';
  if (window.history && window.history.replaceState && location.search) {
    window.history.replaceState(null, '', location.pathname);
  }
  qrForm.addEventListener('submit', event => {
    event.preventDefault();
    activateCode(qrInput.value, false);
  });
  if (fromUrl) {
    if (!activateCode(fromUrl, true)) qrInput.value = String(fromUrl).slice(0, 9);
  } else {
    setStatus('Leia o QR Code da TV ou digite manualmente os 8 caracteres mostrados na televisão.');
    qrInput.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!userCode) {
      setStatus('Primeiro informe o código exibido na televisão.', 'error');
      qrInput.focus();
      return;
    }
    const memberCode = String(memberInput.value || '').trim();
    if (!memberCode || memberCode.length > 128) {
      setStatus('Digite seu código individual da JOJO Library.', 'error');
      memberInput.focus();
      return;
    }
    button.disabled = true;
    continueButton.disabled = true;
    setStatus('Validando sua conta JOJO Library e vinculando a televisão…');
    try {
      const response = await fetch(`${API}/api/tv/pair/approve`, {
        method: 'POST', mode: 'cors', cache: 'no-store', credentials: 'omit',
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        body: JSON.stringify({ user_code: userCode, member_code: memberCode }),
      });
      const data = await response.json().catch(() => ({ success: false }));
      if (!response.ok || !data.success || data.status !== 'approved') {
        let message = data.message || `Não foi possível aprovar esta TV (HTTP ${response.status}).`;
        if (response.status === 429) message += ' Gere um novo código na TV somente depois de corrigir a causa.';
        if (response.status === 404 || response.status === 410) message += ' Volte à TV e gere um novo QR Code.';
        throw new Error(message);
      }
      memberInput.value = '';
      pairStep.classList.add('hidden');
      heading.textContent = 'TV conectada com sucesso';
      setStatus('Aprovado! Volte à televisão. Ela concluirá o vínculo automaticamente.', 'success');
    } catch (error) {
      setStatus(error && error.message ? error.message : 'Falha de conexão. Confira a rede e tente novamente.', 'error');
      memberInput.focus();
    } finally {
      button.disabled = false;
      continueButton.disabled = false;
    }
  });
})();
