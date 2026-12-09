// ================== IMPORTS E INICIALIZAÇÃO ==================
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();
const db = require('./db');
const { coverageRules: normalizePpvCoverageRules, entitlementCoversEvent: ppvEntitlementCoversEvent } = require('./ppv-coverage');
const { sendReceipt, isEmailConfigured } = require('./lib/order-email');

// Captura erros não tratados para debug local e logs mais claros
process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err && err.stack ? err.stack : err);
});

process.on('unhandledRejection', (reason) => {
    console.error('UNHANDLED REJECTION:', reason && reason.stack ? reason.stack : reason);
});

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Middleware
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API do bot (Render) - usada só para o Purple (buscar Discord pelo nick e ativar o cargo)
const BOT_API_URL = process.env.BOT_API_URL || 'https://jojotorneios-qhjm.onrender.com';


// ================== JOJO PAY-PER-VIEW ==================
// A Library member token is verified against the Oracle API on the server.
// The token is never written to JojoVendas or returned to the browser again.
const PPV_COOKIE = 'jojo_ppv_session';
const PPV_SESSION_HOURS = 6;
// Limite obrigatório: no máximo duas sessões PPV ativas por membro JOJO.
const PPV_MAX_SESSIONS_PER_MEMBER = 2;
const PPV_ORACLE_API = process.env.JOJO_ORACLE_API_URL || 'https://jojo-wrestling.tail90c651.ts.net/api/jojo-monitor/live/chat';
const PPV_SITE_URL = String(process.env.BASE_URL || '').replace(/\/$/, '');
const PPV_CATALOG_URL = process.env.JOJO_CATALOG_URL || 'https://jojomds11.github.io/wrestling-chronology-feed/updates.json';
const PPV_SCHEDULE_URL = process.env.JOJO_SCHEDULE_URL || 'https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/main/config/schedule_exceptions.json';

function ppvOracleServiceHeaders() {
    const secret = require('fs').readFileSync('/etc/jojo-ppv-service.key', 'utf8').trim();
    if (!/^[a-f0-9]{64}$/.test(secret)) {
        throw new Error('JOJO PPV service key ausente ou inválida.');
    }
    return {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Authorization': `Bearer ${secret}`
    };
}

async function ppvOracleMemberRequest(device, action, extra = {}) {
    const response = await axios.post(PPV_ORACLE_API, {
        action, token: device.oracle_token, ...extra
    }, { timeout: 12000, headers: ppvOracleServiceHeaders() });
    return response.data || {};
}

async function ppvSendInboxSystemMessage(message) {
    try {
        const response = await axios.post(PPV_ORACLE_API, {
            action: 'inbox_system_send', ...message
        }, { timeout: 10000, headers: ppvOracleServiceHeaders() });
        return response.data || {};
    } catch (error) {
        console.warn('[JOJO INBOX] Notificação interna não enviada:', Number(error.response?.status || 0) || error.code || 'upstream_error');
        return null;
    }
}

function ppvHash(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
}
function ppvEncryptOracleToken(value) {
    const secret = String(process.env.JOJO_PPV_SESSION_KEY || '');
    if (secret.length < 32) throw new Error('JOJO_PPV_SESSION_KEY ausente ou fraca (mínimo 32 caracteres).');
    const key = crypto.createHash('sha256').update(secret).digest();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
    return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
}
function ppvDecryptOracleToken(value) {
    const secret = String(process.env.JOJO_PPV_SESSION_KEY || '');
    if (secret.length < 32) throw new Error('JOJO_PPV_SESSION_KEY ausente ou fraca.');
    const [ivPart, tagPart, dataPart] = String(value || '').split('.');
    if (!ivPart || !tagPart || !dataPart) throw new Error('Token Oracle criptografado inválido.');
    const key = crypto.createHash('sha256').update(secret).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivPart, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(dataPart, 'base64url')), decipher.final()]).toString('utf8');
}
function ppvRandomToken() {
    return crypto.randomBytes(32).toString('base64url');
}
function ppvCookieValue(req) {
    const raw = String(req.headers.cookie || '');
    const item = raw.split(';').map(x => x.trim()).find(x => x.startsWith(PPV_COOKIE + '='));
    if (!item) return '';
    try { return decodeURIComponent(item.slice(PPV_COOKIE.length + 1)); }
    catch (_) { return ''; }
}
function ppvRequestSessionToken(req) {
    const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    return bearer || ppvCookieValue(req);
}
async function ppvGetSession(req) {
    const raw = ppvRequestSessionToken(req);
    if (!raw || raw.length < 40) return null;
    const session = await db.one(`SELECT session_hash, member_id, member_name, oracle_token_ciphertext, expires_at FROM public.ppv_sessions
        WHERE session_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()`, [ppvHash(raw)]);
    if (!session) return null;
    // Revalidar a sessão JOJO em cada operação PPV. Se outro dispositivo iniciar
    // uma sessão nova na Library, a Oracle revoga a anterior e o PPV também cai.
    try {
        const oracle = await axios.post(PPV_ORACLE_API, {
            action: 'me', token: ppvDecryptOracleToken(session.oracle_token_ciphertext)
        }, { timeout: 10000, headers: ppvOracleServiceHeaders() });
        const member = oracle.data?.member;
        if (!member || String(member.id) !== String(session.member_id) || member.active === false) {
            await db.rows('UPDATE public.ppv_sessions SET revoked_at = NOW() WHERE session_hash = $1 AND revoked_at IS NULL', [session.session_hash]);
            return null;
        }
        return { ...session, member_role: member.role || 'member', library_is_admin: member.is_admin === true };
    } catch (err) {
        if ([401, 403].includes(err.response?.status)) {
            await db.rows('UPDATE public.ppv_sessions SET revoked_at = NOW() WHERE session_hash = $1 AND revoked_at IS NULL', [session.session_hash]).catch(() => {});
            return null;
        }
        throw err;
    }
}

async function ppvGetWatchSession(req) {
    const raw = ppvRequestSessionToken(req);
    if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) return null;
    return db.one(`SELECT session_hash, member_id, member_name, expires_at,
            event_id, is_admin, member_role
        FROM public.ppv_sessions
        WHERE session_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()
        LIMIT 1`, [ppvHash(raw)]);
}
function ppvSetCookie(res, token, maxAgeSeconds) {
    const secure = IS_PRODUCTION ? 'Secure; ' : '';
    res.setHeader('Set-Cookie', `${PPV_COOKIE}=${encodeURIComponent(token)}; HttpOnly; ${secure}SameSite=Lax; Path=/api/ppv; Max-Age=${maxAgeSeconds}`);
}
async function ppvRequireSession(req, res, next) {
    res.set('Cache-Control', 'no-store');
    try {
        const session = await ppvGetSession(req);
        if (!session) return res.status(401).json({ success: false, message: 'Entre novamente pela sua conta JOJO Library.' });
        req.ppvSession = session;
        next();
    } catch (err) {
        console.error('[PPV] Falha ao verificar sessão:', err.message);
        return res.status(503).json({ success: false, message: 'Serviço PPV temporariamente indisponível.' });
    }
}
function ppvSafeText(v, max = 255) { return String(v || '').trim().slice(0, max); }
function ppvValidEmail(v) { return typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

async function ppvSyncCatalogFromOfficial() {
    const [catalogResult, scheduleResult] = await Promise.allSettled([
        axios.get(PPV_CATALOG_URL, { timeout: 20000, responseType: 'json' }),
        axios.get(PPV_SCHEDULE_URL, { timeout: 20000, responseType: 'json' })
    ]);
    if (catalogResult.status !== 'fulfilled') throw catalogResult.reason;
    const catalogEvents = Array.isArray(catalogResult.value.data?.events) ? catalogResult.value.data.events : [];
    const curatedEvents = scheduleResult.status === 'fulfilled' && Array.isArray(scheduleResult.value.data?.events)
        ? scheduleResult.value.data.events : [];
    const byId = new Map();
    for (const ev of [...catalogEvents, ...curatedEvents]) {
        const id = ppvSafeText(ev.id, 220);
        if (!id) continue;
        const old = byId.get(id);
        if (!old) byId.set(id, { ...ev });
        else byId.set(id, { ...old, ...ev, sources: [...(old.sources || []), ...(ev.sources || [])] });
    }
    let feed = [...byId.values()];
    for (const master of curatedEvents.filter(ev => Array.isArray(ev.merge_event_ids) && ev.merge_event_ids.length)) {
        const ids = new Set([String(master.id), ...master.merge_event_ids.map(String)]);
        const members = feed.filter(ev => ids.has(String(ev.id)));
        if (!members.length) continue;
        const sources = [], seenSources = new Set();
        for (const member of members) for (const source of (member.sources || [])) {
            const key = String(source.type || '') + '|' + String(source.videoId || source.url || '');
            if (!seenSources.has(key)) { seenSources.add(key); sources.push(source); }
        }
        feed = feed.filter(ev => !ids.has(String(ev.id)));
        feed.push({ ...members.find(ev => String(ev.id) === String(master.id)), ...master, sources });
    }
    let imported = 0, skippedPast = 0;
    const brtToday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
    for (const ev of feed) {
        const eventId = ppvSafeText(ev.id, 220), title = ppvSafeText(ev.title || ev.show, 255);
        const date = String(ev.date || '').slice(0, 10);
        if (!eventId || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
        const company = ppvSafeText(ev.company || 'other', 60).toLowerCase();
        const showName = ppvSafeText(ev.show || '', 160);
        const posterValue = ev.poster || ev.thumbnail || ev.cover_url || ev.card_url || '';
        const poster = String(posterValue).startsWith('https://') ? String(posterValue).slice(0, 2000) : null;
        const official = String(ev.official_url || '').startsWith('https://') ? String(ev.official_url).slice(0, 2000) : null;
        const startsRaw = ev.event_starts_at || ev.start_at || null;
        const startsAt = startsRaw && Number.isFinite(new Date(startsRaw).getTime()) ? new Date(startsRaw).toISOString() : null;
        const startsMs = startsAt ? new Date(startsAt).getTime() : NaN;
        if ((Number.isFinite(startsMs) && startsMs < Date.now()) ||
            (!Number.isFinite(startsMs) && date < brtToday)) {
            skippedPast++;
            continue;
        }
        await db.rows(`INSERT INTO public.ppv_events
            (event_id, company, show_name, title, event_date, event_starts_at, poster_url, official_url, source_status, imported_from, imported_at)
            VALUES ($1,$2,$3,$4,$5::date,$6::timestamptz,$7,$8,$9,'jojo_library_catalog',NOW())
            ON CONFLICT (event_id) DO UPDATE SET company=EXCLUDED.company, show_name=EXCLUDED.show_name,
                title=EXCLUDED.title, event_date=EXCLUDED.event_date,
                event_starts_at=COALESCE(EXCLUDED.event_starts_at, ppv_events.event_starts_at),
                poster_url=COALESCE(EXCLUDED.poster_url, ppv_events.poster_url),
                official_url=COALESCE(EXCLUDED.official_url, ppv_events.official_url),
                source_status=EXCLUDED.source_status, imported_at=NOW(), updated_at=NOW()`,
            [eventId, company, showName, title, date, startsAt, poster, official,
                ppvSafeText(ev.status || (Array.isArray(ev.sources) && ev.sources.length ? 'video_available' : 'reference'), 80)]);
        imported++;
    }
    return { imported, skipped_past: skippedPast, seen: feed.length, curated: curatedEvents.length,
        schedule_source: scheduleResult.status === 'fulfilled' ? 'available' : 'unavailable' };
}

// ================== PRODUTOS ==================
// Fonte única de preços. `enabled: false` tira o produto de venda (o servidor recusa o pedido).
// Para voltar a vender algo, é só trocar para `enabled: true` aqui e reexibir no public/index.html.
const packages = {
    starter: {
        name: 'Starter',
        purple_coins: 25000,
        bonus: 0,
        delivered: 25000,
        price: 2.00,
        enabled: true,
        description: 'Pacote inicial: 25.000 Purple Coins'
    },
    popular: {
        name: 'Popular',
        purple_coins: 50000,
        bonus: 0,
        delivered: 50000,
        price: 4.00,
        enabled: true,
        description: 'Pacote popular: 50.000 Purple Coins'
    },
    premium: {
        name: 'Premium',
        purple_coins: 100000,
        bonus: 0,
        delivered: 100000,
        price: 8.00,
        enabled: true,
        description: 'Pacote premium: 100.000 Purple Coins'
    },
    ultimate: {
        name: 'Ultimate',
        purple_coins: 250000,
        bonus: 0,
        delivered: 250000,
        price: 20.00,
        enabled: true,
        description: 'Pacote ultimate: 250.000 Purple Coins'
    },
    season_pass_orbs: {
        name: 'Football Dynasty — Season 1 Orbs · Premium',
        purple_coins: 0, bonus: 0, delivered: 0,
        price: 9.90,
        enabled: true,
        description: 'Passe Premium da temporada vigente: trilha Premium, +15% de XP do Passe, /obter 8min, /pacote 1h30, 3 leilões e ticket a cada 3 dias.'
    },
    prime_card: {
        name: 'Carta PRIME',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 1.99,
        enabled: false, // pedidos antigos continuam sendo entregues como PRIME comum
        description: 'Carta PRIME comum (produto antigo, fora de venda).'
    },
    prime_purple_random: {
        name: 'Carta Purple Prime — posição aleatória 💎',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 4.00,
        enabled: true,
        description: 'Carta Purple Prime garantida. Jogador, posição, OVR e atributos sorteados pelo bot; código inegociável.'
    },
    prime_purple_position: {
        name: 'Carta Purple Prime — posição escolhida 💎',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 5.50,
        enabled: true,
        description: 'Carta Purple Prime garantida na posição GK, VL ou PV; jogador, OVR e atributos sorteados; código inegociável.'
    },
    purple_1_mes: {
        name: 'Purple 🟣 - 1 Mês',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 10.00,
        duration_days: 30,
        enabled: false, // fora de venda: dependia do bot (Render), sem acesso
        description: 'Acesso Purple por 1 mês com todos os comandos exclusivos!'
    },
    purple_3_meses: {
        name: 'Purple 🟣 - 3 Meses',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 18.00,
        duration_days: 90,
        enabled: false, // fora de venda: dependia do bot (Render), sem acesso
        description: 'Acesso Purple por 3 meses - Economize R$ 12!'
    },
    purple_6_meses: {
        name: 'Purple 🟣 - 6 Meses',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 28.00,
        duration_days: 180,
        enabled: false, // fora de venda: dependia do bot (Render), sem acesso
        description: 'Acesso Purple por 6 meses - Economize R$ 32!'
    },
    borda_customizada: {
        name: 'Borda Customizada 🎨',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 1.99,
        enabled: true,
        description: 'Escolha as cores da sua borda de carta personalizada!'
    },
    fundo_customizado: {
        name: 'Fundo Customizado 🎨',
        purple_coins: 0,
        bonus: 0,
        delivered: 0,
        price: 1.99,
        enabled: true,
        description: 'Escolha as cores do seu fundo de carta personalizado!'
    }
};

// Preço efetivo por Purple Coin (calculado, para não ficar desatualizado quando o preço mudar)
for (const pkg of Object.values(packages)) {
    if (pkg.delivered > 0) {
        pkg.effective_price_per_pc = Number((pkg.price / pkg.delivered).toFixed(5));
    }
}

// Gera código aleatório (criptograficamente seguro, pois o código vale produto)
function generateCode(length = 12) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(crypto.randomInt(chars.length));
    }
    return result;
}

// ================== MERCADO PAGO ==================
const PIX_CHECKOUT_MINUTES = 5;
const PIX_CHECKOUT_MS = PIX_CHECKOUT_MINUTES * 60 * 1000;
const MP_API_BASE = 'https://api.mercadopago.com/v1/payments';

function mpHeaders() {
    if (!process.env.MP_ACCESS_TOKEN) throw new Error('MP_ACCESS_TOKEN não configurada');
    return { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` };
}

async function mpGetPayment(paymentId) {
    const response = await axios.get(`${MP_API_BASE}/${encodeURIComponent(String(paymentId))}`, {
        headers: mpHeaders(), timeout: 10000
    });
    return response.data;
}

// O Mercado Pago limita o vencimento natural do Pix a no mínimo 30 minutos.
// A loja encerra seu checkout aos 5 minutos cancelando o pagamento PENDENTE pela API.
async function generatePixPayment(amount, description, idempotencyKey, customerEmail) {
    try {
        const body = {
            transaction_amount: amount,
            description: description || 'Purple Coins',
            payment_method_id: 'pix',
            external_reference: idempotencyKey,
            payer: { email: customerEmail }
        };
        const baseUrl = String(process.env.BASE_URL || '').replace(/\/$/, '');
        if (/^https:\/\/[^/]+$/i.test(baseUrl)) {
            body.notification_url = `${baseUrl}/webhook/payment`;
        }
        const response = await axios.post(MP_API_BASE, body, {
            headers: {
                ...mpHeaders(),
                'Content-Type': 'application/json',
                'X-Idempotency-Key': idempotencyKey || crypto.randomUUID()
            },
            timeout: 15000
        });
        const { id, point_of_interaction } = response.data;
        const qrCode = point_of_interaction.transaction_data.qr_code;
        let qrCodeBase64 = point_of_interaction.transaction_data.qr_code_base64;
        if (qrCodeBase64 && !qrCodeBase64.startsWith('data:image')) {
            qrCodeBase64 = 'data:image/png;base64,' + qrCodeBase64;
        }
        return { payment_id: id, pix_code: qrCode, qr_code_base64: qrCodeBase64 };
    } catch (error) {
        console.error('[PIX] Falha ao gerar cobrança:', error.response?.data || error.message);
        throw new Error('Erro ao gerar pagamento PIX via Mercado Pago');
    }
}

// Marcamos expirado SOMENTE quando o Mercado Pago confirmou o cancelamento.
// Se a API estiver indisponível, o status continua pendente para tentar novamente.
async function reconcilePaymentOrder(order) {
    if (!order || !['pending', 'expired'].includes(order.status)) return;
    const paymentId = String(order.payment_id);
    const paid = (status) => status === 'approved' || status === 'paid';
    let payment;
    try {
        payment = await mpGetPayment(paymentId);
    } catch (err) {
        console.error(`[PIX] Não foi possível consultar ${paymentId}:`, err.response?.data || err.message);
        return;
    }

    if (paid(payment.status)) {
        await deliverPaidOrder(paymentId);
        return;
    }

    if (payment.status === 'cancelled') {
        await db.rows(`UPDATE pix_orders SET status = 'expired', pix_code = NULL
            WHERE payment_id = $1 AND status = 'pending'`, [paymentId]);
        return;
    }

    if (['rejected', 'refunded', 'charged_back'].includes(payment.status)) {
        await db.rows(`UPDATE pix_orders SET status = 'failed', pix_code = NULL
            WHERE payment_id = $1 AND status = 'pending'`, [paymentId]);
        return;
    }

    if (Date.now() < new Date(order.created_at).getTime() + PIX_CHECKOUT_MS) {
        return;
    }
    if (!['pending', 'in_process', 'authorized'].includes(payment.status)) return;

    try {
        const cancelled = await axios.put(`${MP_API_BASE}/${encodeURIComponent(paymentId)}`,
            { status: 'cancelled' }, { headers: mpHeaders(), timeout: 10000 });
        if (cancelled.data?.status === 'cancelled') {
            await db.rows(`UPDATE pix_orders SET status = 'expired', pix_code = NULL
                WHERE payment_id = $1 AND status = 'pending'`, [paymentId]);
        }
    } catch (err) {
        // A aprovação pode ter ocorrido entre a consulta e a tentativa de cancelar.
        console.warn(`[PIX] Cancelamento de ${paymentId} não confirmado:`, err.response?.data || err.message);
        try {
            const latest = await mpGetPayment(paymentId);
            if (paid(latest.status)) await deliverPaidOrder(paymentId);
            else if (latest.status === 'cancelled') {
                await db.rows(`UPDATE pix_orders SET status = 'expired', pix_code = NULL
                    WHERE payment_id = $1 AND status = 'pending'`, [paymentId]);
            }
        } catch (checkErr) {
            console.error(`[PIX] Falha ao reconferir ${paymentId}:`, checkErr.message);
        }
    }
}

// Retentativa de e-mail após o COMMIT da entrega. O bloqueio evita concorrência;
// a Idempotency-Key do provedor cobre reenvios após queda de processo.
async function sendPaidOrderEmail(paymentId) {
    if (!isEmailConfigured()) {
        console.warn('[EMAIL] Configure GMAIL_USER e GMAIL_APP_PASSWORD (ou Resend) para enviar os recibos.');
        return { sent: false, reason: 'email_not_configured' };
    }
    return db.tx(async (client) => {
        const result = await client.query(`SELECT po.*,
                p.name AS ppv_product_name,
                e.title AS ppv_event_title
            FROM pix_orders po
            LEFT JOIN public.ppv_products p ON p.id = po.ppv_product_id
            LEFT JOIN public.ppv_events e ON e.event_id = po.ppv_event_id
            WHERE po.payment_id = $1 AND po.status = 'paid'
            FOR UPDATE OF po`, [String(paymentId)]);
        const order = result.rows[0];
        if (!order) return { sent: false, reason: 'not_paid' };
        if (order.email_sent_at) return { sent: true, alreadySent: true };
        try {
            const mail = await sendReceipt(order);
            await client.query(`UPDATE pix_orders SET email_sent_at = NOW(),
                email_provider_id = $2, email_last_error = NULL WHERE id = $1`, [order.id, mail.providerId]);
            console.log(`[EMAIL] Pedido ${order.id}: aceito pelo serviço de e-mail (${mail.providerId})`);
            return { sent: true };
        } catch (err) {
            const message = String(err.response?.data?.message || err.message).slice(0, 500);
            await client.query(`UPDATE pix_orders SET email_last_error = $2 WHERE id = $1`,
                [order.id, message]);
            console.error(`[EMAIL] Falha para pedido ${order.id}: ${message}`);
            return { sent: false, reason: 'send_failed' };
        }
    });
}

function requireCleanupAuth(req, res, next) {
    const secret = process.env.CRON_SECRET;
    const bearer = String(req.headers.authorization || '').replace(/^Bearer /i, '');
    if (!secret || !bearer ||
        Buffer.byteLength(bearer) !== Buffer.byteLength(secret) ||
        !crypto.timingSafeEqual(Buffer.from(bearer), Buffer.from(secret))) {
        return res.status(401).json({ success: false, message: 'Não autorizado' });
    }
    next();
}

app.post('/api/cleanup-pending-orders', requireCleanupAuth, async (req, res) => {
    try {
        const orders = await db.rows(`SELECT id, payment_id, created_at, status FROM pix_orders
            WHERE status = 'pending' AND created_at < NOW() - INTERVAL '5 minutes'
            ORDER BY created_at LIMIT 50`);
        for (const order of orders) {
            try { await reconcilePaymentOrder(order); }
            catch (err) { console.error(`[CLEANUP] Pedido ${order.id}:`, err.message); }
        }
        const unsent = await db.rows(`SELECT payment_id FROM pix_orders WHERE status = 'paid'
            AND email_sent_at IS NULL ORDER BY paid_at ASC LIMIT 20`);
        let emailed = 0;
        for (const order of unsent) {
            try { if ((await sendPaidOrderEmail(order.payment_id)).sent) emailed++; }
            catch (err) { console.error('[EMAIL] Falha ao processar fila:', err.message); }
        }
        res.json({ success: true, checked: orders.length, emails_sent: emailed, emails_pending: unsent.length - emailed });
    } catch (error) {
        console.error('[CLEANUP] Erro:', error);
        res.status(500).json({ success: false, message: 'Erro na rotina de limpeza' });
    }
});

// Compatibilidade com clientes antigos: o navegador NÃO decide sozinho o status.
app.post('/api/expire-order', async (req, res) => {
    const paymentId = String(req.body?.payment_id || '');
    if (!paymentId) return res.status(400).json({ success: false, message: 'payment_id é requerido' });
    try {
        const order = await db.one('SELECT * FROM pix_orders WHERE payment_id = $1', [paymentId]);
        if (!order) return res.status(404).json({ success: false, message: 'Pagamento não encontrado' });
        await reconcilePaymentOrder(order);
        const latest = await db.one('SELECT status FROM pix_orders WHERE payment_id = $1', [paymentId]);
        return res.json({ success: true, status: latest.status });
    } catch (err) {
        console.error('[PIX] Falha em expire-order:', err);
        return res.status(500).json({ success: false, message: 'Falha ao consultar pagamento' });
    }
});

// ================== PURPLE (bot) ==================
// API - Verificar Discord ID para Purple
app.post('/api/verify-discord', async (req, res) => {
    const { haxball_nick } = req.body;

    if (!haxball_nick) {
        return res.status(400).json({
            success: false,
            message: 'Nick do Haxball é obrigatório'
        });
    }

    try {
        // Chamar API do bot para buscar Discord ID
        const response = await axios.post(`${BOT_API_URL}/api/get_discord_from_nick`, {
            haxball_nick
        });

        if (response.data.success) {
            return res.json({
                success: true,
                discord_username: response.data.discord_username,
                discord_id: response.data.discord_id,
                haxball_nick: response.data.haxball_nick
            });
        } else {
            return res.json({
                success: false,
                message: 'Jogador não encontrado no sistema'
            });
        }
    } catch (error) {
        console.error('Erro ao verificar Discord:', error);
        return res.status(500).json({
            success: false,
            message: 'Erro ao verificar jogador'
        });
    }
});

// Página separada para catálogo e checkout PPV (a loja principal permanece intacta).
app.get('/ppv', (req, res) => res.sendFile(__dirname + '/public/ppv.html'));
app.get('/ppv/entry', (req, res) => res.sendFile(__dirname + '/public/ppv-entry.html'));

// Rota principal - página da loja
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});


// Entrega uma credencial curta e de uso único depois de validar a sessão da JOJO Library.
app.post('/api/ppv/session/exchange', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const token = String(req.body?.token || '');
    const productId = req.body?.product_id ? String(req.body.product_id) : null;
    if (!/^jm1_[A-Za-z0-9_-]{43}$/.test(token)) return res.status(401).json({ success: false, message: 'Sessão JOJO Library inválida. Entre novamente.' });
    try {
        const oracle = await axios.post(PPV_ORACLE_API, { action: 'me', token }, {
            timeout: 12000, headers: ppvOracleServiceHeaders()
        });
        const member = oracle.data?.member;
        if (!oracle.data || !member || member.id == null || !member.name || member.active === false) {
            return res.status(401).json({ success: false, message: 'A Oracle não confirmou uma conta JOJO ativa.' });
        }
        if (productId) {
            const product = await db.one(`SELECT p.id FROM public.ppv_products p
                LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
                WHERE p.id = $1::uuid AND p.active = TRUE AND p.deleted_at IS NULL AND (p.event_id IS NULL OR e.sale_enabled = TRUE)`, [productId]);
            if (!product) return res.status(404).json({ success: false, message: 'Este produto PPV não está disponível.' });
        }
        const ticket = ppvRandomToken();
        const encryptedOracleToken = ppvEncryptOracleToken(token);
        await db.rows(`INSERT INTO public.ppv_login_tickets
            (ticket_hash, member_id, member_name, product_id, oracle_token_ciphertext, expires_at)
            VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '2 minutes')`,
            [ppvHash(ticket), String(member.id), ppvSafeText(member.name, 120), productId, encryptedOracleToken]);
        const base = PPV_SITE_URL || `${req.protocol}://${req.get('host')}`;
        return res.json({ success: true, checkout_url: `${base}/ppv/entry?ticket=${encodeURIComponent(ticket)}${productId ? `&product_id=${encodeURIComponent(productId)}` : ''}` });
    } catch (err) {
        console.error('[PPV] Exchange Oracle:', err.response?.data || err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível validar sua conta na Oracle. Tente novamente.' });
    }
});

app.post('/api/ppv/session/redeem', async (req, res) => {
    const ticket = String(req.body?.ticket || '');
    if (ticket.length < 40 || ticket.length > 100 || ticket.startsWith('jwac_')) return res.status(400).json({ success: false, message: 'Convite PPV inválido.' });
    try {
        const token = ppvRandomToken();
        const result = await db.tx(async client => {
            const found = await client.query(`SELECT member_id, member_name, oracle_token_ciphertext FROM public.ppv_login_tickets
                WHERE ticket_hash = $1 AND consumed_at IS NULL AND expires_at > NOW() FOR UPDATE`, [ppvHash(ticket)]);
            if (!found.rows.length) return { status: 'invalid' };
            const member = found.rows[0];

            // Serializa resgates do mesmo membro. Assim, dois dispositivos que tentem
            // entrar ao mesmo tempo não conseguem ultrapassar o limite de duas sessões.
            await client.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [String(member.member_id)]);
            const active = await client.query(`SELECT COUNT(*)::int AS total FROM public.ppv_sessions
                WHERE member_id = $1 AND revoked_at IS NULL AND expires_at > NOW() AND COALESCE(is_admin,FALSE)=FALSE`, [String(member.member_id)]);
            const activeCount = Number(active.rows[0]?.total || 0);
            if (activeCount >= PPV_MAX_SESSIONS_PER_MEMBER) {
                // Não consome o ticket. O membro pode tentar de novo após encerrar outra sessão.
                return { status: 'limit', active_sessions: activeCount };
            }

            await client.query('UPDATE public.ppv_login_tickets SET consumed_at = NOW() WHERE ticket_hash = $1', [ppvHash(ticket)]);
            await client.query(`INSERT INTO public.ppv_sessions
                (session_hash, member_id, member_name, oracle_token_ciphertext, expires_at)
                VALUES ($1, $2, $3, $4, NOW() + ($5 || ' hours')::interval)`,
                [ppvHash(token), member.member_id, member.member_name, member.oracle_token_ciphertext, String(PPV_SESSION_HOURS)]);
            return { status: 'ok', member };
        });

        if (result.status === 'invalid') {
            return res.status(410).json({ success: false, message: 'Este link expirou ou já foi utilizado. Volte à JOJO Library e tente novamente.' });
        }
        if (result.status === 'limit') {
            return res.status(409).json({
                success: false,
                code: 'PPV_SESSION_LIMIT',
                limit: PPV_MAX_SESSIONS_PER_MEMBER,
                active_sessions: result.active_sessions,
                message: 'Limite de duas sessões simultâneas atingido. Encerre uma sessão PPV em outro dispositivo e tente novamente.'
            });
        }

        ppvSetCookie(res, token, PPV_SESSION_HOURS * 3600);
        return res.json({ success: true, member: { id: result.member.member_id, name: result.member.member_name }, session_limit: PPV_MAX_SESSIONS_PER_MEMBER });
    } catch (err) {
        console.error('[PPV] Redimir ticket:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível abrir sua sessão PPV.' });
    }
});
app.get('/api/ppv/session/me', ppvRequireSession, (req, res) => {
    res.json({ success: true, member: { id: req.ppvSession.member_id, name: req.ppvSession.member_name }, expires_at: req.ppvSession.expires_at });
});
app.post('/api/ppv/session/logout', async (req, res) => {
    try {
        const raw = ppvRequestSessionToken(req);
        if (raw) await db.rows('UPDATE public.ppv_sessions SET revoked_at = NOW() WHERE session_hash = $1 AND revoked_at IS NULL', [ppvHash(raw)]);
    } catch (err) { console.error('[PPV] Logout:', err.message); }
    res.setHeader('Set-Cookie', `${PPV_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/api/ppv; Max-Age=0`);
    res.json({ success: true });
});

