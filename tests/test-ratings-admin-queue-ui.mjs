import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync('assets/push2fast/admin-mega21.js', 'utf8');
const adminEntry = readFileSync('assets/push2fast/admin1937.js', 'utf8');
const notes = readFileSync('assets/push2fast/notes-rc6.js', 'utf8');
const core = readFileSync('assets/push2fast/core.js', 'utf8');
const index = readFileSync('index.html', 'utf8');

test('Ratings exposes one direct-publication action with confirmed totals', () => {
  assert.match(admin, /B\('PUBLICAR DIRETO',publishExisting\)/);
  assert.match(admin, /api\(R,'ratings_publish_plan'\)/);
  assert.match(admin, /Number\(out\.linkedNow\)/);
  assert.match(admin, /api\(R,'ratings_publish_event',\{event_id:item\.event_id\}\)/);
  assert.match(admin, /item\.approved/);
  assert.ok(admin.includes("publishBar.value=Math.round(processed/total*100)"));
  assert.doesNotMatch(admin, /Publicar aprovações já registradas/);
  assert.doesNotMatch(admin, /B\('Salvar WON'/);
});

test('Ratings configuration saves both the WON and local-base switches', () => {
  assert.match(admin, /kind:'won',enabled:won\.checked/);
  assert.match(admin, /kind:'local',enabled:local\.checked/);
  assert.match(admin, /B\('Salvar configuração',saveConfig\)/);
  assert.match(admin, /B\('Atualizar progresso',load\)/);
});

test('notes synchronization reports queue counts before and after starting', () => {
  assert.match(admin, /api\(R,'notes_status'\)/);
  assert.match(admin, /api\(R,'notes_run'\)/);
  assert.match(admin, /Na fila:/);
  assert.match(admin, /Em execução:/);
  assert.match(admin, /Concluídas:/);
  assert.match(admin, /Com falha:/);
  assert.match(admin, /A Oracle aceitou/);
  assert.match(admin, /B\('Sincronizar agora'/);
  assert.match(admin, /B\('Atualizar progresso'/);
});

test('imported show notes can be selected and sent to the existing catalog sync action', () => {
  assert.match(admin, /Notas de show importadas/);
  assert.match(admin, /community_rc9_ratings_rows/);
  assert.match(admin, /item\.ratingType!=='event'/);
  assert.match(admin, /Preencher shows selecionados/);
  assert.match(admin, /R\.jcCall\('sync',\{events\}\)/);
});

test('all entry-point imports and the page use the new cache version', () => {
  const version = '20261207ratingsadminqueue1';
  assert.ok(adminEntry.includes("admin-mega21.js?v=" + version));
  assert.ok(adminEntry.includes("notes-rc6.js?v=" + version));
  assert.ok(notes.includes("admin-mega21.js?v=" + version));
  assert.ok(core.includes("admin1937.js?v=" + version));
  assert.ok(index.includes("core.js?v=" + version));
});
