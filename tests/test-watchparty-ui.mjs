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
const playerCss = read('../assets/push2fast/css/player-readable.css');
const ppv = read('../assets/push2fast/ppv-watch.js');
const server = read('../jojovendas/server.js');
const memberBackend = read('../jojo_chat.py');
const watchPartyBackend = read('../jojo_watchparty.py');
const watchHtml = read('../jojo-watch.html');
const core = read('../assets/push2fast/core.js');
const live = read('../assets/push2fast/live.js');
const catalogue = read('../assets/push2fast/catalogue.js');
const ratings = read('../assets/push2fast/legend-ratings.js');
const logosCss = read('../assets/push2fast/css/jojo20.css');
const assetsIgnore = read('../.assetsignore');

const notes = read('../assets/push2fast/notes-rc6.js');
const explore = read('../assets/push2fast/explore21.js');
const ppvAdmin = read('../assets/push2fast/ppv-admin.js');
const liveAdmin = read('../assets/push2fast/live-admin1941.js');
const notesCss = read('../assets/push2fast/css/admin1938.css');
const archiveApi = read('../api.py');
const videoProviders = read('../assets/push2fast/video38.js');
const adminPanels = read('../assets/push2fast/admin-panels.js');
const ppvLibraryBackend = read('../jojovendas/server.js');
const ppvStorefront = read('../assets/push2fast/ppv.js');
const ppvAdminUi = read('../assets/push2fast/ppv-admin.js');
const garimpo = read('../assets/push2fast/garimpo.js');


for (const action of ['create','join','list','state','queue_add','queue_select','queue_remove','send','sync','syncpoint','delete_message','leave','close']) {
  assert.ok(ui.includes("api('" + action + "'"), 'Watch Party API action missing: ' + action);
}
assert.ok(ui.includes("rt.jcCall('jojo_watchparty_' + action"), 'UI must use the authenticated community dispatcher');
assert.ok(ui.includes("type: 'external'"), 'external links must be queue items');
assert.ok(ui.includes("url.protocol !== 'https:'"), 'external links must require HTTPS');
assert.ok(ui.includes("url.username || url.password"), 'external links must reject embedded credentials');
assert.ok(ui.includes('function canAddExternal()') && ui.includes('party?.isHost || rt.jojoIsAdmin()') &&
  ui.includes('O anfitrião da sala pode adicionar links externos. O JOJO não hospeda o vídeo.'),
  'room host may add HTTPS player links without video upload');

assert.ok(ui.includes("is_private: privacy.value !== 'public'") && ui.includes("password: secret") && ui.includes("NOME DA SALA") && ui.includes("Pública · aparece na lista de salas") && ui.includes("SENHA (OPCIONAL)") && !ui.includes("startAt.type = 'datetime-local'"), 'room creation supports private/public visibility, optional password, name-only flow and no date/time');
assert.ok(!ui.includes("source.placeholder = 'Cole o link do YouTube ou de outro player (opcional)'") && !ui.includes("text: schedulePrefix + scheduledAt") && ui.includes("Agora escolha um vídeo do acervo"), 'room creation must not ask for a date/time or provider link; videos are selected after entering');
assert.ok(ui.includes("password: joinPassword.value"), 'room joining must send the password');
assert.ok(ui.includes("api('invite'") && ui.includes("api('send_gif'"), 'room members can be invited and GIFs sent');
assert.ok(ui.includes("rows.filter(item => item && item.invited)") && ui.includes("'CONVITES RECEBIDOS'"), 'invited members must receive a dedicated invitation section in the room lobby');
assert.ok(ui.includes("api('join', { room: item.id })") && ui.includes("'ACEITAR CONVITE'"), 'accepting an invitation must join the exact invited room without requesting its password');
assert.ok(ui.includes('data.pendingInvites') && ui.includes("'Ver convites recebidos'"), 'members already in a room must see a notice for incoming invitations');
assert.ok(ui.includes("shell.classList.toggle('jwpm-chat-only'") && ui.includes('if (!options.chatOnly)'), 'standalone JOJO WATCH must hide shared queue/player controls while Library Watch Party retains them');
assert.ok(ui.includes("found.slice((searchPage - 1) * 15, searchPage * 15)"), 'Library queue search must paginate 15 results per page');
assert.ok(community.includes("jcOpenWatchPartyPage({prefillEvent:{row:r,source_url:url}})"), 'PPV event Create Room must enter the new Watch Party lobby');
assert.ok(community.includes("watchPartyStageShell.hidden=!active"), 'Watch Party player must appear only after entering a room');
assert.ok(css.includes('.jwpm-page.is-room') && css.includes('#e0bd60'), 'room layout and gold button palette must be present');
assert.ok(server.includes("'jojo_watchparty_invite'") && server.includes("'jojo_watchparty_send_gif'"), 'proxy must allow room invitations and GIF messages');