// Diagnóstico explícito do módulo PPV: separa rota, conexão PostgreSQL e migração.
app.get('/api/ppv/health', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const requiredTables = [
        'pix_orders', 'ppv_events', 'ppv_products', 'ppv_entitlements', 'ppv_login_tickets', 'ppv_sessions'
    ];
    const requiredColumns = {
        pix_orders: ['order_kind', 'jojo_member_id', 'ppv_product_id', 'ppv_event_id'],
        ppv_sessions: ['session_hash', 'member_id', 'revoked_at', 'expires_at'],
        ppv_login_tickets: ['ticket_hash', 'member_id', 'consumed_at', 'expires_at'],
        ppv_entitlements: ['member_id', 'event_id', 'source_order_id', 'status', 'coverage_rules'],
        ppv_products: ['id', 'active', 'event_id', 'price_cents', 'coverage_rules', 'access_months'],
        ppv_events: ['event_id', 'sale_enabled', 'title', 'event_type']
    };
    try {
        const dbCheck = await db.one('SELECT NOW() AS database_time');
        const tables = await db.rows(`SELECT table_name FROM information_schema.tables
            WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
              AND table_name = ANY($1::text[])`, [requiredTables]);
        const presentTables = new Set(tables.map(row => row.table_name));
        const missingTables = requiredTables.filter(name => !presentTables.has(name));

        const columnRows = await db.rows(`SELECT table_name, column_name FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = ANY($1::text[])`, [Object.keys(requiredColumns)]);
        const presentColumns = new Set(columnRows.map(row => `${row.table_name}.${row.column_name}`));
        const missingColumns = [];
        for (const [table, columns] of Object.entries(requiredColumns)) {
            for (const column of columns) {
                if (!presentColumns.has(`${table}.${column}`)) missingColumns.push(`${table}.${column}`);
            }
        }
        const migrationReady = missingTables.length === 0 && missingColumns.length === 0;
        return res.status(migrationReady ? 200 : 503).json({
            success: migrationReady,
            api: 'ok',
            database: 'connected',
            migration: migrationReady ? 'ready' : 'incomplete',
            missing_tables: missingTables,
            missing_columns: missingColumns,
            checked_at: dbCheck.database_time
        });
    } catch (err) {
        console.error('[PPV] Health check:', err.message);
        return res.status(503).json({
            success: false,
            api: 'ok',
            database: 'unavailable',
            migration: 'unknown',
            error_code: 'PPV_DATABASE_CHECK_FAILED'
        });
    }
});

app.get('/api/ppv/catalog', async (_req, res) => {
    try {
        const products = await db.rows(`SELECT p.id, p.product_code, p.name, p.description, p.billing_type,
                p.scope_type, p.scope_key, p.event_id, p.price_cents, p.access_days, p.access_months, p.coverage_rules, p.image_url AS product_image_url,
                e.company, e.show_name, e.title AS event_title, e.event_type, e.event_date, e.event_starts_at, e.access_open_at, e.access_close_at, e.publish_at, e.featured, e.display_order, e.watch_enabled, e.watch_ended_at, e.archived_at, COALESCE(p.poster_url, e.poster_url) AS poster_url, e.library_card_id, e.wikipedia_url, e.source_status
            FROM public.ppv_products p LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
            WHERE p.active = TRUE AND p.deleted_at IS NULL AND (p.event_id IS NULL OR e.sale_enabled = TRUE OR e.watch_ended_at IS NOT NULL OR e.archived_at IS NOT NULL OR (e.access_close_at IS NOT NULL AND e.access_close_at<=NOW()))
              AND (e.publish_at IS NULL OR e.publish_at <= NOW())
              AND (p.billing_type <> 'subscription' OR p.scope_type <> 'custom' OR EXISTS (
                  SELECT 1 FROM jsonb_array_elements(p.coverage_rules) AS rule
                  WHERE rule->>'type' IN ('company','show','event_kind','event')
              ))
            ORDER BY e.featured DESC, e.display_order ASC, e.event_starts_at ASC NULLS LAST, e.event_date ASC NULLS LAST, p.created_at DESC`);
        res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
        res.json({ success: true, products: products.map(p => ({ ...p, price_brl: Number(p.price_cents) / 100 })) });
    } catch (err) {
        console.error('[PPV] Catálogo:', err.message);
        res.status(503).json({ success: false, message: 'Catálogo PPV ainda não está instalado no banco.' });
    }
});

app.get('/api/ppv/my-access', ppvRequireSession, async (req, res) => {
    try {
        const rows = await db.rows(`SELECT a.id, a.event_id, a.scope_type, a.scope_key, a.source, a.product_id,
                a.coverage_rules, a.valid_from, a.valid_until, a.status, a.note,
                p.name AS product_name, p.billing_type, p.coverage_rules AS product_coverage_rules,
                e.title AS event_title, e.event_date, e.poster_url
            FROM public.ppv_entitlements a LEFT JOIN public.ppv_events e ON e.event_id = a.event_id
            LEFT JOIN public.ppv_products p ON p.id = a.product_id
            WHERE a.member_id = $1 AND a.status = 'active' AND a.valid_from <= NOW()
              AND (a.valid_until IS NULL OR a.valid_until > NOW())
            ORDER BY a.created_at DESC`, [req.ppvSession.member_id]);
        res.json({ success: true, access: rows });
    } catch (err) { res.status(503).json({ success: false, message: 'Não foi possível consultar seus acessos.' }); }
});

app.get('/api/ppv/access-check/:event_id', ppvRequireSession, async (req, res) => {
    try {
        const event = await db.one('SELECT * FROM public.ppv_events WHERE event_id = $1', [String(req.params.event_id)]);
        if (!event) return res.status(404).json({ success: false, access: false });
        const grant = await ppvMemberHasEventAccess(req.ppvSession.member_id, event);
        return res.json({ success: true, access: !!grant });
    } catch (err) {
        console.error('[PPV] access-check:', err.message);
        return res.status(503).json({ success: false, access: false, message: 'Falha ao verificar acesso.' });
    }
});

app.post('/api/ppv/create-order', ppvRequireSession, async (req, res) => {
    const productId = String(req.body?.product_id || '');
    const customerEmail = String(req.body?.customer_email || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(productId) || !ppvValidEmail(customerEmail)) {
        return res.status(400).json({ success: false, message: 'Selecione um produto e informe um e-mail válido para o recibo.' });
    }
    try {
        const product = await db.one(`SELECT p.*, e.title AS event_title, e.sale_enabled
            FROM public.ppv_products p LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
            WHERE p.id = $1::uuid AND p.active = TRUE`, [productId]);
        if (!product || (product.event_id && !product.sale_enabled)) return res.status(404).json({ success: false, message: 'Produto PPV indisponível.' });
        if (Number(product.price_cents) <= 0) {
            return res.status(409).json({ success: false, code: 'PPV_FREE_ACCESS', message: 'Este acesso é gratuito. Use o botão de liberação sem PIX na JOJO Library.' });
        }
        await db.rows('SELECT id, order_kind, jojo_member_id, ppv_product_id, ppv_event_id FROM public.pix_orders LIMIT 0');
        await db.rows('SELECT id, source_order_id FROM public.ppv_entitlements LIMIT 0');
        const orderId = crypto.randomUUID();
        const price = Number(product.price_cents) / 100;
        const description = `JOJO PPV - ${ppvSafeText(product.name, 100)}`;
        const pix = await generatePixPayment(price, description, orderId, customerEmail);
        const saved = await db.one(`INSERT INTO public.pix_orders (
                id, order_kind, jojo_member_id, ppv_product_id, ppv_event_id, package_type,
                customer_name, customer_email, purple_coins_amount, price_brl, payment_id, pix_code, status
            ) VALUES ($1, 'ppv', $2, $3::uuid, $4, 'ppv_access', $5, $6, 0, $7, $8, $9, 'pending')
            RETURNING created_at`, [orderId, req.ppvSession.member_id, product.id, product.event_id || null,
                ppvSafeText(req.ppvSession.member_name, 255), customerEmail, price,
                String(pix.payment_id), pix.pix_code]);
        const expiresAt = new Date(new Date(saved.created_at).getTime() + PIX_CHECKOUT_MS).toISOString();
        return res.json({ success: true, order: { id: orderId, product: product.name, payment: {
            id: pix.payment_id, qr_code: pix.qr_code_base64, pix_code: pix.pix_code, amount: price, expires_at: expiresAt
        } } });
    } catch (err) {
        console.error('[PPV] Criar pedido:', err.response?.data || err.message);
        res.status(503).json({ success: false, message: 'Não foi possível gerar o PIX PPV. Confira se a migração SQL já foi aplicada.' });
    }
});

// JOJO PPV / JOJO WATCH PHASE 1 INSTALLED
// ================= JOJO PPV / JOJO WATCH — PHASE 1 =================
// Library administration is authenticated by the Oracle member token.
// Watch URLs are random identifiers, never credentials. Entitlement is always checked server-side.

// JOJO PPV ENTITLEMENT REQUIRED FOR ALL MEMBERS 2026-12-04
// JOJO WATCH WORKERS.DEV FREE URL PATCH INSTALLED
function ppvWatchBaseUrl() {
    const raw = String(process.env.JOJO_WATCH_URL || 'https://jojo-watch-live.jojo-watch-live.workers.dev').trim();
    let parsed;
    try { parsed = new URL(raw); } catch (_) { return ''; }
    const hostname = String(parsed.hostname || '').toLowerCase();
    // Workers.dev only: no custom domain, port, credentials, query or path.
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port ||
        parsed.pathname !== '/' || parsed.search || parsed.hash || !hostname.endsWith('.workers.dev')) return '';
    return `https://${hostname}`;
}
function ppvWatchUrl(event) {
    const closedAt=event?.access_close_at?new Date(event.access_close_at).getTime():NaN;
    if(event?.watch_ended_at||event?.archived_at||(Number.isFinite(closedAt)&&closedAt<=Date.now()))return null;
    const base = ppvWatchBaseUrl();
    const hostToken = String(event?.watch_host_token || '');
    const pathToken = String(event?.watch_path_token || '');
    if (!base || !/^[a-f0-9]{16}$/.test(hostToken) || !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken)) return null;
    return `${base}/e/${hostToken}/${pathToken}`;
}
function ppvDateValue(value, fieldName) {
    if (value == null || value === '') return null;
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error(`Data inválida: ${fieldName}`);
    return date.toISOString();
}
async function ppvVerifyLibraryMember(token) {
    if (!/^jm1_[A-Za-z0-9_-]{43}$/.test(String(token || ''))) return null;
    const response = await axios.post(PPV_ORACLE_API, { action: 'me', token: String(token) }, {
        timeout: 12000, headers: ppvOracleServiceHeaders()
    });
    const member = response.data?.member;
    if (!member || member.id == null || member.active === false) return null;
    return member;
}
function ppvLibraryAuth(adminOnly = false) {
    return async (req, res, next) => {
        const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
        try {
            const member = await ppvVerifyLibraryMember(token);
            if (!member) return res.status(401).json({ success: false, message: 'Entre novamente na JOJO Library.' });
            if (adminOnly && !(['owner', 'admin'].includes(String(member.role || '').trim().toLowerCase()) || member.is_admin === true)) {
                return res.status(403).json({ success: false, message: 'Apenas administradores da JOJO Library.' });
            }
            req.ppvLibraryMember = member;
            req.ppvLibraryToken = token;
            next();
        } catch (err) {
            console.error('[PPV LIBRARY AUTH]', err.response?.status || err.message);
            return res.status([401, 403].includes(err.response?.status) ? 401 : 503)
                .json({ success: false, message: 'Não foi possível validar sua sessão na JOJO Library.' });
        }
    };
}
async function ppvMemberHasEventAccess(memberId, event) {
    const grants = await db.rows(`SELECT a.id, a.member_id, a.member_name, a.event_id,
            a.scope_type, a.scope_key, a.valid_from, a.valid_until,
            a.coverage_rules AS entitlement_coverage_rules,
            p.scope_type AS product_scope_type, p.scope_key AS product_scope_key,
            p.event_id AS product_event_id, p.coverage_rules AS product_coverage_rules
        FROM public.ppv_entitlements a
        LEFT JOIN public.ppv_products p ON p.id = a.product_id
        WHERE a.member_id = $1 AND a.status = 'active' AND a.valid_from <= NOW()
          AND (a.valid_until IS NULL OR a.valid_until > NOW())
        ORDER BY a.created_at DESC LIMIT 500`, [String(memberId)]);
    for (const grant of grants) {
        const snapshot = { ...grant, coverage_rules: grant.entitlement_coverage_rules };
        const currentPlan = {
            ...grant,
            scope_type: grant.product_scope_type || grant.scope_type,
            scope_key: grant.product_scope_key || grant.scope_key,
            event_id: grant.product_event_id || grant.event_id,
            coverage_rules: grant.product_coverage_rules
        };
        if (ppvEntitlementCoversEvent(snapshot, event) || ppvEntitlementCoversEvent(currentPlan, event)) return grant;
    }
    return null;
}

async function ppvFindWatchEvent(_req, hostToken, pathToken) {
    if (!ppvWatchBaseUrl()) return null;
    if (!/^[a-f0-9]{16}$/.test(String(hostToken)) || !/^[A-Za-z0-9_-]{20,64}$/.test(String(pathToken))) return null;
    return db.one(`SELECT * FROM public.ppv_events
        WHERE watch_host_token = $1 AND watch_path_token = $2`, [hostToken, pathToken]);
}
async function ppvWatchContext(req, res, hostToken, pathToken) {
    const event = await ppvFindWatchEvent(req, hostToken, pathToken);
    if (!event) {
        res.status(404).json({ success: false, message: 'Evento não encontrado.' });
        return null;
    }
    const closedAt=event.access_close_at?new Date(event.access_close_at).getTime():NaN;
    if(event.watch_ended_at||event.archived_at||(Number.isFinite(closedAt)&&closedAt<=Date.now())){
        res.status(410).json({success:false,message:'Este evento foi encerrado; a página JOJO WATCH não está mais disponível.'});
        return null;
    }
    const session = await ppvGetWatchSession(req);
    if (!session) {
        res.status(401).json({ success: false, message: 'Entre pela sua conta JOJO Library para continuar.' });
        return null;
    }
    if (String(session.event_id || '') !== String(event.event_id)) {
        res.status(403).json({ success: false, message: 'Esta sessão JOJO WATCH não pertence a este evento.' });
        return null;
    }
    const isAdmin = session.is_admin === true;
    // Apenas o ticket emitido por /api/library/ppv-admin/watch-ticket permite configuração.
    // Owner/admin que entra pelo QR/código normal continua sendo espectador e exige entitlement.
    const grant = isAdmin ? null : await ppvMemberHasEventAccess(session.member_id, event);
    if (!isAdmin && !grant) {
        res.status(403).json({ success: false, message: 'Sua conta não possui compra ou liberação ativa para este evento.' });
        return null;
    }
    if (!isAdmin && !event.watch_enabled) {
        res.status(404).json({ success: false, message: 'Esta transmissão ainda não está disponível.' });
        return null;
    }
    return { event, session, isAdmin, grant };
}

// JOJO_TV_DEVICE_API_BEGIN
// ================== JOJO TV — DEVICE PAIRING + ACCESS ==================
// Additive endpoints for Android TV / Google TV. Existing PPV, checkout and
// JOJO WATCH authorization functions remain the source of truth.

const ppvTvDeviceDaysRaw = Number(process.env.JOJO_TV_DEVICE_DAYS || 90);
const PPV_TV_DEVICE_DAYS = Number.isFinite(ppvTvDeviceDaysRaw) ? Math.max(7, Math.min(180, Math.trunc(ppvTvDeviceDaysRaw))) : 90;
const PPV_TV_CONNECT_DEFAULT = 'https://wrestling-collection.pwlover.workers.dev/tv/connect';
const PPV_TV_CONNECT_ORIGIN_DEFAULT = 'https://wrestling-collection.pwlover.workers.dev';
const ppvTvRateBuckets = new Map();

function ppvTvSafeText(value, max = 120) {
    return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function ppvTvNormalizeUserCode(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

function ppvTvMakeUserCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let raw = '';
    for (let i = 0; i < 8; i++) raw += alphabet[crypto.randomInt(alphabet.length)];
    return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

function ppvTvConnectBase() {
    const raw = String(process.env.JOJO_TV_CONNECT_URL || PPV_TV_CONNECT_DEFAULT).trim();
    let parsed;
    try { parsed = new URL(raw); } catch (_) { return null; }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port ||
        parsed.search || parsed.hash || !parsed.hostname || parsed.pathname === '/') return null;
    return parsed;
}

function ppvTvConnectOrigin() {
    const configured = String(process.env.JOJO_TV_CONNECT_ORIGIN || PPV_TV_CONNECT_ORIGIN_DEFAULT).trim();
    try {
        const parsed = new URL(configured);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port ||
            parsed.pathname !== '/' || parsed.search || parsed.hash) return '';
        return parsed.origin;
    } catch (_) { return ''; }
}

function ppvTvRateLimit(bucketName, maxHits, windowMs) {
    return (req, res, next) => {
        const now = Date.now();
        const ip = String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 100);
        const key = `${bucketName}:${ip}`;
        let entry = ppvTvRateBuckets.get(key);
        if (!entry || entry.resetAt <= now) entry = { hits: 0, resetAt: now + windowMs };
        entry.hits++;
        ppvTvRateBuckets.set(key, entry);
        if (ppvTvRateBuckets.size > 10000) {
            for (const [storedKey, stored] of ppvTvRateBuckets) {
                if (stored.resetAt <= now) ppvTvRateBuckets.delete(storedKey);
            }
        }
        if (entry.hits > maxHits) {
            res.set('Cache-Control', 'no-store');
            return res.status(429).json({ success: false, message: 'Muitas tentativas. Aguarde um pouco e tente novamente.' });
        }
        next();
    };
}

async function ppvTvResolveDeviceToken(rawToken) {
    const token = String(rawToken || '');
    if (token.length < 40 || token.length > 128) return null;
    const device = await db.one(`SELECT device_id, token_hash, member_id, member_name,
            device_name, platform, app_version, oracle_token_ciphertext, expires_at
        FROM public.jojo_tv_devices
        WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()`, [ppvHash(token)]);
    if (!device) return null;

    const oracleToken = ppvDecryptOracleToken(device.oracle_token_ciphertext);
    // A device-token lookup must not revoke the TV when Oracle is temporarily
    // unavailable or returns an incomplete payload. Only a confirmed inactive
    // member or a different member_id is grounds for actual device revocation.
    const oracleResponse = await axios.post(PPV_ORACLE_API, {
        action: 'me',
        token: oracleToken,
    }, { timeout: 12000, headers: ppvOracleServiceHeaders() });
    const member = oracleResponse.data?.member;
    if (!member || member.id == null) {
        const error = new Error('A Oracle não confirmou os dados do membro para esta TV.');
        error.code = 'PPV_TV_ORACLE_UNVERIFIED';
        throw error;
    }
    if (String(member.id) !== String(device.member_id) || member.active === false) {
        await db.rows(`UPDATE public.jojo_tv_devices SET revoked_at = NOW()
            WHERE device_id = $1 AND revoked_at IS NULL`, [device.device_id]);
        return null;
    }

    // Avoid a write on every artwork/image request while retaining a useful heartbeat.
    await db.rows(`UPDATE public.jojo_tv_devices SET last_seen_at = NOW()
        WHERE device_id = $1 AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL '1 minute')`,
        [device.device_id]);
    return { ...device, oracle_token: oracleToken, member_role: member.role || 'member' };
}

async function ppvTvRequireDevice(req, res, next) {
    res.set('Cache-Control', 'no-store');
    const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!bearer) return res.status(401).json({
        success: false, code: 'TV_DEVICE_TOKEN_REQUIRED',
        message: 'Conecte esta televisão à sua conta JOJO.'
    });
    try {
        const device = await ppvTvResolveDeviceToken(bearer);
        if (!device) return res.status(401).json({
            success: false, code: 'TV_DEVICE_INVALID',
            message: 'O vínculo desta TV foi revogado ou expirou. Conecte novamente.'
        });
        req.ppvTvDevice = device;
        next();
    } catch (err) {
        if ([401, 403].includes(err.response?.status) || err.code === 'PPV_TV_ORACLE_UNVERIFIED') {
            return res.status(503).json({
                success: false, code: 'JOJO_ORACLE_VALIDATION_UNAVAILABLE',
                message: 'A Oracle não conseguiu validar a conta agora. O vínculo desta TV foi preservado; tente novamente.'
            });
        }
        console.error('[JOJO TV] device auth unavailable:', Number(err.response?.status || 0) || err.code || 'upstream_error');
        return res.status(503).json({
            success: false, code: 'TV_AUTH_BACKEND_UNAVAILABLE',
            message: 'Não foi possível validar a sessão desta TV agora. O vínculo foi preservado.'
        });
    }
}

// Lightweight readiness check; never returns device or member data.
app.get('/api/tv/health', async (_req, res) => {
    try {
        const rows = await db.rows(`SELECT table_name FROM information_schema.tables
            WHERE table_schema='public' AND table_name = ANY($1::text[])`,
            [['jojo_tv_pairings', 'jojo_tv_devices', 'ppv_events', 'ppv_products', 'ppv_entitlements']]);
        const present = new Set(rows.map(row => row.table_name));
        const required = ['jojo_tv_pairings', 'jojo_tv_devices', 'ppv_events', 'ppv_products', 'ppv_entitlements'];
        const missing = required.filter(name => !present.has(name));
        return res.status(missing.length ? 503 : 200).json({
            success: missing.length === 0, api: 'ok', migration: missing.length ? 'incomplete' : 'ready', missing_tables: missing
        });
    } catch (err) {
        console.error('[JOJO TV] health:', err.message);
        return res.status(503).json({ success: false, api: 'ok', migration: 'unknown' });
    }
});

// The TV receives a random pair_id + device_secret. The QR code only carries a
// short-lived code that opens the phone approval page; it is not a bearer token.
app.post('/api/tv/pair/start', ppvTvRateLimit('pair-start', 12, 15 * 60 * 1000), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const connectBase = ppvTvConnectBase();
    if (!connectBase) return res.status(503).json({ success: false, message: 'Configure JOJO_TV_CONNECT_URL com HTTPS.' });
    try {
        let created = null;
        for (let attempt = 0; attempt < 5 && !created; attempt++) {
            const pairId = ppvRandomToken();
            const deviceSecret = ppvRandomToken();
            const userCode = ppvTvMakeUserCode();
            try {
                created = await db.one(`INSERT INTO public.jojo_tv_pairings
                    (pair_id, user_code_hash, device_secret_hash, device_name, platform, app_version,
                     status, expires_at)
                    VALUES ($1,$2,$3,$4,$5,$6,'pending',NOW()+INTERVAL '5 minutes')
                    RETURNING pair_id, expires_at`,
                    [pairId, ppvHash(ppvTvNormalizeUserCode(userCode)), ppvHash(deviceSecret),
                     ppvTvSafeText(req.body?.device_name || 'Android TV', 120),
                     ppvTvSafeText(req.body?.platform || 'android_tv', 40),
                     ppvTvSafeText(req.body?.app_version || '0.1.0', 40)]);
                const connectUrl = new URL(connectBase.toString());
                connectUrl.searchParams.set('code', userCode);
                return res.status(201).json({ success: true, pair_id: created.pair_id,
                    device_secret: deviceSecret, user_code: userCode, connect_url: connectUrl.toString(), expires_in: 300 });
            } catch (err) {
                if (err.code !== '23505') throw err;
            }
        }
        return res.status(503).json({ success: false, message: 'Não foi possível gerar um código de conexão. Tente novamente.' });
    } catch (err) {
        console.error('[JOJO TV] pair start:', err.message);
        return res.status(503).json({ success: false, message: 'Pareamento temporariamente indisponível. Confira a migração JOJO TV.' });
    }
});

// Phone approval. The member's Library code is sent only to Oracle's public
// login action; it is never stored or returned. Origin must be the JOJO Library.
// JOJO_TV_PAIR_DIAGNOSTICS_V3
// JOJO_TV_ORACLE_ORIGIN_FIX_V1
app.post('/api/tv/pair/approve', ppvTvRateLimit('pair-approve', 15, 15 * 60 * 1000), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const expectedOrigin = ppvTvConnectOrigin();
    const suppliedOrigin = String(req.headers.origin || '');
    if (!expectedOrigin || suppliedOrigin !== expectedOrigin) {
        return res.status(403).json({ success: false, message: 'Aprovação permitida somente pela página oficial JOJO TV.' });
    }
    const userCode = ppvTvNormalizeUserCode(req.body?.user_code);
    const memberCode = String(req.body?.member_code || '').trim();
    if (userCode.length !== 8 || !memberCode || memberCode.length > 128 || /[\u0000-\u001f\u007f]/.test(memberCode)) {
        return res.status(400).json({ success: false, message: 'Código da TV ou código individual inválido.' });
    }

    let pair;
    let oracleLoginAccepted = false;
    try {
        pair = await db.one(`SELECT pair_id, attempts FROM public.jojo_tv_pairings
            WHERE user_code_hash=$1 AND status='pending' AND expires_at>NOW()`, [ppvHash(userCode)]);
        if (!pair) return res.status(404).json({ success: false, message: 'Código da TV inválido ou expirado. Gere outro QR Code.' });
        if (Number(pair.attempts || 0) >= 8) {
            return res.status(429).json({ success: false, message: 'Limite de tentativas deste pareamento atingido. Gere outro QR Code.' });
        }

        // Mirror the official JOJO Library browser request. Browser fetch sends
        // Origin automatically; server-side Axios must forward it explicitly.
        const oracleRequestHeaders = {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            Origin: expectedOrigin,
            Referer: `${expectedOrigin}/tv/connect/`
        };
        const login = await axios.post(PPV_ORACLE_API, { action: 'login', code: memberCode }, {
            timeout: 12000, headers: oracleRequestHeaders
        });
        const oracleToken = String(login.data?.token || '');
        if (!/^jm1_[A-Za-z0-9_-]{43}$/.test(oracleToken)) {
            const attempt = await db.one(`UPDATE public.jojo_tv_pairings SET attempts=attempts+1
                WHERE pair_id=$1 AND status='pending' AND expires_at>NOW() AND attempts<8
                RETURNING pair_id`, [pair.pair_id]);
            if (!attempt) return res.status(429).json({ success: false, message: 'Limite de tentativas deste pareamento atingido. Gere outro QR Code.' });
            const oracleMessage = String(login.data?.message || '').replace(/[\r\n\t]/g, ' ').slice(0, 160);
            return res.status(401).json({ success: false, message: oracleMessage || 'A Oracle não aceitou o código individual informado.' });
        }
        oracleLoginAccepted = true;
        const member = await ppvVerifyLibraryMember(oracleToken);
        if (!member) {
            return res.status(503).json({ success: false, message: 'A Oracle aceitou o código individual, mas não confirmou a sessão JOJO. Isto não é senha incorreta; verifique a validação action=me.' });
        }
        if (member.active === false) {
            return res.status(403).json({ success: false, message: 'Sua conta JOJO Library está inativa. Entre em contato com a administração.' });
        }

        const outcome = await db.tx(async client => {
            const locked = await client.query(`SELECT pair_id, status, expires_at FROM public.jojo_tv_pairings
                WHERE pair_id=$1 FOR UPDATE`, [pair.pair_id]);
            if (!locked.rows.length || locked.rows[0].status !== 'pending' || new Date(locked.rows[0].expires_at) <= new Date()) {
                return 'expired';
            }
            const update = await client.query(`UPDATE public.jojo_tv_pairings SET status='approved',
                member_id=$2, member_name=$3, oracle_token_ciphertext=$4, approved_at=NOW()
                WHERE pair_id=$1 AND status='pending' RETURNING pair_id`,
                [pair.pair_id, String(member.id), ppvSafeText(member.name, 120), ppvEncryptOracleToken(oracleToken)]);
            return update.rows.length ? 'approved' : 'expired';
        });
        if (outcome !== 'approved') return res.status(410).json({ success: false, message: 'Este pedido de conexão expirou. Gere outro QR Code na TV.' });
        return res.json({ success: true, status: 'approved' });
    } catch (err) {
        const upstreamStatus = Number(err.response?.status || 0);
        if (oracleLoginAccepted) {
            console.error('[JOJO TV] pair approve: login accepted; session verification failed, HTTP', upstreamStatus || 'sem resposta');
            return res.status(503).json({ success: false, message: 'A Oracle aceitou seu código, mas a JOJOVendas não conseguiu confirmar a sessão. Verifique a conexão e a ação me da Oracle; não é senha incorreta.' });
        }
        if ([400, 401].includes(upstreamStatus)) {
            const attempt = pair ? await db.one(`UPDATE public.jojo_tv_pairings SET attempts=attempts+1
                WHERE pair_id=$1 AND status='pending' AND expires_at>NOW() AND attempts<8
                RETURNING pair_id`, [pair.pair_id]).catch(() => null) : null;
            if (!attempt) return res.status(429).json({ success: false, message: 'Tentativas deste código esgotadas. Gere outro código na TV.' });
            console.warn('[JOJO TV] Oracle recusou login individual, HTTP', upstreamStatus);
            return res.status(401).json({ success: false, message: 'A Oracle recusou o código individual. Como ele funciona no login da Library, não tente repetidamente: confira a configuração da conexão JOJOVendas → Oracle.' });
        }
        if (upstreamStatus === 403) {
            console.error('[JOJO TV] pair approve: Oracle HTTP 403 (autorização/origem)');
            return res.status(503).json({ success: false, message: 'A Oracle recusou a solicitação do servidor JOJOVendas (HTTP 403). Isto não confirma senha errada; confira a autorização e a URL Oracle configurada no backend.' });
        }
        if (upstreamStatus === 429) {
            return res.status(429).json({ success: false, message: 'A Oracle limitou as tentativas de autenticação. Aguarde antes de tentar novamente.' });
        }
        console.error('[JOJO TV] pair approve: falha de comunicação com Oracle, HTTP', upstreamStatus || 'sem resposta');
        return res.status(503).json({ success: false, message: 'A JOJOVendas não conseguiu se comunicar com a Oracle. Confira a URL JOJO_ORACLE_API_URL e a conexão entre os servidores. Isto não significa necessariamente que sua senha esteja errada.' });
    } finally {
        // Do not retain the credential in the request object after handling.
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'member_code')) req.body.member_code = '';
    }
});

