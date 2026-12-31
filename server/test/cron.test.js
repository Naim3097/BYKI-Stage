// The scheduled jobs (05 §9.9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, SECRETS } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';

const DAY = 24 * 3_600_000;

test('cron routes need the CRON_SECRET bearer; without CRON_SECRET they refuse everyone', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  assert.equal((await t.cron('reconcile', 'wrong')).status, 401);
  assert.equal((await t.call('GET', '/api/cron/reconcile', { origin: null })).status, 401);
  assert.equal((await t.cron('reconcile')).status, 200);
  assert.equal((await t.call('POST', '/api/cron/reconcile', { origin: null, headers: { authorization: `Bearer ${SECRETS.CRON_SECRET}` } })).status, 405);
  const none = await makeApp({ env: { CRON_SECRET: undefined } });
  tt.after(none.cleanup);
  assert.equal((await none.cron('reconcile')).status, 401);
});

test('reconcile finds a LeanX payment nobody told us about', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  lx.pay(`${r.json.orderNo}-1`);
  t.clock.advance(3 * 60_000);
  const run = await t.cron('reconcile');
  assert.equal(run.json.payments.checked, 1);
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  assert.equal(detail.json.order.status, 'paid');
  assert.equal(detail.json.paymentEvents.at(-1).source, 'reconcile');
  // Run twice: nothing changes the second time.
  t.clock.advance(3 * 60_000);
  await t.cron('reconcile');
  const again = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  assert.equal(again.json.events.length, detail.json.events.length);
});

test('a LeanX order still pending at the bank is kept up to 24 hours, then expires', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  lx.setStatus(`${r.json.orderNo}-1`, 'PENDING');
  t.clock.advance(31 * 60_000);
  await t.cron('reconcile');
  assert.equal((await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`)).json.order.status, 'pending_payment');
  t.clock.advance(DAY);
  await t.cron('reconcile');
  assert.equal((await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`)).json.order.status, 'expired');
  assert.equal((await t.admin('GET', '/api/admin/store')).json.stock.reserved, 0);
});

test('daily: the digest goes to the packer and the owner when something waits, once a day, with a CSV', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const quiet = await t.cron('daily');
  assert.equal(quiet.json.digest, 'nothing_waiting');
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  const first = await t.cron('daily');
  assert.equal(first.json.digest, 'queued');
  const second = await t.cron('daily');
  assert.equal(second.json.digest, 'already_queued');
  const digests = t.email.sent.filter((m) => m.idempotencyKey.startsWith('daily_digest:'));
  assert.equal(digests.length, 1);
  assert.deepEqual(digests[0].to.sort(), ['owner@example.test', 'packer@example.test']);
  assert.match(digests[0].subject, /1 to ship/);
  assert.equal(digests[0].attachments.length, 1);
  assert.match(digests[0].attachments[0].filename, /\.csv$/);
});

test('daily: retention runs and the run is recorded for the health page', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const run = await t.cron('daily');
  assert.equal(run.status, 200);
  assert.deepEqual(Object.keys(run.json.retention).sort(), ['erased', 'rateRows', 'rawCleared']);
  assert.equal(run.json.alert, null, 'every rule passes, so no alert');
  const health = await t.admin('GET', '/api/admin/health');
  assert.equal(health.json.cronRuns.find((c) => c.name === 'daily').ok, true);
});

test('daily alerts the owner once a day when a rule fails while COMMERCE_MODE is open', async (tt) => {
  // Resend chosen but no key: the email rule fails and the store reads closed. The test
  // app still has its capturing mailer, so the alert can be seen.
  const t = await makeApp({ env: { EMAIL_PROVIDER: 'resend' } });
  tt.after(t.cleanup);
  assert.deepEqual((await t.call('GET', '/api/store')).json, { state: 'closed' });
  const run = await t.cron('daily');
  assert.deepEqual(run.json.alert, ['email']);
  await t.cron('daily');
  const alerts = t.email.sent.filter((m) => m.idempotencyKey.startsWith('alert:rules_failing'));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].text, /email/);
  assert.deepEqual(alerts[0].to, ['owner@example.test']);
});

test('the storefront sweep frees a failed hold behind LeanX bills that may still be paid', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch, sellLimit: 4 });
  tt.after(t.cleanup);
  const open = [];
  for (const n of [1, 2, 3]) {
    const r = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: `lx${n}@example.test` } }), key: true });
    assert.equal(r.status, 201, r.text);
    open.push(r.json.orderNo);
  }
  t.clock.advance(60_000); // the failed order falls due after the three LeanX orders
  lx.mode.create = 'http_500';
  const failed = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'lx4@example.test' } }), key: true });
  assert.equal(failed.status, 502);
  const stock = async () => (await t.admin('GET', '/api/admin/store')).json.stock;
  const order = async (no) => (await t.admin('GET', `/api/admin/orders/${no}`)).json.order;
  assert.equal((await stock()).reserved, 4);
  assert.equal((await order(failed.json.orderNo)).payments[0].status, 'error');

  t.clock.advance(31 * 60_000); // past every expiry, all four units reserved
  const before = lx.statusCalls().length;
  const s = await t.call('GET', '/api/store');
  assert.equal(s.status, 200);
  assert.equal(lx.statusCalls().length, before, 'the sweep asks LeanX nothing');
  assert.equal((await order(failed.json.orderNo)).status, 'expired');
  assert.equal((await stock()).reserved, 3);
  for (const no of open) {
    const o = await order(no);
    assert.equal(o.status, 'pending_payment', no);
    assert.equal(o.payments[0].status, 'pending', no);
  }
});