assert.ok(ui.includes('nextItemKey !== activeItemKey'), 'queue selection changes must be detected by every participant');
assert.ok(ui.includes('if (follow && data.sync?.syncable && !data.isHost) applyRemote(data.sync)'), 'followers must receive sync updates while polling');
assert.ok(community.includes("jcCall('jojo_watchparty_list')") && community.includes('jc1913StartInvitePolling') && community.includes('jwpm-has-pending-invites'), 'Library must poll incoming room invitations and badge Salas outside the room page');
assert.ok(ppv.includes("action: 'jojo_watchparty_list'") && ppv.includes('partyInvitePollTimer') && ppv.includes('setPpvPartyInviteCount'), 'standalone JOJO WATCH must poll invitations and badge SALAS while CHAT PRINCIPAL is active');
assert.ok(ui.includes("if (data.isHost)") && ui.includes("'⏱ Ativar sincronização para amigos'") && ui.includes("'⏱ Enviar posição aos amigos'") && ui.includes("api('sync', { room") && ui.includes("'⏱ Sync disponível · Sincronizar com anfitrião'") && ui.includes("'⏳ Aguardando o anfitrião ativar'"), 'host activation must make sync explicitly available to compatible friends');
assert.ok(ui.includes("await api('leave',{room:previous})"), 'returning to room list must leave the previous room');
assert.ok(ui.includes("NOME DA SALA") && ui.includes("nameLabel.append"), 'SALAS must show the room name label above the input');

assert.ok(community.includes("import {mountWatchParty} from './watchparty-ui.js?v=20261206hostsync1'"), 'Library must load the refreshed Watch Party sync UI');
assert.ok(!community.includes("id='jcWatchPartyNav'"), 'duplicate top-level SALAS navigation button must be removed');
assert.ok(community.includes("jc191Btn('Salas',jcOpenWatchPartyPage") && community.includes("b.textContent='Salas'") && community.includes("refresh.after(b)"), 'header room button must read Salas and sit beside Atualizar site');
assert.ok(community.includes("if(label==='SALAS')item.remove()"), 'duplicate SALAS navigation entry must be removed');
assert.ok(community.includes("watchPartyPage.append(hero,watchPartyStageShell,watchPartyRoot)"), 'shared player must appear before the room controls and queue area');
assert.ok(home.includes("['jc1913HeaderJoin','watchparty']"), 'header room button must reflect the active Watch Party page');
assert.ok(community.includes("id='jojoWatchPartyPage'"), 'global Watch Party page missing');
assert.ok(watch.includes("new Event('jojo:open-watchparty')") && community.includes("addEventListener('jojo:open-watchparty'"), 'event page action must open shared SALAS');
assert.ok(community.includes("/^127\\./.test(host)"), 'local loopback URL filter missing');
assert.ok(community.includes("/^10\\./.test(host)"), 'private IPv4 URL filter missing');
assert.ok(community.includes("/^192\\.168\\./.test(host)"), 'private LAN URL filter missing');