// TV polls with its private device_secret. First successful poll creates a
// device-scoped token; repeat polls return the same token if the response was lost.
app.post('/api/tv/pair/poll', ppvTvRateLimit('pair-poll', 180, 15 * 60 * 1000), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const pairId = String(req.body?.pair_id || '');
    const deviceSecret = String(req.body?.device_secret || '');
    if (pairId.length < 40 || pairId.length > 100 || deviceSecret.length < 40 || deviceSecret.length > 100) {
        return res.status(400).json({ success: false, message: 'Solicitação de pareamento inválida.' });
    }
    try {
        const outcome = await db.tx(async client => {
            const result = await client.query(`SELECT * FROM public.jojo_tv_pairings
                WHERE pair_id=$1 AND device_secret_hash=$2 FOR UPDATE`, [pairId, ppvHash(deviceSecret)]);
            if (!result.rows.length) return { status: 'invalid' };
            const pair = result.rows[0];
            if (new Date(pair.expires_at) <= new Date()) return { status: 'expired' };
            if (pair.status === 'pending') return { status: 'pending' };
            if (pair.status !== 'approved' || !pair.member_id || !pair.oracle_token_ciphertext) return { status: 'invalid' };

            if (!pair.device_token_ciphertext) {
                await client.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [String(pair.member_id)]);
    await client.query(`UPDATE public.ppv_sessions s SET revoked_at=NOW()
        FROM public.jojo_tv_devices d
        WHERE d.member_id=$1 AND d.revoked_at IS NULL
          AND s.member_id=$1 AND s.revoked_at IS NULL
          AND (s.tv_device_id=d.device_id
            OR (s.tv_device_id IS NULL AND s.oracle_token_ciphertext=d.oracle_token_ciphertext))`,
        [String(pair.member_id)]);
    await client.query(`UPDATE public.jojo_tv_devices SET revoked_at=NOW()
        WHERE member_id=$1 AND revoked_at IS NULL`, [String(pair.member_id)]);

                const deviceToken = ppvRandomToken();
                const deviceId = crypto.randomUUID();
                const deviceTokenCiphertext = ppvEncryptOracleToken(deviceToken);
                const deviceExpiresAt = new Date(Date.now() + PPV_TV_DEVICE_DAYS * 24 * 60 * 60 * 1000);
                await client.query(`INSERT INTO public.jojo_tv_devices
                    (device_id, token_hash, member_id, member_name, device_name, platform, app_version,
                     oracle_token_ciphertext, expires_at)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::timestamptz)`,
                    [deviceId, ppvHash(deviceToken), pair.member_id, pair.member_name, pair.device_name,
                     pair.platform, pair.app_version, pair.oracle_token_ciphertext, deviceExpiresAt.toISOString()]);
                await client.query(`UPDATE public.jojo_tv_pairings SET device_id=$2, device_token_ciphertext=$3
                    WHERE pair_id=$1`, [pair.pair_id, deviceId, deviceTokenCiphertext]);
                return { status: 'approved', device_token: deviceToken };
            }
            return { status: 'approved', device_token: ppvDecryptOracleToken(pair.device_token_ciphertext) };
        });
        if (outcome.status === 'invalid') return res.status(404).json({ success: false, message: 'Pareamento não encontrado.' });
        if (outcome.status === 'expired') return res.status(410).json({ success: false, status: 'expired', message: 'Código expirado. Gere um novo QR Code.' });
        if (outcome.status === 'pending') return res.json({ success: true, status: 'pending' });
        return res.json({ success: true, status: 'approved', device_token: outcome.device_token });
    } catch (err) {
        console.error('[JOJO TV] pair poll:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível consultar o pareamento.' });
    }
});

// Inbox e preferências são compartilhados com o site; o token do membro fica no servidor.
app.get('/api/tv/me/messages', ppvTvRateLimit('messages', 60, 60 * 1000), ppvTvRequireDevice, async (req, res) => {
    try {
        const data = await ppvOracleMemberRequest(req.ppvTvDevice, 'inbox_list', { limit: 100 });
        return res.json({ success: true, messages: Array.isArray(data.messages) ? data.messages : [],
            unread_count: Number(data.unread_count || 0) });
    } catch (error) {
        console.error('[JOJO TV] inbox list:', Number(error.response?.status || 0) || error.code || 'upstream_error');
        return res.status(503).json({ success: false, message: 'Não foi possível consultar as mensagens agora.' });
    }
});

app.post('/api/tv/me/messages/read', ppvTvRateLimit('messages-read', 60, 60 * 1000), ppvTvRequireDevice, async (req, res) => {
    const ids = req.body?.ids;
    if (req.body?.mark_all !== true && (!Array.isArray(ids) || ids.length > 100 ||
        ids.some(id => typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)))) {
        return res.status(400).json({ success: false, message: 'Lista de mensagens inválida.' });
    }
    try {
        const data = await ppvOracleMemberRequest(req.ppvTvDevice, 'inbox_mark_read', {
            ids: Array.isArray(ids) ? ids : [], mark_all: req.body?.mark_all === true
        });
        return res.json({ success: true, unread_count: Number(data.unread_count || 0), marked: Number(data.marked || 0) });
    } catch (error) {
        console.error('[JOJO TV] inbox read:', Number(error.response?.status || 0) || error.code || 'upstream_error');
        return res.status(503).json({ success: false, message: 'Não foi possível atualizar as mensagens agora.' });
    }
});

app.get('/api/tv/me/preferences', ppvTvRateLimit('preferences', 30, 60 * 1000), ppvTvRequireDevice, async (req, res) => {
    try {
        const data = await ppvOracleMemberRequest(req.ppvTvDevice, 'member_preferences_get');
        return res.json({ success: true, saved: data.saved === true,
            companies: Array.isArray(data.companies) ? data.companies : [],
            shows: Array.isArray(data.shows) ? data.shows : [] });
    } catch (error) {
        console.error('[JOJO TV] preferences read:', Number(error.response?.status || 0) || error.code || 'upstream_error');
        return res.status(503).json({ success: false, message: 'Não foi possível consultar os favoritos agora.' });
    }
});

app.post('/api/tv/me/preferences', ppvTvRateLimit('preferences-save', 30, 60 * 1000), ppvTvRequireDevice, async (req, res) => {
    const companies = req.body?.companies, shows = req.body?.shows;
    if (!Array.isArray(companies) || !Array.isArray(shows) || companies.length > 24 || shows.length > 24) {
        return res.status(400).json({ success: false, message: 'Preferências inválidas.' });
    }
    try {
        const data = await ppvOracleMemberRequest(req.ppvTvDevice, 'member_preferences_save', { companies, shows });
        return res.json({ success: true, companies: data.companies || [], shows: data.shows || [] });
    } catch (error) {
        console.error('[JOJO TV] preferences save:', Number(error.response?.status || 0) || error.code || 'upstream_error');
        return res.status(503).json({ success: false, message: 'Não foi possível salvar os favoritos na conta JOJO.' });
    }
});

// The TV gets only currently valid entitlements for the account linked to this device.
app.get('/api/tv/me/access', ppvTvRequireDevice, async (req, res) => {
    try {
        const [grants, events] = await Promise.all([
            db.rows(`SELECT a.id, a.member_id, a.member_name, a.event_id, a.scope_type, a.scope_key,
                    a.source, a.valid_from, a.valid_until, a.status, a.note, a.product_id,
                    a.coverage_rules AS entitlement_coverage_rules,
                    p.scope_type AS product_scope_type, p.scope_key AS product_scope_key,
                    p.event_id AS product_event_id, p.coverage_rules AS product_coverage_rules,
                    p.name AS product_name, p.description AS product_description,
                    p.price_cents, p.billing_type
                FROM public.ppv_entitlements a
                LEFT JOIN public.ppv_products p ON p.id = a.product_id
                WHERE a.member_id=$1 AND a.status='active' AND a.valid_from<=NOW()
                  AND (a.valid_until IS NULL OR a.valid_until>NOW())
                ORDER BY a.created_at DESC LIMIT 500`, [String(req.ppvTvDevice.member_id)]),
            db.rows(`SELECT * FROM public.ppv_events
                WHERE archived_at IS NULL
                ORDER BY COALESCE(event_starts_at, event_date::timestamptz) ASC NULLS LAST
                LIMIT 1000`)
        ]);
        const access = [];
        for (const event of events) {
            const grant = grants.find(item => {
                const snapshot = { ...item, coverage_rules: item.entitlement_coverage_rules };
                const currentPlan = {
                    ...item,
                    scope_type: item.product_scope_type || item.scope_type,
                    scope_key: item.product_scope_key || item.scope_key,
                    event_id: item.product_event_id || item.event_id,
                    coverage_rules: item.product_coverage_rules
                };
                return ppvEntitlementCoversEvent(snapshot, event) || ppvEntitlementCoversEvent(currentPlan, event);
            });
            if (!grant) continue;
            access.push({
                ...grant,
                coverage_rules: normalizePpvCoverageRules(
                    Array.isArray(grant.entitlement_coverage_rules) && grant.entitlement_coverage_rules.length
                        ? grant.entitlement_coverage_rules : grant.product_coverage_rules
                ),
                event_id: event.event_id,
                company: event.company,
                show_name: event.show_name,
                event_title: event.title,
                event_type: event.event_type,
                event_date: event.event_date,
                event_starts_at: event.event_starts_at,
                access_open_at: event.access_open_at,
                access_close_at: event.access_close_at,
                poster_url: event.poster_url,
                watch_enabled: event.watch_enabled,
                watch_ended_at: event.watch_ended_at,
                archived_at: event.archived_at
            });
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, access });
    } catch (err) {
        console.error('[JOJO TV] my access:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível consultar os acessos desta conta.' });
    }
});
// A conta já vinculada à TV pode resgatar uma oferta de R$ 0,00 diretamente no aparelho.
// O device token identifica o mesmo membro JOJO; não há QR, nova sessão ou PIX neste fluxo.
app.post('/api/tv/free-access', ppvTvRequireDevice, async (req, res) => {
    const productId = ppvSafeText(req.body?.product_id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(productId)) {
        return res.status(400).json({ success: false, message: 'Oferta gratuita inválida.' });
    }
    try {
        const product = await db.one(`SELECT p.*
            FROM public.ppv_products p
            LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
            WHERE p.id = $1::uuid AND p.active = TRUE AND p.deleted_at IS NULL
              AND (p.event_id IS NULL OR e.sale_enabled = TRUE)`, [productId]);
        if (!product) return res.status(404).json({ success: false, message: 'Oferta indisponível.' });
        if (Number(product.price_cents) !== 0) {
            return res.status(409).json({ success: false, code: 'PPV_NOT_FREE', message: 'Esta oferta não é gratuita. Use o QR Code para comprar.' });
        }
        const coverage = normalizePpvCoverageRules(product.coverage_rules);
        if (product.scope_type === 'custom' && !coverage.some(rule => ['company', 'show', 'event_kind', 'event'].includes(rule.type))) {
            return res.status(409).json({ success: false, message: 'Esta oferta ainda não foi vinculada a nenhum evento.' });
        }
        const memberId = String(req.ppvTvDevice.member_id);
        const result = await db.tx(async client => {
            await client.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [memberId + ':' + productId]);
            const existing = await client.query(`SELECT id FROM public.ppv_entitlements
                WHERE member_id = $1 AND product_id = $2::uuid AND status = 'active'
                  AND valid_from <= NOW() AND (valid_until IS NULL OR valid_until > NOW())
                ORDER BY created_at DESC LIMIT 1`, [memberId, productId]);
            if (existing.rows.length) return { already: true, entitlement_id: existing.rows[0].id };
            const inserted = await client.query(`INSERT INTO public.ppv_entitlements
                (id, member_id, member_name, event_id, scope_type, scope_key, source, product_id,
                 coverage_rules, valid_from, valid_until, note)
                VALUES ($1,$2,$3,$4,$5,$6,'FREE_OFFER',$7::uuid,$8::jsonb,NOW(),
                    CASE WHEN $10::integer IS NOT NULL THEN NOW() + ($10 || ' months')::interval
                         WHEN $9::integer IS NOT NULL THEN NOW() + ($9 || ' days')::interval
                         ELSE NULL END,
                    'Oferta gratuita resgatada diretamente pela JOJO TV; nenhum PIX foi gerado.')
                RETURNING id`, [
                crypto.randomUUID(),
                memberId,
                ppvSafeText(req.ppvTvDevice.member_name, 120),
                product.event_id || null,
                product.scope_type,
                product.scope_key,
                product.id,
                JSON.stringify(coverage),
                product.access_days,
                product.access_months
            ]);
            return { already: false, entitlement_id: inserted.rows[0]?.id || null };
        });
        res.set('Cache-Control', 'no-store');
        return res.json({
            success: true,
            already: result.already,
            entitlement_id: result.entitlement_id,
            product: { id: product.id, name: product.name, event_id: product.event_id || null }
        });
    } catch (err) {
        console.error('[JOJO TV] free PPV rescue:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível resgatar a oferta gratuita nesta TV.' });
    }
});

// Create the normal JOJOVendas PPV entry ticket for the linked member. Checkout,
// price selection and payment confirmation remain on the existing purchase flow.
app.post('/api/tv/purchase/start', ppvTvRequireDevice, async (req, res) => {
    const productId = String(req.body?.product_id || '');
    if (!/^[0-9a-f-]{36}$/i.test(productId)) return res.status(400).json({ success: false, message: 'Oferta PPV inválida.' });
    try {
        const product = await db.one(`SELECT p.id, p.name, p.event_id, p.price_cents FROM public.ppv_products p
            LEFT JOIN public.ppv_events e ON e.event_id=p.event_id
            WHERE p.id=$1::uuid AND p.active=TRUE AND p.deleted_at IS NULL AND (p.event_id IS NULL OR e.sale_enabled=TRUE)`, [productId]);
        if (!product) return res.status(404).json({ success: false, message: 'Esta oferta PPV não está disponível.' });
        if (Number(product.price_cents) <= 0) {
            return res.status(409).json({ success: false, code: 'PPV_FREE_ACCESS', message: 'Esta oferta é gratuita e não precisa de PIX. Libere o acesso pela JOJO Library.' });
        }
        const ticket = ppvRandomToken();
        await db.rows(`INSERT INTO public.ppv_login_tickets
            (ticket_hash, member_id, member_name, product_id, oracle_token_ciphertext, expires_at)
            VALUES ($1,$2,$3,$4,$5,NOW()+INTERVAL '2 minutes')`,
            [ppvHash(ticket), String(req.ppvTvDevice.member_id), ppvSafeText(req.ppvTvDevice.member_name, 120),
             product.id, req.ppvTvDevice.oracle_token_ciphertext]);
        const base = PPV_SITE_URL || `${req.protocol}://${req.get('host')}`;
        const checkout = new URL('/ppv/entry', base);
        checkout.searchParams.set('ticket', ticket);
        checkout.searchParams.set('product_id', product.id);
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, checkout_url: checkout.toString(), product: { id: product.id, name: product.name } });
    } catch (err) {
        console.error('[JOJO TV] purchase start:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível iniciar a compra PPV.' });
    }
});

// Native TV playback. Each start checks the member, entitlement, access window,
// watch_enabled flag, and the existing maximum of two PPV sessions per member.
// Only the configured HTTPS source is returned; the APK cannot submit a URL.
app.get('/api/tv/watch/:eventId', ppvTvRequireDevice, async (req, res) => {
    const eventId = ppvSafeText(req.params.eventId, 220);
    const memberId = String(req.ppvTvDevice.member_id);
    const deviceId = String(req.ppvTvDevice.device_id);
    const resumeToken = String(req.headers['x-jojo-watch-session'] || '').trim();
    const hasResumeToken = /^[A-Za-z0-9_-]{43}$/.test(resumeToken);
    const sessionToken = ppvRandomToken();
    const isAdminSession = false;
    try {
        await ppvTvSweepInactiveWatchSessions();
        const event = await db.one('SELECT * FROM public.ppv_events WHERE event_id=$1', [eventId]);
        if (!event) return res.status(404).json({ success: false, message: 'Evento não encontrado.' });
        if (!event.watch_enabled) return res.status(404).json({ success: false, message: 'Este JOJO WATCH ainda não está disponível.' });
        const grant = await ppvMemberHasEventAccess(memberId, event);
        if (!grant) return res.status(403).json({ success: false, message: 'Sua conta não possui compra ou cortesia ativa para este evento.' });
        const openAt = event.access_open_at || event.event_starts_at;
        if (openAt && Date.now() < new Date(openAt).getTime()) {
            return res.status(409).json({ success: false, opens_at: openAt, message: 'Seu acesso está confirmado, mas a transmissão ainda não foi liberada.' });
        }
        if (event.access_close_at && Date.now() > new Date(event.access_close_at).getTime()) {
            return res.status(410).json({ success: false, message: 'O período de acesso deste evento terminou.' });
        }
        const type = String(event.watch_source_type || '').toLowerCase();
        const source = String(event.watch_source_url || '').trim();
        let parsedSource;
        try { parsedSource = new URL(source); } catch (_) { parsedSource = null; }
        if (!['mp4', 'hls', 'dash', 'iframe'].includes(type) || !parsedSource || parsedSource.protocol !== 'https:' ||
            parsedSource.username || parsedSource.password || parsedSource.hash || !parsedSource.hostname) {
            return res.status(409).json({ success: false, message: 'O player deste evento ainda não possui uma fonte HTTPS válida.' });
        }

        const outcome = await db.tx(async client => {
            await client.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [memberId]);

            // Link older native-TV sessions to their device using the exact encrypted
            // credential copied from jojo_tv_devices. Browser sessions use independent
            // encrypted credentials and are deliberately not captured by this update.
            await client.query(`UPDATE public.ppv_sessions s
                SET tv_device_id=$1,
                    last_heartbeat_at=COALESCE(s.last_heartbeat_at,s.created_at)
                FROM public.jojo_tv_devices d
                WHERE d.device_id=$1 AND d.member_id=$2 AND d.revoked_at IS NULL
                  AND s.member_id=$2 AND s.tv_device_id IS NULL
                  AND s.oracle_token_ciphertext=d.oracle_token_ciphertext
                  AND s.revoked_at IS NULL AND s.expires_at>NOW()
                  AND COALESCE(s.is_admin,FALSE)=FALSE`, [deviceId, memberId]);

            if (hasResumeToken) {
                const resumed = await client.query(`UPDATE public.ppv_sessions
                    SET tv_device_id=$4,last_heartbeat_at=NOW()
                    WHERE session_hash=$1 AND member_id=$2 AND event_id=$3
                      AND tv_device_id=$4 AND revoked_at IS NULL AND expires_at>NOW()
                      AND COALESCE(is_admin,FALSE)=FALSE
                      AND last_heartbeat_at>NOW()-INTERVAL '4 minutes'
                    RETURNING session_hash`,
                    [ppvHash(resumeToken), memberId, event.event_id, deviceId]);
                if (resumed.rows.length) {
                    return { status: 'ok', session_token: resumeToken, resumed: true };
                }
                // A stale or mismatched resume token is retired only if it belongs
                // to this member/device. It cannot revoke a browser or another TV.
                await client.query(`UPDATE public.ppv_sessions SET revoked_at=NOW()
                    WHERE session_hash=$1 AND member_id=$2 AND tv_device_id=$3
                      AND revoked_at IS NULL`, [ppvHash(resumeToken), memberId, deviceId]);
            }

            // This TV can have only one active Watch playback at a time. Replace its
            // own previous row even when the older APK did not persist a resume token.
            await client.query(`UPDATE public.ppv_sessions SET revoked_at=NOW()
                WHERE member_id=$1 AND tv_device_id=$2 AND revoked_at IS NULL
                  AND expires_at>NOW() AND COALESCE(is_admin,FALSE)=FALSE`, [memberId, deviceId]);

            const active = await client.query(`SELECT COUNT(*)::int AS total
                FROM public.ppv_sessions
                WHERE member_id=$1 AND revoked_at IS NULL AND expires_at>NOW()
                  AND COALESCE(is_admin,FALSE)=FALSE
                  AND (tv_device_id IS NULL OR last_heartbeat_at>NOW()-INTERVAL '4 minutes')`, [memberId]);
            const count = Number(active.rows[0]?.total || 0);
            if (count >= PPV_MAX_SESSIONS_PER_MEMBER) return { status: 'limit', count };

            await client.query(`INSERT INTO public.ppv_sessions
                (session_hash,member_id,member_name,oracle_token_ciphertext,expires_at,
                 is_admin,event_id,member_role,tv_device_id,last_heartbeat_at)
                VALUES ($1,$2,$3,$4,NOW()+($5 || ' hours')::interval,$6,$7,$8,$9,NOW())`,
                [ppvHash(sessionToken), memberId, String(req.ppvTvDevice.member_name),
                 req.ppvTvDevice.oracle_token_ciphertext, String(PPV_SESSION_HOURS), isAdminSession,
                 event.event_id, String(req.ppvTvDevice.member_role || 'member'), deviceId]);
            return { status: 'ok', session_token: sessionToken, resumed: false };
        });

        if (outcome.status === 'limit') {
            return res.status(409).json({ success: false, code: 'PPV_SESSION_LIMIT', limit: PPV_MAX_SESSIONS_PER_MEMBER,
                active_sessions: outcome.count, message: 'Limite de duas sessões PPV simultâneas atingido. Encerre outra sessão e tente novamente.' });
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true,
            event: { event_id: event.event_id, title: event.watch_title || event.title },
            player: { type, url: parsedSource.toString(), allowed_hosts: [parsedSource.hostname.toLowerCase()] },
            session_token: outcome.session_token,
            resumed: outcome.resumed === true,
            expires_in: PPV_SESSION_HOURS * 3600
        });
    } catch (err) {
        console.error('[JOJO TV] watch start/resume:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível liberar o JOJO WATCH nesta TV.' });
    }
});


app.post('/api/tv/watch/heartbeat', ppvTvRequireDevice, async (req, res) => {
    const sessionToken = String(req.body?.session_token || '');
    if (!/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) {
        return res.status(400).json({ success: false, message: 'Sessão de reprodução inválida.' });
    }
    try {
        const rows = await db.rows(`UPDATE public.ppv_sessions SET last_heartbeat_at=NOW()
            WHERE session_hash=$1 AND member_id=$2 AND tv_device_id=$3
              AND revoked_at IS NULL AND expires_at>NOW()
              AND last_heartbeat_at>NOW()-INTERVAL '4 minutes'
            RETURNING session_hash`,
            [ppvHash(sessionToken), String(req.ppvTvDevice.member_id), String(req.ppvTvDevice.device_id)]);
        if (!rows.length) {
            await db.rows(`UPDATE public.ppv_sessions SET revoked_at=NOW()
                WHERE session_hash=$1 AND member_id=$2 AND tv_device_id=$3
                  AND revoked_at IS NULL AND (expires_at<=NOW()
                    OR last_heartbeat_at IS NULL
                    OR last_heartbeat_at<=NOW()-INTERVAL '4 minutes')`,
                [ppvHash(sessionToken), String(req.ppvTvDevice.member_id), String(req.ppvTvDevice.device_id)]);
            return res.status(410).json({ success: false, code: 'WATCH_SESSION_EXPIRED', message: 'A sessão de reprodução expirou. Abra o evento novamente.' });
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, heartbeat_at: new Date().toISOString() });
    } catch (err) {
        console.error('[JOJO TV] watch heartbeat:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível renovar a sessão da TV agora.' });
    }
});

app.post('/api/tv/watch/close', ppvTvRequireDevice, async (req, res) => {
    const sessionToken = String(req.body?.session_token || '');
    if (sessionToken.length < 40 || sessionToken.length > 128) {
        return res.status(400).json({ success: false, message: 'Sessão de reprodução inválida.' });
    }
    try {
        const rows = await db.rows(`UPDATE public.ppv_sessions SET revoked_at=NOW()
            WHERE session_hash=$1 AND member_id=$2 AND tv_device_id=$3 AND revoked_at IS NULL AND expires_at>NOW()
            RETURNING session_hash`, [ppvHash(sessionToken), String(req.ppvTvDevice.member_id), String(req.ppvTvDevice.device_id)]);
        return res.json({ success: true, closed: rows.length > 0 });
    } catch (err) {
        console.error('[JOJO TV] watch close:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível encerrar a sessão de reprodução.' });
    }
});

// Optional device self-revocation (for a future "desconectar esta TV" control).
app.post('/api/tv/device/revoke', ppvTvRequireDevice, async (req, res) => {
    try {
        await db.rows(`UPDATE public.jojo_tv_devices SET revoked_at=NOW()
            WHERE device_id=$1 AND revoked_at IS NULL`, [req.ppvTvDevice.device_id]);
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, revoked: true });
    } catch (err) {
        console.error('[JOJO TV] device revoke:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível desconectar esta TV.' });
    }
});

// Periodic deletion of stale pairing rows is safe; active device records are retained.
app.post('/api/tv/cleanup-pairings', requireCleanupAuth, async (_req, res) => {
    try {
        const removed = await db.rows(`DELETE FROM public.jojo_tv_pairings
            WHERE expires_at < NOW() - INTERVAL '1 day' RETURNING pair_id`);
        return res.json({ success: true, removed: removed.length });
    } catch (err) {
        console.error('[JOJO TV] cleanup pairings:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível limpar pareamentos expirados.' });
    }
});

// ================== END JOJO TV — DEVICE PAIRING + ACCESS ==================
// JOJO TV — proxy privado da seção pública/curada "Lutas lendárias".
// O APK apresenta somente o device token; o Oracle token nunca sai do servidor.
app.get('/api/tv/legendary', ppvTvRateLimit('legendary', 40, 15 * 60 * 1000), ppvTvRequireDevice, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const oracleToken = String(req.ppvTvDevice?.oracle_token || '');
    if (!/^jm1_[A-Za-z0-9_-]{43}$/.test(oracleToken)) {
        return res.status(503).json({
            success: false, code: 'LEGENDARY_ORACLE_TOKEN_UNAVAILABLE',
            message: 'A consulta Oracle não está disponível. O vínculo desta TV foi preservado.'
        });
    }
    try {
        const critic = await axios.post(PPV_ORACLE_API, {
            action: 'community_critic_list',
            token: oracleToken,
        }, {
            timeout: 20000,
            headers: ppvOracleServiceHeaders(),
        });
        const rows = Array.isArray(critic.data?.rows) ? critic.data.rows : null;
        if (!rows) {
            return res.status(502).json({ success: false, message: 'O catálogo de notas não retornou uma lista válida.' });
        }

        // As notas complementares são opcionais no site: a lista principal continua
        // disponível quando a conta ainda não tem lotes de comunidade importados.
        let communityNotes = [];
        try {
            const notes = await axios.post(PPV_ORACLE_API, {
                action: 'community_notes1929_ratings',
                token: oracleToken,
            }, {
                timeout: 15000,
                headers: ppvOracleServiceHeaders(),
            });
            if (Array.isArray(notes.data?.rows)) communityNotes = notes.data.rows;
        } catch (notesError) {
            // Community notes are optional. A permission/feature error here must
            // not invalidate the TV or hide the main critic ratings.
            const status = Number(notesError.response?.status || 0);
            console.warn('[JOJO TV] community notes unavailable:', status || 'upstream_error');
        }

        return res.json({
            success: true,
            rows,
            community_notes: communityNotes,
            generated_at: new Date().toISOString(),
        });
    } catch (err) {
        const status = Number(err.response?.status || 0);
        if ([401, 403].includes(status)) {
            console.warn('[JOJO TV] Oracle recusou a consulta do catálogo lendário:', status);
            return res.status(503).json({
                success: false, code: 'LEGENDARY_ORACLE_REJECTED',
                message: 'A Oracle recusou a consulta das notas. O vínculo desta TV continua ativo; tente atualizar mais tarde.'
            });
        }
        console.error('[JOJO TV] legendary feed unavailable:', status || 'upstream_error');
        return res.status(503).json({
            success: false, code: 'LEGENDARY_FEED_UNAVAILABLE',
            message: 'Não foi possível carregar as lutas lendárias agora. O vínculo desta TV foi preservado.'
        });
    }
});

// JOJO TV LEGENDARY FEED 2026-12-05
// JOJO_TV_DEVICE_API_END

// Library: the member can see their entitlements without creating a separate PPV cookie.
app.get('/api/ppv/library/my-access', ppvLibraryAuth(false), async (req, res) => {
    try {
        const [grants, events] = await Promise.all([
            db.rows(`SELECT a.id, a.member_id, a.member_name, a.event_id, a.scope_type, a.scope_key,
                    a.source, a.valid_from, a.valid_until, a.status, a.note, a.product_id,
                    a.coverage_rules AS entitlement_coverage_rules,
                    p.scope_type AS product_scope_type, p.scope_key AS product_scope_key,
                    p.event_id AS product_event_id, p.coverage_rules AS product_coverage_rules,
                    p.name AS product_name, p.description AS product_description,
                    p.price_cents, p.billing_type, p.image_url AS product_image_url
                FROM public.ppv_entitlements a
                LEFT JOIN public.ppv_products p ON p.id = a.product_id
                WHERE a.member_id = $1 AND a.status = 'active' AND a.valid_from <= NOW()
                  AND (a.valid_until IS NULL OR a.valid_until > NOW())
                ORDER BY a.created_at DESC LIMIT 500`, [String(req.ppvLibraryMember.id)]),
            db.rows(`SELECT * FROM public.ppv_events
                WHERE archived_at IS NULL
                ORDER BY COALESCE(event_starts_at, event_date::timestamptz) ASC NULLS LAST
                LIMIT 1000`)
        ]);
        const access = [];
        for (const event of events) {
            const matching = grants.find(grant => {
                const snapshot = { ...grant, coverage_rules: grant.entitlement_coverage_rules };
                const currentPlan = {
                    ...grant,
                    scope_type: grant.product_scope_type || grant.scope_type,
                    scope_key: grant.product_scope_key || grant.scope_key,
                    event_id: grant.product_event_id || grant.event_id,
                    coverage_rules: grant.product_coverage_rules
                };
                return ppvEntitlementCoversEvent(snapshot, event) || ppvEntitlementCoversEvent(currentPlan, event);
            });
            if (!matching) continue;
            const rules = normalizePpvCoverageRules(
                Array.isArray(matching.entitlement_coverage_rules) && matching.entitlement_coverage_rules.length
                    ? matching.entitlement_coverage_rules : matching.product_coverage_rules
            );
            access.push({
                ...matching,
                coverage_rules: rules,
                event_id: event.event_id,
                company: event.company,
                show_name: event.show_name,
                event_title: event.title,
                event_date: event.event_date,
                event_starts_at: event.event_starts_at,
                event_type: event.event_type,
                access_open_at: event.access_open_at,
                access_close_at: event.access_close_at,
                poster_url: event.poster_url,
                library_card_id: event.library_card_id,
                wikipedia_url: event.wikipedia_url,
                watch_enabled: event.watch_enabled,
                watch_ended_at: event.watch_ended_at,
                archived_at: event.archived_at,
                featured: event.featured
            });
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, access });
    } catch (err) {
        console.error('[PPV LIBRARY] my-access:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível consultar seus acessos PPV.' });
    }
});

