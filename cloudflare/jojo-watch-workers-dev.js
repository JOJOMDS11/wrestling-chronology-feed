/**
 * JOJO WATCH — Cloudflare Workers.dev free-base route.
 * URL format: /e/<16-char-hex-host-token>/<20-64-char-path-token>
 * Serves only the static player shell; never proxies video or API traffic.
 */
const SHELL_URL = 'https://jojomds11.github.io/wrestling-chronology-feed/jojo-watch.html?v=20261205dailymotiontv1';
function notFound() {
  return new Response('JOJO WATCH: endereço inválido.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  });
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