assert.ok(watch.includes("'🎬 Entrar na sala'"), 'event page must link to the global room entry action');
assert.ok(account.includes("jojoAccount)('referral_info')"), 'Elite invitations must reuse existing referral_info action');
assert.ok(account.includes("jojoManage)('grant_referrals'") && account.includes('createdAccounts'), 'admin members must grant additional invitations and inspect created accounts');
assert.ok(account.includes('!__jojoRuntime.jojoMember?.elite'), 'invites must be restricted to Elite members');
assert.ok(account.includes("jojoInvitesTab"), 'top-level invitations tab must be wired');
assert.ok(account.includes("remaining+' vaga(s) restante(s)") && account.includes('hasAvailable=remaining>0'), 'remaining/used/total invite counts and exhausted-code state must be shown');
assert.ok(index.includes('id="jojoInvitesTab"') && index.includes('id="jojoInvitesPage"'), 'top-level invitations tab and page missing');
assert.ok(home.includes("['jojoInvitesTab','invites']") && home.includes("['jojoWatchPartyPage','watchparty']"), 'Library navigation must handle new pages');
assert.ok(ui.includes("tab = 'chat'"), 'room must open on the chat tab');
assert.ok(ui.includes('jwpm-chat-view') && ui.includes('jwpm-queue-view') && !ui.includes('const tabs ='), 'room must show chat and queue side by side without tabs');
assert.ok(ui.includes("B('SALAS', showList)"), 'room controls must keep a clear SALAS return action');
assert.ok(ui.includes('addThumb(item, (rt.eventImage?.(row) || [])[0]'), 'Library search results must show cover thumbnails');
assert.ok(ui.includes('addThumb(row, item.cover_url'), 'shared queue items must show cover thumbnails');
assert.ok(css.includes('.jwpm-lobby-grid') && css.includes('.jwpm-search-result'), 'Watch Party redesign styles are incomplete');
assert.ok(playerCss.includes('.j20-player-left .actions .act') && playerCss.includes('.st11-source-strip') && playerCss.includes('.j20-player-right #videoSubtitle'), 'player readability stylesheet is incomplete');
assert.ok(index.includes('player-readable.css?v=20261205r3') && index.includes('base.css?v=192'), 'Library must load the current readability and member-admin stylesheets');
assert.ok(index.includes('watchparty-ui.css?v=20261206megapatch1') && /core\.js\?v=(20261206hostsync1|20261206bugreports1|20261207ratingsadminqueue1|20261207ratingsinline2|20261207wrestlefileaudit1|20261207cagematchstats1|20261207cagematchbatch2|20261207cagematchbatch2live1|20261207complete52b|20261207storegarimpo53|20261207wikicardpaste1|20261207cagematchstats2|20261207cagematchfix1|20261208cagematchfinalpreview2|20261208admincardpaste2|20261208smartmatch1|20261208cardstagesfix1|20261208cardnotesbutton1|20261208cardnotesbutton2|20261208cardnotesbutton3|20261208cardnotesbutton4|20261208cardnotesbutton5|20261208cardnotesbutton6|20261208cardnotesbutton7|20261208cardnotesbutton8|20261208ratingsonly2|20261209inbox3|20261213automatchpending1|20261215manualsearch1)/.test(index), 'Library must load the simplified room form and current account module');
assert.ok(index.includes('id="jojoCommunityInviteCount"') && index.includes('id="jojoCommunityInvites"'), 'Community must show the member invitation counter and section');
assert.ok(account.includes('jojoCommunityInviteHistory') && account.includes('createdAccounts'), 'member referral view must include the invited-account history');
assert.ok(account.includes('remaining<=0'), 'the Community invite counter must disappear when no slots remain');

