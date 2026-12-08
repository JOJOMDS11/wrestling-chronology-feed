import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = new URL('../assets/push2fast/', import.meta.url);
const party = await readFile(new URL('party21.js', base), 'utf8');
const live = await readFile(new URL('live.js', base), 'utf8');
const admin = await readFile(new URL('live-admin1941.js', base), 'utf8');
const community = await readFile(new URL('community.js', base), 'utf8');
const roomUi = await readFile(new URL('watchparty-ui.js', base), 'utf8');
const core = await readFile(new URL('core.js', base), 'utf8');
const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');

// AO VIVO Watch Party uses the actual active show and its existing broadcast player/chat.
assert.match(party, /liveNow\(data\)/);
assert.match(party, /jojo_live_party/);
assert.match(party, /jojoLiveSwitch\(true\)/);
assert.match(party, /jojoLiveScreen/);
assert.match(party, /Entrar na transmissão/);
assert.match(party, /Copiar convite/);
assert.match(party, /Transmissão em andamento · mesmo player e chat da aba AO VIVO/);
assert.doesNotMatch(party, /archive\.org|community_mega21_party_|<video|video\.play\(/i);
assert.match(live, /party:watchParty21\.admin/);
assert.match(live, /new URLSearchParams\(window\.location\.search\)\.has\('jojo_live_party'\)\)jojoLiveSwitch\(true\)/);
assert.match(admin, /Watch Party · AO VIVO/);

// The invite opens the AO VIVO tab, while SALAS keeps its own creator and navigation.
assert.match(community, /document\.addEventListener\('jojo:open-watchparty',jcOpenWatchPartyPage\)/);
assert.match(roomUi, /Nova Watch Party/);
assert.match(roomUi, /NOME DA SALA/);
assert.doesNotMatch(roomUi, /DIA E HORÁRIO · BRASÍLIA|LINK DA TRANSMISSÃO|datetime-local/);
assert.doesNotMatch(party, /jojo:open-watchparty|jcOpenWatchPartyPage/);
assert.match(core, /live\.js\?v=(20261206megapatch1|20261207liveemptyhide1|20261207broadcastchat52|20261207storegarimpo53|20261207wikicardpaste1|20261207cagematchstats2|20261207cagematchfix1|20261208cagematchfinalpreview2)/);
assert.match(live, /party21\.js\?v=20261206liveparty1/);
assert.match(index, /core\.js\?v=(20261206hostsync1|20261206bugreports1|20261207ratingsadminqueue1|20261207ratingsinline2|20261207wrestlefileaudit1|20261207cagematchstats1|20261207cagematchbatch2|20261207complete52b|20261207storegarimpo53|20261207wikicardpaste1|20261207cagematchstats2|20261207cagematchfix1|20261208cagematchfinalpreview2)/);
assert.match(core, /catalogue\.js\?v=20261207cagematchfix1/);
assert.match(core, /selective40\.js\?v=20261206selective404fix1/);
assert.match((await readFile(new URL('catalogue.js', base), 'utf8')), /if\(isSelective\(code\)\)return Promise\.resolve\(\[\]\)/);

console.log('PASS: AO VIVO Watch Party shares the active broadcast; SALAS remains independent.');
