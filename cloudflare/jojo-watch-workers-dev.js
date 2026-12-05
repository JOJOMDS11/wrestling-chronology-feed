/**
 * JOJO WATCH — Cloudflare Workers.dev free-base route.
 * URL format: /e/<16-char-hex-host-token>/<20-64-char-path-token>
 * Serves only the static player shell; never proxies video or API traffic.
 */
const SHELL_URL = 'https://jojomds11.github.io/wrestling-chronology-feed/jojo-watch.html?v=20261204dailymotiontv1';
function notFound() {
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

export default {
  async fetch(request) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { 'Allow': 'GET, HEAD', 'Cache-Control': 'no-store' }
      });
    }
    const url = new URL(request.url);
    const configResponse = await servePublicConfig(request, url);
    if (configResponse) return configResponse;
    const match = url.pathname.match(/^\/e\/([a-f0-9]{16})\/([A-Za-z0-9_-]{20,64})\/?$/);
    if (!match) return notFound();
    let shell;
    try {
      shell = await fetch(SHELL_URL, {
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