assert.ok(watchHtml.includes('id="jwTabChat"') && watchHtml.includes('id="jwTabRooms"') && watchHtml.includes('id="jwTabStatus"'), 'PC JOJO WATCH needs CHAT PRINCIPAL, SALAS and ESTADO tabs');
assert.ok(watchHtml.includes('id="jwPartyMount"'), 'standalone PC Watch needs the Watch Party UI mount');
assert.ok(watchHtml.includes('id="jwPartySourceLink"'), 'external provider fallback link is required');
assert.ok(watchHtml.includes('type="module"') && watchHtml.includes('watchparty-ui.css?v=20261206megapatch1'), 'standalone PC Watch must load the refreshed shared module and CSS');
assert.ok(watchHtml.includes('ppv-watch.js?v=20261206hostsync1'), 'standalone PC Watch must load the refreshed Watch Party controller');
assert.ok(ppv.includes("import { mountWatchParty } from './watchparty-ui.js?v=20261206hostsync1'"), 'standalone Watch must import the simplified shared Watch Party module');
assert.ok(ppv.includes("/community`,{method:"), 'standalone Watch must use the authenticated community proxy');
assert.ok(ppv.includes("action,payload"), 'standalone Watch proxy must send action and payload');
assert.ok(ppv.includes('memberId = String(data.member_id'), 'Watch Party identity must come from the authenticated PPV session');
assert.ok(ppv.includes('onPlayItem:playPpvPartyItem'), 'shared queue must load the selected item into the PPV player');
assert.ok(ppv.includes('chatOnly:true'), 'standalone JOJO WATCH must mount chat-only mode');
assert.ok(ui.includes('if (!options.chatOnly)') && ui.includes('views.append(chat);'), 'standalone chat-only mode must hide queue/catalog/external player while shared Watch Party keeps it');
assert.ok(ui.includes('if (!options.chatOnly) {') && ui.includes('options.onPlayItem?.(currentItem, room, { onEnded: onPlaybackEnded })'), 'chat-only JOJO WATCH must not auto-select shared queue items');
assert.ok(ui.includes('onPlaybackEnded') && ui.includes('chooseItem(nextItem)') && ui.includes('activeItemKey !== nextItemKey'), 'the host must advance the ordered queue once when the current supported player ends');
assert.ok(community.includes('YT.PlayerState.ENDED') && community.includes("video.addEventListener('ended',onEnded"), 'YouTube and direct video players must report completion to the queue');
assert.ok(ppv.includes('onClearPlayer:clearPartyPlayback'), 'leaving the party must restore the original PPV player');
assert.ok(server.includes("const watchPartyActions = new Set(["), 'JOJOVENDAS proxy must explicitly allowlist Watch Party actions');
assert.ok(server.includes("'jojo_watchparty_queue_add'"), 'JOJOVENDAS proxy must forward queue actions');
assert.ok(server.includes("action:`community_${action}`"), 'JOJOVENDAS proxy must forward only through Oracle dispatcher');
assert.ok(server.includes('ppvWatchOracleTokenForRequest(req, context)'), 'Watch Party proxy must bridge the authenticated Oracle token server-side');
assert.ok(server.includes('member_id: String(context.session.member_id)'), 'PPV Watch response must expose the authenticated member id for own-item controls');


assert.ok(watchHtml.includes('id="jwTabActiveRoom"') && watchHtml.includes('id="jwActiveRoomPanel"') && watchHtml.includes('id="jwPartyActiveMount"'), 'Watch must expose the separate active-room tab and panel');
assert.ok(watchHtml.includes('id="jwActiveRoomSummary"') && watchHtml.includes('id="jwActiveRoomCode"'), 'active-room tab must show live room details');
assert.ok(watchHtml.includes('id="jwReactionGoodPC"') && watchHtml.includes('id="jwReactionLagPC"'), 'PC reaction controls must be present above the player');
assert.ok(watchHtml.includes('id="jwPlaybackProgress"') && watchHtml.includes('id="jwPlaybackTime"'), 'PC playback time and progress must use live video metrics');
assert.ok(watchHtml.includes('id="jwAdminCloseTop"') && watchHtml.includes('jw-admin-schedule'), 'reference admin screen must preserve real admin control IDs');
assert.ok(watchHtml.includes('id="jwPurchasePanel"') && watchHtml.includes('id="jwPurchaseOffers"') && watchHtml.includes('id="jwToggleCodeVisibility"'), 'private access gate must include the QR purchase panel and code visibility toggle');
assert.ok(ppv.includes("onRoomState:({active,room,party})=>") && ppv.includes("activeRoot.append(root)"), 'Watch Party room state must move the actual room component between sidebar tabs');
assert.ok(ppv.includes("function updatePlaybackMetrics()") && ppv.includes("addEventListener(name,updatePlaybackMetrics)"), 'player status and progress must come from the real video element');
assert.ok(ppv.includes("jwReactionGoodPC") && ppv.includes("jwCommunityOnlineTV"), 'reaction state and online counts must feed the appropriate PC and TV elements');
assert.ok(ui.includes("options.onRoomState?.({ active: !!active, room: active ? String(data?.room || room) : '', party: active ? data : null })"), 'Watch Party must publish only actual room-state changes');
assert.ok(watchHtml.includes('dailymotion-tv.js?v=20261205tvsafe2'), 'TV detection script must be refreshed');
assert.ok(watchHtml.includes('ppv-watch-login.js?v=20261205reference2'), 'purchase QR/login script must be refreshed');
assert.ok(watchHtml.includes('ppv-watch.css?v=20261205reference2'), 'reference PC/admin CSS must be refreshed');
assert.ok(watchHtml.includes('ppv-watch-pc-chat.css?v=20261205reference2'), 'PC chat CSS must be refreshed');
assert.ok(ppv.includes("setSidebarTab('activeRoom')") && ppv.includes("setSidebarTab('rooms')"), 'active room and lobby must switch without losing the actual Watch Party integration');
assert.ok(server.includes("code:'PPV_ACCESS_REQUIRED'") && server.includes('purchase_offers:purchaseOffers'), 'no-entitlement login must return current offers and a specific UI code');
assert.ok(server.includes("app.post('/api/ppv/watch/access-status'") && server.includes('ppvMemberHasEventAccess(pending.member_id, event)'), 'post-checkout polling must recheck the real entitlement in PostgreSQL');
assert.ok(server.includes("NOW()+INTERVAL '30 minutes'") && server.includes('accessStatusToken'), 'post-checkout access status token must be short-lived');
assert.ok(server.includes("const accessStatusToken = 'jwac_' + ppvRandomToken()"), 'post-checkout capability must use its separate token namespace');
assert.ok(server.includes("ticket.startsWith('jwac_')") && server.includes('UPDATE public.ppv_login_tickets SET consumed_at=NOW()'), 'status capabilities must not redeem as PPV sessions and must be single-use when access is granted');


