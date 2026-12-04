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

function entriesWithMargin(position) {
  const entries = entriesFor(position);
  const unassigned = entries.filter(entry => !Number.isFinite(entry.margin));
  if (!unassigned.length) return entries;
  const residual = position.margin - entries.reduce((sum, entry) => sum + (entry.margin ?? 0), 0);
  const cost = unassigned.reduce((sum, entry) => sum + entry.entry * entry.quantity, 0);
  return entries.map(entry => Number.isFinite(entry.margin) ? entry : {
    ...entry, margin: residual * entry.entry * entry.quantity / cost,
  });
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
  const { key, side, mark, amount, leverage, fraction, entryId, id, time } = order;
  if (state.fills.some(fill => fill.id === id)) return;
  if (!Number.isFinite(mark) || mark <= 0 || !['spot', 'long', 'short'].includes(side)) throw Error('invalid');
  const position = find(state, key, side);
  let fill;
  if (entryId !== undefined) {
    if (!position) throw Error('noPosition');
    const entries = entriesWithMargin(position);
    const entry = entries.find(item => item.id === entryId);
    if (!entry) throw Error('noPosition');
    fill = previewClose({ ...entry, side }, mark);
    state.cash += entry.margin + fill.gross - fill.fee;
    const remaining = entries.filter(item => item !== entry);
    if (!remaining.length) state.positions = state.positions.filter(item => item !== position);
    else {
      position.entries = remaining;
      position.quantity = remaining.reduce((sum, item) => sum + item.quantity, 0);
      position.entry = remaining.reduce((sum, item) => sum + item.entry * item.quantity, 0) / position.quantity;
      position.margin = remaining.reduce((sum, item) => sum + item.margin, 0);
      position.openFees = remaining.reduce((sum, item) => sum + item.openFees, 0);
    }
  } else if (fraction !== undefined) {
    if (!position || !Number.isFinite(fraction) || fraction <= 0 || fraction > 1) throw Error('noPosition');
    fill = previewClose(position, mark, fraction);
    const released = position.margin * fraction;
    state.cash += released + fill.gross - fill.fee;
    if (fraction === 1) {
      state.positions = state.positions.filter(item => item !== position);
    } else {
      position.entries = entriesWithMargin(position).map(entry => ({
        ...entry,
        quantity: entry.quantity * (1 - fraction),
        openFees: entry.openFees * (1 - fraction),
        margin: entry.margin * (1 - fraction),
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
    updated.entries = position ? entriesWithMargin(position) : [];
    updated.entries.push({ id, time, entry: price, quantity, openFees: fee, margin: amount });
    updated.entry = (updated.entry * updated.quantity + notional) / (updated.quantity + quantity);
    updated.quantity += quantity;
    updated.margin += amount;
    updated.openFees += fee;
    if (!position) state.positions.push(updated);
    state.cash -= amount + fee;
    fill = { price, quantity, fee, net: null };
  }
  state.fills.unshift({ id, time, key, side, close: fraction !== undefined || entryId !== undefined, ...fill });
  if (state.fills.length > 500) state.fills.length = 500;
}
