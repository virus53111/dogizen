import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger} from './ledger.mjs';

const draft = {advertiser:'buyer', title:'UX review', instruction:'Describe the navigation', reward:7000, slots:1};

test('reserve funded campaign, review, and post reward once', t => {
  const ledger = openLedger();
  t.after(() => ledger.close());
  assert.throws(() => ledger.create(draft), /Insufficient/);
  ledger.issueTestCredit('buyer', 10000, 'funding-1');
  assert.throws(() => ledger.issueTestCredit('buyer', 10000, 'funding-1'), /UNIQUE/);
  const {id, cost, fee} = ledger.create(draft);
  assert.deepEqual({cost, fee}, {cost:10000, fee:3000});
  assert.equal(ledger.balances('buyer').advertising, 0);
  assert.throws(() => ledger.reserve(id,'buyer'), /own campaign/);
  ledger.reserve(id,'worker', 1000);
  assert.throws(() => ledger.reserve(id,'worker-2', 1001), /No available slots/);
  ledger.submit(id,'worker','The menu was easy to find.', 1002);
  assert.throws(() => ledger.review(id,'other','worker',true), /access denied/);
  ledger.review(id,'buyer','worker',true);
  assert.throws(() => ledger.review(id,'buyer','worker',true), /No report/);
  assert.equal(ledger.balances('worker').earnings, 7000);
  assert.deepEqual(ledger.audit(), []);
});

test('expired or rejected report does not consume or pay a slot', t => {
  const ledger = openLedger();
  t.after(() => ledger.close());
  ledger.issueTestCredit('buyer', 10000, 'funding-2');
  const {id} = ledger.create(draft);
  const expires = ledger.reserve(id,'first',0);
  assert.throws(() => ledger.submit(id,'first','Late report',expires), /expired/);
  ledger.reserve(id,'second',expires);
  ledger.submit(id,'second','Review this',expires + 1);
  ledger.review(id,'buyer','second',false);
  assert.equal(ledger.balances('second').earnings, 0);
  ledger.reserve(id,'third',expires + 2);
  ledger.submit(id,'third','Fresh report',expires + 3);
  ledger.review(id,'buyer','third',true);
  assert.deepEqual(ledger.audit(), []);
});
