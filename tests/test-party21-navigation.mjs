import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = new URL('../assets/push2fast/', import.meta.url);
const party = await readFile(new URL('party21.js', base), 'utf8');
const live = await readFile(new URL('live.js', base), 'utf8');
const community = await readFile(new URL('community.js', base), 'utf8');
const roomUi = await readFile(new URL('watchparty-ui.js', base), 'utf8');
const core = await readFile(new URL('core.js', base), 'utf8');

const admin = party.match(/  function admin\(\)\{([\s\S]*?)\n  \}/)?.[1] || '';

assert.match(admin, /if\(!R\.jojoIsAdmin\(\)\)return;/);
assert.match(admin, /Gravação direta HTTPS \(Archive\)/);
assert.match(admin, /Confirmo os direitos de compartilhamento/);
assert.match(admin, /Abrir preview/);
assert.match(admin, /Validar play, pausa e avanço/);
assert.match(admin, /Salvar Watch Party/);
assert.doesNotMatch(admin, /jojo:open-watchparty|jcOpenWatchPartyPage/);
assert.match(live, /party:watchParty21\.admin/);
assert.match(community, /document\.addEventListener\('jojo:open-watchparty',jcOpenWatchPartyPage\)/);
assert.match(roomUi, /Nova Watch Party/);
assert.match(roomUi, /DIA E HORÁRIO · BRASÍLIA/);
assert.match(core, /live\.js\?v=20261206wplivemgrrestore1/);

console.log('Live Broadcast keeps its Archive manager; Library SALAS keeps the separate simple room creator.');
