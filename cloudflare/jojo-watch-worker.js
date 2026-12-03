/**
 * JOJO WATCH static-shell Worker.
 * This Worker serves one cacheable HTML shell for random event host/path pairs.
 * It NEVER proxies video, HLS segments, MP4 files, DASH segments or Oracle API calls.
 */
const DEFAULT_SHELL_URL = 'https://jojomds11.github.io/wrestling-chronology-feed/jojo-watch.html';

function notFound() {
  return new Response('JOJO WATCH: endereço inválido.', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export default {
  async fetch(request, env) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' }
      });
    }

    const url = new URL(request.url);
    const baseDomain = String(env.JOJO_WATCH_DOMAIN || '').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!baseDomain || !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(baseDomain)) return notFound();

    const suffix = `.${baseDomain}`;
    const hostname = url.hostname.toLowerCase();
    if (!hostname.endsWith(suffix)) return notFound();
    const hostToken = hostname.slice(0, -suffix.length);
    const pathParts = url.pathname.split('/').filter(Boolean);
    if (!/^[a-f0-9]{16}$/.test(hostToken) || pathParts.length !== 1 ||
        !/^[A-Za-z0-9_-]{20,64}$/.test(pathParts[0])) return notFound();

    const shellUrl = String(env.JOJO_WATCH_SHELL_URL || DEFAULT_SHELL_URL);
    let shell;
    try {
      // GitHub Pages/CDN is the origin for this tiny static shell. The Worker
      // never fetches the video URL or proxies any stream bytes.
      shell = await fetch(shellUrl, {
        headers: { Accept: 'text/html' },
        cf: { cacheEverything: true, cacheTtl: 3600 }
      });
    } catch (_) {
      return new Response('JOJO WATCH indisponível no momento.', {
        status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }
    if (!shell.ok) {
      return new Response('Não foi possível carregar a página estática do JOJO WATCH.', {
        status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }
    const headers = new Headers(shell.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(request.method === 'HEAD' ? null : shell.body, { status: 200, headers });
  }
};
