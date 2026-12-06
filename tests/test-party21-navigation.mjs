import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = new URL('../assets/push2fast/', import.meta.url);
const party = await readFile(new URL('party21.js', base), 'utf8');
const community = await readFile(new URL('community.js', base), 'utf8');
const core = await readFile(new URL('core.js', base), 'utf8');

const admin = party.match(/  function admin\(\)\{([\s\S]*?)\n  \}/)?.[1] || '';

assert.match(admin, /if\(!R\.jojoIsAdmin\(\)\)return;/);
assert.match(admin, /R\.\$\('jl17AdminDialog'\)/);
assert.match(admin, /document\.dispatchEvent\(new Event\('jojo:open-watchparty'\)\)/);
assert.doesNotMatch(admin, /Gravação direta HTTPS|Validar play, pausa e avanço|community_mega21_party_save|jcOpenWatchPartyPage/);
assert.match(community, /document\.addEventListener\('jojo:open-watchparty',jcOpenWatchPartyPage\)/);
assert.match(core, /live\.js\?v=20261206wpeventbridge1/);

console.log('Watch Party admin dispatches the event registered by the shared SALAS creator.');
