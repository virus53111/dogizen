import { STARTING_CASH, createAccount, execute, breakEven, previewClose, entriesFor, realizedProfit } from './paper.js?v=3';

const $ = id => document.getElementById(id);
const copy = {
  exchange: ['Биржа', 'Exchange'], pair: ['Пара', 'Pair'], indicators: ['Индикаторы', 'Indicators'],
  fullscreen: ['На весь экран', 'Full screen'], ticket: ['Демо-ордер', 'Paper order'],
  cash: ['Виртуальные средства', 'Virtual cash'], mode: ['Режим', 'Mode'], spot: ['Спот', 'Spot'],
  marginMode: ['Long / Short', 'Long / Short'], leverage: ['Плечо', 'Leverage'],
  notional: ['Номинал', 'Notional'], fees: ['Симуляция: комиссия 0,10% и проскальзывание 0,05% за сторону.',
    'Simulation: 0.10% fee and 0.05% slippage per side.'],
  positions: ['Позиции', 'Positions'], closeMarket: ['Закрыть по текущей паре', 'Close selected market'],
  market: ['Рынок', 'Market'], side: ['Сторона', 'Side'], quantity: ['Количество', 'Quantity'],
  entry: ['Вход', 'Entry'], breakEven: ['Безубыток', 'Break-even'], net: ['Чистый P&L', 'Net P&L'],
  close: ['Закрыть', 'Close'], history: ['История сделок', 'Trade history'], reset: ['Сбросить демо', 'Reset demo'],
  time: ['Время', 'Time'], action: ['Действие', 'Action'], fillPrice: ['Цена', 'Price'], fee: ['Комиссия', 'Fee'],
  amount: ['Размер ордера, USDT', 'Order size, USDT'], margin: ['Маржа, USDT', 'Margin, USDT'],
  loading: ['Подключение…', 'Connecting…'], ws: ['WebSocket', 'WebSocket'], rest: ['REST · обновление котировок', 'REST · polling'],
  stale: ['Котировки недоступны', 'Quotes unavailable'], timeframe: ['Таймфрейм', 'Time frame'],
  emptyPositions: ['Нет открытых позиций', 'No open positions'], emptyHistory: ['Сделок пока нет', 'No fills yet'],
  saved: ['Демо-сделка исполнена', 'Paper order filled'], balance: ['Недостаточно виртуальных средств', 'Insufficient virtual cash'],
  noPosition: ['Нет позиции для закрытия', 'No position to close'], limit: ['Лимит позиции: 10 000 USDT', 'Position limit: 10,000 USDT'],
  spotSize: ['Размер продажи превышает объём позиции', 'Sell amount exceeds the position size'],
  invalid: ['Проверьте размер и плечо', 'Check the order size and leverage'],
  resetConfirm: ['Сбросить позиции и историю демо-счёта?', 'Reset positions and paper history?'],
  closeConfirm: ['Закрыть все демо-позиции на выбранном рынке?', 'Close all paper positions in this market?'],
  entryLine: ['Вход', 'Entry'], exitLine: ['Безубыток', 'Break-even'],
  storage: ['Не удалось сохранить демо-счёт в браузере', 'The browser could not save the paper account'],
  entries: ['Открытые входы', 'Open entries'],
  emptyEntries: ['Нет открытых входов', 'No open entries'],
  legacyEntry: ['Средняя цена старой позиции', 'Average entry of an older position'],
  averageEntry: ['Средний вход', 'Average entry'],
  totalPnl: ['Общий P&L', 'Total P&L'],
  openPnl: ['Открытый P&L', 'Open P&L'],
  realizedPnl: ['Зафиксированный P&L', 'Realized P&L'],
  pnlNote: ['USDT · с учётом комиссии и проскальзывания при закрытии',
    'USDT · includes fees and estimated slippage on exit'],
  pnlWaiting: ['Ожидаем свежие котировки по всем открытым позициям',
    'Waiting for fresh quotes for all open positions'],
  closeAtMarket: ['Закрыть по рынку', 'Close at market'],
  closeEntry: ['Закрыть вход', 'Close entry'],
  retryMarket: ['Повторить загрузку', 'Retry loading'],
  cached: ['Сохранённый график · ждём свежие данные', 'Saved chart · waiting for live data'],
  partial: ['Свежие свечи · догружаем историю', 'Live candles · loading history'],
};
const accountKey = 'hypersearch-paper-v1';
function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
let lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ru';
const t = key => copy[key][lang === 'ru' ? 0 : 1];
function number(value, digits = 2) {
  return Number.isFinite(value) ? value.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '—';
}
let account = createAccount();
try {
  const saved = JSON.parse(read(accountKey));
  if (Number.isFinite(saved?.cash) && Array.isArray(saved.positions) && Array.isArray(saved.fills)) account = saved;
} catch {}
function persist() {
  try {
    localStorage.setItem(accountKey, JSON.stringify(account));
    return true;
  } catch {
    return false;
  }
}
const LWC = window.LightweightCharts;
const chart = LWC.createChart($('chart'), {
  autoSize: true,
  layout: { background: { color: '#171321' }, textColor: '#c9bad9', attributionLogo: true },
  grid: { vertLines: { color: '#241c30' }, horzLines: { color: '#241c30' } },
  rightPriceScale: { borderColor: '#332941' },
  timeScale: { timeVisible: true, secondsVisible: false, borderColor: '#332941' },
});
const candleSeries = chart.addSeries(LWC.CandlestickSeries, {
  upColor: '#c7f765', downColor: '#ff976f', wickUpColor: '#c7f765', wickDownColor: '#ff976f', borderVisible: false,
});
const volumeSeries = chart.addSeries(LWC.HistogramSeries, { priceScaleId: '', priceFormat: { type: 'volume' } });
volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.83, bottom: 0 } });
const markers = LWC.createSeriesMarkers(candleSeries, []);
const frames = { '1s': 1, '5s': 5, '15s': 15, '30s': 30, '1m': 60, '3m': 180, '5m': 300, '15m': 900,
  '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
const bybitFrames = { '1m': '1', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '4h': '240', '1d': 'D' };
let frame = '1m';
let bars = [];
let quote = null;
let stream = null;
let lastStream = 0;
let lastTradeTime = 0;
let lastCandle = 0;
let quotePaint = 0;
let historyReady = false;
let chartKey = '';
let savedChartAt = 0;
let snapshot = null;
let generation = 0;
let controller;
let interval;
let heartbeat;
let retry;
let lines = [];
let lastAction = 0;
const selected = () => ({ exchange: $('exchange').value, symbol: $('pair').value });
const keyFor = ({ exchange, symbol }) => exchange + ' · ' + symbol.replace('USDT', '/USDT');
const marketKey = () => keyFor(selected());
const fresh = () => !document.hidden && navigator.onLine && quote && barIsCurrent(bars.at(-1), frame)
  && performance.now() - quote.updated < 12000;
const otherQuotes = new Map();
let refreshingQuotes = false;
let positionProfitCells = [];
let entryProfitCells = [];
let entryLines = [];
const pnlFormatters = Object.fromEntries(['ru', 'en'].map(locale => [
  locale, new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 6, signDisplay: 'exceptZero' }),
]));
function profitText(value) {
  if (!Number.isFinite(value)) return '—';
  return pnlFormatters[lang].format(value);
}
function markFor(key) {
  if (key === marketKey()) return fresh() ? quote.price : null;
  const other = otherQuotes.get(key);
  return navigator.onLine && other && performance.now() - other.updated < 12000 ? other.price : null;
}
async function refreshOtherQuotes() {
  if (refreshingQuotes || document.hidden || !navigator.onLine) return;
  refreshingQuotes = true;
  const keys = new Set(account.positions.map(p => p.key));
  for (const key of otherQuotes.keys()) if (!keys.has(key)) otherQuotes.delete(key);
  try {
    await Promise.all([...keys].filter(key => key !== marketKey()).map(async key => {
      try {
        const [exchange, pair] = key.split(' · ');
        const params = new URLSearchParams({ exchange, symbol: pair.replace('/', ''), frame: '1m', view: 'tail' });
        const response = await fetch('/api/cat-market?' + params, { signal: AbortSignal.timeout(6000) });
        if (!response.ok) throw Error();
        const tail = (await response.json()).candles?.at(-1);
        const now = Math.floor(Date.now() / 1000);
        if (!tail || !validBar(tail) || tail.time < now - 75 || tail.time > now + 5) throw Error();
        otherQuotes.set(key, { price: tail.close, updated: performance.now() });
      } catch {
        otherQuotes.delete(key);
      }
    }));
  } finally {
    refreshingQuotes = false;
    paintProfit();
  }
}
const positionAt = side => account.positions.find(p => p.key === marketKey() && p.side === side);
const leverage = () => $('mode').value === 'spot' ? 1 : Number($('leverage').value);

