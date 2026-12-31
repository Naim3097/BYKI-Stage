// The manual (transfer) flow end to end through the HTTP handlers (05 §8.2, §14.1, §14.3):
// order -> status -> admin mark paid -> shipped; wrong amount; expiry; late transfer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, TEST_FEES } from './helpers/setup.js';

const TOTAL = 8900 + TEST_FEES.west;

async function placeTransfer(t, overrides = {}) {
  const res = await t.call('POST', '/api/orders', { body: orderBody(overrides), key: true });
  assert.equal(res.status, 201, res.text);
  return res.json;
}

test('manual flow: order, transfer instructions, mark paid, mark shipped', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);

  const store = await t.call('GET', '/api/store?locale=en');
  assert.equal(store.status, 200);
  assert.equal(store.json.state, 'open');
  assert.equal(store.json.product.priceSen, 8900);
  assert.equal(store.json.product.priceRule, 'regular');
  assert.equal(store.json.payment.provider, 'manual');

  const created = await placeTransfer(t);
  assert.match(created.orderNo, /^BYK-[0-9A-HJKMNP-TV-Z]{6}$/);
  assert.equal(created.status, 'pending_payment');
  assert.deepEqual(created.next, { type: 'status' });
  assert.equal(created.statusUrl, `/checkout/status?order=${created.publicId}&t=${created.token}`);

  // Status page: test environment shows no real account.
  const s1 = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s1.status, 200);
  assert.equal(s1.json.status, 'pending_payment');
  assert.equal(s1.json.transfer.test, true);
  assert.equal(s1.json.transfer.accountNo, null);
  assert.equal(s1.json.transfer.reference, created.orderNo.replace('-', ''));
  assert.equal(s1.json.transfer.amountSen, TOTAL);
  assert.equal(s1.json.actions.cancel, true);
  assert.equal(s1.json.emailMasked, 'a*****@example.test');
  assert.equal(JSON.stringify(s1.json).includes('Aisyah'), false, 'status view carries no name');
  assert.deepEqual(t.email.kinds(), ['order_received_transfer']);
  assert.match(t.email.sent[0].subject, /please transfer RM99\.00/);

  // Stock: one reserved.
  const st = await t.admin('GET', '/api/admin/store');
  assert.equal(st.json.stock.reserved, 1);

  // Admin marks it paid with the exact amount.
  const paid = await t.admin('POST', `/api/admin/orders/${created.orderNo}/mark-paid`, {
    body: { amountSen: TOTAL, bankRef: 'MBB 123456', receivedOn: '2027-01-01' },
  });
  assert.equal(paid.status, 200, paid.text);
  assert.equal(paid.json.order.status, 'paid');
  const s2 = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s2.json.status, 'paid');
  assert.equal(s2.json.transfer, null);
  assert.deepEqual(t.email.kinds().sort(), ['fulfilment_new_order', 'order_received_transfer', 'payment_received']);
  const receipt = t.email.sent.find((m) => m.idempotencyKey.startsWith('payment_received'));
  assert.equal(receipt.subject, `BYKI order ${created.orderNo}: payment received`);
  assert.match(receipt.text, /Keep this email\. It is your receipt and your proof for warranty claims\./);
  assert.match(receipt.text, /Prices include all taxes\./);
  const st2 = await t.admin('GET', '/api/admin/store');
  assert.equal(st2.json.stock.reserved, 0);
  assert.equal(st2.json.stock.sold, 1);

  // To ship, then shipped.
  const list = await t.admin('GET', '/api/admin/orders?view=to_ship');
  assert.equal(list.json.rows.length, 1);
  const shipped = await t.admin('POST', `/api/admin/orders/${created.orderNo}/mark-shipped`, {
    body: { courier: 'Test Post', trackingNo: 'TP 123 456 MY' },
  });
  assert.equal(shipped.status, 200, shipped.text);
  const s3 = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s3.json.fulfilment, 'shipped');
  assert.equal(s3.json.shipment.trackingNo, 'TP123456MY');
  assert.equal(s3.json.shipment.trackingUrl, 'https://track.example.test/?n=TP123456MY');
  assert.ok(t.email.kinds().includes('order_shipped'));
  const again = await t.admin('POST', `/api/admin/orders/${created.orderNo}/mark-shipped`, { body: { courier: 'Test Post', trackingNo: 'X1' } });
  assert.equal(again.status, 409);
});