// 2026-12-05 eight-issue regression checks.
assert.ok(logosCss.includes('.j20-company-logo') && logosCss.includes('background:transparent!important'), 'company logos must have transparent backgrounds');
assert.ok(core.includes('images.seeklogo.com/logo-png/4/1/ecw-logo-png_seeklogo-45639.png') && core.includes('/\\.(?:svg|png|webp)$/i'), 'company logo sources must avoid the baked-background ECW JPG and prefer transparent-capable formats');
assert.ok(assetsIgnore.includes('!/config/live_channels.json'), 'Cloudflare static assets must publish the Live channels configuration');
assert.ok(index.includes('Chat público') && index.includes('TRANSMISSÃO PÚBLICA'), 'JOJO Live must be labelled as one public community chat');
assert.ok(live.includes('async function jojoFetchLiveConfig') && live.includes('https://jojomds11.github.io/wrestling-chronology-feed/config/live_channels.json'), 'Live agenda must fall back to the public Pages config path');
assert.ok(catalogue.includes('state.thumbMirrors') && catalogue.includes('await jojoLoadMirrors()'), 'event thumbnails must load and resolve cached image mirrors');
assert.ok(live.includes("show==='collision'?'AEW Collision'") && live.includes("collision(?: .*)?"), 'AEW Collision subtitle/locality titles must resolve artwork');
assert.ok(ratings.includes("sort==='random'") && community.includes("['random','Aleatório (padrão)']"), 'Legendary matches must have random initial order');
assert.ok(core.includes('adminSession=jojoGetMasterSession()') && core.includes("'/review/state'") && core.includes("'/candidates'"), 'AutoMatch GETs must use the active administrator bearer session');
assert.ok(ui.includes('drawSearchAfterRender = drawSearch') && ui.includes('if (!options.chatOnly) drawSearchAfterRender?.()'), 'room search renderer must remain callable after the render block');
assert.ok(ui.includes('searchRenderGeneration') && ui.includes('Mais recentes · últimos 10 shows anteriores com vídeo'), 'room search must keep the last results and show ten recent catalog items by default');
assert.ok(ui.includes('form.append(input, gifButton, send, syncButton)'), 'Sync Point must sit in the message composer beside GIF and Send');
assert.ok(community.includes('new YT.Player') && community.includes("https://www.youtube-nocookie.com/embed/'+y") && community.includes('p.seekTo'), 'YouTube must use its official privacy-enhanced embed and support player position sync');
assert.ok(css.includes('.jwpm-page.is-room .jwpm-chat-view .jwpm-messages { flex:1 1 auto') && css.includes('grid-template-columns:minmax(0,1fr) auto auto auto'), 'chat must fill the player-height side column and keep all four composer controls aligned');


