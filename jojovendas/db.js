'use strict';
// PostgreSQL compartilhado com o Mainbot: Supabase legado ou AWS RDS.
// A URL deve estar nas variáveis privadas do ambiente, nunca no código.
const { Pool } = require('pg');

let pool;

function buildConfig(env = process.env) {
    if (!env.DATABASE_URL) {
        throw new Error('DATABASE_URL não configurada para a JojoVendas.');
    }
    let url;
    try {
        url = new URL(env.DATABASE_URL);
    } catch (_) {
        throw new Error('DATABASE_URL inválida (use postgresql://...).');
    }
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname || url.pathname === '/') {
        throw new Error('DATABASE_URL deve conter protocolo PostgreSQL, host e nome do banco.');
    }
    const expectedHost = String(env.DB_EXPECTED_HOST || '').trim().toLowerCase();
    if (expectedHost && url.hostname.toLowerCase() !== expectedHost) {
        throw new Error('Host do DATABASE_URL difere do DB_EXPECTED_HOST; conexão bloqueada para evitar escrever no banco errado.');
    }

    // pg-connection-string pode sobrescrever o SSL configurado por código caso
    // sslmode/sslrootcert apareçam na URL. Controlamos TLS apenas aqui.
    for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey']) url.searchParams.delete(key);
    const hostname = url.hostname.toLowerCase();
    const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname);
    const isRds = hostname.endsWith('.rds.amazonaws.com') || hostname.endsWith('.rds.amazonaws.com.cn');
    const mode = String(env.DB_SSL_MODE || (local ? 'disable' : isRds ? 'verify-full' : 'require')).toLowerCase();
    if (!['disable', 'require', 'verify-full'].includes(mode)) {
        throw new Error('DB_SSL_MODE deve ser verify-full, require ou disable.');
    }
    if (mode === 'disable' && !local) {
        throw new Error('TLS desativado para banco remoto: conexão bloqueada.');
    }
    let ssl = false;
    if (mode !== 'disable') {
        const pem = env.DB_SSL_CA_BASE64
            ? Buffer.from(String(env.DB_SSL_CA_BASE64).replace(/\s/g, ''), 'base64').toString('utf8')
            : String(env.DB_SSL_CA_PEM || '').replace(/\\n/g, '\n');
        if (mode === 'verify-full') {
            if (!pem.includes('-----BEGIN CERTIFICATE-----')) {
                throw new Error('DB_SSL_MODE=verify-full exige DB_SSL_CA_BASE64 ou DB_SSL_CA_PEM com a CA oficial do RDS.');
            }
            ssl = { rejectUnauthorized: true, ca: pem, servername: hostname };
        } else {
            // Compatibilidade com o Supabase antigo (TLS criptografado, CA não verificada).
            // Para o RDS recomenda-se verify-full.
            ssl = { rejectUnauthorized: false };
        }
    }
    return { connectionString: url.toString(), ssl };
}

function getPool() {
    if (!pool) {
        const wanted = Number.parseInt(process.env.DB_POOL_MAX || '1', 10);
        pool = new Pool({
            ...buildConfig(),
            max: Number.isFinite(wanted) ? Math.max(1, Math.min(wanted, 4)) : 1,
            idleTimeoutMillis: 10000,
            connectionTimeoutMillis: 10000,
            keepAlive: true,
            application_name: 'jojovendas'
        });
        pool.on('error', (err) => console.error('[DB] Erro em conexão inativa:', err.message));
    }
    return pool;
}

async function rows(sql, params = []) {
    return (await getPool().query(sql, params)).rows;
}
async function one(sql, params = []) {
    return (await rows(sql, params))[0] || null;
}

// Antes de solicitar um PIX, verificar conexão e colunas de que a entrega
// realmente precisará. Uma tabela ausente não pode criar cobrança órfã.
const deliveryCheckQueries = {
    season_pass_orbs: 'SELECT code, season_key, price_cents, paid_payment_id FROM public.fd_season_pass_codes LIMIT 0',
    prime_card: 'SELECT code, posicao, raridade FROM public.prime_card_codes LIMIT 0',
    prime_purple_random: 'SELECT code, posicao, raridade FROM public.prime_card_codes LIMIT 0',
    prime_purple_position: 'SELECT code, posicao, raridade FROM public.prime_card_codes LIMIT 0',
    borda_customizada: 'SELECT code, cor1, cor2, valor, mercadopago_payment_id FROM public.borda_codes LIMIT 0',
    fundo_customizado: 'SELECT code, background_type, background_color1, background_color2, background_pattern, max_uses, description FROM public.background_codes LIMIT 0'
};
const orderCheck = `SELECT id, package_type, customer_name, customer_email,
    purple_coins_amount, price_brl, payment_id, pix_code, purple_coin_code,
    borda_cor1, borda_cor2, fundo_cor1, fundo_cor2, position, status,
    created_at, paid_at, email_sent_at, email_provider_id, email_last_error, archived_at
    FROM public.pix_orders LIMIT 0`;
const coinsCheck = `SELECT code, purple_coins_value, amount, max_uses,
    remaining_uses, created_by, description, expires_at
    FROM public.purple_coin_codes LIMIT 0`;

async function preflightCheckout(packageType) {
    const client = await getPool().connect();
    try {
        await client.query(orderCheck);
        await client.query(deliveryCheckQueries[packageType] || coinsCheck);
        const target = packageType === 'season_pass_orbs' ? 'public.fd_season_pass_codes'
            : packageType.startsWith('prime_') ? 'public.prime_card_codes'
            : packageType === 'borda_customizada' ? 'public.borda_codes'
            : packageType === 'fundo_customizado' ? 'public.background_codes'
            : 'public.purple_coin_codes';
        const permissions = await client.query(`SELECT
            has_table_privilege('public.pix_orders', 'INSERT') AS orders_insert,
            has_table_privilege('public.pix_orders', 'UPDATE') AS orders_update,
            has_table_privilege($1::text, 'INSERT') AS codes_insert,
            row_security_active('public.pix_orders'::regclass) AS orders_rls,
            row_security_active($1::regclass) AS codes_rls`, [target]);
        if (!permissions.rows[0].orders_insert || !permissions.rows[0].orders_update ||
            !permissions.rows[0].codes_insert || permissions.rows[0].orders_rls || permissions.rows[0].codes_rls) {
            throw new Error('Banco sem permissões de escrita ou com RLS ativo para a conta da loja.');
        }
    } finally {
        client.release();
    }
}

// Nunca reutilizar client de uma transação em outra requisição.
async function tx(fn) {
    const client = await getPool().connect();
    try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}
async function close() {
    if (pool) {
        await pool.end();
        pool = null;
    }
}

module.exports = { buildConfig, getPool, rows, one, tx, close, preflightCheckout };
