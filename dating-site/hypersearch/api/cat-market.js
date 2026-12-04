export const access = 'public';
export const methods = ['GET'];

const frames = {
  '1s': [null, null, null], '1m': ['1', '1m', '1m'], '3m': ['3', null, '3m'],
  '5m': ['5', '5m', '5m'], '15m': ['15', '15m', '15m'], '30m': ['30', '30m', '30m'],
  '1h': ['60', '60m', '1H'], '4h': ['240', '4h', '4H'], '1d': ['D', '1d', '1D'],
};
const providers = {
  Binance: (symbol, frame) => [
    'https://data-api.binance.vision/api/v3/klines', { symbol, interval: frame }, data => data,
  ],
  Bybit: (symbol, frame) => frames[frame][0] && [
    'https://api.bybit.com/v5/market/kline',
    { symbol, interval: frames[frame][0], category: 'spot' },
    data => data.retCode === 0 && data.result?.list,
  ],
  MEXC: (symbol, frame) => frames[frame][1] && [
    'https://api.mexc.com/api/v3/klines', { symbol, interval: frames[frame][1] }, data => data,
  ],
  Bitget: (symbol, frame) => frames[frame][2] && [
    'https://api.bitget.com/api/v3/market/candles',
    { symbol, interval: frames[frame][2], category: 'SPOT' },
    data => data.code === '00000' && data.data,
  ],
};
const cache = new Map();

async function candles(config, limit) {
  const [endpoint, params, getRows] = config;
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ ...params, limit: String(limit) });
  const result = await fetch(url, { signal: AbortSignal.timeout(4500), redirect: 'error' });
  if (!result.ok) throw new Error('market_unavailable');
  const rows = getRows(await result.json());
  if (!Array.isArray(rows)) throw new Error('market_unavailable');
  const byTime = new Map();
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [ms, open, high, low, close, volume] = row.slice(0, 6).map(Number);
    if (!Number.isSafeInteger(ms) || ms < 0 || ![open, high, low, close, volume].every(Number.isFinite)
      || low <= 0 || high < Math.max(open, close) || low > Math.min(open, close) || volume < 0) continue;
    const time = Math.floor(ms / 1000);
    byTime.set(time, { time, open, high, low, close, volume });
  }
  if (!byTime.size) throw new Error('market_unavailable');
  return { candles: [...byTime.values()].sort((a, b) => a.time - b.time), receivedAt: Date.now() };
}

export default async function market(req, res) {
  const { exchange, symbol, frame, view } = req.query;
  if (typeof exchange !== 'string' || typeof symbol !== 'string' || typeof frame !== 'string'
    || !Object.hasOwn(providers, exchange) || !Object.hasOwn(frames, frame)
    || !['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].includes(symbol)
    || (view !== undefined && view !== 'tail')) {
    return res.status(400).json({ error: 'invalid_market' });
  }
  const config = providers[exchange](symbol, frame);
  if (!config) return res.status(400).json({ error: 'unsupported_interval' });
  const limit = view === 'tail' ? 8 : 300;
  const key = [exchange, symbol, frame, limit].join(':');
  let entry = cache.get(key);
  if (!entry || Date.now() >= entry.expires) {
    entry = { expires: Infinity, request: candles(config, limit) };
    cache.set(key, entry);
    entry.request.then(() => { entry.expires = Date.now() + (view === 'tail' ? 2400 : 8000); }, () => {
      entry.expires = Date.now() + 1500;
    });
  }
  res.set('Cache-Control', 'no-store');
  try {
    return res.json(await entry.request);
  } catch {
    return res.status(503).json({ error: 'market_unavailable' });
  }
}
