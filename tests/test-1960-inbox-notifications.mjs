import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const chat = read('../jojo_chat.py');
const vendas = read('../jojovendas/server.js');
const account = read('../assets/push2fast/account.js');
const core = read('../assets/push2fast/core.js');
const admin = read('../assets/push2fast/ppv-admin.js');
const index = read('../index.html');
const css = read('../assets/push2fast/css/member-inbox.css');
const ppvAdminCss = read('../assets/push2fast/ppv-admin.css');

test('Oracle persists one inbox with recipient snapshots and unread state', () => {
  for (const table of ['member_inbox_messages', 'member_inbox_recipients', 'member_favorite_companies']) {
    assert.match(chat, new RegExp('CREATE TABLE IF NOT EXISTS ' + table));
  }
  assert.match(chat, /PRIMARY KEY\(message_id, member_id\)/);
  assert.match(chat, /read_at IS NULL/);
  assert.match(chat, /target_type == 'favorite_company'/);
  assert.match(chat, /external_ref TEXT UNIQUE/);
});

test('only the PPV service can issue system inbox notices; member actions stay authenticated', () => {
  assert.match(chat, /inbox_system_send/);
  assert.match(chat, /ppv_service_authorized/);
  assert.match(chat, /inbox_mark_read/);
  assert.match(chat, /inbox_send/);
  assert.match(chat, /if not admin/);
  assert.match(chat, /subscription_plan/);
});

