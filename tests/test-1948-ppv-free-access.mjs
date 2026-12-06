import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const [html, admin, shop, server] = await Promise.all([
  readFile(new URL('index.html', root), 'utf8'),
  readFile(new URL('assets/push2fast/ppv-admin.js', root), 'utf8'),
  readFile(new URL('assets/push2fast/ppv.js', root), 'utf8'),
  readFile(new URL('jojovendas/server.js', root), 'utf8')
]);

test('event, new-offer, and edit-offer price fields accept exactly R$ 0.00', () => {
  for (const id of ['jojoPpvEventOfferPrice','jojoPpvPrice','jojoPpvEditPrice']) {
    const match = html.match(new RegExp('id="' + id + '"[^>]*'));
    assert.ok(match, id + ' field exists');
    assert.match(match[0], /min="0"/, id + ' minimum must be zero');
    assert.match(match[0], /step="0\.01"/, id + ' supports cent values');
  }
});

test('admin forms reject only negative prices, not free offers', () => {
  assert.match(admin, /price<0/);
  assert.match(admin, /Use R\$ 0,00 para liberar gratuitamente/);
  assert.doesNotMatch(admin, /price<1|preço mínimo da oferta é R\$ 1,00/i);
});

test('server saves zero-cent PPV products and blocks negative prices', () => {
  assert.match(server, /const hasPrice = priceRaw != null && String\(priceRaw\)\.trim\(\) !== ''/);
  assert.match(admin, /if\(!rawPrice\)/);
  assert.match(server, /cents < 0/);
  assert.doesNotMatch(server, /cents < 100/);
  const legacy = server.slice(server.indexOf("app.post('/api/admin/ppv/products'"), server.indexOf("app.post('/api/admin/ppv/products/:id/toggle'"));
  assert.equal((legacy.match(/const hasPrice = priceRaw/g)||[]).length, 2, 'legacy create and edit handlers must both validate explicit prices');
});

test('active members can claim zero-price offers without generating a PIX order', () => {
  const route = server.slice(server.indexOf("app.post('/api/ppv/library/free-access'"), server.indexOf("// Library -> Watch: short-lived", server.indexOf("app.post('/api/ppv/library/free-access'")));
  assert.match(route, /ppvLibraryAuth\(false\)/);
  assert.match(route, /Number\(product\.price_cents\) !== 0/);
  assert.match(route, /ppv_entitlements/);
  assert.match(route, /product_id/);
  assert.match(route, /coverage_rules/);
  assert.match(route, /FREE_OFFER/);
  assert.match(route, /pg_advisory_xact_lock/);
  assert.match(route, /access_months/);
  assert.match(route, /access_days/);
  const order = server.slice(server.indexOf("app.post('/api/ppv/create-order'"), server.indexOf('// JOJO PPV / JOJO WATCH PHASE 1'));
  assert.match(order, /PPV_FREE_ACCESS/);
  assert.match(order, /price_cents\) <= 0/);
});

test('store labels zero-price products as free and provides a no-checkout claim action', () => {
  assert.match(shop, /state:.*'free'/);
  assert.match(shop, /Acessar gratuitamente/);
  assert.match(shop, /claimFreeAccess\(product,action\)/);
  assert.match(shop, /\/api\/ppv\/library\/free-access/);
  assert.match(shop, /GRÁTIS/);
  assert.match(shop, /a\.product_id\)===String\(product\.id\)/);
  assert.doesNotMatch(shop, /if\(state\.state==='free'\).*beginCheckout/);
});
console.log('PASS: R$ 0,00 offers are free-claimable; paid PPV checkout stays protected.');
