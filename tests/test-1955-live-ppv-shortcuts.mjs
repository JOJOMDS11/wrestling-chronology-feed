import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html,live,liveAdmin,ppvAdmin,community,account,ppv,chatBackend,partialMatches,garimpo]=await Promise.all([
  readFile(new URL('../index.html',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/live.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/live-admin1941.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/ppv-admin.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/community.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/account.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/ppv.js',import.meta.url),'utf8'),
  readFile(new URL('../jojo_chat.py',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/partial-matches.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/garimpo.js',import.meta.url),'utf8')
]);

test('JOJO Live only exposes player and public chat when a real active event has an event-scoped playable source',()=>{
  assert.match(html,/<div class="st-section-head" hidden id="jojoLiveBroadcastHead"/);
  assert.match(html,/<div class="jojoLiveGrid" hidden id="jojoLiveGrid"/);
  assert.match(live,/function jojoLiveBroadcastReady\(\)/);
  assert.match(live,/d\?\.active/);
  assert.match(live,/jl171Sources\)\(event,d\)/);
  assert.match(live,/function jojoLiveBroadcastSync\(\)/);
  assert.match(live,/clearInterval\(__jojoRuntime\.jojoChatTimer\)/);
  assert.match(live,/function jojoClearLive\(clearToken\)\{jojoLiveChatActive=false;/);
  assert.match(live,/jojoAccount\)\(action,\{text:text,id:id,compactAvatars:true\}\)/);
  assert.match(live,/Não foi possível conectar ao serviço do chat da Oracle/);
  assert.match(chatBackend,/jojo_community\.enrich\(db,messages\)/);
  assert.match(chatBackend,/except Exception as exc:/);
});

test('PPV event creation shows actual brand logos and repairs the known NXT date plus linked offers',()=>{
  for(const mark of ['RAW','SMACKDOWN','NXT','TNA','DYNAMITE','COLLISION','ROH'])assert.ok(ppvAdmin.includes("['"+mark+"'"));
  for(const file of ['WWE_RAW_Logo_2025.svg','WWE_SmackDown_%282024%29_Logo.svg','WWE_NXT_2024_Logo.svg','TNA_Wrestling_%282024%29_Logo.svg'])assert.ok(ppvAdmin.includes(file));
  assert.match(ppvAdmin,/function mountBrandShortcuts\(\)/);
  assert.match(ppvAdmin,/function repairKnownNxtDate\(data\)/);
  assert.match(ppvAdmin,/eventDateInput\(item\)==='2026-12-07'/);
  assert.match(ppvAdmin,/const date='2026-12-08',time='22:00'/);
  assert.match(ppvAdmin,/api\/library\/ppv-admin\/events\/save/);
  assert.match(ppvAdmin,/api\/library\/ppv-admin\/products\/save/);
  assert.match(html,/jojo-ppv-brand-preset img/);
  assert.match(html,/ppv-admin\.js\?v=(20261209accessnotice2|20261209granttoggle1|20261209grantmsgcap1|20261209recipientpicker1)/);
});

test('Store counts unseen individual offers until the member opens the Store tab',()=>{
  assert.match(ppv,/jojo_ppv_seen_v2/);
  assert.match(ppv,/map\(p=>String\(p\.id\|\|eventKey\(p\)\)\)/);
  assert.doesNotMatch(ppv,/if\(!Object\.keys\(seen\)\.length\)\{ids\.forEach/);
  assert.match(ppv,/if\(markSeen\)\{ids\.forEach/);
  assert.match(html,/ppv\.js\?v=20261207storegarimpo53/);
});

test('community profile list filters offline members for non-admin roles only',()=>{
  assert.match(account,/function jojoIsAdmin\(\)\{return !!\(__jojoRuntime\.jojoMember&&\['owner','admin'\]\.includes\(__jojoRuntime\.jojoMember\.role\)\)\}/);
  assert.match(chatBackend,/def community_member_list_visibility\(payload, admin\)/);
  assert.match(chatBackend,/def community_profile_is_visible\(db, target_id, member_id, admin, now\)/);
  assert.match(community,/const visible=members\.filter\(m=>m&&m\.active!==false&&\(isAdmin\|\|m\.online===true\)\)/);
});


test('offer editing is wired and brand shortcut artwork is reused by offers',()=>{
  assert.match(ppvAdmin,/function openProductDialog\(product\)/);
  assert.match(ppvAdmin,/function syncEditMode\(\)/);
  assert.match(ppvAdmin,/data-edit-product/);
  assert.match(ppvAdmin,/poster\.value=logo/);
  assert.match(ppvAdmin,/scope==='event'\?state\.events\.find/);
  assert.match(ppvAdmin,/function renderProducts\(\)[\s\S]*const image=httpsUrl\(p\.image_url\|\|p\.event_poster_url\|\|p\.poster_url\|\|event\?\.poster_url/);
});
test('Store removes Archives and exposes all requested product categories in chronological order',()=>{
  assert.match(ppv,/categoryFilter = 'all'/);
  for(const name of ['Todas','PPVs','Semanais','Grátis','Assinaturas'])assert.ok(ppv.includes(name));
  assert.doesNotMatch(ppv,/▣ Arquivos/);
  assert.doesNotMatch(ppv,/archiveView/);
  assert.match(ppv,/product_image_url/);
  assert.match(ppv,/image_url:product\.image_url\|\|product\.product_image_url/);
  assert.match(ppv,/const delta=eventOrderStamp\(a\)-eventOrderStamp\(b\)/);
});
test('Ao Vivo badge checks the actual Oracle active state instead of counting scheduled shows',()=>{
  assert.match(live,/const state=await \(0,__jojoRuntime\.jojoAccount\)\('live_state'\)/);
  assert.match(live,/state\?\.active===true/);
  assert.match(live,/jl171Sources/);
  const badge=live.slice(live.indexOf('async function jojoLiveNavBadge()'),live.indexOf('\nfunction jojoClearLive'));
  assert.doesNotMatch(badge,/jojoLiveAgenda/);
});
test('CAGEMATCH large batch request gets a scoped size exception only',()=>{
  assert.match(chatBackend,/size > max_size/);
  assert.match(chatBackend,/action\.endswith\('ratings_cagematch_stats_scan'\)/);
  assert.match(chatBackend,/max_size = 524288/);
});
test('historical candidates have Google rating research and persistent URL exclusions',()=>{
  const historical=partialMatches;
  assert.match(historical,/Google · nota CAGEMATCH/);
  assert.match(historical,/Google · nota WON/);
  assert.match(historical,/Excluir fonte definitivamente/);
  assert.match(historical,/JOJO-HISTORICAL-SOURCE-V2/);
  assert.match(historical,/legacyHistoricalCandidateKey/);
});
test('Garimpo defaults to all companies and years and has an episode-aware Lucha preset',()=>{
  assert.match(garimpo,/co\.value=''/);
  assert.match(garimpo,/yr\.value=''/);
  assert.match(garimpo,/Lucha Underground · episódios S1–S4/);
  assert.match(garimpo,/round-robin companies/i);
});

test('JOJO WATCH uses a fixed 90-minute grace period and the Live module cache is refreshed',()=>{
  assert.match(liveAdmin,/accessAfterMinutes=90/);
  assert.match(liveAdmin,/90 minutos após o fim previsto do show/);
  assert.match(liveAdmin,/access_close_at:ppvDateIso\(end\+closeMinutes\*60\)/);
  assert.match(live,/live-admin1941\.js\?v=20261208watchlink90/);
});

console.log('PASS: Live badge, PPV editing/categories, CAGEMATCH batch size, collector research/exclusions and Garimpo defaults.');


test('event creation exposes the offer price before the optional create-offer toggle',()=>{
  const dialog=html.slice(html.indexOf('<dialog id="jojoPpvEventDialog"'),html.indexOf('</dialog>',html.indexOf('<dialog id="jojoPpvEventDialog"')));
  assert.match(dialog,/Preço da oferta \(R\$\)[\s\S]*id="jojoPpvEventOfferPrice"/);
  assert.ok(dialog.indexOf('id="jojoPpvEventOfferPrice"')<dialog.indexOf('id="jojoPpvEventOfferFields"'));
  assert.match(ppvAdmin,/const price=\$\('jojoPpvEventOfferPrice'\);if\(price\)price\.required=enabled/);
  assert.match(ppvAdmin,/if\(\$\('jojoPpvCreateOffer'\)\?\.checked\)/);
});

test('brand artwork automatically fills event covers and the offer image while preserving user-selected artwork',()=>{
  assert.match(ppvAdmin,/function defaultBrandArtwork\(company,show\)/);
  assert.match(ppvAdmin,/function syncEventBrandArtwork\(\)/);
  assert.match(ppvAdmin,/poster\.dataset\.autoBrandArtwork=logo/);
  assert.match(ppvAdmin,/function syncOfferImageFromEvent\(event\)/);
  assert.match(ppvAdmin,/input\.dataset\.autoImageUrl=suggested/);
  assert.match(ppvAdmin,/input\.dataset\.manualImage==='true'/);
  assert.match(ppvAdmin,/const url=httpsUrl\(\$\('jojoPpvImage'\)\?\.value\|\|event\?\.poster_url/);
});