// Public event catalog used by JOJO Library cards. Never expose Watch tokens or private admin fields.
app.get('/api/library/events/catalog', async (_req, res) => {
    try {
        const events = await db.rows(`SELECT event_id, company, show_name, title, event_date, event_starts_at,
                poster_url, official_url, source_status, imported_from
            FROM public.ppv_events
            WHERE archived_at IS NULL AND (publish_at IS NULL OR publish_at <= NOW())
            ORDER BY event_date ASC NULLS LAST, event_starts_at ASC NULLS LAST, title ASC
            LIMIT 1000`);
        res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
        res.json({ success: true, events });
    } catch (err) {
        console.error('[PUBLIC EVENT CATALOG] list:', err.message);
        res.status(503).json({ success: false, message: 'Catálogo de eventos temporariamente indisponível.' });
    }
});

// JOJO WATCH: finish an event and revoke only playback sessions linked to it.
// Session rows are revoked (not deleted); purchases and entitlement history remain intact.
async function ppvEndWatchEvent(eventId, { archive = false } = {}) {
    const id = String(eventId || '');
    if (!id) throw new Error('Evento inválido para encerramento.');
    return db.tx(async client => {
        const ended = await client.query(`UPDATE public.ppv_events SET
            watch_enabled=FALSE,
            watch_ended_at=COALESCE(watch_ended_at,NOW()),
            access_close_at=NOW(),
            archived_at=CASE WHEN $2::boolean THEN COALESCE(archived_at,NOW()) ELSE archived_at END,
            sale_enabled=CASE WHEN $2::boolean THEN FALSE ELSE sale_enabled END,
            updated_at=NOW()
            WHERE event_id=$1 AND (NOT $2::boolean OR archived_at IS NULL)
            RETURNING event_id,title,watch_enabled,watch_ended_at,archived_at`, [id, !!archive]);
        if (!ended.rows.length) return null;
        const revoked = await client.query(`UPDATE public.ppv_sessions SET revoked_at=NOW()
            WHERE event_id=$1 AND revoked_at IS NULL RETURNING session_hash`, [id]);
        return { event: ended.rows[0], revoked_sessions: Number(revoked.rowCount ?? revoked.rows.length) };
    });
}

// Dashboard also performs the scheduled close sweep, so sessions disappear even
// when nobody opens the Watch page after access_close_at.
async function ppvSweepEndedWatchSessions() {
    return db.tx(async client => {
        const ended = await client.query(`UPDATE public.ppv_events SET
            watch_enabled=FALSE,
            watch_ended_at=COALESCE(watch_ended_at,NOW()),
            updated_at=NOW()
            WHERE archived_at IS NULL AND watch_ended_at IS NULL
              AND access_close_at IS NOT NULL AND access_close_at<=NOW()
            RETURNING event_id`);
        const revoked = await client.query(`UPDATE public.ppv_sessions s SET revoked_at=NOW()
            FROM public.ppv_events e
            WHERE s.event_id=e.event_id AND s.revoked_at IS NULL
              AND (e.watch_ended_at IS NOT NULL OR e.archived_at IS NOT NULL
                   OR (e.access_close_at IS NOT NULL AND e.access_close_at<=NOW()))
            RETURNING s.session_hash`);
        return {
            ended_events: Number(ended.rowCount ?? ended.rows.length),
            revoked_sessions: Number(revoked.rowCount ?? revoked.rows.length)
        };
    });
}

// Library Admin: dashboard, event scheduling, offers, access history and random Watch links.
// JOJO TV: revoke only native-TV playback rows after four minutes without a heartbeat.
// Browser Watch sessions have tv_device_id=NULL and are never touched by this cleanup.
async function ppvTvSweepInactiveWatchSessions() {
    return db.rows(`UPDATE public.ppv_sessions SET revoked_at=NOW()
        WHERE tv_device_id IS NOT NULL AND revoked_at IS NULL AND expires_at>NOW()
          AND COALESCE(is_admin,FALSE)=FALSE
          AND (last_heartbeat_at IS NULL OR last_heartbeat_at<=NOW()-INTERVAL '4 minutes')
        RETURNING session_hash`);
}

const ppvEndedWatchSweepTimer = setInterval(() => {
    ppvSweepEndedWatchSessions().catch(err =>
        console.error('[JOJO WATCH] ended-event sweep:', err.message));
}, 30_000);
if (ppvEndedWatchSweepTimer && typeof ppvEndedWatchSweepTimer.unref === 'function') {
    ppvEndedWatchSweepTimer.unref();
}

const ppvTvSessionSweepTimer = setInterval(() => {
    ppvTvSweepInactiveWatchSessions().catch(err =>
        console.error('[JOJO TV] inactive-session sweep:', err.message));
}, 30_000);
if (ppvTvSessionSweepTimer && typeof ppvTvSessionSweepTimer.unref === 'function') {
    ppvTvSessionSweepTimer.unref();
}

app.get('/api/library/catalog/hidden-events', async (_req, res) => {
    try {
        const events = await db.rows(`SELECT event_key, company, event_date, title, hidden_at
            FROM public.ppv_library_hidden_catalog_events ORDER BY hidden_at DESC LIMIT 5000`);
        res.set('Cache-Control', 'no-store');
        res.json({ success: true, events });
    } catch (err) {
        console.error('[JOJO LIBRARY] hidden catalog list:', err.message);
        const missingTable = /relation .*ppv_library_hidden_catalog_events.* does not exist/i.test(err.message);
        res.status(503).json({ success: false, message: missingTable
            ? 'Aplique 20261206_ppv_hidden_library_events.sql no servidor PostgreSQL da JOJOVENDAS para ativar a exclusão/restauração de shows.'
            : 'Não foi possível consultar os shows excluídos.' });
    }
});

app.post('/api/library/catalog/hidden-events', ppvLibraryAuth(true), async (req, res) => {
    const eventKey = ppvSafeText(req.body?.event_key, 220);
    const company = ppvSafeText(req.body?.company, 60).toLowerCase();
    const title = ppvSafeText(req.body?.title, 255);
    const dateRaw = String(req.body?.event_date || '').slice(0, 10);
    const eventDate = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null;
    if (!eventKey || !title) return res.status(400).json({ success: false, message: 'Show inválido para exclusão.' });
    try {
        if (req.body?.hidden === false) {
            const removed = await db.rows(`DELETE FROM public.ppv_library_hidden_catalog_events
                WHERE event_key=$1 RETURNING event_key`, [eventKey]);
            return res.json({ success: true, hidden: false, restored: removed.length > 0, event_key: eventKey });
        }
        const row = await db.one(`INSERT INTO public.ppv_library_hidden_catalog_events
            (event_key, company, event_date, title, hidden_by, hidden_at)
            VALUES ($1,$2,$3::date,$4,$5,NOW())
            ON CONFLICT (event_key) DO UPDATE SET company=EXCLUDED.company,
                event_date=EXCLUDED.event_date, title=EXCLUDED.title,
                hidden_by=EXCLUDED.hidden_by, hidden_at=NOW()
            RETURNING event_key, company, event_date, title, hidden_at`,
            [eventKey, company, eventDate, title, String(req.ppvLibraryMember.id)]);
        res.set('Cache-Control', 'no-store');
        res.json({ success: true, hidden: true, event: row, message: 'Show excluído da Biblioteca para todos os membros. Histórico preservado.' });
    } catch (err) {
        console.error('[JOJO LIBRARY] hide catalog event:', err.message);
        const missingTable = /relation .*ppv_library_hidden_catalog_events.* does not exist/i.test(err.message);
        res.status(503).json({ success: false, message: missingTable
            ? 'Aplique 20261206_ppv_hidden_library_events.sql no servidor PostgreSQL da JOJOVENDAS para ativar a exclusão/restauração de shows.'
            : 'Não foi possível excluir o show da Biblioteca.' });
    }
});

app.get('/api/library/ppv-admin/dashboard', ppvLibraryAuth(true), async (_req, res) => {
    try {
        await ppvSweepEndedWatchSessions();
        await ppvTvSweepInactiveWatchSessions();
        const events = await db.rows(`SELECT e.*, COUNT(DISTINCT p.id) FILTER (WHERE p.deleted_at IS NULL)::int AS product_count
            FROM public.ppv_events e LEFT JOIN public.ppv_products p ON p.event_id = e.event_id
            WHERE e.archived_at IS NULL
            GROUP BY e.event_id
            ORDER BY e.featured DESC, e.display_order ASC, e.event_starts_at ASC NULLS LAST,
                     e.event_date ASC NULLS LAST, e.title ASC LIMIT 1000`);
        const products = await db.rows(`SELECT p.*, e.title AS event_title, e.event_date, e.event_starts_at
            FROM public.ppv_products p LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
            WHERE p.deleted_at IS NULL
            ORDER BY p.created_at DESC LIMIT 500`);
        const grants = await db.rows(`SELECT a.id, a.member_id, a.member_name, a.event_id, a.scope_type,
                a.scope_key, a.source, a.status, a.valid_from, a.valid_until, a.note,
                CASE WHEN e.watch_ended_at IS NOT NULL OR e.archived_at IS NOT NULL
                          OR (e.access_close_at IS NOT NULL AND e.access_close_at<=NOW())
                     THEN TRUE ELSE FALSE END AS event_ended,
                e.title AS event_title FROM public.ppv_entitlements a
            LEFT JOIN public.ppv_events e ON e.event_id = a.event_id
            ORDER BY a.created_at DESC LIMIT 500`);
        const sessions = await db.rows(`SELECT s.session_hash AS session_id, s.member_id, s.member_name,
                s.event_id, s.created_at, s.expires_at, s.is_admin, e.title AS event_title
            FROM public.ppv_sessions s LEFT JOIN public.ppv_events e ON e.event_id = s.event_id
            WHERE s.revoked_at IS NULL AND s.expires_at > NOW()
            ORDER BY s.created_at DESC LIMIT 300`);
        res.set('Cache-Control', 'no-store');
        res.json({ success: true,
            events: events.map(e => ({ ...e, watch_url: ppvWatchUrl(e) })),
            products, grants, sessions });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] dashboard:', err.message);
        res.status(503).json({ success: false, message: 'Não foi possível carregar a administração PPV. Confira a migração.' });
    }
});

app.post('/api/library/ppv-admin/sync', ppvLibraryAuth(true), async (_req, res) => {
    try {
        const result = await ppvSyncCatalogFromOfficial();
        res.json({ success: true, ...result,
            note: 'Somente eventos futuros foram importados. Eventos passados foram ignorados; ofertas e compras existentes foram preservadas.' });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] sync:', err.response?.data || err.message);
        res.status(502).json({ success: false, message: 'Não foi possível importar novidades da JOJO Library.' });
    }
});

// JOJO WATCH LIBRARY EDGE DELIVERY PATCH INSTALLED
// JOJO WATCH — link de player criado na Central Ao Vivo do JOJO Library.
// O vídeo nunca passa por esta API: o navegador carrega a fonte HTTPS autorizada diretamente.
app.post('/api/library/ppv-admin/live-link/create', ppvLibraryAuth(true), async (req, res) => {
    const liveEventId = ppvSafeText(req.body?.live_event_id, 220);
    const liveSourceId = ppvSafeText(req.body?.live_source_id, 220);
    const sourceLabel = ppvSafeText(req.body?.source_label || 'Player autorizado', 255);
    const sourceType = ['iframe', 'mp4', 'hls', 'dash'].includes(String(req.body?.source_type || '').toLowerCase())
        ? String(req.body.source_type).toLowerCase() : '';
    const sourceUrl = String(req.body?.source_url || '').trim();
    const company = ppvSafeText(req.body?.company, 60).toLowerCase();
    const showName = ppvSafeText(req.body?.show_name || 'PPV', 160);
    const title = ppvSafeText(req.body?.title, 255);
    const eventDate = String(req.body?.event_date || '').slice(0, 10);
    const poster = String(req.body?.poster_url || '').trim();
    const createOffer = req.body?.create_offer === true;
    const priceCents = Math.round(Number(req.body?.price_brl) * 100);

    if (!ppvWatchBaseUrl()) {
        return res.status(503).json({ success: false, code: 'JOJO_WATCH_URL_MISSING',
            message: 'Configure JOJO_WATCH_URL com a URL do Worker gratuito workers.dev.' });
    }
    let parsedSource;
    try { parsedSource = new URL(sourceUrl); } catch (_) { parsedSource = null; }
    if (!liveEventId || !liveSourceId || !sourceType || !parsedSource || parsedSource.protocol !== 'https:' ||
        parsedSource.username || parsedSource.password || parsedSource.hash || !company || !title ||
        !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
        (poster && !/^https:\/\//i.test(poster)) || req.body?.rights_confirmed !== true) {
        return res.status(400).json({ success: false,
            message: 'Evento, fonte HTTPS, data e confirmação de autorização são obrigatórios.' });
    }
    const parsedEventDate = new Date(`${eventDate}T00:00:00.000Z`);
    if (!Number.isFinite(parsedEventDate.getTime()) || parsedEventDate.toISOString().slice(0, 10) !== eventDate) {
        return res.status(400).json({ success: false, message: 'Data do evento inválida.' });
    }
    let eventStartsAt, accessOpenAt, accessCloseAt;
    try {
        eventStartsAt = ppvDateValue(req.body?.event_starts_at, 'início do evento');
        accessOpenAt = ppvDateValue(req.body?.access_open_at, 'abertura do acesso');
        accessCloseAt = ppvDateValue(req.body?.access_close_at, 'encerramento do acesso');
    } catch (_) {
        return res.status(400).json({ success: false, message: 'Datas ou horários inválidos.' });
    }
    if (!eventStartsAt || !accessOpenAt || !accessCloseAt || new Date(accessCloseAt) <= new Date(accessOpenAt)) {
        return res.status(400).json({ success: false, message: 'Confira o início e a janela de acesso do evento.' });
    }
    if (createOffer && (!Number.isInteger(priceCents) || priceCents < 100 || priceCents > 1000000)) {
        return res.status(400).json({ success: false, message: 'O preço da oferta precisa ficar entre R$ 1,00 e R$ 10.000,00.' });
    }

    const stableEventId = `live:${crypto.createHash('sha256').update(liveEventId).digest('hex').slice(0, 48)}`;
    try {
        const result = await db.tx(async client => {
            // Reuse the PPV record if this exact Live event was linked before, or if
            // its original event ID already exists in the PPV catalog.
            let found = await client.query(`SELECT * FROM public.ppv_events
                WHERE live_event_id = $1 OR event_id = $1 OR event_id = $2
                ORDER BY CASE WHEN live_event_id = $1 THEN 0 WHEN event_id = $1 THEN 1 ELSE 2 END
                LIMIT 1 FOR UPDATE`, [liveEventId, stableEventId]);
            let event = found.rows[0] || null;
            const hostToken = event?.watch_host_token || crypto.randomBytes(8).toString('hex');
            const pathToken = event?.watch_path_token || crypto.randomBytes(18).toString('base64url');

            if (event) {
                const updated = await client.query(`UPDATE public.ppv_events SET
                    live_event_id=$2, live_source_id=$3, live_source_label=$4,
                    company=$5, show_name=$6, title=$7, event_date=$8::date,
                    event_starts_at=$9::timestamptz, access_open_at=$10::timestamptz,
                    access_close_at=$11::timestamptz,
                    poster_url=COALESCE($12, poster_url),
                    watch_host_token=COALESCE(watch_host_token,$13),
                    watch_path_token=COALESCE(watch_path_token,$14),
                    watch_enabled=TRUE, watch_source_type=$15, watch_source_url=$16,
                    watch_title=COALESCE(watch_title,$7),
                    watch_poster_url=COALESCE($12,watch_poster_url), updated_at=NOW()
                    WHERE event_id=$1 RETURNING *`, [event.event_id, liveEventId, liveSourceId, sourceLabel,
                    company, showName, title, eventDate, eventStartsAt, accessOpenAt, accessCloseAt,
                    poster || null, hostToken, pathToken, sourceType, sourceUrl]);
                event = updated.rows[0];
            } else {
                const inserted = await client.query(`INSERT INTO public.ppv_events
                    (event_id, live_event_id, live_source_id, live_source_label, company, show_name, title,
                     event_date, event_starts_at, access_open_at, access_close_at, poster_url,
                     imported_from, sale_enabled, watch_host_token, watch_path_token, watch_enabled,
                     watch_title, watch_poster_url, watch_source_type, watch_source_url, watch_chat_enabled)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::timestamptz,$10::timestamptz,$11::timestamptz,
                     $12,'jojo_library_live',FALSE,$13,$14,TRUE,$7,$12,$15,$16,TRUE)
                    RETURNING *`, [stableEventId, liveEventId, liveSourceId, sourceLabel, company, showName,
                    title, eventDate, eventStartsAt, accessOpenAt, accessCloseAt, poster || null,
                    hostToken, pathToken, sourceType, sourceUrl]);
                event = inserted.rows[0];
            }

            let offerResult = await client.query(`SELECT id, product_code, name, price_cents
                FROM public.ppv_products WHERE event_id=$1 AND active=TRUE
                ORDER BY created_at DESC LIMIT 1`, [event.event_id]);
            let offer = offerResult.rows[0] || null;
            let offerCreated = false;
            if (!offer && createOffer) {
                const productId = crypto.randomUUID();
                const productCode = `PPV-${productId.slice(0, 8)}`.toUpperCase();
                const productInsert = await client.query(`INSERT INTO public.ppv_products
                    (id, product_code, name, description, billing_type, scope_type, scope_key,
                     event_id, price_cents, access_days, active)
                    VALUES ($1,$2,$3,$4,'single','event',$5,$5,$6,NULL,TRUE)
                    RETURNING id, product_code, name, price_cents`,
                    [productId, productCode, title, `Acesso PPV · ${title}`, event.event_id, priceCents]);
                offer = productInsert.rows[0];
                offerCreated = true;
            }
            if (offer) await client.query('UPDATE public.ppv_events SET sale_enabled=TRUE, updated_at=NOW() WHERE event_id=$1', [event.event_id]);
            return { event, offer, offerCreated };
        });

        const watchUrl = ppvWatchUrl(result.event);
        if (!watchUrl) return res.status(503).json({ success: false, message: 'Não foi possível gerar o endereço do JOJO WATCH.' });
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, event_id: result.event.event_id, watch_url: watchUrl,
            offer_created: result.offerCreated, active_offer: result.offer ? {
                id: result.offer.id, product_code: result.offer.product_code,
                name: result.offer.name, price_cents: Number(result.offer.price_cents)
            } : null });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ success: false, message: 'Este evento já está sendo vinculado. Atualize a grade e tente novamente.' });
        }
        console.error('[JOJO WATCH] create live link:', err.message);
        return res.status(500).json({ success: false, message: 'Não foi possível vincular a fonte ao evento PPV.' });
    }
});

app.post('/api/library/ppv-admin/events/save', ppvLibraryAuth(true), async (req, res) => {
    const eventId = ppvSafeText(req.body?.event_id, 220);
    const company = ppvSafeText(req.body?.company, 60).toLowerCase();
    const showName = ppvSafeText(req.body?.show_name, 160);
    const title = ppvSafeText(req.body?.title, 255);
    const date = String(req.body?.event_date || '').slice(0, 10);
    const eventTypeRaw = String(req.body?.event_type || 'weekly').trim().toLowerCase();
    const eventType = ['weekly', 'ppv', 'special'].includes(eventTypeRaw) ? eventTypeRaw : 'weekly';
    const poster = String(req.body?.poster_url || '').trim();
    const official = String(req.body?.official_url || '').trim();
    const wikipediaUrl = String(req.body?.wikipedia_url || '').trim();
    const libraryCardId = ppvSafeText(req.body?.library_card_id, 220);
    let wikipediaValid = true;
    if (wikipediaUrl) {
        try {
            const wu = new URL(wikipediaUrl);
            wikipediaValid = wu.protocol === 'https:' && !wu.username && !wu.password && !wu.port &&
                /^[a-z]{2,3}\.wikipedia\.org$/i.test(wu.hostname) && wu.pathname.startsWith('/wiki/');
        } catch (_) { wikipediaValid = false; }
    }
    if (!company || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        (poster && !/^https:\/\//i.test(poster)) || (official && !/^https:\/\//i.test(official)) || !wikipediaValid) {
        return res.status(400).json({ success: false, message: 'Informe empresa, título, data e URLs HTTPS válidas.' });
    }
    try {
        const eventStarts = ppvDateValue(req.body?.event_starts_at, 'início do evento');
        const publishAt = ppvDateValue(req.body?.publish_at, 'publicação');
        const accessOpen = ppvDateValue(req.body?.access_open_at, 'abertura do acesso');
        const accessClose = ppvDateValue(req.body?.access_close_at, 'encerramento do acesso');
        if (accessOpen && accessClose && new Date(accessClose) <= new Date(accessOpen)) {
            return res.status(400).json({ success: false, message: 'O encerramento do acesso precisa ser posterior à abertura.' });
        }
        const featured = req.body?.featured === true;
        const displayOrder = Number.parseInt(req.body?.display_order ?? 0, 10);
        if (!Number.isInteger(displayOrder) || displayOrder < -10000 || displayOrder > 10000) {
            return res.status(400).json({ success: false, message: 'Ordem de exibição inválida.' });
        }
        const watchHost = crypto.randomBytes(8).toString('hex');
        const watchPath = crypto.randomBytes(18).toString('base64url');
        let row;
        if (eventId) {
            row = await db.one(`UPDATE public.ppv_events SET company=$2, show_name=$3, title=$4,
                event_date=$5::date, event_starts_at=$6::timestamptz,
                publish_at=$7::timestamptz, access_open_at=$8::timestamptz,
                access_close_at=$9::timestamptz, featured=$10, display_order=$11,
                poster_url=$12, official_url=$13, library_card_id=$14, wikipedia_url=$15, updated_at=NOW(),
                watch_host_token=COALESCE(watch_host_token,$16),
                watch_path_token=COALESCE(watch_path_token,$17), event_type=$18
                WHERE event_id=$1 RETURNING *`,
                [eventId, company, showName, title, date, eventStarts, publishAt, accessOpen,
                 accessClose, featured, displayOrder, poster || null, official || null, libraryCardId || null,
                 wikipediaUrl || null, watchHost, watchPath, eventType]);
            if (!row) return res.status(404).json({ success: false, message: 'Evento não encontrado.' });
        } else {
            const id = `manual:${crypto.randomUUID()}`;
            row = await db.one(`INSERT INTO public.ppv_events
                (event_id, company, show_name, title, event_date, event_starts_at, publish_at,
                 access_open_at, access_close_at, featured, display_order, poster_url, official_url,
                 library_card_id, wikipedia_url, imported_from, watch_host_token, watch_path_token, event_type)
                VALUES ($1,$2,$3,$4,$5::date,$6::timestamptz,$7::timestamptz,$8::timestamptz,
                    $9::timestamptz,$10,$11,$12,$13,$14,$15,'manual',$16,$17,$18) RETURNING *`,
                [id, company, showName, title, date, eventStarts, publishAt, accessOpen,
                 accessClose, featured, displayOrder, poster || null, official || null,
                 libraryCardId || null, wikipediaUrl || null, watchHost, watchPath, eventType]);
        }
        res.json({ success: true, event: { ...row, watch_url: ppvWatchUrl(row) } });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] save event:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível salvar o evento.' });
    }
});


app.post('/api/library/ppv-admin/events/coverage', ppvLibraryAuth(true), async (req, res) => {
    const eventId = ppvSafeText(req.body?.event_id, 220);
    const subscriptions = Array.isArray(req.body?.subscriptions) ? req.body.subscriptions.slice(0, 100) : null;
    if (!eventId || !subscriptions) {
        return res.status(400).json({ success: false, message: 'Evento e lista de assinaturas são obrigatórios.' });
    }
    try {
        const result = await db.tx(async client => {
            const eventResult = await client.query(
                'SELECT event_id FROM public.ppv_events WHERE event_id=$1 FOR UPDATE', [eventId]);
            if (!eventResult.rows.length) {
                const error = new Error('Evento não encontrado.');
                error.httpStatus = 404;
                throw error;
            }
            let plansUpdated = 0;
            let entitlementsUpdated = 0;
            for (const item of subscriptions) {
                const productId = ppvSafeText(item?.product_id, 64);
                if (!/^[0-9a-f-]{36}$/i.test(productId)) {
                    const error = new Error('Uma das assinaturas selecionadas é inválida.');
                    error.httpStatus = 400;
                    throw error;
                }
                const found = await client.query(`SELECT id, coverage_rules
                    FROM public.ppv_products
                    WHERE id=$1::uuid AND billing_type='subscription' AND active=TRUE AND deleted_at IS NULL
                    FOR UPDATE`, [productId]);
                if (!found.rows.length) {
                    const error = new Error('Só é possível vincular assinaturas ativas criadas por você.');
                    error.httpStatus = 404;
                    throw error;
                }
                const currentRules = normalizePpvCoverageRules(found.rows[0].coverage_rules);
                const rule = { type: item.include === true ? 'event' : 'exclude_event', event_id: eventId };
                const nextRules = currentRules.filter(existing =>
                    !(existing.event_id === eventId && ['event', 'exclude_event'].includes(existing.type))
                );
                nextRules.push(rule);
                await client.query(`UPDATE public.ppv_products SET coverage_rules=$2::jsonb, updated_at=NOW()
                    WHERE id=$1::uuid`, [productId, JSON.stringify(nextRules)]);
                plansUpdated++;

                const entitlements = await client.query(`SELECT id, coverage_rules FROM public.ppv_entitlements
                    WHERE product_id=$1::uuid AND status='active'
                      AND (valid_until IS NULL OR valid_until>NOW()) FOR UPDATE`, [productId]);
                for (const entitlement of entitlements.rows) {
                    const oldRules = normalizePpvCoverageRules(entitlement.coverage_rules)
                        .filter(existing => !(existing.event_id === eventId && ['event', 'exclude_event'].includes(existing.type)));
                    oldRules.push(rule);
                    await client.query(`UPDATE public.ppv_entitlements SET coverage_rules=$2::jsonb
                        WHERE id=$1::uuid`, [entitlement.id, JSON.stringify(oldRules)]);
                    entitlementsUpdated++;
                }
            }
            return { plansUpdated, entitlementsUpdated };
        });
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, ...result });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] event coverage:', err.message);
        return res.status(err.httpStatus || 503).json({
            success: false,
            message: err.httpStatus ? err.message : 'Não foi possível atualizar as assinaturas deste evento.'
        });
    }
});

app.post('/api/library/ppv-admin/watch/rotate', ppvLibraryAuth(true), async (req, res) => {
    const eventId = ppvSafeText(req.body?.event_id, 220);
    if (!eventId) return res.status(400).json({ success: false, message: 'Evento inválido.' });
    try {
        const row = await db.one(`UPDATE public.ppv_events SET watch_host_token=$2,
            watch_path_token=$3, updated_at=NOW() WHERE event_id=$1 RETURNING *`,
            [eventId, crypto.randomBytes(8).toString('hex'), crypto.randomBytes(18).toString('base64url')]);
        if (!row) return res.status(404).json({ success: false, message: 'Evento não encontrado.' });
        res.json({ success: true, watch_url: ppvWatchUrl(row) });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] rotate link:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível renovar o link.' });
    }
});

