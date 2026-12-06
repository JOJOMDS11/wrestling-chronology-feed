import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const root = new URL('../', import.meta.url);
const [html, admin, server] = await Promise.all([
  readFile(new URL('index.html', root), 'utf8'),
  readFile(new URL('assets/push2fast/ppv-admin.js', root), 'utf8'),
  readFile(new URL('jojovendas/server.js', root), 'utf8')
]);
const require = createRequire(import.meta.url);
const coverage = require('../jojovendas/ppv-coverage.js');

test('event company and show/brand are editable free-text fields with required Brasília date and time', () => {
  const company = html.match(/<label>Empresa<input[^>]*id="jojoPpvCompany"[^>]*>/);
  const show = html.match(/<label>Show \/ marca<input[^>]*id="jojoPpvShow"[^>]*>/);
  assert.ok(company, 'company field exists');
  assert.ok(show, 'show/brand field exists');
  assert.match(company[0], /type="text"/);
  assert.match(company[0], /required/);
  assert.match(show[0], /type="text"/);
  assert.doesNotMatch(show[0], /required/);
  assert.match(show[0], /autocomplete="off"/);
  assert.match(html, /id="jojoPpvDate" type="date" required/);
  assert.match(html, /id="jojoPpvStarts" type="datetime-local" required/);
  assert.match(html, /Horário do evento.*Brasília/);
  assert.doesNotMatch(admin, /Digite o nome do show ou brand/);
});

test('subscriptions are created as empty plans, then assigned from active plans on each event', () => {
  assert.doesNotMatch(html, /id="jojoPpvScopeWrap"|id="jojoPpvEditScopeWrap"|id="jojoPpvCoverageWrap"|id="jojoPpvEditCoverageWrap"/);
  assert.doesNotMatch(admin, /function renderCoveragePicker|Companhias inteiras|Shows \/ brands individuais|Categorias de evento/);
  assert.match(html, /id="jojoPpvEventSubscriptionsToggle" type="button" aria-expanded="false"/);
  assert.match(admin, /jojoPpvEventSubscriptionsToggle/);
  assert.match(html, /Assinaturas ativas que você criou/);
  assert.match(html, /somente as assinaturas que você criou e que estão ativas/i);
  assert.match(html, /Assinaturas que cobrem este evento/);
  assert.doesNotMatch(html, /Companhias inteiras|Shows \/ brands individuais|Categorias de evento/);

  const createStart = admin.indexOf("  function syncNewProductMode()");
  const createEnd = admin.indexOf("  ['jojoPpvProductName'", createStart);
  const createFlow = admin.slice(createStart, createEnd);
  assert.match(createFlow, /billing==='subscription'\?'custom':'event'/);
  assert.match(createFlow, /scope_key:billing==='subscription'\?'coverage:events':null/);
  assert.match(createFlow, /coverage_rules:\[\]/);
  assert.match(createFlow, /Crie seu plano de assinatura aqui/);
  assert.doesNotMatch(createFlow, /Marque pelo menos uma companhia|Selecione o show\/marca ou grupo/);

  assert.match(admin, /state\.products\.filter\(p=>p\.billing_type==='subscription'&&p\.active===true&&!p\.deleted_at\)/);
  assert.match(admin, /\/api\/library\/ppv-admin\/events\/coverage/);
});

test('all PPV creation and edit price inputs accept R$ 0,00', () => {
  for (const id of ['jojoPpvPrice','jojoPpvEditPrice','jojoPpvEventOfferPrice']) {
    const input = html.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>'));
    assert.ok(input, id + ' exists');
    assert.match(input[0], /min="0"/, id + ' minimum must be zero');
    assert.match(input[0], /step="0\.01"/, id + ' supports cents');
  }
  assert.match(admin, /price<0/);
  assert.doesNotMatch(admin, /price<1|preço mínimo da oferta é R\$ 1,00/i);

  const saveStart = server.indexOf("app.post('/api/library/ppv-admin/products/save'");
  const saveEnd = server.indexOf("app.post('/api/library/ppv-admin/products/delete'", saveStart);
  const save = server.slice(saveStart, saveEnd);
  assert.match(save, /normalizedPrice[^\n]*replace\(\/\\s\/g, ''\)\.replace\(',', '\.'\)/);
  assert.match(save, /cents < 0/);
  assert.doesNotMatch(save, /cents < 100/);

  const legacyStart = server.indexOf("app.post('/api/admin/ppv/products'");
  const legacyEnd = server.indexOf("app.post('/api/admin/ppv/products/:id/toggle'", legacyStart);
  const legacy = server.slice(legacyStart, legacyEnd);
  assert.match(legacy, /cents < 0/);
  assert.doesNotMatch(legacy, /cents < 100/);
  assert.match(legacy, /access_months/);
});

test('an empty subscription plan is valid and can later be assigned to events', () => {
  const saveStart = server.indexOf("app.post('/api/library/ppv-admin/products/save'");
  const saveEnd = server.indexOf("app.post('/api/library/ppv-admin/products/delete'", saveStart);
  const save = server.slice(saveStart, saveEnd);
  assert.match(save, /\(scope === 'custom' && billing !== 'subscription'\)/);
  assert.doesNotMatch(save, /scope === 'custom'.*coverageRules\.some/);
  assert.match(save, /scope === 'custom' \? 'coverage:custom'/);
  assert.match(save, /billing === 'subscription'.*months < 1.*months > 120/s);

  const none = { scope_type: 'custom', scope_key: 'coverage:custom', coverage_rules: [] };
  const event = { event_id: 'show-1', company: 'wwe', show_name: 'Raw', event_type: 'weekly' };
  assert.equal(coverage.entitlementCoversEvent(none, event), false, 'an empty plan grants no event until assigned');
  assert.equal(coverage.entitlementCoversEvent({
    ...none, coverage_rules: [{ type: 'event', event_id: 'show-1' }]
  }, event), true, 'an explicitly included event is covered');
  assert.equal(coverage.entitlementCoversEvent({
    ...none, coverage_rules: [
      { type: 'event', event_id: 'show-1' },
      { type: 'exclude_event', event_id: 'show-1' }
    ]
  }, event), false, 'an event exclusion takes precedence');
});

test('event assignment updates only active plans and synchronizes members who already own them', () => {
  const start = server.indexOf("app.post('/api/library/ppv-admin/events/coverage'");
  const end = server.indexOf("app.post('/api/library/ppv-admin/watch/rotate'", start);
  const route = server.slice(start, end);
  assert.match(route, /billing_type='subscription' AND active=TRUE AND deleted_at IS NULL/);
  assert.match(route, /type: item\.include === true \? 'event' : 'exclude_event'/);
  assert.match(route, /UPDATE public\.ppv_products SET coverage_rules/);
  assert.match(route, /SELECT id, coverage_rules FROM public\.ppv_entitlements/);
  assert.match(route, /WHERE product_id=\$1::uuid AND status='active'/);
  assert.match(route, /UPDATE public\.ppv_entitlements SET coverage_rules/);
  assert.match(route, /entitlementsUpdated/);
});

console.log('PASS: subscriptions are plan-first, free-price enabled, and event links update existing entitlements.');
