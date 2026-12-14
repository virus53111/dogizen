import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

const primary = 'murdilimax.com';
const origin = 'https://0fbc692a.murdilimax-studio.pages.dev';
const pages = [
  '/', '/ru/', '/compress-image/', '/compress-jpg/', '/compress-png/', '/resize-image/',
  '/convert-to-webp/', '/convert-to-avif/', '/jpg-to-png/', '/png-to-jpg/', '/watermark-image/',
  '/bulk-image-editor/', '/amazon-image-editor/', '/etsy-image-editor/', '/shopify-image-editor/',
  '/product-photo-editor/', '/pricing/', '/privacy/', '/licenses/'
];
const routes = new Set(pages);
const policy = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'",
  "img-src 'self' blob: data:", "connect-src 'self'", "object-src 'none'", "base-uri 'none'",
  "frame-ancestors 'none'", "worker-src 'self' blob:"
].join('; ');
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  pages.map(path => '<url><loc>https://' + primary + path + '</loc></url>').join('') + '</urlset>\n';

function reply(req, res, status, type, body) {
  res.writeHead(status, {'Content-Type': type});
  res.end(req.method === 'HEAD' ? undefined : body);
}

const application = createServer(async (req, res) => {
  const host = (req.headers.host || '').toLowerCase().split(':')[0];
  const mainHost = host === primary;
  const method = req.method;
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return reply(req, res, 405, 'text/plain; charset=utf-8', 'Method not allowed');
  }
  const target = new URL(req.url, 'https://' + primary);
  const path = target.pathname;
  if (path === '/healthz') return reply(req, res, 200, 'text/plain; charset=utf-8', 'studio ok');
  if (host === 'www.' + primary || routes.has(path + '/')) {
    const destination = routes.has(path + '/') ? path + '/' : path;
    res.writeHead(308, {Location: 'https://' + primary + destination + target.search});
    return res.end();
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', policy);
  if (!mainHost) res.setHeader('X-Robots-Tag', 'noindex');
  if (path === '/robots.txt')
    return reply(req, res, 200, 'text/plain; charset=utf-8', mainHost ?
      'User-agent: *\nAllow: /\nSitemap: https://' + primary + '/sitemap.xml\n' :
      'User-agent: *\nDisallow: /\n');
  if (path === '/sitemap.xml') return reply(req, res, 200, 'application/xml; charset=utf-8', sitemap);

  const isPage = routes.has(path);
  const media = path === '/studio-product.jpg' || /^\/assets\/[a-zA-Z0-9._-]+\.(?:css|js|wasm)$/.test(path);
  if (!isPage && !media) return reply(req, res, 404, 'text/plain; charset=utf-8', 'Page not found');
  try {
    const upstream = await fetch(origin + path, {signal: AbortSignal.timeout(15000), redirect: 'error'});
    if (upstream.status === 404) return reply(req, res, 404, 'text/plain; charset=utf-8', 'Page not found');
    if (!upstream.ok) throw new Error('Origin HTTP ' + upstream.status);
    if (isPage) {
      const alternates = path === '/' || path === '/ru/' ?
        '<link rel="alternate" hreflang="en" href="https://' + primary + '/"><link rel="alternate" hreflang="ru" href="https://' + primary + '/ru/"><link rel="alternate" hreflang="x-default" href="https://' + primary + '/">' : '';
      let html = await upstream.text();
      if (!html.includes('MurdiliMax')) throw new Error('Unexpected origin document');
      if (mainHost) html = html.replace(/<meta name="robots" content="noindex">/g, '');
      html = html.replace('</head>', '<link rel="canonical" href="https://' + primary + path + '">' + alternates + '</head>');
      res.setHeader('Cache-Control', 'public, max-age=120');
      return reply(req, res, 200, 'text/html; charset=utf-8', html);
    }
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    if (contentType.includes('text/html')) return reply(req, res, 404, 'text/plain; charset=utf-8', 'Asset not found');
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
    });
    if (method === 'HEAD' || !upstream.body) return res.end();
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    console.error('Studio origin:', error.message);
    if (res.headersSent) return res.destroy();
    reply(req, res, 502, 'text/plain; charset=utf-8', 'Image studio temporarily unavailable');
  }
});

application.listen(Number(process.env.PORT || 10000), '0.0.0.0', () => console.log('MurdiliMax Studio ready'));

