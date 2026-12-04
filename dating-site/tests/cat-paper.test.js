import assert from 'node:assert/strict';
import test from 'node:test';
import { createAccount, execute, breakEven, previewClose } from '../hypersearch/public/trade/paper.js';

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