const indicators = [
  ['EMA 9', 'ema', 9, '#c496ff'], ['EMA 21', 'ema', 21, '#6dd9ff'], ['EMA 50', 'ema', 50, '#f7ad76'],
  ['EMA 100', 'ema', 100, '#fd829e'], ['EMA 200', 'ema', 200, '#92b7ff'],
  ['SMA 20', 'sma', 20, '#ffc775'], ['VWAP UTC', 'vwap', 0, '#9de6d1'],
];
const active = new Map();
for (const item of indicators) {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.addEventListener('change', () => {
    const [name, , , color] = item;
    if (box.checked) active.set(name, chart.addSeries(LWC.LineSeries, { color, lineWidth: 1, lastValueVisible: false, priceLineVisible: false }));
    else {
      chart.removeSeries(active.get(name));
      active.delete(name);
    }
    drawIndicators();
  });
  label.append(box, item[0]);
  $('indicators').append(label);
}
const volumeLabel = document.createElement('label');
const showVolume = document.createElement('input');
showVolume.type = 'checkbox';
showVolume.checked = true;
showVolume.addEventListener('change', () => volumeSeries.applyOptions({ visible: showVolume.checked }));
volumeLabel.append(showVolume, 'Volume');
$('indicators').append(volumeLabel);

function drawIndicators() {
  for (const [name, type, period] of indicators) {
    const series = active.get(name);
    if (!series) continue;
    let sum = 0;
    let ema;
    let volume = 0;
    let day = -1;
    const values = [];
    for (const [index, bar] of bars.entries()) {
      if (type === 'vwap') {
        const utcDay = Math.floor(bar.time / 86400);
        if (utcDay !== day) {
          day = utcDay;
          sum = 0;
          volume = 0;
        }
        sum += (bar.high + bar.low + bar.close) / 3 * bar.volume;
        volume += bar.volume;
        if (volume) values.push({ time: bar.time, value: sum / volume });
      } else {
        sum += bar.close;
        if (index >= period) sum -= bars[index - period].close;
        if (index + 1 < period) continue;
        ema = ema === undefined ? sum / period : ema + (bar.close - ema) * 2 / (period + 1);
        values.push({ time: bar.time, value: type === 'ema' ? ema : sum / period });
      }
    }
    series.setData(values);
  }
}
function volumeBar(bar) {
  return { time: bar.time, value: bar.volume, color: bar.close >= bar.open ? '#637d46' : '#855052' };
}
function decorate() {
  for (const line of lines) candleSeries.removePriceLine(line);
  lines = [];
  entryLines = [];
  for (const p of account.positions.filter(item => item.key === marketKey())) {
    const color = p.side === 'short' ? '#ff976f' : '#c7f765';
    const entries = entriesFor(p);
    for (const entry of entries) {
      const line = candleSeries.createPriceLine({ price: entry.entry, color, lineWidth: 1 });
      lines.push(line);
      entryLines.push({ line, entry: { ...entry, key: p.key, side: p.side } });
    }
    if (entries.length > 1 && entries.some(entry => entry.entry !== p.entry)) {
      lines.push(candleSeries.createPriceLine({ price: p.entry, color: '#80ddff', title: t('averageEntry'), lineWidth: 1 }));
    }
    lines.push(candleSeries.createPriceLine({ price: breakEven(p), color: '#c496ff', title: t('exitLine'), lineWidth: 1 }));
  }
  const times = new Set(bars.map(bar => bar.time));
  markers.setMarkers(account.fills.filter(fill => fill.key === marketKey()).map(fill => {
    const time = Math.floor(fill.time / 1000 / frames[frame]) * frames[frame];
    const buy = fill.close === (fill.side === 'short');
    return { time, position: buy ? 'belowBar' : 'aboveBar', shape: buy ? 'arrowUp' : 'arrowDown', color: buy ? '#c7f765' : '#ff976f' };
  }).filter(marker => times.has(marker.time)).sort((a, b) => a.time - b.time));
  paintProfit();
}

