// Order creation, idempotency, provider failure and retry (05 §9.3, §9.4, §9.7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeApp, orderBody } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';

async function leanxApp(tt, options = {}) {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch, ...options });
  tt.after(t.cleanup);
  return { t, lx };
}

test('a LeanX order answers 201 with the payment link; the status view shows it pending', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.status, 'pending_payment');
  assert.equal(r.json.next.type, 'redirect');
  assert.ok(r.json.next.url.startsWith('https://payment.leanx.dev/'));
  const call = lx.createCalls()[0];
  assert.equal(call.body.redirect_url, `http://localhost:5190/checkout/status?order=${r.json.publicId}&t=${r.json.token}`);
  assert.match(call.body.callback_url, /^http:\/\/localhost:5190\/api\/pay\/leanx\/callback\?ref=BYK-[0-9A-Z]{6}-1&sig=[A-Za-z0-9_-]{22}$/);
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.status, 'pending_payment');
  assert.equal(s.json.actions.resumeUrl, r.json.next.url);
  assert.equal(s.json.checkAgainAfterMs, 3000);
});

test('same key and body: the same order and link, with no second provider call', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const key = crypto.randomUUID();
  const first = await t.call('POST', '/api/orders', { body: orderBody(), key });
  const second = await t.call('POST', '/api/orders', { body: orderBody(), key });
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.json.orderNo, first.json.orderNo);
  assert.equal(second.json.next.url, first.json.next.url);
  assert.equal(lx.createCalls().length, 1);
});

test('same key with another body: 409 idempotency_conflict', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const key = crypto.randomUUID();
  assert.equal((await t.call('POST', '/api/orders', { body: orderBody(), key })).status, 201);
  const r = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 18800 }), key });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'idempotency_conflict');
});

test('a double submit in parallel makes one order', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const key = crypto.randomUUID();
  const [a, b] = await Promise.all([
    t.call('POST', '/api/orders', { body: orderBody(), key }),
    t.call('POST', '/api/orders', { body: orderBody(), key }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal(a.json.orderNo, b.json.orderNo);
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all')).json.rows.length, 1);
});

test('provider failure leaves the order created with 502; the same key retries; /retry makes the next attempt', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  lx.mode.create = 'http_500';
  const key = crypto.randomUUID();
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key });
  assert.equal(r.status, 502);
  assert.equal(r.json.error, 'provider_unavailable');
  assert.ok(r.json.orderNo && r.json.publicId && r.json.token && r.json.statusUrl);
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.status, 'created');
  assert.equal(s.json.actions.retry, true);

  // The browser retries the same request: attempt 2.
  lx.mode.create = 'timeout';
  const again = await t.call('POST', '/api/orders', { body: orderBody(), key });
  assert.equal(again.status, 502);
  assert.equal(again.json.orderNo, r.json.orderNo);

  // The status page's "Try again": attempt 3 succeeds.
  lx.mode.create = 'ok';
  const retryKey = crypto.randomUUID();
  const retry = await t.call('POST', `/api/orders/${r.json.publicId}/retry`, { body: {}, key: retryKey, token: r.json.token });
  assert.equal(retry.status, 200, retry.text);
  assert.equal(retry.json.next.type, 'redirect');
  assert.equal(lx.createCalls().at(-1).search, `?invoice_no=${r.json.orderNo}-3`);
  // The same retry key replays without a new attempt.
  const replay = await t.call('POST', `/api/orders/${r.json.publicId}/retry`, { body: {}, key: retryKey, token: r.json.token });
  assert.equal(replay.status, 200);
  assert.equal(lx.createCalls().length, 3);
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  assert.deepEqual(detail.json.order.payments.map((p) => p.status), ['error', 'error', 'pending']);
});

test('retry is refused while a payment is pending, and after payment', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const pending = await t.call('POST', `/api/orders/${r.json.publicId}/retry`, { body: {}, key: true, token: r.json.token });
  assert.equal(pending.status, 409);
  assert.equal(pending.json.error, 'not_allowed');
  lx.pay(`${r.json.orderNo}-1`);
  await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  const paid = await t.call('POST', `/api/orders/${r.json.publicId}/retry`, { body: {}, key: true, token: r.json.token });
  assert.equal(paid.json.error, 'already_paid');
});

test('a failed payment can be tried again with a new bill', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  // UNCONFIRMED (U4): LeanX's failure value is unknown, so the adapter maps nothing to failed yet.
  // A failed attempt is simulated through the state machine's own event.
  const { runTransition } = await import('../commerce/orders.js');
  const ctx = await t.app.context();
  const view = await t.store.getOrderByPublicId(r.json.publicId);
  await runTransition(ctx, view.id, { type: 'status', paymentId: view.payments[0].id, result: { state: 'failed', reported: 'FAILED' }, environment: 'test' });
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.status, 'failed');
  assert.equal(s.json.actions.retry, true);
  const retry = await t.call('POST', `/api/orders/${r.json.publicId}/retry`, { body: {}, key: true, token: r.json.token });
  assert.equal(retry.status, 200, retry.text);
  assert.equal(retry.json.status, 'pending_payment');
  assert.equal(lx.createCalls().length, 2);
});

test('status reads: wrong token and unknown order give the same 404', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const wrong = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: 'AAAAAAAAAAAAAAAAAAAAAA' });
  const unknown = await t.call('GET', '/api/orders/AAAAAAAAAAAAAAAAAAAAAA', { token: r.json.token });
  assert.equal(wrong.status, 404);
  assert.deepEqual(wrong.json, unknown.json);
  const byQuery = await t.call('GET', `/api/orders/${r.json.publicId}?t=${r.json.token}`);
  assert.equal(byQuery.status, 200, 'the ?t= fallback');
  assert.equal(byQuery.headers.get('cache-control'), 'no-store');
  assert.equal(byQuery.headers.get('referrer-policy'), 'no-referrer');
});
