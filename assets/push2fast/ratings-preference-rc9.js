const root = document.documentElement;
const guestKey = 'jojo_rc9_hide_ratings_guest';
const memberKey = id => 'jojo_rc9_hide_ratings_' + id;
const pendingKey = id => memberKey(id) + '_pending';
const read = key => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, value); } catch {}
};
const remove = key => {
  try { localStorage.removeItem(key); } catch {}
};

let account, api, saving = false;
let hidden = read(guestKey) === '1';

export function ratingsHidden() {
  return hidden;
}

function apply(value, resetReveal = true) {
  hidden = value;
  root.dataset.ratings = hidden ? 'hidden' : 'visible';
  if (resetReveal) document.querySelectorAll('.rc9-revealed').forEach(el => el.classList.remove('rc9-revealed'));
  if (hidden) document.querySelectorAll('.rc9-private-form').forEach(el => el.open = false);
  for (const button of document.querySelectorAll('[data-rating-toggle]')) {
    button.textContent = hidden ? 'Mostrar notas' : 'Ocultar notas';
    button.setAttribute('aria-pressed', String(hidden));
  }
}

export function applyRatingAccount(id, serverValue, call) {
  if (!id) return;
  const changed = account !== id;
  account = id;
  api = call;
  if (saving && !changed) return;
  const local = read(memberKey(id));
  const queued = read(pendingKey(id));
  if (queued !== null) {
    const next = queued === '1';
    if (next !== hidden || root.dataset.ratings === 'pending') apply(next);
    confirmPreference(id, next).catch(() => {});
    return;
  }
  if (typeof serverValue === 'boolean') write(memberKey(id), serverValue ? '1' : '0');
  const next = typeof serverValue === 'boolean' ? serverValue : local === '1';
  if (changed || next !== hidden || root.dataset.ratings === 'pending') apply(next);
}

async function confirmPreference(id, value) {
  saving = true;
  try {
    const response = await api('community_rc9_preference', {hidden:value});
    if (id !== account) return;
    if (response.hidden !== value) throw Error('Preferência não confirmada pela Oracle');
    write(memberKey(id), value ? '1' : '0');
    remove(pendingKey(id));
  } finally {
    saving = false;
  }
}

function ratingButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.ratingToggle = '';
  button.textContent = hidden ? 'Mostrar notas' : 'Ocultar notas';
  button.setAttribute('aria-pressed', String(hidden));
  return button;
}

export {ratingButton};

export function ratingReveal(section) {
  const notice = document.createElement('div');
  notice.className = 'rc9-ratings-notice';
  const text = document.createElement('p');
  text.textContent = 'As notas estão ocultas pelas suas preferências.';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Revelar nesta área';
  button.onclick = () => section.classList.add('rc9-revealed');
  notice.append(text, button);
  section.classList.add('rc9-ratings-area');
  section.prepend(notice);
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-rating-toggle]');
  if (!button || saving) return;
  const next = !hidden;
  if (!account) {
    write(guestKey, next ? '1' : '0');
    apply(next);
    return;
  }
  const id = account;
  button.disabled = true;
  const before = hidden;
  write(pendingKey(id), next ? '1' : '0');
  apply(next);
  try {
    await confirmPreference(id, next);
  } catch {
    if (id === account) {
      // Preserve the requested preference in this browser if the API is offline.
      write(memberKey(id), next ? '1' : '0');
      const note = document.getElementById('rc9PreferenceStatus');
      if (note) note.textContent = 'Preferência aplicada neste navegador. A conta ainda não foi sincronizada.';
    } else {
      apply(before);
    }
  } finally {
    saving = false;
    button.disabled = false;
  }
});
window.addEventListener('storage', event => {
  if (event.key === (account ? memberKey(account) : guestKey)) apply(event.newValue === '1');
});
if (root.dataset.ratings !== 'pending') apply(hidden);