app.post('/api/library/ppv-admin/products/save', ppvLibraryAuth(true), async (req, res) => {
    const productId = ppvSafeText(req.body?.product_id, 64);
    const name = ppvSafeText(req.body?.name, 255);
    const description = ppvSafeText(req.body?.description, 2000);
    const billing = req.body?.billing_type === 'subscription' ? 'subscription' : 'single';
    const requestedScope = String(req.body?.scope_type || '').trim().toLowerCase();
    const scope = ['event', 'show', 'team', 'company', 'custom'].includes(requestedScope)
        ? requestedScope : (billing === 'subscription' ? 'custom' : 'event');
    const eventId = scope === 'event' ? ppvSafeText(req.body?.event_id, 220) : null;
    const defaultScopeKey = scope === 'custom' ? 'coverage:custom' : '';
    const scopeKey = scope === 'event' ? eventId : (ppvSafeText(req.body?.scope_key, 255) || defaultScopeKey);
    const priceRaw = req.body?.price_brl;
    const hasPrice = priceRaw != null && String(priceRaw).trim() !== '';
    const normalizedPrice = String(priceRaw ?? '').replace(/\s/g, '').replace(',', '.');
    const priceValue = Number(normalizedPrice);
    const cents = Math.round(priceValue * 100);
    const daysRaw = req.body?.access_days;
    const days = daysRaw === '' || daysRaw == null ? null : Number.parseInt(daysRaw, 10);
    const monthsRaw = req.body?.access_months;
    const months = monthsRaw === '' || monthsRaw == null ? null : Number.parseInt(monthsRaw, 10);
    const imageUrl = String(req.body?.image_url || '').trim();
    const eventDate = String(req.body?.event_date || '').trim();
    const eventStartsAtRaw = req.body?.event_starts_at;
    const coverage = normalizePpvCoverageRules(req.body?.coverage_rules);

    const invalidPrice = !hasPrice || !Number.isFinite(priceValue) ||
        !Number.isInteger(cents) || Math.abs(priceValue * 100 - cents) > 0.000001 ||
        cents < 0 || cents > 1000000;
    const invalidDays = days != null && (!Number.isInteger(days) || days < 1 || days > 3650);
    const invalidMonths = months != null && (!Number.isInteger(months) || months < 1 || months > 120);
    if (!name || !scope || (scope !== 'custom' && !scopeKey) || invalidPrice || invalidDays || invalidMonths ||
        (scope === 'custom' && billing !== 'subscription') ||
        (billing === 'single' && (scope !== 'event' || months != null)) ||
        (billing === 'subscription' && (scope === 'event' || days != null || !Number.isInteger(months) || months < 1 || months > 120)) ||
        (imageUrl && (!/^https:\/\//i.test(imageUrl) || imageUrl.length > 2000)) ||
        (scope === 'event' && !eventId)) {
        return res.status(400).json({ success: false, message: 'Dados inválidos. Compra única exige evento. Assinatura pode ser criada sem show ou companhia e precisa de duração de 1 a 120 meses. O preço deve ser igual ou maior que R$ 0,00.' });
    }
    if (productId && !/^[0-9a-f-]{36}$/i.test(productId)) {
        return res.status(400).json({ success: false, message: 'Identificador da oferta inválido.' });
    }
    try {
        if (eventId) {
            const eventStartsAt = eventStartsAtRaw == null || eventStartsAtRaw === ''
                ? null : ppvDateValue(eventStartsAtRaw, 'início do evento');
            const event = await db.one('SELECT event_id FROM public.ppv_events WHERE event_id=$1', [eventId]);
            if (!event) return res.status(404).json({ success: false, message: 'Evento não encontrado.' });
            const validEventDate = /^\d{4}-\d{2}-\d{2}$/.test(eventDate);
            if (validEventDate) {
                await db.rows(`UPDATE public.ppv_events SET event_date=$2::date, event_starts_at=$3::timestamptz,
                    sale_enabled=TRUE, updated_at=NOW() WHERE event_id=$1`, [eventId, eventDate, eventStartsAt]);
            } else if (eventStartsAt) {
                await db.rows('UPDATE public.ppv_events SET event_starts_at=$2::timestamptz, sale_enabled=TRUE, updated_at=NOW() WHERE event_id=$1',
                    [eventId, eventStartsAt]);
            } else {
                await db.rows('UPDATE public.ppv_events SET sale_enabled=TRUE, updated_at=NOW() WHERE event_id=$1', [eventId]);
            }
        }

        let row;
        if (productId) {
            row = await db.one(`UPDATE public.ppv_products SET name=$2, description=$3, billing_type=$4,
                scope_type=$5, scope_key=$6, event_id=$7, price_cents=$8, access_days=$9,
                access_months=$10, image_url=$11, coverage_rules=$12::jsonb, updated_at=NOW()
                WHERE id=$1::uuid AND deleted_at IS NULL RETURNING *`,
                [productId, name, description, billing, scope, scopeKey, eventId, cents, days, months,
                 imageUrl || null, JSON.stringify(coverage)]);
            if (!row) return res.status(404).json({ success: false, message: 'Oferta não encontrada.' });
        } else {
            const id = crypto.randomUUID();
            const code = `PPV-${id.slice(0, 8)}`.toUpperCase();
            row = await db.one(`INSERT INTO public.ppv_products
                (id, product_code, name, description, billing_type, scope_type, scope_key, event_id,
                 price_cents, access_days, access_months, image_url, coverage_rules, active)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,TRUE) RETURNING *`,
                [id, code, name, description, billing, scope, scopeKey, eventId, cents, days, months,
                 imageUrl || null, JSON.stringify(coverage)]);
        }
        return res.json({ success: true, product: row });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] save product:', err.message);
        return res.status(500).json({ success: false, message: 'Não foi possível salvar a oferta.' });
    }
});

app.post('/api/library/ppv-admin/products/delete', ppvLibraryAuth(true), async (req, res) => {
    const id = ppvSafeText(req.body?.product_id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ success: false, message: 'Oferta inválida.' });
    try {
        const row = await db.one(`UPDATE public.ppv_products SET active=FALSE, deleted_at=NOW(), updated_at=NOW()
            WHERE id=$1::uuid AND deleted_at IS NULL RETURNING id,event_id`, [id]);
        if (!row) return res.status(404).json({ success: false, message: 'Oferta não encontrada ou já excluída.' });
        if (row.event_id) await db.rows(`UPDATE public.ppv_events SET sale_enabled=EXISTS(
            SELECT 1 FROM public.ppv_products WHERE event_id=$1 AND active=TRUE AND deleted_at IS NULL), updated_at=NOW()
            WHERE event_id=$1`, [row.event_id]);
        res.json({ success: true, deleted: true });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] archive product:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível excluir a oferta do catálogo.' });
    }
});

app.post('/api/library/ppv-admin/products/toggle', ppvLibraryAuth(true), async (req, res) => {
    const id = ppvSafeText(req.body?.product_id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ success: false, message: 'Oferta inválida.' });
    try {
        const row = await db.one(`UPDATE public.ppv_products SET active=NOT active, updated_at=NOW()
            WHERE id=$1::uuid RETURNING id,active,event_id`, [id]);
        if (!row) return res.status(404).json({ success: false, message: 'Oferta não encontrada.' });
        if (row.event_id) await db.rows(`UPDATE public.ppv_events SET sale_enabled=EXISTS(
            SELECT 1 FROM public.ppv_products WHERE event_id=$1 AND active=TRUE), updated_at=NOW()
            WHERE event_id=$1`, [row.event_id]);
        res.json({ success: true, active: row.active });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] toggle product:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível alterar a oferta.' });
    }
});

// JOJO_PPV_ADMIN_MEMBERS_DIRECTORY_BEGIN
app.get('/api/library/ppv-admin/members', ppvLibraryAuth(true), async (req, res) => {
    try {
        // Same Oracle admin action used by the existing JOJO Library members panel.
        // The Library session token remains server-side and is never returned.
        const response = await axios.post(PPV_ORACLE_API, {
            action: 'list', token: req.ppvLibraryToken
        }, { timeout: 12000, headers: ppvOracleServiceHeaders() });
        const source = Array.isArray(response.data?.members) ? response.data.members : [];
        const members = source.filter(member => member && member.id != null && member.active !== false)
            .map(member => {
                let avatar = '';
                try {
                    const parsed = new URL(String(member.avatar || ''));
                    if (parsed.protocol === 'https:') avatar = parsed.href;
                } catch (_) {}
                return {
                    id: ppvSafeText(member.id, 128),
                    name: ppvSafeText(member.name, 120) || 'Membro',
                    role: ppvSafeText(member.role, 24) || 'member',
                    active: member.active !== false,
                    online: member.online === true,
                    elite: member.elite === true,
                    avatar
                };
            }).filter(member => /^[A-Za-z0-9_-]{8,128}$/.test(member.id));
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, members, total: members.length });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] members:', err.response?.status || err.message);
        const status = [401, 403].includes(err.response?.status) ? 401 : 503;
        return res.status(status).json({ success: false, message: 'Não foi possível carregar os membros da JOJO Library.' });
    }
});
// JOJO_PPV_ADMIN_MEMBERS_DIRECTORY_END

app.post('/api/library/ppv-admin/grants/create', ppvLibraryAuth(true), async (req, res) => {
    const memberId = ppvSafeText(req.body?.member_id, 128);
    const memberName = ppvSafeText(req.body?.member_name, 120);
    const eventId = ppvSafeText(req.body?.event_id, 220);
    const note = ppvSafeText(req.body?.note, 500);

    if (!memberId || !memberName || !eventId || !note) {
        return res.status(400).json({ success: false, message: 'Informe membro, evento e motivo do acesso.' });
    }

    try {
        const event = await db.one(
            'SELECT event_id, company, title, show_name, event_date, event_starts_at FROM public.ppv_events WHERE event_id=$1',
            [eventId]
        );

        if (!event) {
            return res.status(404).json({ success: false, message: 'Evento não encontrado.' });
        }

        const validUntil = req.body?.valid_until
            ? ppvDateValue(req.body.valid_until, 'validade do acesso')
            : null;

        if (validUntil && new Date(validUntil) <= new Date()) {
            return res.status(400).json({ success: false, message: 'A validade precisa estar no futuro.' });
        }

        const row = await db.one(`
            INSERT INTO public.ppv_entitlements
                (id, member_id, member_name, event_id, scope_type, scope_key,
                 source, valid_until, created_by, note)
            VALUES
                ($1, $2, $3, $4, 'event', $5, 'manual', $6, 'VENDAS_ADMIN', $7)
            RETURNING id, member_id, member_name, event_id, valid_until, status
        `, [
            crypto.randomUUID(),
            memberId,
            memberName,
            eventId,
            eventId,
            validUntil,
            note
        ]);

        let notificationSent = false;
        if (req.body?.send_notification === true) {
            const eventLabel = ppvSafeText(event.title || event.show_name || event.event_id, 180);
            const companyLabel = ppvSafeText(String(event.company || '').toUpperCase(), 60);
            const showLabel = ppvSafeText(String(event.show_name || '').trim(), 120);
            const eventDateValue = event.event_starts_at || event.event_date;
            let dateLabel = 'Data e horário ainda não informados';
            if (eventDateValue) {
                const parsedDate = event.event_starts_at
                    ? new Date(event.event_starts_at)
                    : new Date(String(event.event_date).slice(0, 10) + 'T12:00:00-03:00');
                if (!Number.isNaN(parsedDate.getTime())) {
                    dateLabel = event.event_starts_at
                        ? parsedDate.toLocaleString('pt-BR', {
                            dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Sao_Paulo'
                        }) + ' (Brasília)'
                        : parsedDate.toLocaleDateString('pt-BR', {
                            dateStyle: 'long', timeZone: 'America/Sao_Paulo'
                        });
                }
            }
            const validUntilLabel = validUntil
                ? new Date(validUntil).toLocaleDateString('pt-BR', {
                    dateStyle: 'long', timeZone: 'America/Sao_Paulo'
                })
                : 'Sem expiração';
            const accessBody = [
                'Olá, ' + memberName + '!',
                '',
                'Você recebeu uma cortesia da administração da JOJO Library. Seu acesso já está ativo.',
                '',
                '🎟️ PPV / EVENTO: ' + eventLabel,
                '🏢 EMPRESA: ' + (companyLabel || 'Não informada'),
                ...(showLabel ? ['📺 SHOW / MARCA: ' + showLabel] : []),
                '📅 DATA E HORÁRIO (BRASÍLIA): ' + dateLabel,
                '⌛ VALIDADE DO ACESSO: ' + validUntilLabel,
                '',
                'Para assistir, entre na JOJO Library com esta mesma conta e abra o evento indicado acima.'
            ].join('\n');
            await ppvSendInboxSystemMessage({
                member_id: memberId,
                title: ('🎟️ Acesso liberado: ' + eventLabel).slice(0, 100),
                body: accessBody,
                kind: 'access',
                action_url: 'https://jojomds11.github.io/wrestling-chronology-feed/',
                action_label: 'Abrir evento na JOJO Library',
                external_ref: 'manual-grant:' + String(row.id)
            });
            notificationSent = true;
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, grant: row, notification_sent: notificationSent });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] manual grant:', err.response?.data || err.message);
        return res.status(500).json({
            success: false,
            message: 'Falha ao registrar a cortesia no banco de acessos.'
        });
    }
});

app.post('/api/library/ppv-admin/sessions/revoke', ppvLibraryAuth(true), async (req, res) => {
    const sessionId = ppvSafeText(req.body?.session_id, 64);
    if (!/^[a-f0-9]{64}$/i.test(sessionId)) return res.status(400).json({ success: false, message: 'Sessão inválida.' });
    try {
        const row = await db.one(`UPDATE public.ppv_sessions SET revoked_at=NOW()
            WHERE session_hash=$1 AND revoked_at IS NULL AND expires_at>NOW()
            RETURNING member_id, member_name`, [sessionId]);
        if (!row) return res.status(404).json({ success: false, message: 'Sessão não encontrada ou já encerrada.' });
        console.log(`[PPV ADMIN] Sessão encerrada por ${req.ppvLibraryMember.id} para membro ${row.member_id}`);
        res.json({ success: true });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] revoke session:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível encerrar a sessão.' });
    }
});

app.post('/api/library/ppv-admin/grants/revoke', ppvLibraryAuth(true), async (req, res) => {
    const id = ppvSafeText(req.body?.grant_id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ success: false, message: 'Acesso inválido.' });
    try {
        const row = await db.one(`UPDATE public.ppv_entitlements SET status='revoked', revoked_at=NOW()
            WHERE id=$1::uuid AND status='active' RETURNING id`, [id]);
        if (!row) return res.status(404).json({ success: false, message: 'Acesso não encontrado ou já revogado.' });
        res.json({ success: true });
    } catch (err) {
        console.error('[PPV LIBRARY ADMIN] revoke:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível revogar o acesso.' });
    }
});


app.post('/api/ppv/library/free-access', ppvLibraryAuth(false), async (req, res) => {
    const productId = ppvSafeText(req.body?.product_id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(productId)) {
        return res.status(400).json({ success: false, message: 'Oferta gratuita inválida.' });
    }
    try {
        const product = await db.one(`SELECT p.*
            FROM public.ppv_products p
            LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
            WHERE p.id = $1::uuid AND p.active = TRUE AND p.deleted_at IS NULL
              AND (p.event_id IS NULL OR e.sale_enabled = TRUE)`, [productId]);
        if (!product) return res.status(404).json({ success: false, message: 'Oferta indisponível.' });
        if (Number(product.price_cents) !== 0) {
            return res.status(409).json({ success: false, message: 'Esta oferta não é gratuita.' });
        }
        const coverage = normalizePpvCoverageRules(product.coverage_rules);
        if (product.scope_type === 'custom' && !coverage.some(rule => ['company', 'show', 'event_kind', 'event'].includes(rule.type))) {
            return res.status(409).json({ success: false, message: 'Este plano ainda não foi vinculado a nenhum evento.' });
        }
        const result = await db.tx(async client => {
            await client.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [
                String(req.ppvLibraryMember.id) + ':' + productId
            ]);
            const existing = await client.query(`SELECT id FROM public.ppv_entitlements
                WHERE member_id = $1 AND product_id = $2::uuid AND status = 'active'
                  AND valid_from <= NOW() AND (valid_until IS NULL OR valid_until > NOW())
                ORDER BY created_at DESC LIMIT 1`, [String(req.ppvLibraryMember.id), productId]);
            if (existing.rows.length) return { already: true, entitlement_id: existing.rows[0].id };
            const inserted = await client.query(`INSERT INTO public.ppv_entitlements
                (id, member_id, member_name, event_id, scope_type, scope_key, source, product_id,
                 coverage_rules, valid_from, valid_until, note)
                VALUES ($1,$2,$3,$4,$5,$6,'FREE_OFFER',$7::uuid,$8::jsonb,NOW(),
                    CASE WHEN $10::integer IS NOT NULL THEN NOW() + ($10 || ' months')::interval
                         WHEN $9::integer IS NOT NULL THEN NOW() + ($9 || ' days')::interval
                         ELSE NULL END,
                    'Acesso gratuito liberado pela JOJO Library; nenhum PIX foi gerado.')
                RETURNING id`, [
                crypto.randomUUID(),
                String(req.ppvLibraryMember.id),
                ppvSafeText(req.ppvLibraryMember.name, 120),
                product.event_id || null,
                product.scope_type,
                product.scope_key,
                product.id,
                JSON.stringify(coverage),
                product.access_days,
                product.access_months
            ]);
            return { already: false, entitlement_id: inserted.rows[0]?.id || null };
        });
        if (!result.already) {
            const eventInfo = product.event_id ? await db.one(
                'SELECT title, company, event_date, event_starts_at FROM public.ppv_events WHERE event_id=$1',
                [product.event_id]
            ) : null;
            const eventTitle = ppvSafeText(eventInfo?.title || product.name || 'JOJO Library', 180);
            const eventDate = eventInfo?.event_starts_at || eventInfo?.event_date;
            const dateLabel = eventDate ? new Date(eventDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '';
            const companyLabel = ppvSafeText(String(eventInfo?.company || '').toUpperCase(), 40);
            await ppvSendInboxSystemMessage({
                member_id: String(req.ppvLibraryMember.id),
                title: 'Acesso liberado: ' + eventTitle,
                body: 'A oferta "' + ppvSafeText(product.name || 'JOJO Library', 100) + '" foi liberada na sua conta.' +
                    (companyLabel ? ' Empresa: ' + companyLabel + '.' : '') +
                    (dateLabel ? ' Data do evento: ' + dateLabel + '.' : '') +
                    ' Nenhum pagamento foi cobrado. Abra a JOJO Library para encontrar o evento e assistir pelo JOJO WATCH.',
                kind: 'access',
                action_url: 'https://jojomds11.github.io/wrestling-chronology-feed/',
                action_label: 'Abrir JOJO Library',
                external_ref: 'free-offer:' + String(result.entitlement_id || product.id)
            });
        }
        res.set('Cache-Control', 'no-store');
        return res.json({ success: true, already: result.already, entitlement_id: result.entitlement_id });
    } catch (err) {
        console.error('[PPV LIBRARY] free access:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível liberar o acesso gratuito.' });
    }
});

// Library -> Watch: short-lived, single-use ticket. Only issued for an active entitlement and open window.
app.post('/api/ppv/library/watch-ticket', ppvLibraryAuth(false), async (req, res) => {
    const eventId = ppvSafeText(req.body?.event_id, 220);
    try {
        const event = await db.one(`SELECT * FROM public.ppv_events WHERE event_id=$1`, [eventId]);
        if (!event || !event.watch_host_token || !event.watch_path_token || !event.watch_enabled) {
            return res.status(409).json({ success: false, message: 'O JOJO WATCH deste evento ainda não foi configurado.' });
        }
        const grant = await ppvMemberHasEventAccess(req.ppvLibraryMember.id, event);
        if (!grant) return res.status(403).json({ success: false, message: 'Sua conta não possui acesso a este evento.' });
        const openAt = event.access_open_at || event.event_starts_at;
        if (openAt && Date.now() < new Date(openAt).getTime()) {
            return res.status(409).json({ success: false, opens_at: openAt, message: 'O acesso ainda não foi liberado.' });
        }
        if (event.access_close_at && Date.now() > new Date(event.access_close_at).getTime()) {
            return res.status(410).json({ success: false, message: 'O período de acesso deste evento terminou.' });
        }
        const ticket = ppvRandomToken();
        await db.rows(`INSERT INTO public.ppv_watch_tickets
            (ticket_hash, member_id, member_name, event_id, oracle_token_ciphertext, expires_at, is_admin)
            VALUES ($1,$2,$3,$4,$5,NOW()+INTERVAL '90 seconds', FALSE)`,
            [ppvHash(ticket), String(req.ppvLibraryMember.id), ppvSafeText(req.ppvLibraryMember.name, 120),
             event.event_id, ppvEncryptOracleToken(String(req.headers.authorization).replace(/^Bearer\s+/i, ''))]);
        const url = ppvWatchUrl(event);
        if (!url) return res.status(503).json({ success: false, message: 'Configure JOJO_WATCH_URL no backend.' });
        res.set('Cache-Control', 'no-store');
        res.json({ success: true, url: `${url}#ticket=${encodeURIComponent(ticket)}` });
    } catch (err) {
        console.error('[PPV WATCH] issue ticket:', err.message);
        res.status(503).json({ success: false, message: 'Não foi possível abrir sua transmissão.' });
    }
});

// Administrators can open a Watch configuration session without purchasing the event.
app.post('/api/library/ppv-admin/watch-ticket', ppvLibraryAuth(true), async (req, res) => {
    const eventId = ppvSafeText(req.body?.event_id, 220);
    try {
        const event = await db.one('SELECT * FROM public.ppv_events WHERE event_id=$1', [eventId]);
        if (!event || !event.watch_host_token || !event.watch_path_token) {
            return res.status(404).json({ success: false, message: 'Gere o link privado deste evento primeiro.' });
        }
        const adminRole = String(req.ppvLibraryMember.role || '').trim().toLowerCase();
        const isAdmin = ['owner', 'admin'].includes(adminRole) || req.ppvLibraryMember.is_admin === true;
        const grant = isAdmin ? null : await ppvMemberHasEventAccess(req.ppvLibraryMember.id, event);
        if (!isAdmin && !grant) return res.status(403).json({ success: false, message: 'Conceda uma compra ou liberação ativa para sua conta antes de abrir o Watch.' });
        const ticket = ppvRandomToken();
        await db.rows(`INSERT INTO public.ppv_watch_tickets
            (ticket_hash, member_id, member_name, event_id, oracle_token_ciphertext, expires_at, is_admin)
            VALUES ($1,$2,$3,$4,$5,NOW()+INTERVAL '90 seconds', TRUE)`,
            [ppvHash(ticket), String(req.ppvLibraryMember.id), ppvSafeText(req.ppvLibraryMember.name, 120),
             event.event_id, ppvEncryptOracleToken(String(req.headers.authorization).replace(/^Bearer\s+/i, ''))]);
        const url = ppvWatchUrl(event);
        if (!url) return res.status(503).json({ success: false, message: 'Configure JOJO_WATCH_URL no backend.' });
        res.set('Cache-Control', 'no-store');
        res.json({ success: true, url: `${url}#ticket=${encodeURIComponent(ticket)}` });
    } catch (err) {
        console.error('[PPV WATCH] admin issue ticket:', err.message);
        res.status(503).json({ success: false, message: 'Não foi possível abrir os controles do JOJO WATCH.' });
    }
});

// Watch ticket redemption creates a normal PPV session, limited to two active devices per member.
// JOJO WATCH EMBEDDED LOGIN ROUTE INSTALLED
// Login happens inside the Watch page. The Oracle member token stays server-side.
app.post('/api/ppv/watch/login', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const hostToken = String(req.body?.host_token || '');
    const pathToken = String(req.body?.path_token || '');
    const code = String(req.body?.code || '').trim();
    if (!/^[a-f0-9]{16}$/.test(hostToken) ||
        !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken) ||
        code.length < 1 || code.length > 128 || /[\u0000-\u001f\u007f]/.test(code)) {
        return res.status(400).json({ success: false, message: 'Informe o endereço e o código individual JOJO válidos.' });
    }
    try {
        const event = await ppvFindWatchEvent(req, hostToken, pathToken);
        if (!event) return res.status(404).json({ success: false, message: 'Evento JOJO WATCH não encontrado.' });

        // This is the same public Oracle login action used by the JOJO Library.
        // The service key is deliberately not sent with a password-login request.
        const oracleOrigin = ppvTvConnectOrigin();
        if (!oracleOrigin) {
            return res.status(503).json({
                success: false,
                message: 'Origem oficial JOJO não configurada no backend.'
            });
        }
        const login = await axios.post(PPV_ORACLE_API, { action: 'login', code }, {
            timeout: 12000,
            headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store',
                Origin: oracleOrigin,
                Referer: `${oracleOrigin}/tv/connect/`
            }
        });
        const oracleToken = String(login.data?.token || '');
        if (!/^jm1_[A-Za-z0-9_-]{43}$/.test(oracleToken)) {
            return res.status(401).json({ success: false, message: 'Código individual incorreto ou conta indisponível.' });
        }

        // Revalidate the freshly issued token through the service-authenticated `me` action.
        const member = await ppvVerifyLibraryMember(oracleToken);
        if (!member || member.active === false) {
            return res.status(401).json({ success: false, message: 'Não foi possível confirmar sua conta JOJO Library.' });
        }
        
        const adminRole = String(member.role || '').trim().toLowerCase();
        const isAdmin = ['owner', 'admin'].includes(adminRole) || member.is_admin === true;

        if (!event.watch_enabled && !isAdmin) {
            return res.status(404).json({ success: false, message: 'Esta transmissão ainda não está disponível.' });
        }

        // Owner/admin can configure and test without entitlement; regular viewers receive real checkout offers.
        const grant = isAdmin ? null : await ppvMemberHasEventAccess(member.id, event);
        if (!isAdmin && !grant) {
            const candidates = await db.rows(`SELECT p.id, p.name, p.price_cents, p.billing_type, p.scope_type,
                    p.scope_key, p.event_id, p.coverage_rules
                FROM public.ppv_products p
                LEFT JOIN public.ppv_events e ON e.event_id=p.event_id
                WHERE p.active=TRUE AND p.deleted_at IS NULL
                  AND (p.event_id IS NULL OR e.sale_enabled=TRUE)
                ORDER BY (p.event_id=$1) DESC, p.created_at DESC
                LIMIT 500`, [event.event_id]);
            const products = candidates.filter(product =>
                ppvEntitlementCoversEvent(product, event) && Number(product.price_cents) > 0
            ).slice(0, 8);

            const base = PPV_SITE_URL || `${req.protocol}://${req.get('host')}`;
            const encryptedOracleToken = ppvEncryptOracleToken(oracleToken);
            const purchaseOffers = [];

            for (const product of products) {
                const checkoutTicket = ppvRandomToken();
                await db.rows(`INSERT INTO public.ppv_login_tickets
                    (ticket_hash,member_id,member_name,product_id,oracle_token_ciphertext,expires_at)
                    VALUES ($1,$2,$3,$4,$5,NOW()+INTERVAL '15 minutes')`,
                    [ppvHash(checkoutTicket),String(member.id),ppvSafeText(member.name,120),product.id,encryptedOracleToken]);

                purchaseOffers.push({
                    product_id: product.id,
                    name: ppvSafeText(product.name,120),
                    price_cents: Number(product.price_cents),
                    billing_type: product.billing_type,
                    checkout_url: `${base}/ppv/entry?ticket=${encodeURIComponent(checkoutTicket)}&product_id=${encodeURIComponent(product.id)}`
                });
            }

            // Separate token: it only checks entitlement and can never redeem a PPV session.
            const accessStatusToken = 'jwac_' + ppvRandomToken();
            await db.rows(`INSERT INTO public.ppv_login_tickets
                (ticket_hash,member_id,member_name,product_id,oracle_token_ciphertext,expires_at)
                VALUES ($1,$2,$3,NULL,$4,NOW()+INTERVAL '30 minutes')`,
                [ppvHash(accessStatusToken),String(member.id),ppvSafeText(member.name,120),encryptedOracleToken]);

            return res.status(403).json({
                success:false,
                code:'PPV_ACCESS_REQUIRED',
                message:'Sua conta JOJO foi validada, mas não possui compra ou cortesia ativa para este evento.',
                event_title:ppvSafeText(event.title,180),
                purchase_offers:purchaseOffers,
                access_status_token:accessStatusToken
            });
        }

        const openAt = event.access_open_at || event.event_starts_at;
        if (!isAdmin && openAt && Date.now() < new Date(openAt).getTime()) {
            return res.status(409).json({ success: false, opens_at: openAt, message: 'Seu acesso está confirmado, mas a transmissão ainda não foi liberada.' });
        }
        if (!isAdmin && event.access_close_at && Date.now() > new Date(event.access_close_at).getTime()) {
            return res.status(410).json({ success: false, message: 'O período de acesso deste evento terminou.' });
        }

        const ticket = ppvRandomToken();
        await db.rows(`INSERT INTO public.ppv_watch_tickets
            (ticket_hash, member_id, member_name, event_id, oracle_token_ciphertext, expires_at, is_admin)
            VALUES ($1,$2,$3,$4,$5,NOW()+INTERVAL '90 seconds',$6)`,
            [ppvHash(ticket), String(member.id), ppvSafeText(member.name, 120), event.event_id,
             ppvEncryptOracleToken(oracleToken), isAdmin]);
        return res.json({ success: true, ticket, expires_in: 90,
            member: { name: ppvSafeText(member.name, 120) } });
    } catch (err) {
        const status = Number(err.response?.status || 0);
        if ([400, 401, 403].includes(status)) {
            return res.status(401).json({ success: false, message: 'Código individual incorreto ou conta JOJO indisponível.' });
        }
        console.error('[PPV WATCH] embedded login:', status || err.message);
        return res.status(503).json({ success: false, message: 'A autenticação JOJO está temporariamente indisponível. Tente novamente.' });
    }
});


app.post('/api/ppv/watch/access-status', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const hostToken = String(req.body?.host_token || '');
    const pathToken = String(req.body?.path_token || '');
    const statusToken = String(req.body?.access_status_token || '');

    if (!/^[a-f0-9]{16}$/.test(hostToken) ||
        !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken) ||
        !/^jwac_[A-Za-z0-9_-]{40,100}$/.test(statusToken)) {
        return res.status(400).json({ success:false, message:'Verificação de acesso inválida.' });
    }

    try {
        const event = await ppvFindWatchEvent(req, hostToken, pathToken);
        if (!event) return res.status(404).json({ success:false, message:'Evento JOJO WATCH não encontrado.' });

        const pending = await db.one(`SELECT member_id,member_name,oracle_token_ciphertext
            FROM public.ppv_login_tickets
            WHERE ticket_hash=$1 AND product_id IS NULL AND consumed_at IS NULL AND expires_at>NOW()
            LIMIT 1`, [ppvHash(statusToken)]);

        if (!pending) {
            return res.status(410).json({ success:false, message:'A verificação automática expirou. Entre novamente no JOJO WATCH.' });
        }

        const grant = await ppvMemberHasEventAccess(pending.member_id, event);
        if (!grant || !event.watch_enabled) return res.json({ success:true, access:false });

        const openAt = event.access_open_at || event.event_starts_at;
        if (openAt && Date.now() < new Date(openAt).getTime()) {
            return res.json({ success:true, access:false });
        }
        if (event.access_close_at && Date.now() > new Date(event.access_close_at).getTime()) {
            return res.status(410).json({ success:false, message:'O período de acesso deste evento terminou.' });
        }

        const oracleToken = ppvDecryptOracleToken(pending.oracle_token_ciphertext);
        const member = await ppvVerifyLibraryMember(oracleToken);
        if (!member || member.active === false || String(member.id) !== String(pending.member_id)) {
            return res.status(401).json({ success:false, message:'A sessão JOJO Library não está mais ativa. Entre novamente.' });
        }

        const ticket = ppvRandomToken();
        const issued = await db.tx(async client => {
            const locked = await client.query(`UPDATE public.ppv_login_tickets SET consumed_at=NOW()
                WHERE ticket_hash=$1 AND product_id IS NULL AND consumed_at IS NULL AND expires_at>NOW()
                RETURNING ticket_hash`, [ppvHash(statusToken)]);

            if (!locked.rows.length) return false;

            await client.query(`INSERT INTO public.ppv_watch_tickets
                (ticket_hash,member_id,member_name,event_id,oracle_token_ciphertext,expires_at)
                VALUES ($1,$2,$3,$4,$5,NOW()+INTERVAL '90 seconds')`,
                [ppvHash(ticket),String(member.id),ppvSafeText(member.name,120),event.event_id,pending.oracle_token_ciphertext]);

            return true;
        });

        if (!issued) {
            return res.status(410).json({ success:false, message:'Esta verificação já foi utilizada. Entre novamente no JOJO WATCH.' });
        }

        return res.json({ success:true, access:true, ticket });
    } catch (err) {
        console.error('[PPV WATCH] entitlement recheck:', err.response?.data || err.message);
        return res.status(503).json({ success:false, message:'Não foi possível verificar a confirmação do acesso agora.' });
    }
});

