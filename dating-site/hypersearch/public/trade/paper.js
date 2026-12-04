export const STARTING_CASH = 10_000;
export const FEE = 0.001;
export const SLIPPAGE = 0.0005;
const find = (state, key, side) => state.positions.find(p => p.key === key && p.side === side);
const direction = side => side === 'short' ? -1 : 1;

export function createAccount() {
  return { cash: STARTING_CASH, positions: [], fills: [] };
}

export function entriesFor(position) {
  return position.entries ?? [{
    id: 'legacy',
    entry: position.entry,
    quantity: position.quantity,
    openFees: position.openFees,
  }];
}

export function realizedProfit(state) {
  return state.cash - STARTING_CASH + state.positions.reduce(
    (sum, position) => sum + position.margin + position.openFees, 0,
  );
}

export function previewClose(position, mark, fraction = 1) {
  const quantity = position.quantity * fraction;
  const exposure = direction(position.side);
  const price = mark * (1 - exposure * SLIPPAGE);
  const fee = price * quantity * FEE;
  const gross = (price - position.entry) * quantity * exposure;
  return { price, quantity, fee, gross, net: gross - fee - position.openFees * fraction };
}

export function breakEven(position) {
  const exposure = direction(position.side);
  return (position.entry + exposure * position.openFees / position.quantity)
    / ((1 - exposure * FEE) * (1 - exposure * SLIPPAGE));
}

export function execute(state, order) {
  const { key, side, mark, amount, leverage, fraction, id, time } = order;
  if (state.fills.some(fill => fill.id === id)) return;
  if (!Number.isFinite(mark) || mark <= 0 || !['spot', 'long', 'short'].includes(side)) throw Error('invalid');
  const position = find(state, key, side);
  let fill;
  if (fraction !== undefined) {
    if (!position || !Number.isFinite(fraction) || fraction <= 0 || fraction > 1) throw Error('noPosition');
    fill = previewClose(position, mark, fraction);
    const released = position.margin * fraction;
    state.cash += released + fill.gross - fill.fee;
    if (fraction === 1) {
      state.positions = state.positions.filter(item => item !== position);
    } else {
      position.entries = entriesFor(position).map(entry => ({
        ...entry,
        quantity: entry.quantity * (1 - fraction),
        openFees: entry.openFees * (1 - fraction),
      }));
      position.quantity *= 1 - fraction;
      position.margin -= released;
      position.openFees *= 1 - fraction;
    }
  } else {
    if (!Number.isFinite(amount) || amount < 1 || amount > 1000
      || !Number.isInteger(leverage) || leverage < 1 || leverage > 10
      || (side === 'spot' && leverage !== 1)) throw Error('invalid');
    const notional = amount * leverage;
    const fee = notional * FEE;
    if (state.cash < amount + fee) throw Error('balance');
    if ((position?.entry * position?.quantity || 0) + notional > 10_000) throw Error('limit');
    const price = mark * (1 + direction(side) * SLIPPAGE);
    const quantity = notional / price;
    const updated = position || { key, side, entry: 0, quantity: 0, margin: 0, openFees: 0 };
    updated.entries = position ? entriesFor(position) : [];
    updated.entries.push({ id, time, entry: price, quantity, openFees: fee });
    updated.entry = (updated.entry * updated.quantity + notional) / (updated.quantity + quantity);
    updated.quantity += quantity;
    updated.margin += amount;
    updated.openFees += fee;
    if (!position) state.positions.push(updated);
    state.cash -= amount + fee;
    fill = { price, quantity, fee, net: null };
  }
  state.fills.unshift({ id, time, key, side, close: fraction !== undefined, ...fill });
  if (state.fills.length > 500) state.fills.length = 500;
}