test('TV uses its paired device token for the shared inbox and saved favorites', () => {
  assert.match(vendas, /app\.get\('\/api\/tv\/me\/messages'/);
  assert.match(vendas, /app\.post\('\/api\/tv\/me\/messages\/read'/);
  assert.match(vendas, /app\.get\('\/api\/tv\/me\/preferences'/);
  assert.match(vendas, /ppvTvRequireDevice/);
});

test('paid PPV and newly claimed free PPV generate an internal message, not an email action', () => {
  assert.match(vendas, /ppv-paid:/);
  assert.match(vendas, /free-offer:/);
  assert.match(vendas, /ppvSendInboxSystemMessage/);
  assert.match(vendas, /inboxNotification/);
});

test('site inbox is visible to signed-in members and exposes the admin composer', () => {
  for (const id of ['jojoInboxOpen', 'jojoInboxDialog', 'jojoInboxRows', 'jojoInboxSendForm', 'jojoInboxTargetType']) {
    assert.ok(index.includes(id), 'missing ' + id);
  }
  assert.match(account, /function jojoInitInbox/);
  assert.match(account, /function jojoInboxSend/);
  assert.match(account, /inbox_list/);
  assert.match(account, /inbox_mark_read/);
  assert.match(core, /window\.__jojoInboxSend/);
});

test('event and offer composers stay optional; manual access grants use one backend notification', () => {
  assert.ok(admin.includes("installInboxComposer('jojoPpvEventForm'"));
  assert.ok(admin.includes("installInboxComposer('jojoPpvProductForm'"));
  assert.ok(admin.includes("sendOptionalInbox('jojoPpvEventForm'"));
  assert.ok(admin.includes("sendOptionalInbox('jojoPpvProductForm'"));
  assert.ok(!admin.includes("installInboxComposer('jojoPpvGrantForm'"));
  assert.ok(!admin.includes("sendOptionalInbox('jojoPpvGrantForm'"));
  assert.ok(vendas.includes("action_label: 'Abrir evento na JOJO Library'"));
});


test('inbox admin composers use valid DOM insertion and keep form references across await', () => {
  assert.ok(admin.includes("const actionRow=submit?.closest('.dialog-actions')"));
  assert.ok(admin.includes("else if(submit?.parentNode)submit.parentNode.insertBefore(wrap,submit)"));
  assert.ok(!admin.includes("form.insertBefore(wrap,submit)"));
  assert.ok(admin.includes("const form=event.currentTarget;"));
  assert.ok(admin.includes("form.reset();const offerImage"));
  assert.ok(account.includes("var form=event.currentTarget;"));
  assert.ok(account.includes("form.reset();jojoInboxTargetChanged()"));
  assert.ok(!account.includes("event.currentTarget.reset()"));
  assert.ok(admin.includes("$('jojoPpvEventForm')?.reset()"));
  assert.ok(admin.includes("$('jojoPpvProductEditForm')?.reset()"));
});

test('inbox uses the two-column Obsidian layout, real topbar shortcut and live filters', () => {
  assert.ok(index.includes('id="jojoInboxOpen"'));
  assert.ok(index.includes('j20-inbox-label">Mensagens</span>'));
  assert.ok(index.includes('jojoInboxUnreadCounter'));
  assert.ok(index.includes('jojoInboxFilterAll'));
  assert.ok(index.includes('jojoInboxFilterUnread'));
  assert.ok(index.includes('jojoInboxRows'));
  assert.ok(index.includes('jojoInboxAdmin'));
  assert.ok(index.includes('jojoInboxRefresh'));
  assert.ok(css.includes('.jojo-inbox-layout{display:grid;grid-template-columns:minmax(0,7fr) minmax(300px,5fr)'));
  assert.ok(css.includes('.jojo-inbox-admin[hidden]{display:none!important}'));
  assert.ok(account.includes('function jojoInboxSetFilter(filter)'));
  assert.ok(account.includes("dialog.classList.toggle('has-admin',admin)"));
  assert.ok(account.includes("message.read_at"));
  assert.ok(account.includes("jojoInboxFilter==='unread'"));
  assert.ok(account.includes("Marcar como lida"));
});


test('members can remove their own inbox rows and administrators can retract sent notices globally', () => {
  assert.match(chat, /action == 'inbox_delete'/);
  assert.match(chat, /DELETE FROM member_inbox_recipients WHERE member_id=\? AND message_id=\?/);
  assert.match(chat, /action == 'inbox_sent'/);
  assert.match(chat, /action == 'inbox_withdraw'/);
  assert.ok(chat.includes("withdrawn_at=? WHERE id=? AND (sender_id=? OR sender_id IS NULL)"));
  assert.match(chat, /deleted_at IS NULL AND x\.withdrawn_at IS NULL/);
  assert.match(account, /inbox_delete/);
  assert.match(account, /inbox_withdraw/);
  assert.match(account, /jojoInboxLoadSent/);
  assert.match(index, /jojoInboxSentTab/);
  assert.match(index, /jojoInboxSentRows/);
});

test('automatic PPV access and purchase notices identify the event and include a Library action', () => {
  assert.match(vendas, /Acesso liberado: ' \+ eventTitle/);
  assert.match(vendas, /Compra confirmada: ' \+ eventTitle/);
  assert.match(vendas, /action_label: 'Abrir JOJO Library'/);
  assert.match(admin, /Empresa: '\+eventCompany/);
  assert.match(admin, /Horário \(Brasília\): '\+timeLabel/);
  assert.match(admin, /Ver evento e comprar/);
  assert.match(chat, /action_url = body\.get\('action_url'/);
  assert.match(account, /jojo-inbox-cta/);
});


test('PPV offer composers open a searchable multi-select member popout and Oracle validates active recipients', () => {
  assert.match(admin, /Escolher membros manualmente/);
  assert.match(admin, /jojo-ppv-recipient-dialog/);
  assert.match(admin, /recipientDialog\.showModal\(\)/);
  assert.match(admin, /Pesquisar por nome ou ID/);
  assert.match(admin, /Selecionar filtrados/);
  assert.match(admin, /target_ids:targetType==='members'\?selectedMemberIds:undefined/);
  assert.match(admin, /request\('\/api\/library\/ppv-admin\/members'/);
  assert.match(chat, /elif target_type == 'members'/);
  assert.match(chat, /body\.get\('target_ids'\)/);
  assert.match(chat, /FROM members WHERE active=1 AND id IN/);
  assert.match(chat, /target_ids=target_ids/);
  assert.match(chat, /não estão mais ativos/);
  assert.match(ppvAdminCss, /\.jojo-ppv-recipient-dialog::backdrop/);
  assert.match(ppvAdminCss, /\.jojo-ppv-recipient-rows/);
  assert.match(index, /ppv-admin\.js\?v=20261209recipientpicker1/);
  assert.match(index, /ppv-admin\.css\?v=20261209recipientpicker1/);
});

test('manual PPV access grants emit one detailed notice with event identity and Brasília schedule', () => {
  assert.ok(!admin.includes("installInboxComposer('jojoPpvGrantForm'"));
  assert.ok(!admin.includes("sendOptionalInbox('jojoPpvGrantForm'"));
  assert.ok(vendas.includes("title: ('🎟️ Acesso liberado: ' + eventLabel).slice(0, 100)"));
  assert.ok(vendas.includes("'🎟️ PPV / EVENTO: ' + eventLabel"));
  assert.ok(vendas.includes("'🏢 EMPRESA: ' + (companyLabel || 'Não informada')"));
  assert.ok(vendas.includes("'📅 DATA E HORÁRIO (BRASÍLIA): ' + dateLabel"));
  assert.ok(vendas.includes("'⌛ VALIDADE DO ACESSO: ' + validUntilLabel"));
  assert.ok(vendas.includes("action_label: 'Abrir evento na JOJO Library'"));
});