test('mark paid with a different amount goes to needs_review, then accept', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const created = await placeTransfer(t);
  const r = await t.admin('POST', `/api/admin/orders/${created.orderNo}/mark-paid`, {
    body: { amountSen: TOTAL + 100, bankRef: 'REF1', receivedOn: '2027-01-01' },
  });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.order.status, 'needs_review');
  assert.equal(r.json.order.reviewReason, 'amount_mismatch');
  assert.ok(t.email.kinds().includes('review_started'));
  const needs = await t.admin('GET', '/api/admin/orders?view=needs_action');
  assert.equal(needs.json.rows[0].orderNo, created.orderNo);
  const accepted = await t.admin('POST', `/api/admin/orders/${created.orderNo}/resolve`, { body: { action: 'accept' } });
  assert.equal(accepted.status, 200, accepted.text);
  assert.equal(accepted.json.order.status, 'paid');
  assert.equal(accepted.json.order.paidSen, TOTAL + 100);
});

test('expiry after 24 hours releases stock; a late transfer goes to review, then accept', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const created = await placeTransfer(t);
  t.clock.advance(24 * 3600_000 + 1000);
  const run = await t.cron('reconcile');
  assert.equal(run.status, 200, run.text);
  assert.equal(run.json.expiry.expired, 1);
  const s = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s.json.status, 'expired');
  assert.ok(t.email.kinds().includes('order_expired'));
  const st = await t.admin('GET', '/api/admin/store');
  assert.equal(st.json.stock.reserved, 0);

  const late = await t.admin('POST', `/api/admin/orders/${created.orderNo}/mark-paid`, {
    body: { amountSen: TOTAL, bankRef: 'LATE1', receivedOn: '2027-01-02' },
  });
  assert.equal(late.json.order.status, 'needs_review');
  assert.equal(late.json.order.reviewReason, 'paid_after_expiry');
  const ok = await t.admin('POST', `/api/admin/orders/${created.orderNo}/resolve`, { body: { action: 'accept' } });
  assert.equal(ok.json.order.status, 'paid');
  const st2 = await t.admin('GET', '/api/admin/store');
  assert.equal(st2.json.stock.sold, 1);
});

test('read-time expiry: the status read expires an overdue order without cron', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const created = await placeTransfer(t);
  t.clock.advance(25 * 3600_000);
  const s = await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token });
  assert.equal(s.json.status, 'expired');
});

test('buyer cancels an unpaid transfer order', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const created = await placeTransfer(t);
  const c = await t.call('POST', `/api/orders/${created.publicId}/cancel`, { body: {}, token: created.token });
  assert.equal(c.status, 200, c.text);
  assert.equal(c.json.status, 'cancelled');
  assert.ok(t.email.kinds().includes('order_cancelled'));
  const again = await t.call('POST', `/api/orders/${created.publicId}/cancel`, { body: {}, token: created.token });
  assert.equal(again.status, 409);
  assert.equal(again.json.error, 'not_allowed');
  const st = await t.admin('GET', '/api/admin/store');
  assert.equal(st.json.stock.reserved, 0);
});

test('a Malay order gets a /ms status link and Malay emails', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const created = await placeTransfer(t, { locale: 'ms' });
  assert.ok(created.statusUrl.startsWith('/ms/checkout/status?order='));
  assert.match(t.email.sent[0].subject, /^Pesanan BYK-/);
  assert.match(t.email.sent[0].html, /lang="ms"/);
});
