// JOJO Library · reusable manual video search
// Searches open the selected provider's public results page. No result is linked or approved automatically.
const PROVIDERS = {
  okru: { label: 'OK.ru', domain: 'ok.ru/video', search: q => 'https://ok.ru/search/content?st.query=' + encodeURIComponent(q) },
  bilibili: { label: 'Bilibili', domain: 'bilibili.tv/en/video', search: q => 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(q) },
  dailymotion: { label: 'Dailymotion', domain: 'dailymotion.com/video', search: q => 'https://www.dailymotion.com/search/' + encodeURIComponent(q) + '/videos' },
  youku: { label: 'Youku', domain: 'v.youku.com/v_show', search: q => 'https://so.youku.com/search_video/q_' + encodeURIComponent(q) },
  archive: { label: 'Internet Archive', domain: 'archive.org/details', search: q => 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(q) + '&fl[]=identifier,title,description&output=html' },
  youtube: { label: 'YouTube', domain: 'youtube.com/watch', search: q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) }
};
const el = (tag, text = '', cls = '') => { const node = document.createElement(tag); node.textContent = text; if (cls) node.className = cls; return node; };
const label = (text, input) => { const node = el('label', text); node.append(input); return node; };
const validHttps = value => {
  try { const url = new URL(String(value || '').trim()); return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url.href : ''; }
  catch (_) { return ''; }
};

export function mountManualVideoSearch(host, options = {}) {
  if (!host) throw new Error('Área de busca indisponível.');
  if (host.dataset.jojoManualSearch === '1') return host.__jojoManualVideoSearch;
  host.dataset.jojoManualSearch = '1';
  const root = el('section', '', 'jojoManualVideoSearch');
  const heading = el('strong', options.heading || '🔎 Buscar vídeos manualmente');
  const intro = el('p', 'Escolha como pesquisar e a plataforma. A busca abre resultados externos; nenhum vídeo é associado automaticamente.');
  const fields = el('div', '', 'jojoManualVideoSearchFields');
  const method = document.createElement('select');
  method.add(new Option('Busca direta na plataforma', 'platform'));
  method.add(new Option('Busca avançada no Google (site da plataforma)', 'google'));
  const provider = document.createElement('select');
  for (const [key, item] of Object.entries(PROVIDERS)) provider.add(new Option(item.label, key));
  const title = document.createElement('input');
  title.type = 'search'; title.maxLength = 200; title.placeholder = 'Nome do show / evento'; title.value = String(options.title || '');
  const date = document.createElement('input');
  date.type = 'date'; date.value = /^\d{4}-\d{2}-\d{2}$/.test(String(options.date || '')) ? options.date : '';
  fields.append(label('Método de busca', method), label('Plataforma de vídeo', provider), label('Show / evento', title), label('Data do evento', date));
  const actions = el('div', '', 'jojoManualVideoSearchActions');
  const search = el('button', 'Buscar vídeos', 'act primary'); search.type = 'button';
  const resultLink = el('a', 'Abrir resultados da busca ↗', 'act secondary'); resultLink.target = '_blank'; resultLink.rel = 'noopener noreferrer'; resultLink.hidden = true;
  const status = el('p', 'A busca apenas abre resultados externos. Confira o show, a data e se o vídeo é integral.', 'jojoManualVideoSearchStatus');
  const url = document.createElement('input'); url.type = 'url'; url.maxLength = 700; url.placeholder = 'Cole aqui a URL HTTPS individual do vídeo que você escolheu';
  const add = el('button', options.addLabel || 'Adicionar link ao editor', 'act secondary'); add.type = 'button';
  const addRow = el('div', '', 'jojoManualVideoSearchAdd'); addRow.append(url, add);
  actions.append(search, resultLink); root.append(heading, intro, fields, actions, status, addRow); host.append(root);
  function queryText() {
    const company = typeof options.getCompany === 'function' ? options.getCompany() : options.company;
    const name = typeof options.getTitle === 'function' ? options.getTitle() : title.value;
    const day = typeof options.getDate === 'function' ? options.getDate() : date.value;
    return [company, name || title.value, day || date.value, 'wrestling full show'].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }
  function refresh() {
    title.value = String(typeof options.getTitle === 'function' ? options.getTitle() || '' : title.value);
    const value = String(typeof options.getDate === 'function' ? options.getDate() || '' : date.value);
    date.value = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  }
  search.addEventListener('click', function () {
    const term = queryText();
    if (!term) { status.textContent = 'Informe o nome do show ou evento antes de pesquisar.'; title.focus(); return; }
    const item = PROVIDERS[provider.value];
    const destination = method.value === 'google'
      ? 'https://www.google.com/search?q=' + encodeURIComponent('site:' + item.domain + ' ' + term)
      : item.search(term);
    resultLink.href = destination; resultLink.hidden = false; resultLink.click();
    status.textContent = 'Busca aberta em ' + item.label + '. Confira o resultado e cole a URL individual abaixo; não use link de perfil ou página de categoria.';
  });
  add.addEventListener('click', async function () {
    const direct = validHttps(url.value);
    if (!direct) { status.textContent = 'Cole uma URL HTTPS válida de um vídeo individual.'; url.focus(); return; }
    if (typeof options.onAdd !== 'function') { status.textContent = 'O editor não disponibilizou a ação de adicionar o link.'; return; }
    add.disabled = true;
    try { const message = await options.onAdd(direct); status.textContent = message || 'Link inserido no editor. Confira a reprodução e confirme manualmente ao salvar.'; url.value = ''; }
    catch (error) { status.textContent = error && error.message ? error.message : 'Não foi possível inserir este link.'; }
    finally { add.disabled = false; }
  });
  const api = { root, refresh, provider, method, title, date, url, status };
  host.__jojoManualVideoSearch = api;
  return api;
}