// 2026-12-06 · Explore requests, historic Watch Party library, compact rooms and host-only external links.
assert.ok(community.includes("jc197SaveRank({kind:'legendary',source:'all',company:'',year:'',type:'',videoOnly:true})"), 'Explorar shortcut must default to video-only');
assert.ok(community.includes("videoOnly=jc191Select(f,'Somente com vídeo'") && community.includes(",'on')"), 'Legendary matches must open with video-only enabled');
assert.ok(community.includes("'📩 Pedir esta luta'") && community.includes("requestType:'match'") && community.includes("request_create"), 'unlinked legendary matches must create a member match request');
assert.ok(community.includes("return {embed:'https://ok.ru/videoembed/'+m[1]}") && community.includes("const embed=spec?.embed||''"), 'Watch Party must convert supported provider URLs to their official embed URLs');
assert.ok(community.includes("watchPartyMount?.openAddLink?.()") && community.includes("jwpm-has-pending-invites") && community.includes("onInviteCount:jc1913SetInviteCount"), 'Watch Party must show the admin add-link action and incoming invitation counter');
assert.ok(ui.includes("date < today") && ui.includes("Boolean(rt.jlHasVideo?.(row))") && ui.includes("Boolean(sourceOf(row))"), 'Watch Party catalogue must show only past events with playable video sources');
assert.ok(ui.includes("jwpm-filter-options") && ui.includes("COMPANHIA") && ui.includes("ANO") && ui.includes("search.placeholder = 'Buscar shows antigos com vídeo…'"), 'Watch Party catalogue must expose company/year filters above search');
assert.ok(ui.includes("Mais recentes · últimos 10 shows anteriores com vídeo") && ui.includes("return {dispose,getRoom:()=>room,getParty:()=>party,refresh,showList,openAddLink:openAddLinkDialog}"), 'Watch Party must show ten recent past videos and expose the admin link dialog');
assert.ok(!ui.includes("Adicionar player externo") && !ui.includes("Cole um link HTTPS público, sem usuário ou senha."), 'the old unrestricted external-link form must be removed from the queue');
assert.ok(css.includes('"queue queue"') && css.includes('minmax(300px,340px)'), 'chat must align with the player, not stretch beside the queue');
assert.ok(css.includes('height:18px!important') && css.includes('.jwpm-private-toggle span'), 'room creation checkbox must remain compact and its label readable');
assert.ok(css.includes('.jwpm-catalog-filters') && css.includes('.jwpm-has-pending-invites'), 'company/year chips and invitation highlight styles must be present');
assert.ok(!memberBackend.includes('external player links are admin-only') &&
  watchPartyBackend.includes("item_type == 'external' and room['host_id'] != member_id and not admin") &&
  watchPartyBackend.includes('Somente o anfitrião da sala pode adicionar links externos.'),
  'only the room host or an administrator may add external links; backend enforces room ownership');
assert.ok(/core\.js\?v=(20261206hostsync1|20261206bugreports1|20261207ratingsadminqueue1|20261207ratingsinline2|20261207wrestlefileaudit1|20261207cagematchstats1|20261207cagematchbatch2|20261207cagematchbatch2live1|20261207complete52b|20261207storegarimpo53|20261207wikicardpaste1|20261207cagematchstats2|20261207cagematchfix1|20261208cagematchfinalpreview2|20261208admincardpaste2|20261208smartmatch1|20261208cardstagesfix1|20261208cardnotesbutton1|20261208cardnotesbutton2|20261208cardnotesbutton3|20261208cardnotesbutton4|20261208cardnotesbutton5|20261208cardnotesbutton6|20261208cardnotesbutton7|20261208cardnotesbutton8|20261208ratingsonly2|20261209inbox3|20261213automatchpending1|20261215manualsearch1)/.test(index) && index.includes('watchparty-ui.css?v=20261206megapatch1'), 'Library must bust cache for the simplified room creation form');
assert.ok(ppvAdmin.includes("eventStamp(a)-eventStamp(b)") && !ppvAdmin.includes("liveA-liveB"),
  'PPV administration must sort every upcoming show strictly by its scheduled date and time');
assert.ok(watchHtml.includes('watchparty-ui.css?v=20261206megapatch1') && ppv.includes("watchparty-ui.js?v=20261206hostsync1"), 'standalone JOJO WATCH must load the updated shared Watch Party module');


assert.ok(ui.includes("searchPpvOnly") && ui.includes("Somente PPVs") && ui.includes("isPpv(row)"), 'Watch Party historic catalog must filter only PPVs while retaining company and year filters');
assert.ok(ui.includes("jwpm-host-sync-button") && ui.includes("Ativar sincronização para amigos") && ui.includes("syncActive"), 'room UI must let the host activate shared synchronization before friends can follow');
assert.ok(watchPartyBackend.includes("'sync_enabled'") && watchPartyBackend.includes("bool(current and room.get('sync_enabled'))") &&
  watchPartyBackend.includes("sync_enabled=1") && watchPartyBackend.includes("sync_enabled=0"),
  'server must publish sync availability only after a host sync sample and reset it when the current video changes');
