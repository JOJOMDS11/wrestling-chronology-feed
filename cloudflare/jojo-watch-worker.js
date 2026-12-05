/**
 * JOJO WATCH edge shell.
 * workers.dev: /e/<16-char-host-token>/<20-64-char-path-token>
 * Custom wildcard domain (optional): <host-token>.<base-domain>/<path-token>
 * The Worker serves only the static shell; it never proxies API or video bytes.
 */
const DEFAULT_SHELL_URL = 'https://jojomds11.github.io/wrestling-chronology-feed/jojo-watch.html?v=20261204dailymotiontv1';
const TOKEN_HOST = /^[a-f0-9]{16}$/;
const TOKEN_PATH = /^[A-Za-z0-9_-]{20,64}$/;

function invalid() {
  return new Response('JOJO WATCH: endereço inválido.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

const CONFIG_FILES = new Set(["archive_sources.json","broken_sources.json","event_edits.json","historical_collector.json","historical_source_candidates.json","live_channels.json","monitor_api.json","monitored_sources.json","ppv_reference.json","ppv_wikipedia_reference.json","schedule_exceptions.json","sites_confiaveis.json","stardom_confirmed.json","submitted_candidates.json","thumbnail_cache.json","verified_events.json"]);

async function servePublicConfig(request, url) {
  const match = url.pathname.match(/^\\/config\\/([a-z0-9_-]+\\.json)$/i);
  if (!match || !CONFIG_FILES.has(match[1])) return null;
  const file = match[1];
  const upstreamUrl = 'https://jojomds11.github.io/wrestling-chronology-feed/config/' + file;
  let upstream;
  try {
    upstream = await fetch(upstreamUrl, {
      headers: { 'Accept': 'application/json' },
      cf: { cacheEverything: true, cacheTtl: 60 }
    });
  } catch (_) {
    return new Response(JSON.stringify({ error: 'config_upstream_unavailable', file }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
  if (!upstream.ok) {
    return new Response(JSON.stringify({ error: 'config_upstream_http_error', file, upstreamStatus: upstream.status }), {
      status: upstream.status === 404 ? 404 : 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
  const body = await upstream.text();
  try { JSON.parse(body); } catch (_) {
    return new Response(JSON.stringify({ error: 'config_upstream_invalid_json', file }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
  const headers = new Headers(upstream.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'public, max-age=60');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
}

function isValidEventAddress(url, env) {
  const customDomain = String(env.JOJO_WATCH_DOMAIN || '').trim().toLowerCase()
    .replace(/^https?:\/\//, '').replace(/\/$/, '');
  if (customDomain && /^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(customDomain)) {
    const suffix = `.${customDomain}`;
    const hostname = url.hostname.toLowerCase();
    const path = url.pathname.split('/').filter(Boolean);
    if (hostname.endsWith(suffix) && path.length === 1) {
      const hostToken = hostname.slice(0, -suffix.length);
      return TOKEN_HOST.test(hostToken) && TOKEN_PATH.test(path[0]);
    }
  }
  const parts = url.pathname.split('/').filter(Boolean);
  return parts.length === 3 && parts[0] === 'e' && TOKEN_HOST.test(parts[1]) && TOKEN_PATH.test(parts[2]);
}

export default {
  async fetch(request, env = {}) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { 'Allow': 'GET, HEAD', 'Cache-Control': 'no-store' }
      });
    }
    const url = new URL(request.url);
    const configResponse = await servePublicConfig(request, url);
    if (configResponse) return configResponse;
    if (!isValidEventAddress(url, env)) return invalid();

    const shellUrl = String(env.JOJO_WATCH_SHELL_URL || DEFAULT_SHELL_URL);
    let shell;
    try {
      shell = await fetch(shellUrl, {
        headers: { 'Accept': 'text/html' },
        cf: { cacheEverything: false, cacheTtl: 0 }
      });
    } catch (_) {
      return new Response('JOJO WATCH indisponível no momento.', {
        status: 502,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }
    if (!shell.ok) {
      return new Response('Não foi possível carregar a página estática do JOJO WATCH.', {
        status: 502,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }
    const headers = new Headers(shell.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(request.method === 'HEAD' ? null : shell.body, { status: 200, headers });
  }
};