app.post('/api/ppv/watch/redeem', async (req, res) => {
    const hostToken = String(req.body?.host_token || '');
    const pathToken = String(req.body?.path_token || '');
    const ticket = String(req.body?.ticket || '');
    if (!/^[a-f0-9]{12,32}$/.test(hostToken) || !/^[A-Za-z0-9_-]{16,64}$/.test(pathToken) || ticket.length < 40 || ticket.length > 100 || ticket.startsWith('jwac_')) {
        return res.status(400).json({ success: false, message: 'Convite JOJO WATCH inválido.' });
    }
    try {
        const event = await ppvFindWatchEvent(req, hostToken, pathToken);
        if (!event) return res.status(404).json({ success: false, message: 'Transmissão não encontrada.' });
        const found = await db.one(`SELECT * FROM public.ppv_watch_tickets
            WHERE ticket_hash=$1 AND event_id=$2 AND consumed_at IS NULL AND expires_at>NOW()`,
            [ppvHash(ticket), event.event_id]);
        if (!found) return res.status(410).json({ success: false, message: 'Este convite expirou. Volte à JOJO Library e abra o evento novamente.' });
        const oracleToken = ppvDecryptOracleToken(found.oracle_token_ciphertext);
        const member = await ppvVerifyLibraryMember(oracleToken);
        if (!member || String(member.id) !== String(found.member_id)) {
            return res.status(401).json({ success: false, message: 'A sessão JOJO Library expirou. Entre novamente.' });
        }
        const isAdminSession = found.is_admin === true;
        if (!event.watch_enabled && !isAdminSession) return res.status(404).json({ success: false, message: 'Transmissão não encontrada.' });
        const grant = isAdminSession ? null : await ppvMemberHasEventAccess(found.member_id, event);
        if (!isAdminSession && !grant) return res.status(403).json({ success: false, message: 'A compra ou liberação não está mais autorizada.' });
        const openAt = event.access_open_at || event.event_starts_at;
        if (!isAdminSession && openAt && Date.now() < new Date(openAt).getTime()) {
            return res.status(409).json({ success: false, opens_at: openAt, message: 'A transmissão ainda não foi liberada.' });
        }
        if (!isAdminSession && event.access_close_at && Date.now() > new Date(event.access_close_at).getTime()) {
            return res.status(410).json({ success: false, message: 'O período de acesso terminou.' });
        }
        const sessionToken = ppvRandomToken();
        const outcome = await db.tx(async client => {
            const locked = await client.query(`SELECT ticket_hash FROM public.ppv_watch_tickets
                WHERE ticket_hash=$1 AND event_id=$2 AND consumed_at IS NULL AND expires_at>NOW() FOR UPDATE`,
                [ppvHash(ticket), event.event_id]);
            if (!locked.rows.length) return { status: 'expired' };
            await client.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [String(found.member_id)]);
            if (!isAdminSession) {
                const active = await client.query(`SELECT COUNT(*)::int AS total FROM public.ppv_sessions
                    WHERE member_id=$1 AND revoked_at IS NULL AND expires_at>NOW()
                      AND COALESCE(is_admin,FALSE)=FALSE`, [String(found.member_id)]);
                const count = Number(active.rows[0]?.total || 0);
                if (count >= PPV_MAX_SESSIONS_PER_MEMBER) return { status: 'limit', count };
            }
            await client.query(`UPDATE public.ppv_watch_tickets SET consumed_at=NOW() WHERE ticket_hash=$1`, [ppvHash(ticket)]);
            await client.query(`INSERT INTO public.ppv_sessions
                (session_hash,member_id,member_name,oracle_token_ciphertext,expires_at,is_admin,event_id,member_role)
                VALUES ($1,$2,$3,$4,NOW()+($5 || ' hours')::interval,$6,$7,$8)`,
                [ppvHash(sessionToken), String(found.member_id), String(found.member_name),
                 found.oracle_token_ciphertext, String(PPV_SESSION_HOURS), isAdminSession, event.event_id, String(member.role || 'member')]);
            return { status: 'ok' };
        });
        if (outcome.status === 'limit') return res.status(409).json({ success: false, code: 'PPV_SESSION_LIMIT', limit: PPV_MAX_SESSIONS_PER_MEMBER, active_sessions: outcome.count, message: 'Limite de duas sessões PPV simultâneas atingido.' });
        if (outcome.status !== 'ok') return res.status(410).json({ success: false, message: 'Este convite já foi usado ou expirou.' });
        res.set('Cache-Control', 'no-store');
        res.json({ success: true, session_token: sessionToken, expires_in: PPV_SESSION_HOURS * 3600 });
    } catch (err) {
        console.error('[PPV WATCH] redeem:', err.response?.data || err.message);
        res.status(503).json({ success: false, message: 'Não foi possível validar a sessão do JOJO WATCH.' });
    }
});

// JOJO WATCH BROWSER SESSION HEARTBEAT + COMPANY PPV SCOPE 2026-12-05
// Browser Watch sessions heartbeat independently from native Android TV devices.
app.post('/api/ppv/watch/heartbeat', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const token = ppvRequestSessionToken(req);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        return res.status(401).json({ success: false, message: 'Sessão JOJO WATCH inválida.' });
    }
    try {
        const row = await db.one(`UPDATE public.ppv_sessions
            SET last_heartbeat_at = NOW()
            WHERE session_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()
              AND event_id IS NOT NULL AND tv_device_id IS NULL
            RETURNING session_hash`, [ppvHash(token)]);
        if (!row) return res.status(410).json({ success: false, message: 'Esta sessão de visualização expirou. Abra o evento novamente.' });
        return res.json({ success: true, heartbeat: new Date().toISOString() });
    } catch (err) {
        console.error('[PPV WATCH] browser heartbeat:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível renovar a sessão de visualização.' });
    }
});

app.post('/api/ppv/watch/close', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const token = ppvRequestSessionToken(req);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        return res.status(400).json({ success: false, message: 'Sessão JOJO WATCH inválida.' });
    }
    try {
        // Close only this browser's Watch row; never touch another device or Oracle login.
        await db.rows(`UPDATE public.ppv_sessions SET revoked_at = NOW()
            WHERE session_hash = $1 AND event_id IS NOT NULL AND tv_device_id IS NULL
              AND revoked_at IS NULL`, [ppvHash(token)]);
        return res.json({ success: true });
    } catch (err) {
        console.error('[PPV WATCH] browser close:', err.message);
        return res.status(503).json({ success: false, message: 'Não foi possível encerrar esta sessão.' });
    }
});

// Only stale non-admin browser viewer rows are swept. Native TV uses tv_device_id
// and its own heartbeat; PPV login rows without event_id are deliberately excluded.
const ppvWatchBrowserSweep = async () => {
    try {
        const rows = await db.rows(`UPDATE public.ppv_sessions SET revoked_at = NOW()
            WHERE revoked_at IS NULL AND expires_at > NOW() AND event_id IS NOT NULL
              AND tv_device_id IS NULL AND COALESCE(is_admin, FALSE) = FALSE
              AND ((last_heartbeat_at IS NOT NULL AND last_heartbeat_at <= NOW() - INTERVAL '4 minutes')
                OR (last_heartbeat_at IS NULL AND created_at <= NOW() - INTERVAL '4 minutes'))
            RETURNING session_hash`);
        if (rows.length) console.log('[PPV WATCH] sessões de navegador inativas encerradas:', rows.length);
    } catch (err) {
        console.error('[PPV WATCH] browser session sweep:', err.message);
    }
};
ppvWatchBrowserSweep();
const ppvWatchBrowserSweepTimer = setInterval(ppvWatchBrowserSweep, 30_000);
if (ppvWatchBrowserSweepTimer && typeof ppvWatchBrowserSweepTimer.unref === 'function') ppvWatchBrowserSweepTimer.unref();


async function ppvWatchAdminCapability(req, res, hostToken, pathToken) {
    const event = await ppvFindWatchEvent(req, hostToken, pathToken);
    if (!event) {
        res.status(404).json({ success: false, message: 'Transmissão não encontrada.' });
        return null;
    }

    // Revalida a sessão diretamente na JOJO Library antes de liberar administração.
    const verified = await ppvGetSession(req);
    if (!verified) {
        res.status(401).json({ success: false, message: 'Entre novamente na JOJO Library.' });
        return null;
    }

    const watchSession = await db.one(`SELECT event_id, is_admin
        FROM public.ppv_sessions
        WHERE session_hash=$1 AND revoked_at IS NULL AND expires_at>NOW()
        LIMIT 1`, [verified.session_hash]);

    if (!watchSession || String(watchSession.event_id || '') !== String(event.event_id)) {
        res.status(403).json({ success: false, message: 'Esta sessão não pertence a esta transmissão.' });
        return null;
    }

    const role = String(verified.member_role || '').trim().toLowerCase();
    const canAdmin = watchSession.is_admin === true ||
        ['owner', 'admin'].includes(role) ||
        verified.library_is_admin === true;

    return { event, verified, watchSession, canAdmin };
}

app.get('/api/ppv/watch/:hostToken/:pathToken/admin-status', async (req, res) => {
    try {
        const context = await ppvWatchAdminCapability(
            req, res, req.params.hostToken, req.params.pathToken
        );
        if (!context) return;
        res.set('Cache-Control', 'no-store');
        res.json({
            success: true,
            can_admin: context.canAdmin,
            is_admin: context.watchSession.is_admin === true
        });
    } catch (err) {
        console.error('[PPV WATCH] admin status:', err.response?.data || err.message);
        res.status(503).json({ success: false, message: 'Não foi possível validar o perfil administrativo.' });
    }
});

app.post('/api/ppv/watch/:hostToken/:pathToken/admin-activate', async (req, res) => {
    try {
        const context = await ppvWatchAdminCapability(
            req, res, req.params.hostToken, req.params.pathToken
        );
        if (!context) return;
        if (!context.canAdmin) {
            return res.status(403).json({ success: false, message: 'Sua conta não possui permissão administrativa na JOJO Library.' });
        }

        await db.rows(`UPDATE public.ppv_sessions
            SET is_admin=TRUE, member_role=$3
            WHERE session_hash=$1 AND event_id=$2
              AND revoked_at IS NULL AND expires_at>NOW()`,
            [
                context.verified.session_hash,
                context.event.event_id,
                String(context.verified.member_role || 'member')
            ]
        );

        res.set('Cache-Control', 'no-store');
        res.json({ success: true, is_admin: true });
    } catch (err) {
        console.error('[PPV WATCH] admin activate:', err.response?.data || err.message);
        res.status(503).json({ success: false, message: 'Não foi possível ativar os controles administrativos.' });
    }
});

app.get('/api/ppv/watch/:hostToken/:pathToken', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        const e = context.event;
        const now = Date.now();
        const opensAt = e.access_open_at || e.event_starts_at || null;
        const waiting = !context.isAdmin && opensAt && now < new Date(opensAt).getTime();
        const schedulePassed = !!e.access_close_at && now >= new Date(e.access_close_at).getTime();
        const closed = !!e.watch_ended_at || schedulePassed;
        if (schedulePassed && !e.watch_ended_at) {
            await ppvEndWatchEvent(e.event_id).catch(err=>console.error('[PPV WATCH] auto-end/session cleanup:',err.message));
        }
        const streamReady = !waiting && !closed && !!e.watch_source_url && (e.watch_enabled || context.isAdmin);
        res.set('Cache-Control', 'no-store');
        res.json({ success: true, is_admin: context.isAdmin, member_id: String(context.session.member_id),
            event: { event_id: e.event_id, title: e.watch_title || e.title,
                description: e.watch_description || '', poster_url: e.watch_poster_url || e.poster_url,
                event_starts_at: e.event_starts_at, access_open_at: e.access_open_at,
                access_close_at: e.access_close_at, watch_ended_at:e.watch_ended_at,
                access_state: closed ? 'closed' : waiting ? 'waiting' : streamReady ? 'live' : 'setup' },
            player: streamReady ? { type: e.watch_source_type, url: e.watch_source_url } : null,
            chat_enabled: e.watch_chat_enabled !== false,
            admin_config: context.isAdmin ? { title: e.watch_title || e.title,
                description: e.watch_description || '', poster_url: e.watch_poster_url || e.poster_url,
                source_type: e.watch_source_type || 'iframe', source_url: e.watch_source_url || '',
                chat_enabled: e.watch_chat_enabled !== false, watch_enabled: !!e.watch_enabled && !closed,
                auto_end_at:e.access_close_at || '', watch_ended_at:e.watch_ended_at || null,
                watch_url: ppvWatchUrl(e) } : undefined });
    } catch (err) {
        console.error('[PPV WATCH] event:', err.message);
        res.status(503).json({ success: false, message: 'Não foi possível carregar o evento.' });
    }
});

// JOJO WATCH SSO + CHAT COMPARTILHADO COM JOJO LIVE / WATCH PARTY
function ppvWatchOracleChatUrl() {
    const configured = String(process.env.JOJO_ORACLE_CHAT_URL || '').trim();
    let url;
    if (configured) url = new URL(configured);
    else {
        const base = new URL(PPV_ORACLE_API);
        url = new URL('/api/jojo-monitor/live/chat', base.origin);
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) {
        throw new Error('JOJO_ORACLE_CHAT_URL inválida. Use um endpoint HTTPS sem credenciais, query ou fragmento.');
    }
    return url.toString();
}

function ppvWatchOracleChatHeaders() {
    return {'Content-Type':'application/json','Cache-Control':'no-store',
        'Origin':'https://jojomds11.github.io',
        'Referer':'https://jojomds11.github.io/wrestling-chronology-feed/'};
}

async function ppvWatchOracleTokenForRequest(req, context) {
    const raw = ppvRequestSessionToken(req);
    if (!raw) return null;
    const row = await db.one(`SELECT oracle_token_ciphertext
        FROM public.ppv_sessions
        WHERE session_hash=$1 AND member_id=$2 AND revoked_at IS NULL AND expires_at>NOW()
        LIMIT 1`, [ppvHash(raw), String(context.session.member_id)]);
    if (!row?.oracle_token_ciphertext) return null;
    const token = ppvDecryptOracleToken(row.oracle_token_ciphertext);
    return /^jm1_[A-Za-z0-9_-]{43}$/.test(String(token || '')) ? token : null;
}


// Login começa na JOJO Library e volta ao Watch com um ticket de uso único.
app.post('/api/ppv/library/watch/login-ticket', ppvLibraryAuth(false), async (req, res) => {
    const pair = String(req.body?.event_tokens || '').split('.');
    const hostToken = pair[0] || '';
    const pathToken = pair[1] || '';
    if (!/^[a-f0-9]{16}$/.test(hostToken) || !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken)) {
        return res.status(400).json({ success:false, message:'Endereço do evento inválido.' });
    }
    try {
        const event = await db.one(`SELECT * FROM public.ppv_events
            WHERE watch_host_token=$1 AND watch_path_token=$2`, [hostToken, pathToken]);
        if (!event) return res.status(404).json({ success:false, message:'Evento não encontrado.' });
        const member = req.ppvLibraryMember;
        
        const grant = await ppvMemberHasEventAccess(member.id, event);
        if (!grant) return res.status(403).json({success:false, message:'Sua conta não possui compra ou cortesia ativa para este evento.'});
        if (!event.watch_enabled) return res.status(404).json({ success:false, message:'Esta transmissão ainda não está disponível.' });
        const openAt = event.access_open_at || event.event_starts_at;
        if (openAt && Date.now() < new Date(openAt).getTime()) {
            return res.status(409).json({ success:false, message:'O acesso ainda não foi liberado.' });
        }
        if (event.access_close_at && Date.now() > new Date(event.access_close_at).getTime()) {
            return res.status(410).json({ success:false, message:'O período de acesso deste evento terminou.' });
        }
        const ticket = ppvRandomToken();
        await db.rows(`INSERT INTO public.ppv_watch_tickets
            (ticket_hash,member_id,member_name,event_id,oracle_token_ciphertext,expires_at, is_admin)
            VALUES($1,$2,$3,$4,$5,NOW()+INTERVAL '90 seconds', FALSE)`,
            [ppvHash(ticket), String(member.id), ppvSafeText(member.name,120), event.event_id,
             ppvEncryptOracleToken(ppvRequestSessionToken(req))]);
        const url = ppvWatchUrl(event);
        if (!url) return res.status(503).json({ success:false, message:'Endereço JOJO WATCH não configurado.' });
        res.set('Cache-Control','no-store');
        return res.json({ success:true, url:`${url}#ticket=${encodeURIComponent(ticket)}` });
    } catch (err) {
        console.error('[PPV WATCH] Library login ticket:', err.message);
        return res.status(503).json({ success:false, message:'Não foi possível voltar ao evento.' });
    }
});

// O retorno usa ticket aleatório, curto e de uso único. O token Oracle nunca vai na URL.
app.post('/api/ppv/watch/return-ticket', async (req, res) => {
    try {
        const hostToken = String(req.body?.host_token || '');
        const pathToken = String(req.body?.path_token || '');
        if (!/^[a-f0-9]{16}$/.test(hostToken) || !/^[A-Za-z0-9_-]{20,64}$/.test(pathToken)) {
            return res.status(400).json({success:false,message:'Endereço do evento inválido.'});
        }
        const session = await ppvGetSession(req);
        if (!session) return res.status(401).json({success:false,message:'Sessão JOJO WATCH expirada. Entre novamente.'});
        const event = await db.one(`SELECT event_id FROM public.ppv_events WHERE watch_host_token=$1 AND watch_path_token=$2`,[hostToken,pathToken]);
        if (!event) return res.status(404).json({success:false,message:'Evento não encontrado.'});
        const context = { session };
        const oracleToken = await ppvWatchOracleTokenForRequest(req, context);
        if (!oracleToken) return res.status(401).json({ success:false, message:'Sessão JOJO WATCH expirada. Entre novamente.' });
        const member = await ppvVerifyLibraryMember(oracleToken);
        if (!member || String(member.id) !== String(context.session.member_id)) {
            return res.status(401).json({ success:false, message:'Sua sessão JOJO Library expirou. Entre novamente.' });
        }
        const rawTicket = ppvRandomToken();
        await db.rows(`DELETE FROM public.ppv_library_return_tickets
            WHERE expires_at < NOW()-INTERVAL '1 day' OR consumed_at < NOW()-INTERVAL '1 day'`);
        const sessionRow = await db.one(`SELECT expires_at FROM public.ppv_sessions
            WHERE session_hash=$1 AND revoked_at IS NULL AND expires_at>NOW()`,
            [ppvHash(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim())]);
        if (!sessionRow) return res.status(401).json({ success:false, message:'Sessão JOJO WATCH expirada.' });
        await db.rows(`INSERT INTO public.ppv_library_return_tickets
            (ticket_hash,member_id,oracle_token_ciphertext,expires_at)
            SELECT $1,$2,oracle_token_ciphertext,LEAST($3::timestamptz,NOW()+INTERVAL '90 seconds')
            FROM public.ppv_sessions WHERE session_hash=$4 AND revoked_at IS NULL AND expires_at>NOW()`,
            [ppvHash(rawTicket), String(member.id), sessionRow.expires_at,
             ppvHash(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim())]);
        res.set('Cache-Control', 'no-store');
        return res.json({ success:true, ticket:rawTicket, expires_in:90 });
    } catch (err) {
        console.error('[PPV WATCH] return ticket:', err.message);
        return res.status(503).json({ success:false, message:'Não foi possível preparar o retorno seguro à JOJO Library.' });
    }
});

app.post('/api/ppv/library/return-redeem', async (req, res) => {
    const ticket = String(req.body?.ticket || '');
    if (ticket.length < 40 || ticket.length > 100) {
        return res.status(400).json({ success:false, message:'Link de retorno inválido.' });
    }
    try {
        const found = await db.one(`SELECT * FROM public.ppv_library_return_tickets
            WHERE ticket_hash=$1 AND consumed_at IS NULL AND expires_at>NOW()`, [ppvHash(ticket)]);
        if (!found) return res.status(410).json({ success:false, message:'O link de retorno expirou ou já foi utilizado. Entre novamente.' });
        const oracleToken = ppvDecryptOracleToken(found.oracle_token_ciphertext);
        const member = await ppvVerifyLibraryMember(oracleToken);
        if (!member || String(member.id) !== String(found.member_id)) {
            return res.status(401).json({ success:false, message:'A sessão JOJO Library expirou. Entre novamente.' });
        }
        const consumed = await db.tx(async client => {
            const locked = await client.query(`SELECT ticket_hash FROM public.ppv_library_return_tickets
                WHERE ticket_hash=$1 AND consumed_at IS NULL AND expires_at>NOW() FOR UPDATE`, [ppvHash(ticket)]);
            if (!locked.rows.length) return false;
            await client.query(`UPDATE public.ppv_library_return_tickets SET consumed_at=NOW()
                WHERE ticket_hash=$1 AND consumed_at IS NULL`, [ppvHash(ticket)]);
            return true;
        });
        if (!consumed) return res.status(410).json({ success:false, message:'O link de retorno já foi utilizado.' });
        res.set('Cache-Control', 'no-store');
        return res.json({ success:true, token:oracleToken, member, expiresAt:new Date(found.expires_at).getTime() });
    } catch (err) {
        console.error('[PPV WATCH] return redeem:', err.response?.data || err.message);
        return res.status(503).json({ success:false, message:'Não foi possível restaurar sua sessão JOJO Library.' });
    }
});

// JOJO WATCH e Watch Party usam a mesma sala Oracle do chat da aba Ao Vivo.
// JOJO WATCH same-IP multi-device correction: same authenticated member/session
// may continue on another device on the same public IP (including a TV browser).
// The bearer session, member identity and entitlement checks remain mandatory.
async function ppvWatchEnforceDevice(req, context) {
    const raw=ppvRequestSessionToken(req);
    const deviceId=String(req.headers['x-jojo-device-id'] || '').trim();
    const ip=String(req.ip || req.socket?.remoteAddress || 'unknown').trim();
    if (!raw || raw.length < 40) throw new Error('Sessão JOJO WATCH não identificada. Entre novamente pela JOJO Library.');
    const sessionHash=ppvHash(raw), deviceHash=ppvHash(/^[a-f0-9]{64}$/i.test(deviceId) ? deviceId : ('session-device:'+context.session.member_id)), ipHash=ppvHash(ip);
    await db.rows(`INSERT INTO public.ppv_watch_device_bindings (session_hash,member_id,device_hash,ip_hash)
        VALUES($1,$2,$3,$4) ON CONFLICT (session_hash) DO NOTHING`,
        [sessionHash,String(context.session.member_id),deviceHash,ipHash]);
    const binding=await db.one(`SELECT member_id FROM public.ppv_watch_device_bindings WHERE session_hash=$1`,[sessionHash]);
    if (!binding || String(binding.member_id)!==String(context.session.member_id)) {
        throw new Error('A sessão JOJO WATCH não corresponde à conta autenticada.');
    }
    // IP is audit metadata, not an authorization factor: mobile networks and VPNs can change it.
    // Valid session token, Oracle identity and event entitlement remain mandatory.
    await db.rows(`UPDATE public.ppv_watch_device_bindings
        SET device_hash=$2,ip_hash=$3,last_seen_at=NOW() WHERE session_hash=$1`,
        [sessionHash,deviceHash,ipHash]);
}
const ppvWatchContextBeforeDeviceBinding=ppvWatchContext;
ppvWatchContext=async function(req,res,hostToken,pathToken) {
    const context=await ppvWatchContextBeforeDeviceBinding(req,res,hostToken,pathToken);
    if (!context) return null;
    try { await ppvWatchEnforceDevice(req,context); return context; }
    catch (err) {
        res.set('Cache-Control','no-store');
        res.status(403).json({success:false,code:'DEVICE_BINDING',message:err.message || 'Dispositivo ou IP não autorizado.'});
        return null;
    }
};

function ppvWatchDetectSourceType(rawType, rawUrl) {
    const type=String(rawType||'auto').toLowerCase(), raw=String(rawUrl||'').trim();
    if(type!=='auto') return type;
    try {
        const u=new URL(raw), host=u.hostname.toLowerCase(), path=u.pathname.toLowerCase();
        if(host==='youtu.be'||host.endsWith('youtube.com')||host.endsWith('youtube-nocookie.com')) return 'youtube';
        if(/\\.m3u8$/i.test(path)) return 'hls';
        if(/\\.(mp4|m4v|webm|mov)$/i.test(path)) return 'mp4';
        if(/\\.mpd$/i.test(path)) return 'dash';
        return 'iframe';
    } catch (_) { return 'iframe'; }
}

// JOJO WATCH — players múltiplos por evento (PostgreSQL JOJOVENDAS)
app.get('/api/ppv/watch/:hostToken/:pathToken/players', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        const players = Array.isArray(context.event.watch_players) ? context.event.watch_players : [];
        res.set('Cache-Control', 'no-store');
        return res.json({ success:true, players });
    } catch (err) {
        console.error('[PPV WATCH] players read:', err.message);
        return res.status(503).json({ success:false, message:'Não foi possível carregar os servidores deste evento.' });
    }
});
app.post('/api/ppv/watch/:hostToken/:pathToken/players', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        const oracleToken = await ppvWatchOracleTokenForRequest(req, context);
        if (!oracleToken) return res.status(401).json({ success:false, message:'Sessão JOJO Library expirada.' });
        const member = await ppvVerifyLibraryMember(oracleToken);
        const isAdmin = !!member && (['owner','admin'].includes(String(member.role || '').trim().toLowerCase()) || member.is_admin === true);
        if (!isAdmin) return res.status(403).json({ success:false, message:'Apenas administradores podem gerenciar os players.' });
        if (req.body?.rights_confirmed !== true) return res.status(400).json({ success:false, message:'Confirme a autorização das fontes.' });
        const input = req.body?.players;
        if (!Array.isArray(input) || input.length > 24) return res.status(400).json({ success:false, message:'Informe até 24 fontes por evento.' });
        const primaryCount = input.filter(p => p && p.primary === true).length;
        if (primaryCount > 1) return res.status(400).json({ success:false, message:'Defina somente uma fonte principal.' });
        const players = [];
        for (let i=0; i<input.length; i++) {
            const p=input[i] || {}, label=ppvSafeText(p.label || p.name || ('Servidor ' + (i+1)),80);
            const raw=String(p.url || '').trim(), type=ppvWatchDetectSourceType(p.type,raw);
            let url;
            try { url=new URL(raw); } catch (_) { return res.status(400).json({ success:false, message:'URL inválida no servidor ' + (i+1) + '.' }); }
            if (!label || !['iframe','youtube','hls','mp4','dash'].includes(type) || url.protocol!=='https:' || url.username || url.password || url.hash) {
                return res.status(400).json({ success:false, message:'Servidor ' + (i+1) + ': use nome, tipo suportado e URL HTTPS válida.' });
            }
            players.push({
                id:ppvSafeText(p.id,64) || ('player-' + (i+1)),
                label, type, url:url.toString(),
                primary:p.primary === true || (primaryCount === 0 && i === 0),
                auto_fallback:req.body?.auto_fallback !== false && p.auto_fallback !== false
            });
        }
        players.sort((a,b) => Number(b.primary) - Number(a.primary));
        await db.rows('UPDATE public.ppv_events SET watch_players=$1::jsonb WHERE event_id=$2',
            [JSON.stringify(players), context.event.event_id]);
        res.set('Cache-Control','no-store');
        return res.json({ success:true, players });
    } catch (err) {
        console.error('[PPV WATCH] players save:', err.message);
        return res.status(503).json({ success:false, message:'Não foi possível salvar os servidores do evento.' });
    }
});

// Proxy autenticado das mesmas ações Community/GIFs usadas pela JOJO Library.
app.post('/api/ppv/watch/:hostToken/:pathToken/community', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        const token = await ppvWatchOracleTokenForRequest(req, context);
        if (!token) return res.status(401).json({ success:false, message:'Sessão JOJO Library expirada.' });
        const action = String(req.body?.action || '').trim();
        const gifActions = new Set(['gifs','gif_favorite','giphy_status','giphy_register']);
        const watchPartyActions = new Set([
            'jojo_watchparty_create','jojo_watchparty_join','jojo_watchparty_list',
            'jojo_watchparty_state','jojo_watchparty_queue_add','jojo_watchparty_queue_select',
            'jojo_watchparty_queue_remove','jojo_watchparty_send','jojo_watchparty_send_gif',
            'jojo_watchparty_invite','jojo_watchparty_sync','jojo_watchparty_syncpoint',
            'jojo_watchparty_delete_message','jojo_watchparty_leave','jojo_watchparty_close'
        ]);
        const isWatchParty = watchPartyActions.has(action);
        if (!gifActions.has(action) && !isWatchParty) return res.status(400).json({ success:false, message:'Ação comunitária não permitida nesta rota.' });
        const input = req.body?.payload && typeof req.body.payload === 'object' && !Array.isArray(req.body.payload) ? req.body.payload : {};
        const payload = {};
        if (isWatchParty) {
            const fields = ['room','name','type','event_id','title','company','event_date','source_url','cover_url','item_id','text','position','playing','timecode','message_id'];
            for (const key of fields) if (Object.prototype.hasOwnProperty.call(input,key)) payload[key] = input[key];
            if (Object.prototype.hasOwnProperty.call(input,'is_private')) {
                if (typeof input.is_private !== 'boolean') return res.status(400).json({ success:false, message:'Tipo de privacidade inválido.' });
                payload.is_private = input.is_private;
            }
            if (Object.prototype.hasOwnProperty.call(input,'password')) {
                const password = String(input.password || '');
                if (password.length > 128 || /[\u0000-\u001f\u007f]/.test(password)) return res.status(400).json({ success:false, message:'Senha da sala inválida.' });
                payload.password = password;
            }
            if (Object.prototype.hasOwnProperty.call(input,'member_id')) {
                const memberId = String(input.member_id || '').trim();
                if (!memberId || memberId.length > 80) return res.status(400).json({ success:false, message:'Membro para convite inválido.' });
                payload.member_id = memberId;
            }
            if (Object.prototype.hasOwnProperty.call(input,'gif_id')) {
                const gifId = ppvSafeText(input.gif_id,120);
                if (!gifId) return res.status(400).json({ success:false, message:'GIF da sala inválido.' });
                payload.gif_id = gifId;
            }
        } else if (action === 'gif_favorite') {
            const id = ppvSafeText(input.id,120);
            if (!id || typeof input.enabled !== 'boolean') return res.status(400).json({ success:false, message:'Favorito de GIF inválido.' });
            payload.id=id; payload.enabled=input.enabled;
        } else if (action === 'giphy_register') {
            const gifId=ppvSafeText(input.gif_id,120), label=ppvSafeText(input.label || 'GIF',75), rawUrl=String(input.url || '').trim();
            let url; try { url=new URL(rawUrl); } catch (_) { return res.status(400).json({ success:false, message:'URL GIPHY inválida.' }); }
            if (!gifId || url.protocol!=='https:' || url.username || url.password) return res.status(400).json({ success:false, message:'GIF GIPHY precisa de ID e URL HTTPS válidos.' });
            payload.gif_id=gifId; payload.label=label; payload.url=url.toString();
        }
        const upstream=await axios.post(ppvWatchOracleChatUrl(),
            { token, action:`community_${action}`, ...payload },
            { timeout:isWatchParty ? 20000 : 15000, headers:ppvWatchOracleChatHeaders() });
        if (upstream.data?.success === false) return res.status(400).json({ success:false, message:upstream.data.message || 'A Oracle recusou a ação de GIF.' });
        res.set('Cache-Control','no-store');
        return res.json({ success:true, result:upstream.data || {} });
    } catch (err) {
        console.error('[PPV WATCH] shared community action:', err.response?.status || err.message);
        return res.status(err.response?.status === 403 ? 403 : 503).json({ success:false, message:err.response?.data?.message || 'Não foi possível acessar o serviço comunitário da JOJO Library.' });
    }
});

