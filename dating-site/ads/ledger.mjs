import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

export function openLedger(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS operations (
      id TEXT PRIMARY KEY, reason TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) STRICT;
    CREATE TABLE IF NOT EXISTS postings (
      operation TEXT NOT NULL REFERENCES operations(id),
      account TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount != 0),
      PRIMARY KEY(operation, account)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS posting_account ON postings(account);
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY, advertiser TEXT NOT NULL, title TEXT NOT NULL,
      instruction TEXT NOT NULL, reward INTEGER NOT NULL CHECK(reward > 0),
      slots INTEGER NOT NULL CHECK(slots > 0), fee INTEGER NOT NULL CHECK(fee >= 0)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS reports (
      campaign TEXT NOT NULL REFERENCES campaigns(id), worker TEXT NOT NULL,
      deadline INTEGER NOT NULL, evidence TEXT,
      status TEXT NOT NULL CHECK(status IN ('reserved','submitted','approved','rejected')),
      PRIMARY KEY(campaign, worker)
    ) STRICT;
  `);
  // All amounts are test-only units of EUR × 10,000.
  const maximum = 1000000000000;
  function amount(value) {
    if (!Number.isSafeInteger(value) || value <= 0 || value > maximum) throw Error('Invalid amount');
    return value;
  }
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const balance = account => db.prepare('SELECT coalesce(sum(amount), 0) AS value FROM postings WHERE account = ?').get(account).value;
  const budget = id => 'advertiser:' + id;
  const escrow = id => 'escrow:' + id;
  const earnings = id => 'worker:' + id;
  function move(id, reason, entries) {
    if (entries.reduce((sum, entry) => sum + entry[1], 0) !== 0) throw Error('Unbalanced operation');
    db.prepare('INSERT INTO operations (id, reason) VALUES (?, ?)').run(id, reason);
    const insert = db.prepare('INSERT INTO postings VALUES (?, ?, ?)');
    for (const [account, value] of entries.filter(entry => entry[1] !== 0)) {
      const next = balance(account) + value;
      if ((!Number.isSafeInteger(next) || Math.abs(next) > maximum) || (account !== 'test-source' && next < 0))
        throw Error('Insufficient funds or account limit');
      insert.run(id, account, value);
    }
  }
  const campaign = id => {
    const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
    if (!row) throw Error('Campaign not found');
    return row;
  };
  return {
    close: () => db.close(),
    balances: id => ({ advertising: balance(budget(id)), earnings: balance(earnings(id)) }),
    issueTestCredit(advertiser, value, operationId) {
      amount(value);
      return transaction(() => move('credit:' + operationId, 'Test credit', [['test-source', -value], [budget(advertiser), value]]));
    },
    create({advertiser, title, instruction, reward, slots}) {
      amount(reward);
      if (!Number.isSafeInteger(slots) || slots < 1 || slots > 10000) throw Error('Invalid slot count');
      if (typeof title !== 'string' || !title.trim() || title.length > 120 ||
          typeof instruction !== 'string' || !instruction.trim() || instruction.length > 10000) throw Error('Invalid campaign text');
      const fee = Math.ceil(reward * 3 / 7);
      const cost = amount((reward + fee) * slots);
      return transaction(() => {
        const id = randomUUID();
        db.prepare('INSERT INTO campaigns VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, advertiser, title, instruction, reward, slots, fee);
        move('campaign:' + id, 'Reserve campaign budget', [[budget(advertiser), -cost], [escrow(id), cost]]);
        return {id, cost, fee};
      });
    },
    reserve(id, worker, now = Date.now()) {
      return transaction(() => {
        const task = campaign(id);
        if (task.advertiser === worker) throw Error('Cannot reserve own campaign');
        const active = db.prepare(`SELECT count(*) AS total FROM reports WHERE campaign = ?
          AND (status IN ('submitted','approved') OR (status = 'reserved' AND deadline > ?))`).get(id, now).total;
        if (active >= task.slots) throw Error('No available slots');
        db.prepare("DELETE FROM reports WHERE campaign = ? AND worker = ? AND status = 'reserved' AND deadline <= ?").run(id, worker, now);
        const deadline = now + 30 * 60 * 1000;
        db.prepare("INSERT INTO reports (campaign, worker, deadline, status) VALUES (?, ?, ?, 'reserved')").run(id, worker, deadline);
        return deadline;
      });
    },
    submit(id, worker, evidence, now = Date.now()) {
      if (typeof evidence !== 'string' || !evidence.trim() || evidence.length > 10000) throw Error('Invalid report');
      const updated = db.prepare(`UPDATE reports SET evidence = ?, status = 'submitted'
        WHERE campaign = ? AND worker = ? AND status = 'reserved' AND deadline > ?`).run(evidence, id, worker, now);
      if (updated.changes !== 1) throw Error('Reservation expired or report already submitted');
    },
    review(id, advertiser, worker, approved) {
      return transaction(() => {
        const task = campaign(id);
        if (task.advertiser !== advertiser) throw Error('Campaign access denied');
        if (typeof approved !== 'boolean') throw Error('Invalid review decision');
        const updated = db.prepare(`UPDATE reports SET status = ? WHERE campaign = ? AND worker = ? AND status = 'submitted'`)
          .run(approved ? 'approved' : 'rejected', id, worker);
        if (updated.changes !== 1) throw Error('No report awaiting review');
        if (approved) {
          move('reward:' + id + ':' + worker, 'Approved report', [
            [escrow(id), -(task.reward + task.fee)],
            [earnings(worker), task.reward],
            ['platform', task.fee]
          ]);
        }
      });
    },
    audit() {
      return db.prepare('SELECT operation, sum(amount) AS difference FROM postings GROUP BY operation HAVING difference != 0').all();
    }
  };
}
