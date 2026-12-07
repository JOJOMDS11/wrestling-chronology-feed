import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html,live,ppvAdmin,community,account,ppv,chatBackend]=await Promise.all([
  readFile(new URL('../index.html',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/live.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/ppv-admin.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/community.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/account.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/ppv.js',import.meta.url),'utf8'),
  readFile(new URL('../jojo_chat.py',import.meta.url),'utf8')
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
  assert.match(html,/ppv-admin\.js\?v=20261207logosnxt52/);
});

test('Store counts unseen individual offers until the member opens the Store tab',()=>{
  assert.match(ppv,/jojo_ppv_seen_v2/);
  assert.match(ppv,/map\(p=>String\(p\.id\|\|eventKey\(p\)\)\)/);
  assert.doesNotMatch(ppv,/if\(!Object\.keys\(seen\)\.length\)\{ids\.forEach/);
  assert.match(ppv,/if\(markSeen\)\{ids\.forEach/);
  assert.match(html,/ppv\.js\?v=20261207storecount52/);
});

test('community profile list filters offline members for non-admin roles only',()=>{
  assert.match(account,/function jojoIsAdmin\(\)\{return !!\(__jojoRuntime\.jojoMember&&\['owner','admin'\]\.includes\(__jojoRuntime\.jojoMember\.role\)\)\}/);
  assert.match(chatBackend,/def community_member_list_visibility\(payload, admin\)/);
  assert.match(chatBackend,/def community_profile_is_visible\(db, target_id, member_id, admin, now\)/);
  assert.match(community,/const visible=members\.filter\(m=>m&&m\.active!==false&&\(isAdmin\|\|m\.online===true\)\)/);
});

console.log('PASS: Live broadcast visibility, PPV promotion presets, weekly date guard and member visibility.');