assert.ok(community.includes("map(async({m,im,b,card})") && community.includes("jc191Resolve(m)"), 'Legendary wrestling card renderer must bind card in its async row handler');
assert.ok(explore.includes("A consulta foi interrompida pelo navegador") && explore.includes("Não foi possível consultar as lutas"), 'wrestler search must exit loading state on abort and API errors');
assert.ok(notes.includes("Somente com vídeo") && notes.includes("Somente sem vídeo") && notes.includes("video.value==='no'"), 'admin notes must filter records by presence or absence of match/show video');
assert.ok(index.includes('jojoPpvProductEventCoverageToggle') && index.includes('Assinaturas que podem assistir este show'), 'single event offer form must expose the subscription coverage picker');
assert.ok(notesCss.includes('.rc6-notes .rc82-note-action') && notesCss.includes('min-height:38px') && notesCss.includes('Somente sem vídeo')===false, 'admin note actions must be larger and readable');
assert.ok(ppvAdmin.includes("jojoPpvProductEventCoverageToggle") && ppvAdmin.includes("billing_type==='subscription'&&p.active===true&&!p.deleted_at") && ppvAdmin.includes("saveOfferEventCoverage"), 'offer editor must list only active created subscription plans and save selected event coverage');
assert.ok(liveAdmin.includes("status='next'") && liveAdmin.includes("status==='next'") && liveAdmin.includes("currentlyLive.slice(0,1)"), 'live admin agenda must default to the nearest live or upcoming show while keeping other views');

console.log('OK: mega patch Watch Party, PPV coverage, explore, notes and live agenda assertions passed.');

assert.ok(community.includes("frame.referrerPolicy='strict-origin-when-cross-origin'") && community.includes("new YT.Player(frame.id"), 'Library YouTube player must send a usable referrer and attach the API to the official embed');
assert.ok(community.includes("'vimeo.com'") && ppv.includes('normalizePartySource') && ppv.includes("frame.referrerPolicy = 'strict-origin-when-cross-origin'"), 'Watch Party must normalize Vimeo and common providers and preserve embed referrers');
// Re-run Watch Party regressions after the YouTube/player and scheduled creation update.


// 2026-12-06 integrated JOJO patch: PPV lifecycle, Archive quality and Bilibili search.
assert.ok(videoProviders.includes('(?:en|pt)\\/video\\/'), 'Bilibili official URL validator must accept /pt/video/');
assert.ok(archiveApi.includes("'wrestlingRelated': bool(_ARCHIVE_WRESTLING.search(_archive_metadata_text(meta)))"), 'Archive item metadata must identify wrestling context');
assert.ok(archiveApi.includes("if not detail.get('files') or not detail.get('wrestlingRelated')"), 'Archive search must exclude pages without playable video files and unrelated metadata');
assert.ok(archiveApi.includes("'videoFileCount': len(detail['files'])"), 'Archive search results must report the count of actual video files');
assert.ok(garimpo.includes('search.bilibili.com/all?keyword='), 'Garimpo must expose Bilibili public search shortcuts');
assert.ok(adminPanels.includes("['with_video','Eventos com vídeo']") && adminPanels.includes("['without_video','Eventos sem vídeo']"), 'cover audit must filter events with/without video');
assert.ok(ppvStorefront.includes('function orderedProducts(rows)') && ppvStorefront.includes('eventOrderStamp'), 'PPV catalog must sort upcoming events chronologically');
assert.ok(ppvLibraryBackend.includes('ppvEndedWatchSweepTimer') && ppvLibraryBackend.includes('AS event_ended'), 'JOJOVENDAS must sweep ended Watch events and expose ended entitlements');
assert.ok(ppvLibraryBackend.includes('página JOJO WATCH não está mais disponível'), 'ended Watch event pages must return a closed state');
assert.ok(ppvAdminUi.includes('currentGrants=grants.filter(g=>g.event_ended!==true)'), 'ended event grants must disappear from active access filters');
assert.ok(index.includes('tinyurl.com/jojostv</strong>'), 'TV instructions must show the TinyURL as typed text');
