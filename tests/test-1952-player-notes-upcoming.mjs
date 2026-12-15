// Regression coverage for synchronous Ratings publication and recovery of prior approvals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const partial = read('../assets/push2fast/partial-matches.js');
const eventView = read('../assets/push2fast/event-view1933.js');
const catalogue = read('../assets/push2fast/catalogue.js');
const ppvAdmin = read('../assets/push2fast/ppv-admin.js');
const server = read('../jojovendas/server.js');
const ratings = read('../assets/push2fast/admin-mega21.js');
const oracleChat = read('../jojo_chat.py');
const migration = read('../jojovendas/migrations/20261206_ppv_hidden_library_events.sql');
const core = read('../assets/push2fast/core.js');
const account = read('../assets/push2fast/account.js');
const index = read('../index.html');
const installer = read('../jojovendas/install-ppv-coverage.sh');

test('player exposes fight removal next to the individual fight and calls the existing Oracle remove action', () => {
  assert.match(eventView, /video\.editable===true/);
  assert.match(eventView, /Excluir luta/);
  assert.match(eventView, /onRemove\(video\)/);
  assert.match(partial, /api\(R,'remove',\{event_id:R\.watchId\(r\),id:video\.id\}\)/);
});

test('player can globally hide and restore shows without deleting the catalogue source', () => {
  assert.match(partial, /Excluir evento \(show\/PPV\)/);
  assert.match(partial, /hidden:true/);
  assert.match(partial, /Restaurar shows excluídos da Biblioteca/);
  assert.match(partial, /hidden:false/);
  assert.match(partial, /restorePanel\.append\(restoreRows\)/);
  assert.match(catalogue, /api\/library\/catalog\/hidden-events/);
  assert.match(catalogue, /hiddenKeys\.has\(String\(\(0,__jojoRuntime\.watchId\)\(item\)\)\)/);
  assert.match(server, /app\.post\('\/api\/library\/catalog\/hidden-events', ppvLibraryAuth\(true\)/);
  assert.match(server, /app\.get\('\/api\/library\/catalog\/hidden-events'/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.ppv_library_hidden_catalog_events/);
});

test('PPV admin only lists future events and active live events, using Brasilia date/time', () => {
  const filter = ppvAdmin.slice(ppvAdmin.indexOf('function futureEvents'), ppvAdmin.indexOf('function fillSelects'));
  assert.match(filter, /timeZone:'America\/Sao_Paulo'/);
  assert.match(filter, /starts>=now/);
  assert.match(filter, /date>=today/);
  assert.match(filter, /close<=now/);
  assert.match(filter, /watch_enabled/);
  assert.match(filter, /eventStamp\(a\)-eventStamp\(b\)/);
  assert.doesNotMatch(filter, /liveA-liveB/);
});

test('server PPV sync imports future rows and skips past events without creating new past records', () => {
  const start = server.indexOf('async function ppvSyncCatalogFromOfficial');
  const end = server.indexOf('// ================== PRODUTOS', start);
  const sync = server.slice(start, end);
  assert.match(sync, /let imported = 0, skippedPast = 0/);
  assert.match(sync, /timeZone: 'America\/Sao_Paulo'/);
  assert.match(sync, /startsMs < Date\.now\(\)/);
  assert.match(sync, /date < brtToday/);
  assert.match(sync, /skipped_past: skippedPast/);
  assert.match(sync, /const date = String\(ev\.date \|\| ''\)\.slice\(0, 10\)/);
  assert.match(sync, /!\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\//);
});

test('application installer never executes SQL and waits for the restarted API', () => {
  assert.equal(installer.includes('20261206_ppv_hidden_library_events.sql'), false);
  assert.equal(installer.includes('db.tx('), false);
  assert.ok(installer.includes('for attempt in $(seq 1 30);'));
  assert.ok(installer.includes('--max-time 5'));
  assert.ok(installer.includes('sleep 2'));
  assert.ok(installer.includes('após até 60 segundos'));
  const health = server.slice(server.indexOf("app.get('/api/ppv/health'"), server.indexOf("app.get('/api/ppv/health'")+5000);
  assert.doesNotMatch(health, /ppv_library_hidden_catalog_events/);
});

test('Ratings FREE distinguishes direct publication from saved approvals and exposes recovery for approved rows', () => {
  assert.match(ratings, /ambiguous_event:'Evento duplicado\/ambíguo: exige vinculação manual'/);
  assert.match(ratings, /Aprovação e publicação direta concluídas/);
  assert.match(ratings, /nenhuma nota nova foi confirmada nos cards/);
  assert.match(ratings, /PUBLICAR DIRETO/);
  assert.match(ratings, /ratings_publish_plan/);
  assert.match(ratings, /ratings_status/);
});

test('Ratings approval authenticates with member_token and preserves the preview token', () => {
  assert.ok(ratings.includes('const memberToken=R.jojoMemberSession?.token'));
  assert.ok(ratings.includes('payload.member_token=memberToken'));
  assert.ok(ratings.includes('token:reviewed.token'));
  assert.ok(oracleChat.includes("body.get('member_token')"));
  assert.ok(oracleChat.includes("action == 'community_mega21_ratings_approve'"));
  assert.ok(oracleChat.includes('row=session(db,session_token,now)'));
  assert.ok(oracleChat.includes('code, result = jojo_community.request(db,body,admin,now,mid)'));
  assert.ok(oracleChat.includes("if action == 'community_members' and code == 200:"));
  assert.ok(oracleChat.includes('community_member_list_visibility(result, admin)'));
});

test('site cache points to the updated catalogue, player, admin and PPV modules', () => {
  assert.match(core, /catalogue\.js\?v=20261213pastshowfilter2/);
  assert.ok(core.includes('partial-matches.js?v=20261208cagematchfinalpreview2'));
  assert.match(index, /core\.js\?v=(20261206hostsync1|20261206bugreports1|20261207ratingsadminqueue1|20261207ratingsinline2|20261207wrestlefileaudit1|20261207cagematchstats1|20261207cagematchbatch2|20261207wikicardpaste1|20261207complete52b|20261207storegarimpo53|20261207cagematchstats2|20261207cagematchfix1|20261208cagematchfinalpreview2|20261208admincardpaste2|20261208smartmatch1|20261208cardstagesfix1|20261208cardnotesbutton1|20261208cardnotesbutton2|20261208cardnotesbutton3|20261208cardnotesbutton4|20261208cardnotesbutton5|20261208cardnotesbutton6|20261208cardnotesbutton7|20261208cardnotesbutton8|20261208ratingsonly2|20261209inbox3|20261213automatchpending1|20261215manualsearch1)/);
  assert.match(core, /admin1937\.js\?v=(20261207cagematchstats1|20261207cagematchbatch2|20261207wikicardpaste1|20261207complete52b|20261207cagematchstats2|20261207cagematchfix1|20261208cagematchfinalpreview2|20261208admincardpaste2|20261208smartmatch1|20261208cardstagesfix1|20261208cardnotesbutton1|20261208ratingsonly2|20261215quickreview1)/);
  assert.match(core, /account\.js\?v=(20261206ratingslongtimeout1|20261206bugreports1|20261206bugreports2|20261207wrestlefileaudit1|20261207cagematchstats1|20261207cagematchbatch2|20261207complete52b|20261207cagematchfix1|20261208cagematchfinalpreview2|20261209inbox3)/);
  assert.match(index, /ppv-admin\.js\?v=(20261206ppv-sort1|20261207brandshortcuts1|20261207logosnxt52|20261207storegarimpo53|20261209ppvstartedgrants1|20261209eventpriceimages1|20261209inbox3|20261209smartgrant1|20261209accessnotice2|20261209granttoggle1|20261209grantmsgcap1|20261209recipientpicker1)/);
});
test('PPV courtesy inbox notification is opt-in and sent only once by the backend', () => {
  assert.match(index, /id="jojoPpvGrantSendNotice" type="checkbox"/);
  assert.match(ppvAdmin, /send_notification:sendNotification/);
  assert.match(ppvAdmin, /grantResult\.notification_sent/);
  assert.doesNotMatch(ppvAdmin, /sendOptionalInbox\(['"]jojoPpvGrantForm/);
  assert.match(server, /if \(req\.body\?\.send_notification === true\)/);
  assert.match(server, /notification_sent: notificationSent/);
});

test('new offer inbox message is generated from the live offer form values', () => {
  assert.match(ppvAdmin, /function buildOfferInboxDraft\(\)/);
  assert.match(ppvAdmin, /function refreshInboxComposerDraft\(formId, force=false\)/);
  assert.match(ppvAdmin, /Gerar mensagem com os dados atuais/);
  assert.match(ppvAdmin, /'💳 TIPO: '/);
  assert.match(ppvAdmin, /'💰 PREÇO: '/);
  assert.match(ppvAdmin, /'⌛ VALIDADE: '/);
  assert.match(ppvAdmin, /'📦 O QUE VOCÊ RECEBE: '/);
  assert.match(ppvAdmin, /refreshInboxComposerDraft\('jojoPpvProductForm'\)/);
  assert.match(ppvAdmin, /actionLabel='Abrir Loja da JOJO Library'/);
});

test('PPV offer inbox payload is capped by Unicode characters before sending', () => {
  assert.match(ppvAdmin, /body=Array\.from\(body\)\.slice\(0,1200\)\.join\(''\)/);
  assert.match(ppvAdmin, /const finalBody=Array\.from/);
  assert.match(ppvAdmin, /Array\.from\(body\)\.length>1150/);
  assert.match(ppvAdmin, /1150-fixedLength/);
  assert.match(ppvAdmin, /\.slice\(0,1200\)\.join\(''\)/);
});

test('historical Ratings operations get a longer request timeout than ordinary account calls', () => {
  assert.match(account, /community_mega21_ratings_preview/);
  assert.match(account, /community_mega21_ratings_approve/);
  assert.match(account, /community_mega21_ratings_publish_approved/);
  assert.match(account, /longRatings\?180000/);
});
