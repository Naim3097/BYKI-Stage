// Order creation, idempotency, provider failure and retry (05 §9.3, §9.4, §9.7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeApp, orderBody, testEnv, SECRETS } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';
import { callbackSignature } from '../commerce/tokens.js';
import { runTransition, startPayment } from '../commerce/orders.js';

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
  assert.match(call.body.callback_url, /^http:\/\/localhost:5190\/api\/pay\/leanx\/callback\/BYK-[0-9A-Z]{6}-1\/[A-Za-z0-9_-]{22}$/);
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

test('the callback URL sent to LeanX is in path form; a callback to exactly that URL confirms the payment', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 201, r.text);
  const ref = `${r.json.orderNo}-1`;
  const sent = new URL(lx.createCalls()[0].body.callback_url);
  assert.equal(sent.search, '', 'no query: nothing for LeanX to add to or drop');
  assert.equal(sent.pathname, `/api/pay/leanx/callback/${ref}/${callbackSignature(SECRETS.CALLBACK_SECRET, ref)}`);
  lx.pay(ref);
  const cb = await t.call('POST', `${sent.pathname}${sent.search}`, { raw: lx.callbackBody(ref), origin: null });
  assert.equal(cb.status, 200, cb.text);
  assert.deepEqual(cb.json, { ok: true });
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  assert.equal(detail.json.order.status, 'paid');
  assert.equal(detail.json.paymentEvents.filter((e) => e.source === 'callback')[0].outcome, 'applied:paid');
});

test('the path-form callback also confirms a payment as the /api rewrite delivers it', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const ref = `${r.json.orderNo}-1`;
  const sent = new URL(lx.createCalls()[0].body.callback_url);
  lx.pay(ref);
  const cb = await t.call('POST', `/api?path=${sent.pathname.slice('/api/'.length)}`, { raw: lx.callbackBody(ref), origin: null });
  assert.equal(cb.status, 200, cb.text);
  assert.equal((await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`)).json.order.status, 'paid');
  const bad = await t.call('POST', `/api/pay/leanx/callback/${ref}/AAAAAAAAAAAAAAAAAAAAAA`, { raw: lx.callbackBody(ref), origin: null });
  assert.equal(bad.status, 404, 'a wrong signature in the path is refused');
});

test('on Preview with the bypass secret, the bypass is the callback URL\'s only query', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  lx.mode.create = 'http_500';
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 502);
  const view = await t.store.getOrderByPublicId(r.json.publicId);
  const base = await t.app.context();
  const retry = await runTransition(base, view.id, { type: 'retry', idempotencyKey: null, actor: 'buyer' });
  assert.equal(retry.applied, true);
  const seen = [];
  const ctx = {
    ...base,
    env: testEnv({ ...LEANX_ENV, VERCEL_ENV: 'preview', VERCEL_AUTOMATION_BYPASS_SECRET: 'test-bypass-value-not-real' }),
    provider: () => ({ createPayment: async (args) => { seen.push(args); return { type: 'redirect', url: 'https://payment.leanx.dev/collection?id=x', billNo: null }; } }),
  };
  const started = await startPayment(ctx, retry.view, retry.createdPayment);
  assert.equal(started.ok, true);
  const ref = `${r.json.orderNo}-2`;
  const sig = callbackSignature(SECRETS.CALLBACK_SECRET, ref);
  assert.equal(seen[0].callbackUrl, `http://localhost:5190/api/pay/leanx/callback/${ref}/${sig}?x-vercel-protection-bypass=test-bypass-value-not-real`);
  assert.equal(new URL(seen[0].returnUrl).searchParams.has('x-vercel-protection-bypass'), false, 'never on the return URL');
});

test('a refused payment page host shows in the order events and the log: the host only', async (tt) => {
  const lines = [];
  const log = { info() {}, warn: (f) => lines.push(f), error: (f) => lines.push(f), scrub: (s) => s };
  const { t, lx } = await leanxApp(tt, { log });
  lx.mode.create = 'bad_host';
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 502);
  assert.equal(r.json.error, 'provider_unavailable');
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  const ev = detail.json.events.find((e) => e.action === 'payment_error');
  assert.deepEqual(ev.detail, { attempt: 1, code: 'bad_payment_host', host: 'payment.leanx.dev.evil.example' });
  const line = lines.find((l) => l.msg === 'provider_create_failed');
  assert.equal(line.host, 'payment.leanx.dev.evil.example');
  assert.equal(JSON.stringify(lines).includes('collection?id='), false, 'never the path or query');
});

test('a LeanX review with no money: cancel frees its unit once; mark paid from the portal pays and sells the unit', async (tt) => {
  const { t, lx } = await leanxApp(tt);
  const stock = async () => (await t.admin('GET', '/api/admin/store')).json.stock;
  const toReview = async (email) => {
    const r = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email } }), key: true });
    assert.equal(r.status, 201, r.text);
    const ref = `${r.json.orderNo}-1`;
    lx.setStatus(ref, 'Weird'); // a status word nobody knows, after a verified callback
    const cb = await t.call('POST', `/api/pay/leanx/callback/${ref}/${callbackSignature(SECRETS.CALLBACK_SECRET, ref)}`, { raw: lx.callbackBody(ref), origin: null });
    assert.equal(cb.status, 200, cb.text);
    const d = (await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`)).json.order;
    assert.equal(d.status, 'needs_review');
    assert.equal(d.reviewReason, 'unknown_status');
    return r.json;
  };
  const a = await toReview('a@example.test');
  const b = await toReview('b@example.test');
  assert.equal((await stock()).reserved, 2);

  const cancel = await t.admin('POST', `/api/admin/orders/${a.orderNo}/cancel`, { body: { reason: 'No payment in the LeanX portal' } });
  assert.equal(cancel.status, 200, cancel.text);
  assert.equal(cancel.json.order.status, 'cancelled');
  assert.equal((await stock()).reserved, 1);
  const again = await t.admin('POST', `/api/admin/orders/${a.orderNo}/cancel`, { body: { reason: 'Again' } });
  assert.equal(again.status, 409);
  assert.equal((await stock()).reserved, 1, 'the unit is freed once');
  assert.ok(t.email.kinds().includes('order_cancelled'));

  const paid = await t.admin('POST', `/api/admin/orders/${b.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'LX-PORTAL-1', receivedOn: '2027-01-01' } });
  assert.equal(paid.status, 200, paid.text);
  assert.equal(paid.json.order.status, 'paid');
  const s = await stock();
  assert.equal(s.reserved, 0);
  assert.equal(s.sold, 1);
  const detail = await t.admin('GET', `/api/admin/orders/${b.orderNo}`);
  assert.equal(detail.json.order.payments.at(-1).method, 'leanx_portal');
  assert.equal(detail.json.events.find((e) => e.toStatus === 'paid').detail.method, 'leanx_portal');

  // LeanX reports the cancelled order paid after all: reconcile asks about the expired attempt and opens a review.
  lx.pay(`${a.orderNo}-1`);
  t.clock.advance(31 * 60_000);
  await t.cron('reconcile');
  const late = (await t.admin('GET', `/api/admin/orders/${a.orderNo}`)).json.order;
  assert.equal(late.status, 'needs_review');
  assert.equal(late.reviewReason, 'paid_after_cancel');
  assert.equal((await stock()).reserved, 0, 'never below 0');
});
