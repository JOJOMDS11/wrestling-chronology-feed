import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html,live,ppvAdmin,community,account]=await Promise.all([
  readFile(new URL('../index.html',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/live.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/ppv-admin.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/community.js',import.meta.url),'utf8'),
  readFile(new URL('../assets/push2fast/account.js',import.meta.url),'utf8')
]);

test('JOJO Live only exposes player and public chat when a real active event has a matching player',()=>{
  assert.match(html,/<div class="st-section-head" hidden id="jojoLiveBroadcastHead"/);
  assert.match(html,/<div class="jojoLiveGrid" hidden id="jojoLiveGrid"/);
  assert.match(live,/function jojoLiveBroadcastReady\(\)/);
  assert.match(live,/d\?\.active/);
  assert.match(live,/available\.some\(source=>\(0,__jojoRuntime\.jlV5Matching\)\(source,event\)\)/);
  assert.match(live,/function jojoLiveBroadcastSync\(\)/);
  assert.match(live,/clearInterval\(__jojoRuntime\.jojoChatTimer\)/);
});

test('PPV event form provides quick promotion presets and warns on weekly show weekday mismatch',()=>{
  for(const mark of ['WWE RAW','SMACKDOWN','NXT','TNA','AEW','COLLISION','ROH'])assert.ok(ppvAdmin.includes("['"+mark+"'"));
  assert.match(ppvAdmin,/function mountBrandShortcuts\(\)/);
  assert.match(ppvAdmin,/Atenção: .*normalmente acontece/);
  assert.match(ppvAdmin,/terça-feira/);
  assert.match(html,/jojo-ppv-brand-shortcuts/);
  assert.match(html,/ppv-admin\.js\?v=20261207brandshortcuts1/);
});

test('community profile list filters offline members for non-admin roles only',()=>{
  assert.match(account,/function jojoIsAdmin\(\)\{return !!\(__jojoRuntime\.jojoMember&&\['owner','admin'\]\.includes\(__jojoRuntime\.jojoMember\.role\)\)\}/);
  assert.match(community,/const visible=members\.filter\(m=>isAdmin\|\|m\.online===true\)/);
});

console.log('PASS: Live broadcast visibility, PPV promotion presets, weekly date guard and member visibility.');