app.get('/api/ppv/watch/:hostToken/:pathToken/chat', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        if (!context.event.watch_chat_enabled) return res.json({ success:true, messages:[] });
        const token = await ppvWatchOracleTokenForRequest(req, context);
        if (!token) return res.status(401).json({ success:false, message:'Sessão JOJO Library expirada.' });
        const upstream = await axios.post(ppvWatchOracleChatUrl(),
            { token, action:'read', compactAvatars:true }, { timeout:12000, headers:ppvWatchOracleChatHeaders() });
        res.set('Cache-Control', 'no-store');
        return res.json({ success:true, messages:upstream.data?.messages || [], avatars:upstream.data?.avatars || {}, online:upstream.data?.online || [], name:upstream.data?.name || context.session.member_name });
    } catch (err) {
        console.error('[PPV WATCH] shared chat read:', err.response?.status || err.message);
        return res.status(err.response?.status === 403 ? 403 : 503).json({ success:false, message:err.response?.data?.message || 'Chat compartilhado temporariamente indisponível.' });
    }
});
app.post('/api/ppv/watch/:hostToken/:pathToken/chat', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        if (!context.event.watch_chat_enabled) return res.status(403).json({ success:false, message:'Chat desativado pelo administrador.' });
        const gifInput=req.body?.gif && typeof req.body.gif==='object' ? req.body.gif : null;
        const deleteId=ppvSafeText(req.body?.delete_id,120);
        const gifId=ppvSafeText(req.body?.id,120);
        const requestedAction=String(req.body?.action || '');
        const message=ppvSafeText(req.body?.message,500);
        let action='send', text=message, id=null;
        if (deleteId) { action='delete'; id=deleteId; text=null; }
        else if (requestedAction==='send_gif' && gifId) { action='send_gif'; id=gifId; text=null; }
        else if (gifInput) {
            const rawUrl=String(gifInput.url || '').trim(); let parsed;
            try { parsed=new URL(rawUrl); } catch (_) { return res.status(400).json({success:false,message:'GIF com endereço inválido.'}); }
            if (parsed.protocol!=='https:' || parsed.username || parsed.password) return res.status(400).json({success:false,message:'O GIF precisa usar uma URL HTTPS válida.'});
            action='send_gif'; text=JSON.stringify({url:parsed.toString(),label:ppvSafeText(gifInput.label || 'GIF',80)});
        }
        if (!message && !gifInput && !deleteId && !(requestedAction==='send_gif' && gifId)) return res.status(400).json({success:false,message:'Escreva uma mensagem ou selecione um GIF.'});
        const token=await ppvWatchOracleTokenForRequest(req,context);
        if (!token) return res.status(401).json({success:false,message:'Sessão JOJO Library expirada.'});
        const upstream=await axios.post(ppvWatchOracleChatUrl(),
            {token,action,text,id,compactAvatars:true},{timeout:12000,headers:ppvWatchOracleChatHeaders()});
        res.set('Cache-Control', 'no-store');
        return res.json({ success:true, message:upstream.data?.message || null });
    } catch (err) {
        console.error('[PPV WATCH] shared chat send:', err.response?.status || err.message);
        return res.status(err.response?.status === 403 ? 403 : 503).json({ success:false, message:err.response?.data?.message || 'Não foi possível enviar ao chat compartilhado.' });
    }
});

// Admin-only player controls inside the Watch application.
app.post('/api/ppv/watch/:hostToken/:pathToken/admin', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        if (!context.isAdmin) return res.status(403).json({ success: false, message: 'Apenas administradores.' });
        const title = ppvSafeText(req.body?.title, 255);
        const description = ppvSafeText(req.body?.description, 3000);
        const poster = String(req.body?.poster_url || '').trim();
        let sourceUrl = String(req.body?.source_url || '').trim();
        let sourceType = ['auto','youtube','iframe','mp4','hls','dash'].includes(req.body?.source_type) ? req.body.source_type : '';
        const chatEnabled = req.body?.chat_enabled === true;
        const watchEnabled = req.body?.watch_enabled === true;
        const autoEndAt = ppvDateValue(req.body?.auto_end_at, 'encerramento automático');
        let playersJson = null;
        if (Array.isArray(req.body?.players)) {
            const input = req.body.players;
            if (input.length > 24) return res.status(400).json({ success:false, message:'Informe até 24 fontes por evento.' });
            const primaryCount = input.filter(p => p && p.primary === true).length;
            if (primaryCount > 1) return res.status(400).json({ success:false, message:'Defina somente uma fonte principal.' });
            const players = [];
            for (let i=0; i<input.length; i++) {
                const p=input[i] || {}, label=ppvSafeText(p.label || p.name || ('Servidor ' + (i+1)),80);
                const raw=String(p.url || '').trim(), type=ppvWatchDetectSourceType(p.type,raw);
                let url;
                try { url=new URL(raw); } catch (_) { return res.status(400).json({ success:false, message:'URL inválida no servidor ' + (i+1) + '.' }); }
                if (!label || !['iframe','youtube','hls','mp4','dash'].includes(type) || url.protocol!=='https:' || url.username || url.password || url.hash) {
                    return res.status(400).json({ success:false, message:'Servidor ' + (i+1) + ': use nome, tipo suportado e URL HTTPS válida.' });
                }
                players.push({
                    id:ppvSafeText(p.id,64) || ('player-' + (i+1)),
                    label, type, url:url.toString(),
                    primary:p.primary === true || (primaryCount === 0 && i === 0),
                    auto_fallback:req.body?.auto_fallback !== false && p.auto_fallback !== false
                });
            }
            players.sort((a,b) => Number(b.primary) - Number(a.primary));
            const primary = players.find(p => p.primary) || null;
            sourceUrl = primary?.url || '';
            sourceType = primary?.type || '';
            playersJson = JSON.stringify(players);
        }
        if (autoEndAt && autoEndAt <= new Date().toISOString()) return res.status(400).json({success:false,message:'O encerramento automático precisa estar no futuro.'});
        if (poster && !/^https:\/\//i.test(poster)) return res.status(400).json({ success: false, message: 'A capa precisa usar HTTPS.' });
        if (sourceUrl && sourceType === 'auto') sourceType = ppvWatchDetectSourceType('auto', sourceUrl);
        if (sourceUrl && (!/^https:\/\//i.test(sourceUrl) || !sourceType || req.body?.rights_confirmed !== true)) {
            return res.status(400).json({ success: false, message: 'Informe uma fonte HTTPS, o tipo e confirme que tem autorização de distribuição.' });
        }
        if (playersJson !== null && sourceUrl && req.body?.rights_confirmed !== true) {
            return res.status(400).json({ success:false, message:'Confirme a autorização para todas as fontes cadastradas.' });
        }
        if (watchEnabled && !sourceUrl) return res.status(400).json({ success: false, message: 'Configure uma fonte principal autorizada antes de ativar o player.' });
        const updateSql = [
            'UPDATE public.ppv_events SET watch_title=$2, watch_description=$3,',
            'watch_poster_url=$4, watch_source_type=$5, watch_source_url=$6,',
            'watch_chat_enabled=$7, watch_enabled=$8, access_close_at=$9,',
            'watch_players=COALESCE($10::jsonb,watch_players),',
            'watch_ended_at=CASE WHEN $8 THEN NULL ELSE watch_ended_at END, updated_at=NOW()',
            'WHERE event_id=$1 RETURNING *'
        ].join(' ');
        const row = await db.one(updateSql,
            [context.event.event_id, title || null, description, poster || null,
             sourceType || null, sourceUrl || null, chatEnabled, watchEnabled, autoEndAt, playersJson]);
        res.set('Cache-Control','no-store');
        res.json({ success: true, event: { title: row.watch_title || row.title,
            watch_enabled: row.watch_enabled, chat_enabled: row.watch_chat_enabled,
            players: Array.isArray(row.watch_players) ? row.watch_players : [] } });
    } catch (err) {
        console.error('[PPV WATCH] admin update:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível salvar os controles do player.' });
    }
});
app.post('/api/ppv/watch/:hostToken/:pathToken/rotate-link', async (req, res) => {
    try {
        const context = await ppvWatchContext(req, res, req.params.hostToken, req.params.pathToken);
        if (!context) return;
        if (!context.isAdmin) return res.status(403).json({ success: false, message: 'Apenas administradores.' });
        const row = await db.one(`UPDATE public.ppv_events SET watch_host_token=$2, watch_path_token=$3,
            updated_at=NOW() WHERE event_id=$1 RETURNING *`,
            [context.event.event_id, crypto.randomBytes(8).toString('hex'), crypto.randomBytes(18).toString('base64url')]);
        res.json({ success: true, watch_url: ppvWatchUrl(row) });
    } catch (err) {
        console.error('[PPV WATCH] rotate link:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível renovar o link do evento.' });
    }
});

// Wildcard-host Watch app: each event gets a random subdomain and a random final path.
// JOJO PPV MEGA PATCH 2026-12-04 INSTALLED
// ================= JOJO WATCH EXTENSION 2026-12-04 =================
// Code login, safe event archive/start/end, quality reactions and private friend rooms.
// Delete means safe archive: purchases and entitlement history are preserved.
app.post('/api/library/ppv-admin/events/delete', ppvLibraryAuth(true), async (req,res) => {
    const eventId=ppvSafeText(req.body?.event_id,220);
    if(!eventId)return res.status(400).json({success:false,message:'Evento inválido.'});
    try {
        const outcome=await ppvEndWatchEvent(eventId,{archive:true});
        if(!outcome)return res.status(404).json({success:false,message:'Evento não encontrado ou já excluído.'});
        return res.json({success:true,archived:true,event:outcome.event,revoked_sessions:outcome.revoked_sessions,message:'Evento removido da programação. Sessões encerradas; compras e histórico foram preservados.'});
    }catch(err){console.error('[PPV ADMIN] archive event:',err.message);return res.status(500).json({success:false,message:'Não foi possível excluir o evento.'});}
});

app.post('/api/library/ppv-admin/events/control', ppvLibraryAuth(true), async (req,res) => {
    const eventId=ppvSafeText(req.body?.event_id,220), action=String(req.body?.action||'');
    if(!eventId||!['start','end'].includes(action))return res.status(400).json({success:false,message:'Ação de evento inválida.'});
    try {
        if(action==='start'){
            const row=await db.one(`UPDATE public.ppv_events SET watch_enabled=TRUE,watch_ended_at=NULL,
              access_open_at=NOW(),access_close_at=CASE WHEN access_close_at<=NOW() THEN NULL ELSE access_close_at END,updated_at=NOW() WHERE event_id=$1 AND archived_at IS NULL AND watch_source_url IS NOT NULL RETURNING event_id,title,watch_enabled`,[eventId]);
            if(!row)return res.status(409).json({success:false,message:'Configure e salve um player autorizado antes de iniciar a transmissão.'});
            return res.json({success:true,event:row,message:'Transmissão iniciada.'});
        }
        const outcome=await ppvEndWatchEvent(eventId);
        if(!outcome)return res.status(404).json({success:false,message:'Evento não encontrado.'});
        return res.json({success:true,event:outcome.event,revoked_sessions:outcome.revoked_sessions,message:'Evento encerrado; sessões de visualização e administração deste PPV foram encerradas.'});
    }catch(err){console.error('[PPV ADMIN] event control:',err.message);return res.status(500).json({success:false,message:'Não foi possível alterar o estado do evento.'});}
});

// One vote per member; changing the button updates the same vote, not the count twice.
app.get('/api/ppv/watch/:hostToken/:pathToken/reactions', async (req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        const rows=await db.rows(`SELECT reaction,COUNT(*)::int AS total FROM public.ppv_watch_reactions WHERE event_id=$1 GROUP BY reaction`,[c.event.event_id]);
        const mine=await db.one(`SELECT reaction FROM public.ppv_watch_reactions WHERE event_id=$1 AND member_id=$2`,[c.event.event_id,String(c.session.member_id)]);
        const counts={good:0,lag:0};for(const r of rows)counts[r.reaction]=Number(r.total)||0;
        res.set('Cache-Control','no-store');res.json({success:true,counts,mine:mine?.reaction||null});
    }catch(err){console.error('[PPV WATCH] reactions read:',err.message);res.status(503).json({success:false,message:'Não foi possível consultar as reações.'});}
});
app.post('/api/ppv/watch/:hostToken/:pathToken/reactions', async (req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        const reaction=String(req.body?.reaction||'');if(!['good','lag'].includes(reaction))return res.status(400).json({success:false,message:'Reação inválida.'});
        await db.rows(`INSERT INTO public.ppv_watch_reactions(event_id,member_id,reaction) VALUES($1,$2,$3)
          ON CONFLICT(event_id,member_id) DO UPDATE SET reaction=EXCLUDED.reaction,updated_at=NOW()`,[c.event.event_id,String(c.session.member_id),reaction]);
        return res.json({success:true});
    }catch(err){console.error('[PPV WATCH] reaction vote:',err.message);res.status(503).json({success:false,message:'Não foi possível registrar sua reação.'});}
});

app.get('/api/ppv/watch/:hostToken/:pathToken/rooms',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        const rooms=await db.rows(`SELECT r.id,r.room_name,r.owner_member_id,r.owner_member_name,r.created_at,
          (SELECT COUNT(*)::int FROM public.ppv_watch_room_members m WHERE m.room_id=r.id) AS member_count
          FROM public.ppv_watch_rooms r JOIN public.ppv_watch_room_members mine ON mine.room_id=r.id AND mine.member_id=$2
          WHERE r.event_id=$1 AND r.archived_at IS NULL ORDER BY r.created_at DESC LIMIT 40`,[c.event.event_id,String(c.session.member_id)]);
        res.set('Cache-Control','no-store');res.json({success:true,rooms});
    }catch(err){console.error('[PPV WATCH] rooms list:',err.message);res.status(503).json({success:false,message:'Não foi possível carregar suas salas.'});}
});
app.post('/api/ppv/watch/:hostToken/:pathToken/rooms',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        const name=ppvSafeText(req.body?.name,60);if(name.length<2)return res.status(400).json({success:false,message:'Dê um nome com pelo menos 2 caracteres para a sala.'});
        const invite=crypto.randomBytes(18).toString('base64url'),id=crypto.randomUUID();
        const room=await db.one(`INSERT INTO public.ppv_watch_rooms(id,event_id,room_name,invite_hash,owner_member_id,owner_member_name)
          VALUES($1,$2,$3,$4,$5,$6) RETURNING id,room_name,owner_member_id,owner_member_name,created_at`,
          [id,c.event.event_id,name,ppvHash(invite),String(c.session.member_id),ppvSafeText(c.session.member_name,120)]);
        await db.rows(`INSERT INTO public.ppv_watch_room_members(room_id,member_id,member_name) VALUES($1,$2,$3)`,[id,String(c.session.member_id),ppvSafeText(c.session.member_name,120)]);
        res.status(201).json({success:true,room,invite_code:invite});
    }catch(err){console.error('[PPV WATCH] room create:',err.message);res.status(503).json({success:false,message:'Não foi possível criar a sala.'});}
});
app.post('/api/ppv/watch/:hostToken/:pathToken/rooms/join',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        const code=String(req.body?.invite_code||'').trim();if(!/^[A-Za-z0-9_-]{20,64}$/.test(code))return res.status(400).json({success:false,message:'Convite inválido.'});
        const room=await db.one(`SELECT id,room_name,owner_member_id,owner_member_name,created_at FROM public.ppv_watch_rooms
          WHERE event_id=$1 AND invite_hash=$2 AND archived_at IS NULL`,[c.event.event_id,ppvHash(code)]);
        if(!room)return res.status(404).json({success:false,message:'Sala não encontrada ou convite expirado.'});
        await db.rows(`INSERT INTO public.ppv_watch_room_members(room_id,member_id,member_name) VALUES($1,$2,$3)
          ON CONFLICT(room_id,member_id) DO NOTHING`,[room.id,String(c.session.member_id),ppvSafeText(c.session.member_name,120)]);
        res.json({success:true,room});
    }catch(err){console.error('[PPV WATCH] room join:',err.message);res.status(503).json({success:false,message:'Não foi possível entrar na sala.'});}
});
app.get('/api/ppv/watch/:hostToken/:pathToken/rooms/:roomId/messages',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        if(!/^[0-9a-f-]{36}$/i.test(req.params.roomId))return res.status(400).json({success:false,message:'Sala inválida.'});
        const member=await db.one(`SELECT 1 FROM public.ppv_watch_room_members m JOIN public.ppv_watch_rooms r ON r.id=m.room_id
          WHERE m.room_id=$1::uuid AND m.member_id=$2 AND r.event_id=$3 AND r.archived_at IS NULL`,[req.params.roomId,String(c.session.member_id),c.event.event_id]);
        if(!member)return res.status(403).json({success:false,message:'Você não participa desta sala.'});
        const messages=await db.rows(`SELECT id,member_id,member_name,message,created_at FROM public.ppv_watch_room_messages WHERE room_id=$1::uuid ORDER BY created_at DESC LIMIT 60`,[req.params.roomId]);
        res.set('Cache-Control','no-store');res.json({success:true,messages:messages.reverse()});
    }catch(err){console.error('[PPV WATCH] room messages:',err.message);res.status(503).json({success:false,message:'Não foi possível carregar o chat da sala.'});}
});
app.post('/api/ppv/watch/:hostToken/:pathToken/rooms/:roomId/messages',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        if(!/^[0-9a-f-]{36}$/i.test(req.params.roomId))return res.status(400).json({success:false,message:'Sala inválida.'});
        const member=await db.one(`SELECT 1 FROM public.ppv_watch_room_members m JOIN public.ppv_watch_rooms r ON r.id=m.room_id
          WHERE m.room_id=$1::uuid AND m.member_id=$2 AND r.event_id=$3 AND r.archived_at IS NULL`,[req.params.roomId,String(c.session.member_id),c.event.event_id]);
        if(!member)return res.status(403).json({success:false,message:'Você não participa desta sala.'});
        const message=ppvSafeText(req.body?.message,500);if(!message)return res.status(400).json({success:false,message:'Escreva uma mensagem.'});
        const recent=await db.one(`SELECT COUNT(*)::int AS total FROM public.ppv_watch_room_messages WHERE member_id=$1 AND created_at>NOW()-INTERVAL '60 seconds'`,[String(c.session.member_id)]);
        if(Number(recent?.total||0)>=20)return res.status(429).json({success:false,message:'Você está enviando mensagens muito rápido.'});
        const row=await db.one(`INSERT INTO public.ppv_watch_room_messages(room_id,member_id,member_name,message) VALUES($1::uuid,$2,$3,$4) RETURNING id,member_id,member_name,message,created_at`,[req.params.roomId,String(c.session.member_id),ppvSafeText(c.session.member_name,120),message]);
        res.json({success:true,message:row});
    }catch(err){console.error('[PPV WATCH] room send:',err.message);res.status(503).json({success:false,message:'Não foi possível enviar a mensagem.'});}
});

app.post('/api/ppv/watch/:hostToken/:pathToken/start',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        if(!c.isAdmin)return res.status(403).json({success:false,message:'Apenas administradores podem iniciar o evento.'});
        const row=await db.one(`UPDATE public.ppv_events SET watch_enabled=TRUE,watch_ended_at=NULL,access_open_at=NOW(),access_close_at=CASE WHEN access_close_at<=NOW() THEN NULL ELSE access_close_at END,updated_at=NOW()
          WHERE event_id=$1 AND archived_at IS NULL AND watch_source_url IS NOT NULL RETURNING event_id`,[c.event.event_id]);
        if(!row)return res.status(409).json({success:false,message:'Configure e salve um player autorizado antes de iniciar.'});
        res.json({success:true,message:'Transmissão iniciada.'});
    }catch(err){console.error('[PPV WATCH] start:',err.message);res.status(500).json({success:false,message:'Não foi possível iniciar o evento.'});}
});
app.post('/api/ppv/watch/:hostToken/:pathToken/end',async(req,res)=>{
    try{
        const c=await ppvWatchContext(req,res,req.params.hostToken,req.params.pathToken);if(!c)return;
        if(!c.isAdmin)return res.status(403).json({success:false,message:'Apenas administradores podem encerrar o evento.'});
        const outcome=await ppvEndWatchEvent(c.event.event_id);
        res.json({success:true,revoked_sessions:outcome?.revoked_sessions||0,message:'Evento encerrado; todas as sessões deste PPV foram encerradas.'});
    }catch(err){console.error('[PPV WATCH] end:',err.message);res.status(500).json({success:false,message:'Não foi possível encerrar o evento.'});}
});

// JOJO WATCH EXTENSION 2026-12-04 INSTALLED
// ================== CRIAR PEDIDO ==================
const HEX_REGEX = /^#[0-9A-F]{6}$/i;

app.post('/api/create-order', async (req, res) => {
    const {
        package: packageType, customer_email, customer_name,
        borda_cor1, borda_cor2, fundo_cor1, position
    } = req.body;
    let { fundo_cor2 } = req.body;

    const selectedPackage = packages[packageType];

    if (!selectedPackage) {
        return res.status(400).json({
            success: false,
            message: 'Pacote inválido'
        });
    }

    if (!selectedPackage.enabled) {
        return res.status(400).json({
            success: false,
            message: 'Este produto está indisponível no momento.'
        });
    }

    if (!customer_name || !customer_email) {
        return res.status(400).json({
            success: false,
            message: 'Nome e email são obrigatórios'
        });
    }

    if (typeof customer_email !== 'string' || customer_email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email)) {
        return res.status(400).json({ success: false, message: 'E-mail inválido' });
    }

    // Validar cores para borda customizada
    if (packageType === 'borda_customizada') {
        // Cor 1 é obrigatória, cor 2 é opcional
        if (!borda_cor1) {
            return res.status(400).json({
                success: false,
                message: 'Escolha pelo menos a cor principal da borda!'
            });
        }

        if (!HEX_REGEX.test(borda_cor1)) {
            return res.status(400).json({
                success: false,
                message: 'Cor principal inválida! Use formato hexadecimal (#RRGGBB)'
            });
        }

        if (borda_cor2 && !HEX_REGEX.test(borda_cor2)) {
            return res.status(400).json({
                success: false,
                message: 'Cor secundária inválida! Use formato hexadecimal (#RRGGBB)'
            });
        }
    }

    // Validar cores para fundo customizado
    if (packageType === 'fundo_customizado') {
        if (!fundo_cor1) {
            return res.status(400).json({
                success: false,
                message: 'Escolha pelo menos a cor principal do fundo!'
            });
        }

        if (!HEX_REGEX.test(fundo_cor1)) {
            return res.status(400).json({
                success: false,
                message: 'Cor principal inválida! Use formato hexadecimal (#RRGGBB)'
            });
        }

        if (fundo_cor2 && !HEX_REGEX.test(fundo_cor2)) {
            return res.status(400).json({
                success: false,
                message: 'Cor secundária inválida! Use formato hexadecimal (#RRGGBB)'
            });
        }

        // Se cor2 não foi fornecida, usar a mesma cor1 (fundo sólido)
        if (!fundo_cor2) {
            fundo_cor2 = fundo_cor1;
        }
    }

    // Posição escolhida custa R$ 5,50; posição aleatória custa R$ 4,00.
    // O servidor define o preço pela chave do produto, nunca pelo valor enviado pelo navegador.
    if (packageType === 'prime_card' || packageType === 'prime_purple_position') {
        if (!['GK', 'VL', 'PV'].includes(position)) {
            return res.status(400).json({
                success: false,
                message: 'Posição inválida! Escolha GK, VL ou PV.'
            });
        }
    }
    if (packageType === 'prime_purple_random' && position != null && position !== '') {
        return res.status(400).json({
            success: false,
            message: 'Na opção aleatória a posição é sorteada pelo bot.'
        });
    }

    try {
        const orderId = crypto.randomUUID();
        const price_brl = selectedPackage.price;

        console.log(`🆕 Criando pedido: ${packageType} para ${customer_email}`);

        // Evita gerar cobranças PIX caso o banco novo ainda não tenha as tabelas,
        // colunas ou permissões para registrar o pedido E emitir o código oficial.
        // Métodos mockados de testes legados podem não expor este preflight.
        if (typeof db.preflightCheckout === 'function') {
            try {
                await db.preflightCheckout(packageType);
            } catch (error) {
                console.error('[PIX] Checkout indisponível: banco/schema não preparado:', error.message);
                return res.status(503).json({
                    success: false,
                    message: 'Loja temporariamente indisponível para pagamentos. Nenhum PIX foi gerado.'
                });
            }
        }

        // Gerar pagamento PIX (passando orderId como idempotencyKey)
        const pixPayment = await generatePixPayment(
            price_brl,
            `Football Dynasty - ${selectedPackage.name}`,
            orderId,
            customer_email
        );

        console.log(`✅ PIX gerado: ${pixPayment.payment_id}`);

        // Salvar pedido no banco
        const saved = await db.one(`
            INSERT INTO pix_orders (
                id, package_type, customer_name, customer_email,
                purple_coins_amount, price_brl, payment_id, pix_code,
                borda_cor1, borda_cor2, fundo_cor1, fundo_cor2, position,
                status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pending')
            RETURNING created_at
        `, [
            orderId,
            packageType,
            customer_name,
            customer_email,
            selectedPackage.purple_coins,
            price_brl,
            String(pixPayment.payment_id),
            pixPayment.pix_code,
            borda_cor1 || null,
            borda_cor2 || null,
            fundo_cor1 || null,
            fundo_cor2 || null,
            position || null
        ]);

        // expires_at = created_at + 5 minutos
        const expiresAt = new Date(new Date(saved.created_at).getTime() + 5 * 60 * 1000).toISOString();

        console.log(`💾 Pedido salvo no banco: ${orderId}`);

        // Não vaza o campo interno `enabled` para o front
        const { enabled, ...publicPackage } = selectedPackage;

        res.json({
            success: true,
            order: {
                id: orderId,
                package: {
                    ...publicPackage,
                    type: packageType
                },
                payment: {
                    id: pixPayment.payment_id,
                    qr_code: pixPayment.qr_code_base64,
                    pix_code: pixPayment.pix_code,
                    amount: price_brl,
                    expires_at: expiresAt
                }
            }
        });

    } catch (error) {
        console.error('❌ Erro ao criar pedido:', error);
        res.status(500).json({
            success: false,
            message: 'Erro interno do servidor: ' + error.message
        });
    }
});

// API - Conferir no Mercado Pago, inclusive se o webhook não chegou.
app.get('/api/check-payment/:payment_id', async (req, res) => {
    const paymentId = String(req.params.payment_id);
    try {
        let order = await db.one('SELECT * FROM pix_orders WHERE payment_id = $1', [paymentId]);
        if (!order) return res.status(404).json({ success: false, message: 'Pagamento não encontrado' });

        if (['pending', 'expired'].includes(order.status)) {
            await reconcilePaymentOrder(order);
            order = await db.one('SELECT * FROM pix_orders WHERE payment_id = $1', [paymentId]);
        }
        if (order.status === 'paid' && !order.email_sent_at) {
            try { await sendPaidOrderEmail(paymentId); }
            catch (err) { console.error('[EMAIL] Erro na conferência:', err.message); }
            order = await db.one('SELECT * FROM pix_orders WHERE payment_id = $1', [paymentId]);
        }
        res.json({
            success: true,
            payment: {
                id: order.payment_id,
                status: order.status,
                purple_coin_code: order.status === 'paid' ? order.purple_coin_code : null,
                email_status: order.status !== 'paid' ? null : order.email_sent_at ? 'sent' : 'pending',
                created_at: order.created_at,
                paid_at: order.paid_at,
                amount: Number(order.price_brl),
                purple_coins: order.purple_coins_amount
            }
        });
    } catch (error) {
        console.error('[PIX] Falha ao verificar pagamento:', error);
        res.status(500).json({ success: false, message: 'Erro ao verificar pagamento' });
    }
});

