import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const admin = readFileSync('assets/push2fast/admin-mega21.js', 'utf8');
const adminEntry = readFileSync('assets/push2fast/admin1937.js', 'utf8');
const notes = readFileSync('assets/push2fast/notes-rc6.js', 'utf8');
const core = readFileSync('assets/push2fast/core.js', 'utf8');
const community = readFileSync('assets/push2fast/community.js', 'utf8');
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
  const version = '20261207cagematchbatch2';
  assert.ok(adminEntry.includes("admin-mega21.js?v=" + version));
  assert.ok(adminEntry.includes("notes-rc6.js?v=" + version));
  assert.ok(notes.includes("admin-mega21.js?v=" + version));
  assert.ok(core.includes("admin1937.js?v=" + version));
  assert.ok(core.includes("account.js?v=20261207cagematchbatch2"));
  assert.ok(core.includes("community.js?v=20261207onlineonly52"));
  assert.ok(notes.includes("admin-mega21.js?v=" + version));
  assert.ok(index.includes("core.js?v=20261207storegarimpo53"));
  assert.ok(index.includes("ratings-rc9.css?v=" + version));
});

test('publication and synchronization progress stay inline in the page', () => {
  assert.match(admin, /jc-inline-progress/);
  assert.match(admin, /const showProgress=\(\)=>\{progressPanel\.hidden=false;progressPanel\.scrollIntoView\(\{behavior:'smooth',block:'nearest'\}\);\}/);
  assert.match(admin, /const showPublishProgress=\(\)=>\{publishPanel\.hidden=false;publishPanel\.scrollIntoView\(\{behavior:'smooth',block:'nearest'\}\);\}/);
  assert.match(admin, /Ocultar progresso/);
  assert.doesNotMatch(admin, /showModal\(/);
  assert.doesNotMatch(admin, /document\.body\.append\(/);
  assert.match(admin, /function showResult\(message,kind='info'\)[\s\S]*report\.textContent=message/);
});

test('a cancelled notes request does not discard the other successful source', () => {
  assert.match(notes, /Promise\.allSettled\(/);
  assert.match(notes, /Carregamento parcial/);
  assert.match(notes, /consulta cancelada ou excedeu o tempo limite/);
  assert.match(notes, /Os dados já exibidos foram preservados/);
});

test('profile member list shows every member to admins and only online members to others', () => {
  assert.match(community, /const isAdmin=\(0,__jojoRuntime\.jojoIsAdmin\)\(\)/);
  assert.match(community, /members\.filter\(m=>m&&m\.active!==false&&\(isAdmin\|\|m\.online===true\)\)/);
  assert.match(community, /m\.name\+\(m\.online\?' · online':isAdmin\?' · offline':''\)/);
  assert.match(community, /somente perfis de pessoas online/);
});
