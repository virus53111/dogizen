import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import catalog from './api/markets.js';
import prices from './api/prices.js';
import market from './pages/markets/[slug].js';
import owner from './pages/owner.js';

const types = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8' };
const assets = new Map([
  ['/', 'index.html'], ['/en', 'en.html'], ['/en.html', 'en.html'],
  ...['app.js', 'style.css', 'mark.svg', 'sitemap.xml', 'robots.txt', 'owner.js'].map(name => ['/' + name, name])
]);
const pending = new Map();
const cache = new Map();
const digest = value => createHash('sha256').update(value).digest();

function isOwner(req, res) {
  const password = process.env.MURDILIMAX_OWNER_PASSWORD;
  if (!password) { res.statusCode = 503; res.end('Owner sign-in is unavailable.'); return false; }
  const header = req.headers.authorization || '';
  const expected = 'Basic ' + Buffer.from('owner:' + password).toString('base64');
  if (timingSafeEqual(digest(header), digest(expected))) return true;
  res.setHeader('WWW-Authenticate', 'Basic realm="MURDILIMAX owner"');
  res.statusCode = 401;
  res.end('Owner sign-in required.');
  return false;
}

async function status(_req, res) {
  const checks = await Promise.all([
    ['Polymarket Gamma', 'https://gamma-api.polymarket.com/events/keyset?closed=false&limit=1'],
    ['Coinbase Exchange', 'https://api.exchange.coinbase.com/products/BTC-USD/ticker']
  ].map(async ([name, endpoint]) => {
    const start = Date.now();
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(4500) });
      return { name, ok: response.ok, ms: Date.now() - start };
    } catch { return { name, ok: false, ms: Date.now() - start }; }
  }));
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ checks, checkedAt: new Date().toISOString(), registrations: null });
}

function runPublicHandler(handler, key, req, res) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.reply);
  if (pending.has(key)) return pending.get(key);
  if (pending.size >= 24) {
    return Promise.resolve({ code: 429, headers: { 'Retry-After': '5' }, body: 'Try again shortly' });
  }
  const task = (async () => {
    const reply = { code: 200, headers: {}, body: '' };
    const out = {
      setHeader(name, value) { reply.headers[name] = value; },
      status(code) { reply.code = code; return this; },
      send(body) { reply.body = body; },
      json(value) { this.setHeader('Content-Type', 'application/json; charset=utf-8'); this.send(JSON.stringify(value)); }
    };
    await handler(req, out);
    if (reply.code === 200) {
      if (cache.size >= 128) cache.delete(cache.keys().next().value);
      const seconds = Number(/max-age=(\d+)/.exec(reply.headers['Cache-Control'] || '')?.[1] || 15);
      cache.set(key, { reply, expires: Date.now() + seconds * 1000 });
    }
    return reply;
  })().finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}

async function builderStatus(_req, res) {
  const builderCode = process.env.POLYMARKET_BUILDER_CODE;
  if (!/^0x[0-9a-f]{64}$/i.test(builderCode || '')) {
    return res.status(503).json({ trading: 'disabled', error: 'Builder Code unavailable' });
  }
  try {
    const response = await fetch('https://clob.polymarket.com/builder/trades?builder_code=' + builderCode, {
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) throw Error('Builder trades request failed');
    const page = await response.json();
    if (!Array.isArray(page.data)) throw Error('Invalid Builder trades response');
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.json({
      trading: 'disabled',
      matchedTradesInFirstPage: page.data.length,
      source: 'Polymarket CLOB',
      checkedAt: new Date().toISOString()
    });
  } catch {
    return res.status(503).json({ trading: 'disabled', error: 'Builder trades unavailable' });
  }
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.status = code => { res.statusCode = code; return res; };
  res.send = body => res.end(body);
  res.json = value => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(value)); };
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return res.status(405).send('Method not allowed');
    }
    if ((req.url || '').length > 2600) return res.status(414).send('Request URL too long');
    const url = new URL(req.url, 'https://murdilimax.com');
    const path = url.pathname;
    if (path === '/healthz') return res.json({ ok: true, service: 'murdilimax-markets' });
    if (path === '/account' || path === '/login') {
      res.setHeader('Location', 'https://murdilimax-28jk.hatchable.site/account');
      return res.status(302).end();
    }
    if (path === '/owner' || path === '/api/admin/status') {
      res.setHeader('Cache-Control', 'private, no-store');
      if (!isOwner(req, res)) return;
      return await (path === '/owner' ? owner : status)(req, res);
    }
    const name = assets.get(path);
    if (name) {
      const body = await readFile(new URL('./public/' + name, import.meta.url));
      res.setHeader('Content-Type', types[name.split('.').at(-1)]);
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.end(body);
    }
    req.query = Object.fromEntries(url.searchParams);
    const slug = /^\/markets\/([a-z0-9-]{1,250})$/.exec(path)?.[1];
    if (slug) req.params = { slug };
    const handler = path === '/api/markets' ? catalog : path === '/api/prices' ? prices : path === '/api/builder-status' ? builderStatus : slug ? market : null;
    if (!handler) return res.status(404).send('Not found');
    const query = path === '/api/markets' ? ['category', 'cursor'] : path === '/api/prices' ? ['asset', 'range'] : slug ? ['lang'] : [];
    const key = JSON.stringify([path, ...query.map(name => req.query[name] || '')]);
    const reply = await runPublicHandler(handler, key, req, res);
    for (const [k, v] of Object.entries(reply.headers)) res.setHeader(k, v);
    return res.status(reply.code).send(reply.body);
  } catch (error) {
    console.error('Request failed', error.message);
    if (!res.headersSent) res.statusCode = 500;
    return res.end('Service unavailable');
  }
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0');
process.on('SIGTERM', () => server.close());
