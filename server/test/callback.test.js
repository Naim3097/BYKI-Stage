// POST /api/pay/leanx/callback through the handler (05 §9.8, §14.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, SECRETS } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';
import { callbackSignature } from '../commerce/tokens.js';

async function setup(tt, options = {}) {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch, ...options });
  tt.after(t.cleanup);
  const created = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(created.status, 201, created.text);
  assert.equal(created.json.next.type, 'redirect');
  const ref = `${created.json.orderNo}-1`;
  const sig = callbackSignature(SECRETS.CALLBACK_SECRET, ref);
  const post = (body, { s = sig, r = ref, ip } = {}) => t.call('POST', `/api/pay/leanx/callback?ref=${r}&sig=${s}`, { raw: body, origin: null, ip });
  return { t, lx, created: created.json, ref, sig, post };
}

/** Counts store calls by method name. */
function spyStore(store) {
  const counts = {};
  for (const name of Object.keys(store)) {
    if (typeof store[name] !== 'function') continue;
    const original = store[name];
    store[name] = (...args) => {
      counts[name] = (counts[name] ?? 0) + 1;
      return original(...args);
    };
  }
  return counts;
}

test('a good callback records one event, runs one status query and marks the order paid', async (tt) => {
  const { t, lx, created, ref, post } = await setup(tt);
  lx.pay(ref);
  const before = lx.statusCalls().length;
  const r = await post(lx.callbackBody(ref));
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  assert.equal(lx.statusCalls().length - before, 1);
  const s = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s.json.status, 'paid');
  const detail = await t.admin('GET', `/api/admin/orders/${created.orderNo}`);
  const events = detail.json.paymentEvents.filter((e) => e.source === 'callback');
  assert.equal(events.length, 1);
  assert.equal(events[0].signatureOk, true);
  assert.equal(events[0].outcome, 'applied:paid');
});

test('the callback claim alone never marks anything paid', async (tt) => {
  const { t, lx, created, ref, post } = await setup(tt);
  lx.setStatus(ref, 'PENDING'); // the status API disagrees with the SUCCESS claim
  const r = await post(lx.callbackBody(ref, { status: 'SUCCESS' }));
  assert.equal(r.status, 200);
  const s = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s.json.status, 'pending_payment');
});

test('the same callback three times gives one state change', async (tt) => {
  const { t, lx, created, ref, post } = await setup(tt);
  lx.pay(ref);
  const body = lx.callbackBody(ref);
  for (let i = 0; i < 3; i += 1) assert.equal((await post(body)).status, 200);
  const detail = await t.admin('GET', `/api/admin/orders/${created.orderNo}`);
  assert.equal(detail.json.events.filter((e) => e.toStatus === 'paid').length, 1);
  assert.equal(detail.json.paymentEvents.filter((e) => e.source === 'callback').length, 1);
  assert.equal(t.email.kinds().filter((k) => k === 'payment_received').length, 1);
});

test('a replay after a refund changes nothing', async (tt) => {
  const { t, lx, created, ref, post } = await setup(tt);
  lx.pay(ref);
  const body = lx.callbackBody(ref);
  await post(body);
  const refund = await t.admin('POST', `/api/admin/orders/${created.orderNo}/refund`, { body: { amountSen: 9900, method: 'leanx_portal', reference: 'RF1' } });
  assert.equal(refund.json.order.status, 'refunded');
  t.clock.advance(24 * 3600_000);
  // The same token again is a duplicate event; a new token for the same payment is checked
  // with the status API and finds the order refunded. Neither changes anything.
  assert.equal((await post(body)).status, 200);
  const again = await post(lx.callbackBody(ref, { amount: '99.0' }));
  assert.equal(again.status, 200);
  const s = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s.json.status, 'refunded');
  const detail = await t.admin('GET', `/api/admin/orders/${created.orderNo}`);
  assert.equal(detail.json.paymentEvents.filter((e) => e.source === 'callback').length, 2);
  assert.equal(detail.json.order.refundedSen, 9900);
});

test('bad sig: 404 without looking up any order or payment', async (tt) => {
  const { t, lx, ref, post } = await setup(tt);
  const counts = spyStore(t.store);
  const r = await post(lx.callbackBody(ref), { s: 'AAAAAAAAAAAAAAAAAAAAAA' });
  assert.equal(r.status, 404);
  assert.equal(counts.getPaymentByRef ?? 0, 0);
  assert.equal(counts.recordPaymentEvent ?? 0, 0);
  assert.equal(counts.transition ?? 0, 0);
  const missing = await t.call('POST', '/api/pay/leanx/callback', { raw: '{}', origin: null });
  assert.equal(missing.status, 404);
});

test('bad JWT: 401; malformed JSON: 400', async (tt) => {
  const { lx, ref, post } = await setup(tt);
  assert.equal((await post(lx.callbackBody(ref, { key: 'not-the-hash-key' }))).status, 401);
  assert.equal((await post(lx.callbackBody(ref, { alg: 'HS512' }))).status, 401);
  assert.equal((await post('{"data": 5')).status, 400);
  assert.equal((await post('{"nodata": true}')).status, 400);
});

test('a status query failing after a recorded callback still answers 200 and leaves the payment first for reconcile', async (tt) => {
  const { t, lx, created, ref, post } = await setup(tt);
  lx.pay(ref);
  lx.mode.status = 'http_500';
  const r = await post(lx.callbackBody(ref));
  assert.equal(r.status, 200);
  const detail = await t.admin('GET', `/api/admin/orders/${created.orderNo}`);
  assert.equal(detail.json.order.status, 'pending_payment');
  assert.equal(detail.json.order.payments[0].lastCheckedAt, null);
  assert.match(detail.json.paymentEvents.find((e) => e.source === 'callback').outcome, /^status_query_failed/);
  lx.mode.status = 'ok';
  await t.cron('reconcile');
  const s = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s.json.status, 'paid');
});

test('a database failure while recording answers 500, so LeanX retries', async (tt) => {
  const { t, lx, ref, post } = await setup(tt);
  t.store.recordPaymentEvent = async () => {
    throw new Error('connection terminated unexpectedly');
  };
  const r = await post(lx.callbackBody(ref));
  assert.ok(r.status === 500 || r.status === 503, `status ${r.status}`);
});

test('bad signatures are rate limited per address: 30 a minute, then 429', async (tt) => {
  const { lx, ref, post } = await setup(tt);
  const body = lx.callbackBody(ref);
  for (let i = 0; i < 30; i += 1) assert.equal((await post(body, { s: 'bad', ip: '198.51.100.7' })).status, 404);
  const r = await post(body, { s: 'bad', ip: '198.51.100.7' });
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  assert.equal((await post(body, { ip: '198.51.100.8' })).status, 200, 'another address is not blocked');
});

test('20 bad callbacks in an hour alert the owner once', async (tt) => {
  const { t, lx, ref, post } = await setup(tt);
  const body = lx.callbackBody(ref);
  for (let i = 0; i < 25; i += 1) await post(body, { s: 'bad' });
  const alerts = t.email.sent.filter((m) => m.idempotencyKey.startsWith('alert:bad_callbacks'));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].subject, /BYKI store alert/);
  assert.deepEqual(alerts[0].to, ['owner@example.test']);
});

test('with LeanX not configured the callback route answers 404', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/pay/leanx/callback?ref=BYK-7K3M9Q-1&sig=x', { raw: '{}', origin: null });
  assert.equal(r.status, 404);
});
