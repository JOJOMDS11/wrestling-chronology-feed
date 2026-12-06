import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../assets/push2fast/party21.js', import.meta.url), 'utf8');
const admin = source.match(/  function admin\(\)\{([\s\S]*?)\n  \}/)?.[1] || '';

assert.match(admin, /if\(!R\.jojoIsAdmin\(\)\)return;/);
assert.match(admin, /R\.\$\('jl17AdminDialog'\)/);
assert.match(admin, /R\.jcOpenWatchPartyPage\(\)/);
assert.doesNotMatch(admin, /Gravação direta HTTPS|Validar play, pausa e avanço|community_mega21_party_save/);

console.log('Watch Party admin opens the shared SALAS creator.');
