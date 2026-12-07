import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, admin, server, watch, watchUi, ppv] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/ppv-admin.js', import.meta.url), 'utf8'),
  readFile(new URL('../jojovendas/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/ppv-watch.js', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/watchparty-ui.js', import.meta.url), 'utf8'),
  readFile(new URL('../assets/push2fast/ppv.js', import.meta.url), 'utf8')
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
  assert.match(html, /id="jojoPpvCreateEventFromOffer"/);
  assert.match(admin, /pendingProductEventTitle=typed\|\|'__CUSTOM_EVENT__'/);
  assert.match(admin, /Cadastrar evento novo: '\+query/);
  assert.match(admin, /pendingProductEventTitle=query/);
  assert.match(admin, /shouldSelectCreatedEvent/);
  assert.match(admin, /setOfferEventDateTime\(targetId,selected\)/);
});

test('SALAS creates a simple friend room with only its name; videos are selected after entering', () => {
  assert.match(watchUi, /Criar sala ou entrar com código/);
  assert.match(watchUi, /NOME DA SALA/);
  assert.match(watchUi, /nameLabel\.append\(E\('span', '', 'NOME DA SALA'\), name\)/);
  assert.doesNotMatch(watchUi, /startAt\.type = 'datetime-local'|DIA E HORÁRIO · BRASÍLIA|source\.placeholder = 'Cole o link do YouTube/);
  assert.match(watchUi, /is_private: privacy\.value !== 'public'/);
  assert.match(watchUi, /Pública · aparece na lista de salas/);
  assert.match(watchUi, /SENHA \(OPCIONAL\)/);
  assert.match(watchUi, /Agora escolha um vídeo do acervo/);
  assert.match(watchUi, /password: secret/);
  assert.match(watchUi, /password: joinPassword\.value/);
  assert.match(watch, /watchparty-ui\.js\?v=20261206hostsync1/);
});

test('PPVs ended by auto-close move to the public archive and are removed from active offers', () => {
  assert.match(ppv, /function isArchivedProduct\(product\)/);
  assert.match(ppv, /activeProducts=orderedProducts\\(products\\.filter\\(product=>!isArchivedProduct\\(product\\)\\)\\)/);
  assert.doesNotMatch(ppv, /archiveView/);
  assert.doesNotMatch(ppv, /▣ Arquivos/);
  assert.match(server, /e\.watch_ended_at, e\.archived_at/);
  assert.match(server, /e\.access_close_at<=NOW\(\)/);
  assert.match(server, /e\.watch_ended_at IS NOT NULL OR e\.archived_at IS NOT NULL/);
});

console.log('PASS: custom event creation, subscription coverage, simple SALAS creation and PPV archive.');