function addRow(body, values) {
  const row = body.insertRow();
  for (const value of values) {
    const cell = row.insertCell();
    if (value instanceof Node) cell.append(value);
    else cell.textContent = value;
  }
  return row;
}
function empty(body, message, columns = 7) {
  const cell = body.insertRow().insertCell();
  cell.colSpan = columns;
  cell.textContent = t(message);
}
function paintPositions() {
  const body = $('positions');
  body.replaceChildren();
  const entries = $('entries');
  entries.replaceChildren();
  positionProfitCells = [];
  entryProfitCells = [];
  $('chart-close').replaceChildren();
  if (!account.positions.length) empty(body, 'emptyPositions');
  if (!account.positions.length) empty(entries, 'emptyEntries');
  for (const p of account.positions) {
    const available = p.key === marketKey() && fresh();
    if (p.key === marketKey()) {
      const close = document.createElement('button');
      close.type = 'button';
      close.disabled = !available;
      close.textContent = t('closeAtMarket') + ' · ' + p.side.toUpperCase();
      close.onclick = () => trade([{ side: p.side, fraction: 1 }]);
      $('chart-close').append(close);
    }
    const controls = document.createDocumentFragment();
    for (const fraction of [0.25, 0.5, 1]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = fraction * 100 + '%';
      button.disabled = !available;
      button.addEventListener('click', () => trade([{ side: p.side, fraction }]));
      controls.append(button);
    }
    const row = addRow(body, [p.key, p.side.toUpperCase(), number(p.quantity, 6), number(p.entry),
      number(breakEven(p)), '—', controls]);
    positionProfitCells.push({ cell: row.cells[5], position: p });
    for (const entry of [...entriesFor(p)].reverse()) {
      const time = entry.time ? new Date(entry.time).toLocaleTimeString(lang) : t('legacyEntry');
      const close = document.createElement('button');
      close.className = 'entry-close';
      close.type = 'button';
      close.textContent = t('closeAtMarket');
      close.setAttribute('aria-label', t('closeEntry') + ' ' + number(entry.entry));
      close.disabled = !available;
      close.onclick = () => trade([{ side: p.side, entryId: entry.id }]);
      const entryRow = addRow(entries, [time, p.key, p.side.toUpperCase(), number(entry.quantity, 6), number(entry.entry), '—', close]);
      entryProfitCells.push({ cell: entryRow.cells[5], position: { ...entry, key: p.key, side: p.side } });
    }
  }
  paintProfit();
}
function showProfit(node, value) {
  const label = profitText(value);
  if (node.textContent !== label) node.textContent = label;
  const className = Number.isFinite(value) && Math.abs(value) >= 0.0000005 ? value < 0 ? 'loss' : 'gain' : '';
  if (node.className !== className) node.className = className;
}
function paintProfit() {
  let open = 0;
  let complete = true;
  for (const { cell, position } of positionProfitCells) {
    const mark = markFor(position.key);
    const value = mark === null ? null : previewClose(position, mark).net;
    showProfit(cell, value);
    if (value === null) complete = false;
    else open += value;
  }
  for (const { cell, position } of entryProfitCells) {
    const mark = markFor(position.key);
    showProfit(cell, mark === null ? null : previewClose(position, mark).net);
  }
  for (const { line, entry } of entryLines) {
    const mark = markFor(entry.key);
    const value = mark === null ? null : previewClose(entry, mark).net;
    const title = t('entryLine') + ' ' + entry.side.toUpperCase() + '  ' + profitText(value);
    if (line.options().title !== title) line.applyOptions({ title });
  }
  const realized = realizedProfit(account);
  showProfit($('realized-pnl'), realized);
  showProfit($('open-pnl'), complete ? open : null);
  showProfit($('total-pnl'), complete ? open + realized : null);
  setText('pnl-note', t(complete ? 'pnlNote' : 'pnlWaiting'));
}
function paintHistory() {
  const body = $('history');
  body.replaceChildren();
  if (!account.fills.length) empty(body, 'emptyHistory');
  for (const f of account.fills) {
    const action = f.side === 'spot' ? (f.close ? 'SELL' : 'BUY') : (f.close ? 'CLOSE ' : 'OPEN ') + f.side.toUpperCase();
    const row = addRow(body, [new Date(f.time).toLocaleTimeString(lang), f.key, action, number(f.quantity, 6),
      number(f.price), number(f.fee, 4), '—']);
    showProfit(row.cells[6], f.net);
  }
}
let renderedAvailability;
function setText(id, value) {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
}
function paintQuote() {
  const available = Boolean(fresh());
  setText('price', number(available ? quote.price : null) + (available ? ' USDT' : ''));
  const liveSource = Math.max(lastStream, lastCandle);
  const status = available
    ? (!historyReady ? 'partial' : liveSource && performance.now() - liveSource < 6000 ? 'ws' : 'rest')
    : bars.length ? 'cached' : quote || !navigator.onLine || snapshot === false ? 'stale' : 'loading';
  setText('connection', t(status));
  $('retry-market').hidden = !navigator.onLine || (snapshot !== false && (!bars.length || available));
  $('buy').disabled = !available;
  $('sell').disabled = !available || ($('mode').value === 'spot' && !positionAt('spot'));
  $('close-market').disabled = !available || !account.positions.some(p => p.key === marketKey());
  if (renderedAvailability !== available) {
    renderedAvailability = available;
    paintPositions();
  } else paintProfit();
}