// ================== ENTREGA DO PEDIDO PAGO ==================
// Entrega o produto de um pedido cujo pagamento foi aprovado.
// Roda numa transação com o pedido travado (FOR UPDATE): se o Mercado Pago mandar o webhook
// duas vezes ao mesmo tempo, o segundo espera o primeiro terminar e vê o pedido já pago.
// Aceita pedido 'pending' ou 'expired': se o dinheiro entrou, o cliente tem que receber.
// Retorna { message, code } ou null se não há nada a entregar.
async function deliverPaidOrder(paymentId) {
    const delivery = await db.tx(async (client) => {
        const found = await client.query(
            `SELECT * FROM pix_orders WHERE payment_id = $1 AND status IN ('pending', 'expired') FOR UPDATE`,
            [String(paymentId)]
        );
        if (found.rows.length === 0) return null;

        const order = found.rows[0];
        const markPaid = (code) => client.query(
            `UPDATE pix_orders SET status = 'paid', purple_coin_code = $1, paid_at = NOW() WHERE payment_id = $2`,
            [code, String(paymentId)]
        );

        // ---------- JOJO PAY-PER-VIEW ----------
        if (order.order_kind === 'ppv' || order.package_type === 'ppv_access') {
            if (!order.jojo_member_id || !order.ppv_product_id) throw new Error('Pedido PPV sem conta JOJO ou produto vinculado.');
            const p = await client.query(`SELECT id, name, scope_type, scope_key, event_id, access_days, access_months, coverage_rules
                FROM public.ppv_products WHERE id = $1::uuid FOR SHARE`, [order.ppv_product_id]);
            if (!p.rows.length) throw new Error('Produto PPV não encontrado; pedido preservado para revisão.');
            const product = p.rows[0];
            await client.query(`INSERT INTO public.ppv_entitlements (
                    id, member_id, member_name, event_id, scope_type, scope_key, source,
                    source_order_id, product_id, coverage_rules, valid_from, valid_until, note
                ) VALUES ($1, $2, $3, $4, $5, $6, 'purchase', $7, $8, $9::jsonb, NOW(),
                    CASE WHEN $11::integer IS NOT NULL THEN NOW() + ($11 || ' months')::interval
                         WHEN $10::integer IS NOT NULL THEN NOW() + ($10 || ' days')::interval ELSE NULL END,
                    'Liberado após confirmação do Mercado Pago')
                ON CONFLICT (source_order_id) DO NOTHING`, [crypto.randomUUID(), order.jojo_member_id,
                ppvSafeText(order.customer_name, 120), product.event_id, product.scope_type,
                product.scope_key, order.id, product.id, JSON.stringify(normalizePpvCoverageRules(product.coverage_rules)),
                product.access_days, product.access_months]);
            await client.query(`UPDATE pix_orders SET status = 'paid', purple_coin_code = NULL,
                paid_at = COALESCE(paid_at, NOW()) WHERE payment_id = $1`, [String(paymentId)]);
            console.log(`✅ Acesso PPV liberado para membro ${order.jojo_member_id} · ${product.scope_key}`);
            const eventInfoResult = product.event_id ? await client.query(
                'SELECT title, company, event_date, event_starts_at FROM public.ppv_events WHERE event_id=$1',
                [product.event_id]
            ) : { rows: [] };
            const eventInfo = eventInfoResult.rows[0] || null;
            const eventTitle = ppvSafeText(eventInfo?.title || product.name || 'PPV', 180);
            const eventDate = eventInfo?.event_starts_at || eventInfo?.event_date;
            const dateLabel = eventDate ? new Date(eventDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '';
            const companyLabel = ppvSafeText(String(eventInfo?.company || '').toUpperCase(), 40);
            return { message: 'Acesso PPV liberado', code: null, inboxNotification: {
                member_id: String(order.jojo_member_id),
                title: 'Compra confirmada: ' + eventTitle,
                body: 'Pagamento confirmado! O acesso a "' + eventTitle + '" já está disponível na sua conta JOJO Library.' +
                    (companyLabel ? ' Empresa: ' + companyLabel + '.' : '') +
                    (dateLabel ? ' Data do evento: ' + dateLabel + '.' : '') +
                    ' Abra a JOJO Library para acessar o evento e assistir pelo JOJO WATCH.',
                kind: 'sale',
                action_url: 'https://jojomds11.github.io/wrestling-chronology-feed/',
                action_label: 'Abrir JOJO Library',
                external_ref: 'ppv-paid:' + String(order.id)
            } };
        }

        // ---------- PURPLE (ativado pelo bot) ----------
        if (order.package_type.startsWith('purple_')) {
            const durationDays = packages[order.package_type].duration_days;
            const haxballNick = order.customer_name; // Nome é o nick do Haxball
            const discordId = order.customer_email; // Email foi substituído por Discord ID

            let botResponse;
            try {
                botResponse = await axios.post(`${BOT_API_URL}/api/add_purple`, {
                    discord_id: discordId,
                    haxball_nick: haxballNick,
                    duration_days: durationDays
                });
            } catch (error) {
                console.error('❌ Erro ao ativar Purple:', error.message);
                const err = new Error('Pagamento aprovado mas erro ao ativar Purple. Contate suporte.');
                err.userFacing = true;
                throw err;
            }
            if (!botResponse.data.success) {
                console.error('❌ Bot recusou ativar Purple:', botResponse.data.message);
                const err = new Error('Pagamento aprovado mas erro ao ativar Purple. Contate suporte.');
                err.userFacing = true;
                throw err;
            }

            const code = `PURPLE-${durationDays}DIAS-ATIVADO`;
            await markPaid(code);
            console.log(`✅ Purple ativado para ${haxballNick} por ${durationDays} dias`);
            return { message: 'Purple ativado com sucesso!', code };
        }

        // ---------- SEASON PASS PREMIUM ----------
        // O código só existe após o Mercado Pago confirmar aprovação. O Mainbot
        // consome o voucher e concede o direito Premium em UMA transação.
        if (order.package_type === 'season_pass_orbs') {
            if (Math.round(Number(order.price_brl) * 100) !== 990) {
                throw new Error('Valor pago diferente do preço oficial do Passe. Pedido preservado para revisão.');
            }
            const code = 'FDSP-' + crypto.randomBytes(12).toString('hex').toUpperCase();
            await client.query(`INSERT INTO fd_season_pass_codes (code,season_key,price_cents,paid_payment_id)
              VALUES ($1,to_char(NOW() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'),990,$2)`,
              [code, String(paymentId)]);
            await markPaid(code);
            return { message: 'Voucher do Season Pass emitido', code };
        }

        // ---------- CARTAS PRIME / PURPLE PRIME ----------
        // Prime antiga permanece Prime em compras anteriores ao lançamento desta vitrine.
        // Os produtos novos usam o mesmo /codigocarta, com raridade salva no banco.
        if (['prime_card', 'prime_purple_random', 'prime_purple_position'].includes(order.package_type)) {
            const isPurplePrime = order.package_type !== 'prime_card';
            const code = 'PRIME-' + crypto.randomUUID().toUpperCase();
            const rarity = isPurplePrime ? 'Prime Purple' : 'Prime';
            const position = order.package_type === 'prime_purple_random' ? null : (order.position || null);
            if (order.package_type === 'prime_purple_position' && !['GK', 'VL', 'PV'].includes(position)) {
                throw new Error('Pedido Purple Prime sem posição válida; contate o suporte.');
            }
            await client.query(
                `INSERT INTO prime_card_codes (code, posicao, raridade) VALUES ($1, $2, $3)`,
                [code, position, rarity]
            );
            await markPaid(code);
            console.log(`✅ Código ${rarity} gerado: ${code} (${position || 'ALEATÓRIA'}) para ${order.customer_email}`);
            return { message: 'Pagamento processado', code };
        }

        // ---------- BORDA CUSTOMIZADA ----------
        if (order.package_type === 'borda_customizada') {
            const code = 'BORDA-' + generateCode(12);
            await client.query(
                `INSERT INTO borda_codes (code, cor1, cor2, valor, mercadopago_payment_id) VALUES ($1, $2, $3, $4, $5)`,
                [code, order.borda_cor1, order.borda_cor2, order.price_brl, String(paymentId)]
            );
            await markPaid(code);
            console.log(`✅ Código BORDA gerado: ${code} | Cores: ${order.borda_cor1} + ${order.borda_cor2} para ${order.customer_email}`);
            return { message: 'Borda customizada criada!', code };
        }

        // ---------- FUNDO CUSTOMIZADO (fora de venda, mas a entrega continua pronta) ----------
        if (order.package_type === 'fundo_customizado') {
            const code = 'FUNDO-' + generateCode(12);
            const cor2 = order.fundo_cor2 || order.fundo_cor1;
            // gradiente se tiver 2 cores diferentes, sólido se for uma só
            const fundoTipo = (order.fundo_cor1 !== cor2) ? 'gradient' : 'solid';
            await client.query(
                `INSERT INTO background_codes
                    (code, background_type, background_color1, background_color2, background_pattern, max_uses, description)
                 VALUES ($1, $2, $3, $4, 'linear', 1, $5)`,
                [code, fundoTipo, order.fundo_cor1, cor2, `Fundo customizado ${order.fundo_cor1} + ${cor2}`]
            );
            await markPaid(code);
            console.log(`✅ Código FUNDO gerado: ${code} | Cores: ${order.fundo_cor1} + ${cor2} para ${order.customer_email}`);
            return { message: 'Fundo customizado criado!', code };
        }

        // ---------- PURPLE COINS ----------
        let purpleCoinCode = null;
        for (let attempt = 0; attempt < 10 && !purpleCoinCode; attempt++) {
            const candidate = `PC${order.purple_coins_amount}_${generateCode(8)}`;
            // `amount`/`remaining_uses` são as colunas que o bot/admin novos leem; mantemos
            // `purple_coins_value` igual, como o painel admin faz.
            const inserted = await client.query(
                `INSERT INTO purple_coin_codes
                    (code, purple_coins_value, amount, max_uses, remaining_uses, created_by, description, expires_at)
                 VALUES ($1, $2, $2, 1, 1, 'JOJO_VENDAS', $3, NOW() + INTERVAL '30 days')
                 ON CONFLICT (code) DO NOTHING
                 RETURNING code`,
                [candidate, order.purple_coins_amount, `Compra PIX - ${order.customer_name} (${order.customer_email})`]
            );
            if (inserted.rows.length > 0) purpleCoinCode = inserted.rows[0].code;
        }
        if (!purpleCoinCode) {
            throw new Error('Não foi possível gerar código único');
        }
        await markPaid(purpleCoinCode);
        console.log(`✅ Código gerado: ${purpleCoinCode} para ${order.customer_email}`);
        return { message: 'Pagamento processado', code: purpleCoinCode };
    });
    if (delivery?.inboxNotification) {
        const notice = delivery.inboxNotification;
        delete delivery.inboxNotification;
        // A falha temporária da Oracle não desfaz um pagamento confirmado.
        await ppvSendInboxSystemMessage(notice);
    }
    return delivery;
}

// Webhook do Mercado Pago. O status vem SEMPRE da API oficial, não do payload recebido.
app.post('/webhook/payment', async (req, res) => {
    const paymentId = String(req.body?.payment_id || req.body?.data?.id || '');
    if (!paymentId) return res.status(400).json({ success: false, message: 'payment_id não encontrado' });
    try {
        const order = await db.one('SELECT * FROM pix_orders WHERE payment_id = $1', [paymentId]);
        if (!order) return res.json({ success: true, message: 'Evento sem pedido local' });
        await reconcilePaymentOrder(order);
        const updated = await db.one('SELECT status FROM pix_orders WHERE payment_id = $1', [paymentId]);
        if (updated.status !== 'paid') return res.json({ success: true, message: 'Pagamento ainda não aprovado' });
        const email = await sendPaidOrderEmail(paymentId);
        // O código nunca é devolvido ao emissor do webhook.
        return res.json({ success: true, message: 'Pedido entregue', email: email.sent ? 'accepted' : 'pending' });
    } catch (error) {
        console.error('[WEBHOOK] Erro:', error);
        return res.status(500).json({ success: false, message: 'Erro ao processar evento' });
    }
});

// API - Simular pagamento (APENAS PARA TESTES LOCAIS)
// Em produção fica desligado: senão qualquer pessoa conseguiria "aprovar" um pedido sem pagar.
app.post('/api/simulate-payment', async (req, res) => {
    if (IS_PRODUCTION) {
        return res.status(404).json({ success: false, message: 'Endpoint não encontrado' });
    }

    const { payment_id } = req.body;

    console.log(`🧪 Simulando pagamento: ${payment_id}`);

    if (!payment_id) {
        return res.status(400).json({
            success: false,
            message: 'payment_id é obrigatório'
        });
    }

    try {
        const result = await deliverPaidOrder(payment_id);
        // Simulação local: não enviar e-mail real para o comprador.
        res.json({
            success: true,
            message: result ? 'Pagamento simulado com sucesso!' : 'Pedido não encontrado ou já processado',
            code: result ? result.code : null
        });
    } catch (error) {
        console.error('❌ Erro ao simular:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// ================== ADMIN ==================
// Rota admin
app.get('/admin', (req, res) => {
    res.sendFile(__dirname + '/public/admin.html');
});

// Endpoint de login admin
app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
        return res.status(500).json({ success: false, message: 'Senha admin não configurada.' });
    }
    if (password === adminPassword) {
        const token = crypto.createHash('sha256').update(password + Date.now().toString()).digest('hex');
        global.adminTokens = global.adminTokens || new Set();
        global.adminTokens.add(token);
        return res.json({ success: true, token });
    }
    return res.json({ success: false });
});

// Middleware para proteger rotas admin
function requireAdminAuth(req, res, next) {
    const auth = req.headers['authorization'];
    if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Não autorizado' });
    const token = auth.replace('Bearer ', '');
    if (!global.adminTokens || !global.adminTokens.has(token)) {
        return res.status(401).json({ success: false, message: 'Token inválido' });
    }
    next();
}


// ================== ADMIN PAY-PER-VIEW ==================
app.get('/api/admin/ppv/events', requireAdminAuth, async (_req, res) => {
    try {
        const events = await db.rows(`SELECT e.*, COUNT(DISTINCT p.id)::int AS product_count
            FROM public.ppv_events e LEFT JOIN public.ppv_products p ON p.event_id = e.event_id
            GROUP BY e.event_id ORDER BY e.event_date DESC NULLS LAST LIMIT 1000`);
        const products = await db.rows(`SELECT p.*, e.title AS event_title, e.event_date
            FROM public.ppv_products p LEFT JOIN public.ppv_events e ON e.event_id = p.event_id
            ORDER BY p.created_at DESC LIMIT 500`);
        const grants = await db.rows(`SELECT a.id, a.member_id, a.member_name, a.event_id, a.scope_type,
                a.scope_key, a.source, a.status, a.valid_from, a.valid_until, a.note,
                CASE WHEN e.watch_ended_at IS NOT NULL OR e.archived_at IS NOT NULL
                          OR (e.access_close_at IS NOT NULL AND e.access_close_at<=NOW())
                     THEN TRUE ELSE FALSE END AS event_ended,
                e.title AS event_title FROM public.ppv_entitlements a
            LEFT JOIN public.ppv_events e ON e.event_id = a.event_id
            ORDER BY a.created_at DESC LIMIT 500`);
        res.json({ success: true, events, products, grants });
    } catch (err) { console.error('[ADMIN PPV] list:', err.message); res.status(503).json({ success: false, message: 'Aplique primeiro a migração SQL PPV.' }); }
});

app.post('/api/admin/ppv/sync', requireAdminAuth, async (_req, res) => {
    try {
        const result = await ppvSyncCatalogFromOfficial();
        return res.json({ success: true, ...result, note: 'Importação em rascunho: nenhum evento foi ativado para venda automaticamente.' });
    } catch (err) {
        console.error('[ADMIN PPV] sync:', err.response?.data || err.message);
        return res.status(502).json({ success: false, message: 'Não foi possível sincronizar o catálogo público da JOJO Library.' });
    }
});

// Sincronização automática periódica via GitHub Actions, protegida pelo CRON_SECRET já usado na loja.
app.post('/api/cron/ppv-catalog-sync', async (req, res) => {
    const expected = String(process.env.CRON_SECRET || '');
    const supplied = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!expected || !supplied || supplied.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
        return res.status(401).json({ success: false, message: 'Não autorizado.' });
    }
    try {
        const result = await ppvSyncCatalogFromOfficial();
        return res.json({ success: true, ...result, note: 'Eventos sincronizados como rascunho; ofertas existentes preservadas.' });
    } catch (err) {
        console.error('[PPV CRON] sync:', err.response?.data || err.message);
        return res.status(502).json({ success: false, message: 'Falha na sincronização automática do catálogo.' });
    }
});

app.post('/api/admin/ppv/events', requireAdminAuth, async (req, res) => {
    const company = ppvSafeText(req.body?.company, 60).toLowerCase();
    const title = ppvSafeText(req.body?.title, 255);
    const showName = ppvSafeText(req.body?.show_name || '', 160);
    const date = String(req.body?.event_date || '').slice(0, 10);
    const poster = String(req.body?.poster_url || '');
    if (!company || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || (poster && !/^https:\/\//i.test(poster))) {
        return res.status(400).json({ success: false, message: 'Informe empresa, título, data válida e uma capa HTTPS.' });
    }
    const eventId = `manual:${crypto.randomUUID()}`;
    try {
        const row = await db.one(`INSERT INTO public.ppv_events
            (event_id, company, show_name, title, event_date, poster_url, official_url, imported_from)
            VALUES ($1,$2,$3,$4,$5::date,$6,$7,'manual') RETURNING *`,
            [eventId, company, showName, title, date, poster || null,
                String(req.body?.official_url || '').startsWith('https://') ? String(req.body.official_url).slice(0,2000) : null]);
        res.json({ success: true, event: row });
    } catch (err) { console.error('[ADMIN PPV] create event:', err.message); res.status(500).json({ success: false, message: 'Não foi possível cadastrar o evento.' }); }
});

app.post('/api/admin/ppv/products', requireAdminAuth, async (req, res) => {
    const name = ppvSafeText(req.body?.name, 255);
    const description = ppvSafeText(req.body?.description, 2000);
    const billing = req.body?.billing_type === 'subscription' ? 'subscription' : 'single';
    const scope = ['event','show','team','company','custom'].includes(req.body?.scope_type) ? req.body.scope_type : '';
    const eventId = scope === 'event' ? ppvSafeText(req.body?.event_id, 220) : null;
    const scopeKey = scope === 'event' ? eventId : ppvSafeText(req.body?.scope_key, 255);
    const priceRaw = req.body?.price_brl;
    const hasPrice = priceRaw != null && String(priceRaw).trim() !== '';
    const normalizedPrice = String(priceRaw ?? '').replace(/\s/g, '').replace(',', '.');
    const priceValue = Number(normalizedPrice);
    const cents = Math.round(priceValue * 100);
    const daysRaw = req.body?.access_days;
    const days = daysRaw === '' || daysRaw == null ? null : Number.parseInt(daysRaw, 10);
    const monthsRaw = req.body?.access_months;
    const months = monthsRaw === '' || monthsRaw == null ? null : Number.parseInt(monthsRaw, 10);
    if (!name || !scope || !scopeKey || !hasPrice || !Number.isFinite(priceValue) ||
        !Number.isInteger(cents) || Math.abs(priceValue * 100 - cents) > 0.000001 || cents < 0 || cents > 1000000 ||
        (days != null && (!Number.isInteger(days) || days < 1 || days > 3650)) ||
        (months != null && (!Number.isInteger(months) || months < 1 || months > 120)) ||
        (scope === 'event' && !eventId) || (scope === 'custom' && billing !== 'subscription') ||
        (billing === 'single' && scope !== 'event') ||
        (billing === 'subscription' && (scope === 'event' || (days == null && months == null)))) {
        return res.status(400).json({ success: false, message: 'Dados inválidos. O preço deve ser igual ou maior que R$ 0,00; validade opcional de 1 a 3650 dias ou duração de 1 a 120 meses.' });
    }
    try {
        if (eventId && !(await db.one('SELECT event_id FROM public.ppv_events WHERE event_id=$1', [eventId]))) {
            return res.status(404).json({ success: false, message: 'Evento não encontrado.' });
        }
        const id = crypto.randomUUID();
        const code = ppvSafeText(req.body?.product_code || `PPV-${id.slice(0,8)}`, 100).toUpperCase().replace(/[^A-Z0-9_-]/g,'-');
        const row = await db.one(`INSERT INTO public.ppv_products
            (id, product_code, name, description, billing_type, scope_type, scope_key, event_id,
             price_cents, access_days, access_months, coverage_rules, active)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'[]'::jsonb,TRUE) RETURNING *`,
            [id, code, name, description, billing, scope, scopeKey, eventId, cents, days, months]);
        if (eventId) await db.rows('UPDATE public.ppv_events SET sale_enabled=TRUE, updated_at=NOW() WHERE event_id=$1', [eventId]);
        res.json({ success: true, product: row });
    } catch (err) {
        console.error('[ADMIN PPV] create product:', err.message);
        res.status(500).json({ success: false, message: 'Não foi possível criar o produto (verifique se o código já existe).' });
    }
});

app.put('/api/admin/ppv/products/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '');
    const name = ppvSafeText(req.body?.name, 255);
    const description = ppvSafeText(req.body?.description || '', 2000);
    const priceRaw = req.body?.price_brl;
    const hasPrice = priceRaw != null && String(priceRaw).trim() !== '';
    const normalizedPrice = String(priceRaw ?? '').replace(/\s/g, '').replace(',', '.');
    const priceValue = Number(normalizedPrice);
    const cents = Math.round(priceValue * 100);
    const daysRaw = req.body?.access_days;
    const days = daysRaw === '' || daysRaw == null ? null : Number(req.body?.access_days);
    const monthsRaw = req.body?.access_months;
    const months = monthsRaw === '' || monthsRaw == null ? null : Number.parseInt(monthsRaw, 10);
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
        return res.status(400).json({ success: false, message: 'Produto inválido.' });
    }
    if (!name || !hasPrice || !Number.isFinite(priceValue) || !Number.isInteger(cents) ||
        Math.abs(priceValue * 100 - cents) > 0.000001 || cents < 0 || cents > 1000000 ||
        (days != null && (!Number.isInteger(days) || days < 1 || days > 3650)) ||
        (months != null && (!Number.isInteger(months) || months < 1 || months > 120))) {
        return res.status(400).json({ success: false, message: 'Informe nome, preço entre R$ 0,00 e R$ 10.000,00 e validade entre 1 e 3650 dias ou duração de 1 a 120 meses.' });
    }
    try {
        const current = await db.one('SELECT id, billing_type FROM public.ppv_products WHERE id=$1::uuid', [id]);
        if (!current) return res.status(404).json({ success: false, message: 'Oferta não encontrada.' });
        if (current.billing_type === 'subscription' && days == null && months == null) {
            return res.status(400).json({ success: false, message: 'Assinaturas precisam manter uma validade em dias ou meses.' });
        }
        const product = await db.one(`UPDATE public.ppv_products
            SET name=$2, description=$3, price_cents=$4, access_days=$5, access_months=$6, updated_at=NOW()
            WHERE id=$1::uuid
            RETURNING id, name, description, billing_type, scope_type, scope_key, event_id,
                price_cents, access_days, access_months, active`,
            [id, name, description, cents, days, months]);
        return res.json({ success: true, product });
    } catch (err) {
        console.error('[ADMIN PPV] edit product:', err.message);
        return res.status(500).json({ success: false, message: 'Não foi possível atualizar a oferta.' });
    }
});

app.post('/api/admin/ppv/products/:id/toggle', requireAdminAuth, async (req, res) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(req.params.id))) return res.status(400).json({ success:false, message:'Produto inválido.' });
    try {
        const row = await db.one(`UPDATE public.ppv_products SET active = NOT active, updated_at=NOW()
            WHERE id=$1::uuid RETURNING id, active, event_id`, [req.params.id]);
        if (!row) return res.status(404).json({ success:false, message:'Produto não encontrado.' });
        if (row.event_id) await db.rows(`UPDATE public.ppv_events SET sale_enabled = EXISTS(
            SELECT 1 FROM public.ppv_products WHERE event_id=$1 AND active=TRUE), updated_at=NOW() WHERE event_id=$1`, [row.event_id]);
        res.json({ success:true, product:row });
    } catch (err) { res.status(500).json({ success:false, message:'Não foi possível alterar o produto.' }); }
});

app.post('/api/admin/ppv/grants', requireAdminAuth, async (req, res) => {
    const memberId = ppvSafeText(req.body?.member_id, 128);
    const memberName = ppvSafeText(req.body?.member_name, 120);
    const eventId = ppvSafeText(req.body?.event_id, 220);
    const note = ppvSafeText(req.body?.note, 1000);
    const validUntil = req.body?.valid_until ? new Date(req.body.valid_until) : null;
    if (!memberId || !eventId || (req.body?.valid_until && (!validUntil || Number.isNaN(validUntil.getTime()) || validUntil <= new Date()))) {
        return res.status(400).json({ success:false, message:'Informe o ID da conta JOJO, o evento e uma validade futura (ou deixe sem validade).' });
    }
    try {
        const event = await db.one('SELECT event_id FROM public.ppv_events WHERE event_id=$1', [eventId]);
        if (!event) return res.status(404).json({ success:false, message:'Evento não encontrado.' });
        const row = await db.one(`INSERT INTO public.ppv_entitlements
            (id, member_id, member_name, event_id, scope_type, scope_key, source, valid_until, created_by, note)
            VALUES ($1,$2,$3,$4,'event',$4,'manual',$5,'VENDAS_ADMIN',$6) RETURNING *`,
            [crypto.randomUUID(), memberId, memberName, eventId, validUntil, note || 'Acesso concedido manualmente pelo administrador']);
        res.json({ success:true, grant:row });
    } catch (err) { console.error('[ADMIN PPV] grant:', err.message); res.status(500).json({ success:false, message:'Não foi possível conceder o acesso.' }); }
});

app.post('/api/admin/ppv/grants/:id/revoke', requireAdminAuth, async (req, res) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(req.params.id))) return res.status(400).json({ success:false, message:'Acesso inválido.' });
    try {
        const row = await db.one(`UPDATE public.ppv_entitlements SET status='revoked', revoked_at=NOW()
            WHERE id=$1::uuid AND status='active' RETURNING id`, [req.params.id]);
        if (!row) return res.status(404).json({ success:false, message:'Acesso não encontrado ou já revogado.' });
        res.json({ success:true });
    } catch (err) { res.status(500).json({ success:false, message:'Não foi possível revogar o acesso.' }); }
});

// Arquivamento apenas visual: não altera pagamento, entrega ou histórico.
app.post('/api/admin/orders/archive', requireAdminAuth, async (req, res) => {
    try {
        const { order_id, archive, all_expired } = req.body || {};
        if (all_expired === true) {
            const rows = await db.rows(`UPDATE pix_orders SET archived_at = NOW()
                WHERE status IN ('expired', 'failed') AND archived_at IS NULL
                RETURNING id`);
            return res.json({ success: true, updated: rows.length });
        }
        if (typeof order_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(order_id) || typeof archive !== 'boolean') {
            return res.status(400).json({ success: false, message: 'Pedido ou ação inválida.' });
        }
        const rows = await db.rows(`UPDATE pix_orders SET archived_at = CASE WHEN $2::boolean THEN NOW() ELSE NULL END
            WHERE id = $1::uuid AND status IN ('expired', 'failed') RETURNING id`, [order_id, archive]);
        if (!rows.length) return res.status(409).json({ success: false, message: 'Somente pedidos não pagos e encerrados podem ser arquivados.' });
        return res.json({ success: true, updated: 1 });
    } catch (err) {
        console.error('[ADMIN] Arquivamento:', err);
        return res.status(500).json({ success: false, message: 'Erro ao arquivar pedido.' });
    }
});

// Endpoint de stats admin protegido
app.get('/api/admin/stats', requireAdminAuth, async (req, res) => {
    try {
        // Se o banco não está configurado, devolve stats vazias para o admin (melhor UX local)
        if (!process.env.DATABASE_URL) {
            console.warn('[ADMIN] DATABASE_URL não configurada, retornando stats vazias');
            return res.json({
                success: true,
                stats: { total_orders: 0, paid_orders: 0, total_revenue: 0, total_coins_sold: 0 },
                recent_orders: [],
                db_configured: false
            });
        }

        // Corrige pedidos antigos pendentes mesmo se o agendamento do GitHub atrasar.
        const stale = await db.rows(`SELECT id, payment_id, created_at, status FROM pix_orders
            WHERE status = 'pending' AND created_at < NOW() - INTERVAL '5 minutes'
            ORDER BY created_at DESC LIMIT 20`);
        for (const order of stale) {
            try { await reconcilePaymentOrder(order); }
            catch (err) { console.error(`[ADMIN] Falha ao atualizar pedido ${order.id}:`, err.message); }
        }

        const stats = await db.one(`
            SELECT
                COUNT(*) AS total_orders,
                COUNT(*) FILTER (WHERE status = 'paid') AS paid_orders,
                COALESCE(SUM(price_brl) FILTER (WHERE status = 'paid'), 0) AS total_revenue,
                COALESCE(SUM(purple_coins_amount) FILTER (WHERE status = 'paid'), 0) AS total_coins_sold
            FROM pix_orders
        `);

        const recent = await db.rows(`
            SELECT * FROM pix_orders
            ORDER BY created_at DESC
            LIMIT 500
        `);

        // O driver do Postgres devolve COUNT/SUM/NUMERIC como texto; o painel espera número.
        res.json({
            success: true,
            stats: {
                total_orders: Number(stats.total_orders),
                paid_orders: Number(stats.paid_orders),
                total_revenue: Number(stats.total_revenue),
                total_coins_sold: Number(stats.total_coins_sold)
            },
            recent_orders: recent.map((o) => ({ ...o, price_brl: Number(o.price_brl) }))
        });

    } catch (error) {
        console.error('❌ Erro ao buscar stats:', error);
        res.status(500).json({ success: false, message: 'Erro interno' });
    }
});

// API - Informações do sistema
app.get('/api/system/info', (req, res) => {
    res.json({
        success: true,
        system: {
            environment: process.env.NODE_ENV || 'development',
            version: '2.0.0',
            timestamp: new Date().toISOString(),
            packages: Object.keys(packages).map(key => ({ type: key, ...packages[key] }))
        }
    });
});

// Debug - informa se o token do MP está presente (não retorna segredos)
app.get('/api/debug/env', (req, res) => {
    const env = process.env.NODE_ENV || 'development';
    const hasMpToken = !!process.env.MP_ACCESS_TOKEN;
    const mpTokenLooksProduction = hasMpToken && !/test|sandbox|sandbox_token/i.test(process.env.MP_ACCESS_TOKEN);

    res.json({
        success: true,
        environment: env,
        has_mp_token: hasMpToken,
        mp_token_looks_production: mpTokenLooksProduction,
        has_database_url: !!process.env.DATABASE_URL,
        pix_provider: 'mercadopago',
        note: 'This endpoint never returns secret values.'
    });
});

// Health check para Vercel
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'JojoVendas Purple Coins' });
});

// Error handler
app.use((error, req, res, next) => {
    console.error('❌ Erro não tratado:', error);
    res.status(500).json({ success: false, message: 'Erro interno do servidor' });
});


// JOJO WATCH HTML agora é servido pelo Worker do JOJO Library.

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Endpoint não encontrado' });
});

// Iniciar servidor localmente (no Vercel nós apenas exportamos o app)
if (!process.env.VERCEL) {
    const server = app.listen(PORT, () => {
        console.log(`\n🎮 JojoVendas Purple Coins Server\n🌐 Servidor rodando em: http://localhost:${PORT}\n📊 Admin panel: http://localhost:${PORT}/admin\n💰 Loja: http://localhost:${PORT}\n🔗 Webhook: http://localhost:${PORT}/webhook/payment\n🔧 Ambiente: ${process.env.NODE_ENV || 'development'}\n✅ Sistema pronto para uso!\n        `);
    });

    process.on('SIGINT', async () => {
        console.log('🔄 Encerrando servidor...');
        server.close(async () => {
            await db.close();
            console.log('✅ Servidor encerrado com sucesso');
            process.exit(0);
        });
    });
}

// Exporta o app para o ambiente serverless (Vercel) e para testes
module.exports = app;

// JOJO WATCH MULTI PLAYER + CHAT ORIGIN/GIF + DEVICE BINDING 2026-12-04 INSTALLED
// JOJO WATCH INDEPENDENT SESSION V2 2026-12-05

// JOJO WATCH PC CHAT + EVENT SESSION CLEANUP 2026-12-05

// JOJO WATCH TV SESSION LIFECYCLE 2026-12-05
