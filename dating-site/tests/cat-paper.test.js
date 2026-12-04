import assert from 'node:assert/strict';
import test from 'node:test';
import { createAccount, execute, breakEven, previewClose, entriesFor, realizedProfit } from '../hypersearch/public/trade/paper.js';

const key = 'Binance · BTC/USDT';
const order = (side, params = {}) => ({ key, side, id: 'open', time: 1, mark: 100, amount: 100, leverage: 1, ...params });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} vs ${b}`);

test('deduplicates an order ID while accepting separate entries', () => {
  const account = createAccount();
  execute(account, order('spot'));
  execute(account, order('spot'));
  assert.equal(account.fills.length, 1);
  execute(account, order('spot', { id: 'next', mark: 120 }));
  assert.equal(account.positions.length, 1);
  const position = account.positions[0];
  near(position.entry * position.quantity, 200);
  near(position.openFees, 0.2);
  near(account.cash, 9_799.8);
});

for (const side of ['spot', 'long', 'short']) {
  test(`${side} break-even and closing ledger include both fees and slippage`, () => {
    const account = createAccount();
    execute(account, order(side, { leverage: side === 'spot' ? 1 : 4 }));
    const position = account.positions[0];
    near(previewClose(position, breakEven(position)).net, 0);
    const mark = side === 'short' ? 90 : 110;
    const expected = previewClose(position, mark).net;
    execute(account, order(side, { id: 'partial', fraction: 0.25, mark }));
    execute(account, order(side, { id: 'close', fraction: 1, mark }));
    assert.equal(account.positions.length, 0);
    near(account.fills[0].net + account.fills[1].net, expected);
    near(account.cash - 10_000, expected);
  });
}

test('rejected orders preserve cash, fills and existing positions', () => {
  const account = createAccount();
  execute(account, order('long'));
  const original = structuredClone(account);
  for (const [action, message] of [
    [order('long', { id: 'bad', mark: NaN }), 'invalid'],
    [order('short', { id: 'bad', fraction: 1 }), 'noPosition'],
    [order('long', { id: 'bad', amount: 1000, leverage: 10 }), 'limit'],
  ]) {
    assert.throws(() => execute(account, action), { message });
    assert.deepEqual(account, original);
  }
});


test('keeps individual fills fixed and reconciles each entry to position and realized P&L', () => {
  const account = createAccount();
  execute(account, order('short', { leverage: 3 }));
  execute(account, order('short', { id: 'second', mark: 110, leverage: 2 }));
  const position = account.positions[0];
  const [first, second] = entriesFor(position);
  assert.notEqual(first.entry, second.entry);
  near(realizedProfit(account), 0);
  const mark = 95;
  const sum = entriesFor(position).reduce((total, entry) =>
    total + previewClose({ ...entry, side: position.side }, mark).net, 0);
  near(sum, previewClose(position, mark).net);
  execute(account, order('short', { id: 'partial', fraction: 0.5, mark }));
  const [remainingFirst, remainingSecond] = entriesFor(position);
  near(remainingFirst.entry, first.entry);
  near(remainingSecond.entry, second.entry);
  near(remainingFirst.quantity, first.quantity / 2);
  near(realizedProfit(account), sum / 2);
});

test('older saved positions retain their average and are carried into later entries', () => {
  const account = createAccount();
  execute(account, order('long'));
  const position = account.positions[0];
  delete position.entries;
  const average = position.entry;
  execute(account, order('long', { id: 'later', mark: 110 }));
  assert.equal(entriesFor(position).length, 2);
  assert.equal(entriesFor(position)[0].id, 'legacy');
  near(entriesFor(position)[0].entry, average);
});

test('market close of one entry releases its own margin and preserves other entries', () => {
  const account = createAccount();
  execute(account, order('long', { leverage: 3 }));
  execute(account, order('long', { id: 'later', amount: 150, mark: 110, leverage: 2 }));
  const [first, second] = entriesFor(account.positions[0]);
  const expected = previewClose({ ...first, side: 'long' }, 105).net;
  execute(account, order('long', { id: 'exit', entryId: first.id, mark: 105 }));
  assert.deepEqual(entriesFor(account.positions[0]), [second]);
  near(account.positions[0].margin, 150);
  near(account.positions[0].entry, second.entry);
  near(realizedProfit(account), expected);
  near(account.fills[0].net, expected);
  assert.equal(account.fills[0].close, true);
});

test('older entries without per-entry margin preserve total balance when individually closed', () => {
  const account = createAccount();
  execute(account, order('short', { leverage: 3 }));
  execute(account, order('short', { id: 'later', mark: 105, leverage: 4 }));
  for (const entry of account.positions[0].entries) delete entry.margin;
  const expected = previewClose(account.positions[0], 95).net;
  execute(account, order('short', { id: 'exit-first', entryId: 'open', mark: 95 }));
  execute(account, order('short', { id: 'exit-last', entryId: 'later', mark: 95 }));
  assert.equal(account.positions.length, 0);
  near(account.cash - 10000, expected);
});