function trade(actions) {
  if (!fresh()) return;
  const time = Date.now();
  if (time - lastAction < 350) return;
  const next = structuredClone(account);
  try {
    for (const action of actions) {
      execute(next, { key: marketKey(), mark: quote.price, amount: Number($('amount').value), leverage: leverage(),
        id: crypto.randomUUID(), time, ...action });
    }
  } catch (error) {
    $('feedback').textContent = t(Object.hasOwn(copy, error.message) ? error.message : 'invalid');
    return;
  }
  lastAction = time;
  account = next;
  paintCash();
  $('feedback').textContent = t(persist() ? 'saved' : 'storage');
  paintPositions();
  paintHistory();
  paintQuote();
  decorate();
}

function validBar(bar) {
  return Number.isSafeInteger(bar.time) && bar.time > 0
    && [bar.open, bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite)
    && bar.low > 0 && bar.high >= Math.max(bar.open, bar.close) && bar.low <= Math.min(bar.open, bar.close) && bar.volume >= 0;
}
function barIsCurrent(bar, period) {
  const now = Math.floor(Date.now() / 1000);
  return bar && bar.time >= now - frames[period] - 15 && bar.time <= now + 5;
}
const chartStorageKey = 'hypersearch-market-chart-v1';
function chartFromStorage(key) {
  try {
    const saved = JSON.parse(read(chartStorageKey));
    if (saved?.key === key && Date.now() - saved.at < 7 * 86400000 && Array.isArray(saved.bars)) {
      return saved.bars.filter(validBar);
    }
  } catch {}
  return [];
}
function saveChart() {
  const now = Date.now();
  if (bars.length < 9 || now - savedChartAt < 60000) return;
  savedChartAt = now;
  try {
    localStorage.setItem(chartStorageKey, JSON.stringify({ key: chartKey, at: now, bars: bars.slice(-300) }));
  } catch {}
}
function installBars(next, fit) {
  bars = next;
  candleSeries.setData(bars);
  volumeSeries.setData(bars.map(volumeBar));
  drawIndicators();
  decorate();
  if (fit) chart.timeScale().fitContent();
}
function updateBar(bar, fromStream = true) {
  const previous = bars.at(-1);
  if (!validBar(bar) || (previous && bar.time < previous.time)) return;
  if (!previous) installBars([bar], true);
  else {
    if (bar.time === previous.time) bars[bars.length - 1] = bar;
    else bars.push(bar);
    if (bars.length > 500) installBars(bars.slice(-300), false);
    else {
      candleSeries.update(bar);
      volumeSeries.update(volumeBar(bar));
      drawIndicators();
      if (bar.time !== previous.time) decorate();
    }
  }
  if (!fromStream) return;
  lastCandle = performance.now();
  if (!lastStream || lastCandle - lastStream > 4000) {
    quote = { price: bar.close, updated: lastCandle };
    queueQuotePaint();
  }
}
function queueQuotePaint() {
  if (!quotePaint) quotePaint = setTimeout(() => {
    quotePaint = 0;
    paintQuote();
  }, 150);
}
function receiveTrade(price, time) {
  const age = Date.now() - time;
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(age) || age > 12000 || age < -5000 || time < lastTradeTime) return;
  lastTradeTime = time;
  lastStream = performance.now();
  quote = { price, updated: lastStream };
  queueQuotePaint();
}
function startSocket(id, exchange, symbol) {
  if (!['Binance', 'Bybit'].includes(exchange) || generation !== id || document.hidden || !navigator.onLine) return;
  const topic = 'kline.' + bybitFrames[frame] + '.' + symbol;
  const tradeTopic = 'publicTrade.' + symbol;
  const streamSymbol = symbol.toLowerCase();
  const socket = new WebSocket(exchange === 'Binance'
    ? 'wss://data-stream.binance.vision/stream?streams=' + streamSymbol + '@kline_' + frame + '/' + streamSymbol + '@aggTrade'
    : 'wss://stream.bybit.com/v5/public/spot');
  stream = socket;
  socket.onopen = () => {
    if (stream !== socket || exchange !== 'Bybit') return;
    socket.send(JSON.stringify({ op: 'subscribe', args: [topic, tradeTopic] }));
    heartbeat = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send('{"op":"ping"}');
    }, 20000);
  };
  socket.onmessage = event => {
    if (generation !== id || stream !== socket || !navigator.onLine) return;
    try {
      const packet = JSON.parse(event.data);
      const message = exchange === 'Binance' ? packet.data : packet;
      if (!message) return;
      const trades = exchange === 'Binance'
        ? message.e === 'aggTrade' && message
        : message.topic === tradeTopic && message.data?.at(-1);
      if (trades) {
        receiveTrade(Number(trades.p), Number(trades.T));
        return;
      }
      const k = exchange === 'Binance' ? message.k : message.topic === topic && message.data?.[0];
      if (!k || !Number.isFinite(message.E ?? message.ts) || Date.now() - (message.E ?? message.ts) > 12000) return;
      updateBar({ time: Math.floor(Number(k.t ?? k.start) / 1000), open: Number(k.o ?? k.open),
        high: Number(k.h ?? k.high), low: Number(k.l ?? k.low), close: Number(k.c ?? k.close), volume: Number(k.v ?? k.volume) });
    } catch {}
  };
  socket.onclose = () => {
    if (stream !== socket) return;
    clearInterval(heartbeat);
    stream = null;
    lastStream = 0;
    retry = setTimeout(() => startSocket(id, exchange, symbol), 9000);
  };
}

