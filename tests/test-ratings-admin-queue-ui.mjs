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
  const version = '20261207cagematchfix1';
  assert.ok(adminEntry.includes("admin-mega21.js?v=" + version));
  assert.ok(adminEntry.includes("notes-rc6.js?v=20261208admincardpaste2"));
  assert.ok(adminEntry.includes("cards-admin-rc7.js?v=20261215quickreview1"));
  assert.ok(notes.includes("admin-mega21.js?v=20261207cagematchstats2"));
  assert.ok(core.includes("admin1937.js?v=20261215quickreview1"));
  assert.ok(core.includes("account.js?v=20261209inbox3"));
  assert.ok(core.includes("community.js?v=20261208cardnotesbutton8"));
  assert.ok(community.includes("card-admin-rc5.js?v=20261208cardnotesbutton8"));
  assert.ok(notes.includes("admin-mega21.js?v=20261207cagematchstats2"));
  assert.ok(index.includes("core.js?v=20261215manualsearch1"));
  assert.ok(index.includes("ppv-admin.js?v=20261209recipientpicker1"));
  assert.ok(index.includes("ratings-rc9.css?v=20261207cagematchbatch2"));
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


test('Top 100 CAGEMATCH checks the catalogue first and is no longer a separate batch-import panel', () => {
  const collector = readFileSync('assets/push2fast/cagematch-top100.js', 'utf8');
  assert.match(admin, /mountCagematchTop100\(R,showsPanel\)/);
  assert.match(admin, /cagematch-top100\.js\?v=20261207cagematchfix1/);
  assert.doesNotMatch(admin, /Importação em lote do CAGEMATCH · Top 100 PPVs/);
  assert.doesNotMatch(admin, /buildCagematchSample|scanCagematch|importCagematchBatch/);
  assert.match(collector, /selectCagematchTop100Candidates/);
  assert.match(collector, /community_rc9_ratings_rows/);
  assert.match(collector, /community_mega21_ratings_cagematch_stats_scan/);
  assert.match(collector, /Conferir próximos 20 shows/);
  assert.match(collector, /Aprovar e importar todos os shows/);
  assert.match(collector, /community_sync1928_event_cage_set/);
  assert.match(collector, /reference:item\.sourceUrl/);
  assert.match(collector, /votes:item\.votes/);
  assert.doesNotMatch(collector, /community_notes1929_import/);
  assert.doesNotMatch(collector, /confirm\(/i);
  assert.match(collector, /Top 100 esgotado/);
});

test('Card curator offers a quick Conferir action and explicit approval, hiding Royal Rumble spoilers', () => {
  const cards = readFileSync('assets/push2fast/cards-admin-rc7.js', 'utf8');
  const editor = readFileSync('assets/push2fast/card-admin-rc5.js', 'utf8');
  assert.match(cards, /if\(e\.status==='review'\)type\.append\(B\('Conferir'/);
  assert.match(cards, /B\('Revisar card'/);
  assert.match(cards, /mountCardAdmin\(R,inspector/);
  assert.match(cards, /quickReview:true/);
  assert.doesNotMatch(cards, /showModal\(|document\.body\.append\(dialog/);
  assert.match(editor, /quickReview=false/);
  assert.match(editor, /Confirmar e salvar card/);
  assert.match(cards, /normalizeRoyalRumbleMatches/);
  assert.match(cards, /Men's Royal Rumble Match \(30-Man\)/);
  assert.match(cards, /Women's Royal Rumble Match \(30-Woman\)/);
  assert.match(cards, /nomes de participantes e linhas com spoilers foram ocultados/);
  assert.match(cards, /Detalhes de participantes ocultados para evitar spoilers da Royal Rumble/);
  assert.match(cards, /initialMatches:matches/);
});

test('manual video search is available in the event editor and each pending show without auto-linking', () => {
  const search = readFileSync('assets/push2fast/manual-video-search.js', 'utf8');
  const editor = readFileSync('assets/push2fast/editor-audit.js', 'utf8');
  const adminPanels = readFileSync('assets/push2fast/admin-panels.js', 'utf8');
  assert.match(search, /Busca direta na plataforma/);
  assert.match(search, /Busca avançada no Google/);
  for (const platform of ['OK.ru', 'Bilibili', 'Dailymotion', 'Youku', 'Internet Archive', 'YouTube']) {
    assert.ok(search.includes(platform));
  }
  assert.match(search, /options\.onAdd\(direct\)/);
  assert.match(search, /nenhum vídeo é associado automaticamente/i);
  assert.match(editor, /mountManualVideoSearch/);
  assert.match(editor, /eventEditManualSearch/);
  assert.match(editor, /addManualVideoToEventEditor/);
  assert.match(editor, /eventEditAdd/);
  assert.match(adminPanels, /__jojoRuntime\.pfFullCatalogues\(\)/);
  assert.match(adminPanels, /pendingShowUniverse/);
  assert.match(adminPanels, /Busca manual de vídeo/);
  assert.match(adminPanels, /pageSize=50/);
  assert.match(adminPanels, /R\.jl162OpenLink\(e,null,url\)/);
});

test('Cards productivity indicators filter the table and each event opens the existing manual curator', () => {
  const cards = readFileSync('assets/push2fast/cards-admin-rc7.js', 'utf8');
  const curator = readFileSync('assets/push2fast/card-admin-rc5.js', 'utf8');
  assert.match(cards, /rc7-metric/);
  assert.match(cards, /Abrir itens/);
  assert.match(cards, /Revisão automática/);
  assert.match(cards, /open\(\{\.\.\.e,status:'review'\}\)/);
  assert.match(cards, /mountCardAdmin\(R,inspector/);
  assert.match(curator, /Confirmar e salvar card/);
});
