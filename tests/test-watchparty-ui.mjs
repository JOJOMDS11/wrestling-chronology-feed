import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const ui = read('../assets/push2fast/watchparty-ui.js');
const community = read('../assets/push2fast/community.js');
const account = read('../assets/push2fast/account.js');
const home = read('../assets/push2fast/home.js');
const index = read('../index.html');
const watch = read('../assets/push2fast/watch-room.js');
const css = read('../assets/push2fast/css/watchparty-ui.css');

for (const action of ['create','join','list','state','queue_add','queue_select','queue_remove','send','sync','syncpoint','delete_message','leave','close']) {
  assert.ok(ui.includes("api('" + action + "'"), 'Watch Party API action missing: ' + action);
}
assert.ok(ui.includes("rt.jcCall('jojo_watchparty_' + action"), 'UI must use the authenticated community dispatcher');
assert.ok(ui.includes("type: 'external'"), 'external links must be queue items');
assert.ok(ui.includes("url.protocol !== 'https:'"), 'external links must require HTTPS');
assert.ok(ui.includes("url.username || url.password"), 'external links must reject embedded credentials');
assert.ok(ui.includes('nextItemKey !== activeItemKey'), 'queue selection changes must be detected by every participant');
assert.ok(ui.includes('if (follow && data.sync?.syncable && !data.isHost) applyRemote(data.sync)'), 'followers must receive sync updates while polling');
assert.ok(ui.includes("await api('leave', { room: previous })"), 'returning to room list must leave the previous room');

assert.ok(community.includes("import {mountWatchParty} from './watchparty-ui.js?v=20261205wp1'"), 'Library must load Watch Party UI');
assert.ok(community.includes("id='jcWatchPartyNav'"), 'top-level SALAS navigation button missing');
assert.ok(community.includes("id='jojoWatchPartyPage'"), 'global Watch Party page missing');
assert.ok(community.includes("new Event('jojo:open-watchparty')"), 'event page action must open shared SALAS');
assert.ok(community.includes("/^127\\./.test(host)"), 'local loopback URL filter missing');
assert.ok(community.includes("/^10\\./.test(host)"), 'private IPv4 URL filter missing');
assert.ok(community.includes("/^192\\.168\\./.test(host)"), 'private LAN URL filter missing');

assert.ok(watch.includes("'🎬 Abrir SALAS'"), 'event page must link to global SALAS');
assert.ok(account.includes("jojoAccount)('referral_info')"), 'Elite invitations must reuse existing referral_info action');
assert.ok(account.includes('!__jojoRuntime.jojoMember?.elite'), 'invites must be restricted to Elite members');
assert.ok(account.includes("jojoInvitesTab"), 'top-level invitations tab must be wired');
assert.ok(account.includes("ref.remaining+' vaga(s) restante(s)"), 'remaining/used/total invite counts must be shown');
assert.ok(index.includes('id="jojoInvitesTab"') && index.includes('id="jojoInvitesPage"'), 'top-level invitations tab and page missing');
assert.ok(home.includes("['jojoInvitesTab','invites']") && home.includes("['jojoWatchPartyPage','watchparty']"), 'Library navigation must handle new pages');
assert.ok(css.includes('.jwpm-panel') && css.includes('.jwpm-queue-item'), 'Watch Party CSS is incomplete');

console.log('OK: JOJO Watch Party queue/chat, HTTPS source checks, Library SALAS, and Elite CONVITES static tests passed.');