function supported(value) {
  const { exchange } = selected();
  if (value === '1s') return exchange === 'Binance';
  if (value === '3m') return exchange !== 'MEXC';
  return frames[value] >= 60;
}
function paintFrames() {
  $('frames').replaceChildren();
  $('frames').setAttribute('aria-label', t('timeframe'));
  for (const value of Object.keys(frames)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = value;
    button.disabled = !supported(value);
    button.setAttribute('aria-pressed', String(frame === value));
    button.onclick = () => {
      if (frame === value) return;
      frame = value;
      loadMarket();
    };
    $('frames').append(button);
  }
}

function pauseMarket() {
  ++generation;
  controller?.abort();
  clearTimeout(interval);
  clearInterval(heartbeat);
  clearTimeout(retry);
  const old = stream;
  stream = null;
  old?.close();
  quote = null;
}

async function fetchMarket(exchange, symbol, period, full, signal) {
  const params = new URLSearchParams({ exchange, symbol, frame: period });
  if (!full) params.set('view', 'tail');
  const request = new AbortController();
  const deadline = AbortSignal.any([signal, request.signal, AbortSignal.timeout(7000)]);
  async function get(url, parse, requestSignal) {
    const response = await fetch(url, { signal: requestSignal });
    if (!response.ok) throw Error();
    const result = parse(await response.json()).filter(validBar);
    if (!barIsCurrent(result.at(-1), period)) throw Error();
    return result;
  }
  const local = get('/api/cat-market?' + params, data => data.candles, deadline);
  if (exchange !== 'Binance') return local;
  let delay;
  try {
    const remote = new Promise((resolve, reject) => {
      let started = false;
      const start = () => {
        if (started || deadline.aborted) return;
        started = true;
        clearTimeout(delay);
        const search = new URLSearchParams({ symbol, interval: period, limit: full ? '300' : '8' });
        resolve(get('https://data-api.binance.vision/api/v3/klines?' + search, rows => rows.map(row => {
          const [ms, open, high, low, close, volume] = row.slice(0, 6).map(Number);
          return { time: Math.floor(ms / 1000), open, high, low, close, volume };
        }), deadline));
      };
      delay = setTimeout(start, 900);
      void local.catch(start);
      deadline.addEventListener('abort', () => reject(deadline.reason), { once: true });
    });
    return await Promise.any([local, remote]);
  } finally {
    clearTimeout(delay);
    request.abort();
  }
}

