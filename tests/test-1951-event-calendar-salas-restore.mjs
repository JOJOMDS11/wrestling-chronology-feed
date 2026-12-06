import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, admin, server, watch, watchUi] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/ppv-admin.js', import.meta.url), 'utf8'),
  readFile(new URL('../jojovendas/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/ppv-watch.js', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/watchparty-ui.js', import.meta.url), 'utf8')
]);

test('event creation keeps free-text company, show and event title', () => {
  assert.match(html, /id="jojoPpvCompany" type="text" autocomplete="off" required/);
  assert.match(html, /id="jojoPpvShow" type="text" autocomplete="off" maxlength/);
  assert.doesNotMatch(html, /id="jojoPpvShow"[^>]*required/);
  assert.match(html, /id="jojoPpvTitle" type="text" autocomplete="off" required/);
  assert.match(html, /placeholder="Digite a empresa ou competição \(ex\.: WWE, Brasileirão\)"/);
  assert.match(html, /placeholder="Digite o show, marca ou confronto \(ex\.: Inter x Aimoré\)"/);
  assert.match(admin, /jojoPpvCompany'\)\.value=item\?\.company\|\|''/);
  assert.doesNotMatch(admin, /Digite o nome do show ou brand/);
});

test('purchase offers show a native date calendar and Brasília time side by side, including edit mode', () => {
  assert.match(html, /Data do evento<input id="jojoPpvDate" type="date" required/);
  assert.match(html, /Horário do evento \(Brasília\)<input id="jojoPpvStarts" type="datetime-local" required/);
  assert.match(html, /class="jojo-ppv-event-date-pair" id="jojoPpvEventDateWrap"><label>Data do evento<input id="jojoPpvProductEventDate" type="date" required><\/label><label>Horário de início \(Brasília\)<input id="jojoPpvProductEventTime" type="time" required/);
  assert.match(html, /class="jojo-ppv-event-date-pair" id="jojoPpvEditEventDateWrap"><label>Data do evento<input id="jojoPpvEditEventDate" type="date" required><\/label><label>Horário de início \(Brasília\)<input id="jojoPpvEditEventTime" type="time" required/);
  assert.match(admin, /function setOfferEventDateTime\(prefix,event\)/);
  assert.match(admin, /fromInput\(eventDate\+'T'\+eventTime\)/);
  assert.match(server, /event_starts_at=\$3::timestamptz/);
});

test('an event outside the catalog can be typed, created from the offer search and selected automatically', () => {
  assert.match(html, /id="jojoPpvTitle" type="text" autocomplete="off" required/);
  assert.match(html, /O nome é livre: digite diretamente qualquer evento/);
  assert.match(admin, /Cadastrar evento novo: '\+query/);
  assert.match(admin, /pendingProductEventTitle=query/);
  assert.match(admin, /shouldSelectCreatedEvent/);
  assert.match(admin, /setOfferEventDateTime\(targetId,selected\)/);
});

test('SALAS create-room form remains the previous name + date/time + optional admin link flow', () => {
  assert.match(watchUi, /Criar sala ou entrar com código/);
  assert.match(watchUi, /NOME DA SALA/);
  assert.match(watchUi, /nameLabel\.append\(E\('span', '', 'NOME DA SALA'\), name\)/);
  assert.match(watchUi, /startAt\.type = 'datetime-local'/);
  assert.match(watchUi, /DIA E HORÁRIO · BRASÍLIA/);
  assert.match(watchUi, /if \(rt\.jojoIsAdmin\(\)\) createBox\.append\(sourceLabel\)/);
  assert.match(watch, /watchparty-ui\.js\?v=20261206subscriptioneventflow2/);
});

console.log('PASS: free-text event entry, calendar controls and SALAS create-room form preserved.');