function mergeBars(incoming, full) {
  const tail = incoming.at(-1);
  const previous = bars.at(-1);
  if (!full && previous && tail.time === previous.time) {
    if (tail.close !== previous.close || tail.volume !== previous.volume || tail.high !== previous.high
      || tail.low !== previous.low || tail.open !== previous.open) updateBar(tail, false);
    return;
  }
  const combined = new Map((full ? incoming : bars).map(bar => [bar.time, bar]));
  const extra = full ? bars.filter(bar => bar.time >= tail.time) : incoming;
  for (const bar of extra) {
    const existing = combined.get(bar.time);
    if (!existing || bar.volume >= existing.volume) combined.set(bar.time, bar);
  }
  installBars([...combined.values()].sort((a, b) => a.time - b.time).slice(-400), !bars.length || (full && !historyReady));
}

function loadMarket() {
  pauseMarket();
  if (document.hidden || !navigator.onLine) { paintQuote(); return; }
  const id = generation;
  controller = new AbortController();
  const signal = controller.signal;
  void refreshOtherQuotes();
  snapshot = null;
  lastStream = 0;
  lastTradeTime = 0;
  lastCandle = 0;
  if (!supported(frame)) frame = '1m';
  const { exchange, symbol } = selected();
  const period = frame;
  const key = [exchange, symbol, period].join(':');
  if (key !== chartKey) {
    chartKey = key;
    savedChartAt = 0;
    historyReady = false;
    installBars(chartFromStorage(key), true);
  }
  const now = Math.floor(Date.now() / 1000);
  if (!bars.length || bars.at(-1).time < now - frames[period] * 6) historyReady = false;
  paintFrames();
  paintPositions();
  paintQuote();
  chart.timeScale().applyOptions({ secondsVisible: frames[period] < 60 });
  $('feedback').textContent = '';
  startSocket(id, exchange, symbol);
  let failures = 0;
  async function refresh() {
    if (signal.aborted || document.hidden || !navigator.onLine) return;
    try {
      const full = !historyReady;
      const next = await fetchMarket(exchange, symbol, period, full, signal);
      if (generation !== id || signal.aborted) return;
      if (full || !lastCandle || performance.now() - lastCandle > 5000) mergeBars(next, full);
      historyReady = true;
      if (performance.now() - Math.max(lastStream, lastCandle) > 4000 || (!lastStream && !lastCandle)) {
        const tail = bars.at(-1);
        if (barIsCurrent(tail, period)) quote = { price: tail.close, updated: performance.now() };
      }
      failures = 0;
      snapshot = true;
      saveChart();
    } catch {
      if (generation !== id) return;
      failures++;
      snapshot = false;
      const live = Math.max(lastStream, lastCandle);
      if (!live || performance.now() - live > 6000) quote = null;
    } finally {
      if (generation === id && !signal.aborted) {
        paintQuote();
        const live = lastCandle && performance.now() - lastCandle < 5000;
        interval = setTimeout(refresh, failures ? Math.min(800 * 2 ** failures, 7000) : live ? 15000 : 4000);
      }
    }
  }
  void refresh();
}
function paintTicket() {
  const spot = $('mode').value === 'spot';
  $('amount-label').textContent = t(spot ? 'amount' : 'margin');
  $('leverage-control').hidden = spot;
  $('buy').textContent = spot ? 'BUY' : 'OPEN LONG';
  $('sell').textContent = spot ? 'SELL' : 'OPEN SHORT';
  $('notional').textContent = number(Number($('amount').value) * leverage()) + ' USDT';
  paintQuote();
}
$('buy').onclick = () => trade([{ side: $('mode').value === 'spot' ? 'spot' : 'long' }]);
$('sell').onclick = () => {
  if ($('mode').value !== 'spot') {
    trade([{ side: 'short' }]);
    return;
  }
  const position = positionAt('spot');
  if (!fresh() || !position) return;
  const amount = Number($('amount').value);
  if (!Number.isFinite(amount) || amount < 1 || amount > 1000) {
    $('feedback').textContent = t('invalid');
    return;
  }
  const fraction = amount / (position.quantity * quote.price);
  if (fraction > 1.01) {
    $('feedback').textContent = t('spotSize');
    return;
  }
  trade([{ side: 'spot', fraction: Math.min(fraction, 1) }]);
};
$('close-market').onclick = () => {
  if (fresh() && confirm(t('closeConfirm'))) {
    trade(account.positions.filter(p => p.key === marketKey()).map(p => ({ side: p.side, fraction: 1 })));
  }
};
$('reset').onclick = () => {
  if (!confirm(t('resetConfirm'))) return;
  account = createAccount();
  paintCash();
  $('feedback').textContent = persist() ? '' : t('storage');
  paintPositions();
  paintHistory();
  paintQuote();
  decorate();
};
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('market').requestFullscreen();
  } catch {
    $('market').classList.toggle('expanded');
  }
};
if (!$('market').requestFullscreen) $('fullscreen').onclick = () => $('market').classList.toggle('expanded');
$('retry-market').onclick = loadMarket;
$('exchange').onchange = $('pair').onchange = loadMarket;
$('mode').onchange = $('amount').oninput = $('leverage').oninput = paintTicket;
window.addEventListener('offline', () => {
  pauseMarket();
  otherQuotes.clear();
  snapshot = false;
  paintQuote();
});
window.addEventListener('online', loadMarket);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseMarket();
  else loadMarket();
});
window.addEventListener('pageshow', event => { if (event.persisted) loadMarket(); });
window.addEventListener('storage', event => {
  if (event.key === accountKey) location.reload();
});
function localize() {
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = t(node.dataset.copy);
  $('language').textContent = lang === 'ru' ? 'EN' : 'RU';
  $('language').setAttribute('aria-label', lang === 'ru' ? 'English' : 'Русский');
  paintFrames();
  paintTicket();
  paintPositions();
  paintHistory();
  decorate();
}
$('language').onclick = () => {
  lang = lang === 'ru' ? 'en' : 'ru';
  const url = new URL(location.href);
  url.searchParams.set('lang', lang);
  history.replaceState(null, '', url);
  $('feedback').textContent = '';
  localize();
};
const paintCash = () => {
  $('cash').textContent = number(account.cash ?? STARTING_CASH) + ' USDT';
};
setInterval(() => { if (!document.hidden) paintQuote(); }, 700);
setInterval(refreshOtherQuotes, 5000);
localize();
paintCash();
loadMarket();
