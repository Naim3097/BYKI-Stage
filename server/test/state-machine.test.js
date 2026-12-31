// The order state machine (05 §4.2): every allowed transition with its effects, refusals
// with no effects, stale events, and the environment rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, STATUSES } from '../commerce/state-machine.js';
import { testConfig, my } from './helpers/setup.js';

const config = testConfig();
const NOW = my('2027-01-01T10:00:00');
const MIN = 60_000;

function order(patch = {}) {
  return {
    id: 1, orderNo: 'BYK-AAAAAA', status: 'pending_payment', provider: 'leanx', environment: 'test', locale: 'en',
    totalSen: 9900, paidSen: 0, refundedSen: 0, fulfilment: 'unfulfilled', reviewReason: null,
    createdAt: NOW - 5 * MIN, expiresAt: NOW + 25 * MIN, pendingSince: NOW - 5 * MIN, pendingNoticeAt: null,
    stockState: 'reserved', personalDataErasedAt: null, paidAt: null,
    items: [{ sku: 'byki-obd', quantity: 1, unitPriceSen: 8900, lineTotalSen: 8900 }],
    ...patch,
  };
}

function payment(patch = {}) {
  return { id: 10, attempt: 1, status: 'pending', amountSen: 9900, providerRef: 'BYK-AAAAAA-1', idempotencyKey: null, ...patch };
}

const stock = { sellLimit: 10, reserved: 1, sold: 0 };

function run(o, payments, event, now = NOW, s = stock, cfg = config) {
  return decide({ order: o, payments, stock: s }, event, now, cfg);
}

const paidResult = (patch = {}) => ({ state: 'paid', amountSen: 9900, reported: 'SUCCESS', feeByCustomer: false, ...patch });

test('status paid with the right amount: paid, stock reserved to sold, receipt and fulfilment emails', () => {
  const r = run(order(), [payment()], { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
  assert.equal(r.ok, true);
  assert.equal(r.plan.to, 'paid');
  assert.deepEqual(r.plan.stock, { op: 'reserve_to_sold', sku: 'byki-obd', quantity: 1 });
  assert.equal(r.plan.payment.set.status, 'paid');
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['payment_received', 'fulfilment_new_order']);
  assert.equal(r.plan.emails[1].toRole, 'fulfilment');
});

test('status paid from created and failed also reaches paid', () => {
  for (const status of ['created', 'failed']) {
    const r = run(order({ status }), [payment({ status: status === 'failed' ? 'failed' : 'initiated' })],
      { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
    assert.equal(r.plan.to, 'paid', status);
  }
});

test('status paid with a different amount: needs_review (amount_mismatch)', () => {
  const r = run(order(), [payment()], { type: 'status', paymentId: 10, result: paidResult({ amountSen: 9800 }), environment: 'test' });
  assert.equal(r.plan.to, 'needs_review');
  assert.equal(r.plan.order.reviewReason, 'amount_mismatch');
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['review_started']);
  assert.equal(r.plan.stock, null);
});

test('fee charged to the customer goes to review', () => {
  const r = run(order(), [payment()], { type: 'status', paymentId: 10, result: paidResult({ feeByCustomer: true }), environment: 'test' });
  assert.equal(r.plan.order.reviewReason, 'fee_by_customer');
});

test('paid after expires_at, or on an expired or cancelled order: needs_review', () => {
  const late = run(order(), [payment()], { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' }, NOW + 30 * MIN);
  assert.equal(late.plan.order.reviewReason, 'paid_after_expiry');
  const expired = run(order({ status: 'expired', stockState: 'released' }), [payment({ status: 'expired' })],
    { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
  assert.equal(expired.plan.order.reviewReason, 'paid_after_expiry');
  const cancelled = run(order({ status: 'cancelled', stockState: 'released' }), [payment({ status: 'expired' })],
    { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
  assert.equal(cancelled.plan.order.reviewReason, 'paid_after_cancel');
});

test('a test order ignores live answers, and the reverse', () => {
  const r = run(order(), [payment()], { type: 'status', paymentId: 10, result: paidResult(), environment: 'live' });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'environment_mismatch');
  const r2 = run(order({ environment: 'live' }), [payment()], { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
  assert.equal(r2.reason, 'environment_mismatch');
});

test('a second paid attempt on a paid order is marked duplicate; the order stays paid', () => {
  const o = order({ status: 'paid', paidSen: 9900, stockState: 'sold' });
  const r = run(o, [payment({ status: 'paid' }), payment({ id: 11, attempt: 2, status: 'pending' })],
    { type: 'status', paymentId: 11, result: paidResult(), environment: 'test' });
  assert.equal(r.plan.to, 'paid');
  assert.equal(r.plan.payment.set.status, 'duplicate');
  assert.equal(r.outcome, 'duplicate');
  assert.equal(r.plan.stock, null);
  assert.deepEqual(r.plan.emails, []);
});

test('the same paid answer twice is ignored (already recorded)', () => {
  const o = order({ status: 'paid', paidSen: 9900, stockState: 'sold' });
  const r = run(o, [payment({ status: 'paid' })], { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'already_recorded');
});

test('a refunded order with a replayed paid answer changes nothing', () => {
  const o = order({ status: 'refunded', paidSen: 9900, refundedSen: 9900, stockState: 'sold' });
  const r = run(o, [payment({ status: 'refunded' })], { type: 'status', paymentId: 10, result: paidResult(), environment: 'test' });
  assert.equal(r.ok, false);
});

test('pending: extends expiry to 24 hours after creation and queues the bank email once after 10 minutes', () => {
  const o = order({ pendingSince: NOW - 11 * MIN, createdAt: NOW - 11 * MIN });
  const r = run(o, [payment()], { type: 'status', paymentId: 10, result: { state: 'pending', reported: 'PENDING' }, environment: 'test' });
  assert.equal(r.plan.to, 'pending_payment');
  assert.equal(r.plan.order.expiresAt, o.createdAt + 24 * 60 * MIN);
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['payment_pending']);
  const again = run({ ...o, expiresAt: r.plan.order.expiresAt, pendingNoticeAt: NOW }, [payment()],
    { type: 'status', paymentId: 10, result: { state: 'pending', reported: 'PENDING' }, environment: 'test' });
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'no_change');
});

test('pending on a created order whose create call failed moves it to pending_payment', () => {
  const r = run(order({ status: 'created' }), [payment({ status: 'error' })],
    { type: 'status', paymentId: 10, result: { state: 'pending', reported: 'PENDING' }, environment: 'test' });
  assert.equal(r.plan.to, 'pending_payment');
  assert.equal(r.plan.payment.set.status, 'pending');
});

test('failed: pending_payment to failed; stale failure for an older attempt does not move the order', () => {
  const r = run(order(), [payment()], { type: 'status', paymentId: 10, result: { state: 'failed', reported: 'FAILED' }, environment: 'test' });
  assert.equal(r.plan.to, 'failed');
  const older = run(order(), [payment({ status: 'pending' }), payment({ id: 11, attempt: 2 })],
    { type: 'status', paymentId: 10, result: { state: 'failed', reported: 'FAILED' }, environment: 'test' });
  assert.equal(older.plan.to, 'pending_payment');
  assert.equal(older.plan.payment.set.status, 'failed');
});

test('unknown after a verified callback sends an open order to review; otherwise ignored', () => {
  const r = run(order(), [payment()], { type: 'status', paymentId: 10, result: { state: 'unknown', reported: 'WEIRD' }, environment: 'test', afterVerifiedCallback: true });
  assert.equal(r.plan.order.reviewReason, 'unknown_status');
  const r2 = run(order(), [payment()], { type: 'status', paymentId: 10, result: { state: 'unknown', reported: 'WEIRD' }, environment: 'test' });
  assert.equal(r2.ok, false);
});

test('provider accepted: created to pending_payment; manual queues the how-to-pay email', () => {
  const r = run(order({ status: 'created', provider: 'manual' }), [payment({ status: 'initiated' })], { type: 'provider_accepted', paymentId: 10 });
  assert.equal(r.plan.to, 'pending_payment');
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['order_received_transfer']);
  const leanx = run(order({ status: 'created' }), [payment({ status: 'initiated' })], { type: 'provider_accepted', paymentId: 10, paymentUrl: 'https://payment.leanx.dev/x' });
  assert.deepEqual(leanx.plan.emails, []);
  assert.equal(leanx.plan.payment.set.paymentUrl, 'https://payment.leanx.dev/x');
  const stale = run(order(), [payment({ status: 'pending' })], { type: 'provider_accepted', paymentId: 10 });
  assert.equal(stale.ok, false);
});

test('provider failed: the attempt becomes error and the order stays created', () => {
  const r = run(order({ status: 'created' }), [payment({ status: 'initiated' })], { type: 'provider_failed', paymentId: 10, code: 'timeout' });
  assert.equal(r.plan.to, 'created');
  assert.equal(r.plan.payment.set.status, 'error');
});

test('expire: open orders past expires_at expire and release stock; transfer orders get an email', () => {
  const r = run(order({ provider: 'manual' }), [payment()], { type: 'expire' }, NOW + 26 * MIN);
  assert.equal(r.plan.to, 'expired');
  assert.deepEqual(r.plan.stock, { op: 'release', sku: 'byki-obd', quantity: 1 });
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['order_expired']);
  const online = run(order(), [payment()], { type: 'expire' }, NOW + 26 * MIN);
  assert.deepEqual(online.plan.emails, []);
  assert.equal(run(order(), [payment()], { type: 'expire' }, NOW).reason, 'not_due');
  assert.equal(run(order({ status: 'paid' }), [payment()], { type: 'expire' }, NOW + 26 * MIN).reason, 'not_open');
});

test('buyer cancel: manual created or pending_payment only', () => {
  assert.equal(run(order({ provider: 'manual' }), [payment()], { type: 'buyer_cancel' }).plan.to, 'cancelled');
  assert.equal(run(order({ provider: 'leanx' }), [payment()], { type: 'buyer_cancel' }).ok, false);
  assert.equal(run(order({ provider: 'manual', status: 'paid' }), [payment()], { type: 'buyer_cancel' }).reason, 'already_paid');
});

test('retry: from failed before expiry and under 5 attempts adds an attempt; replays and limits refused', () => {
  const failed = order({ status: 'failed' });
  const r = run(failed, [payment({ status: 'failed' })], { type: 'retry', idempotencyKey: 'k1' });
  assert.equal(r.plan.newPayment.idempotencyKey, 'k1');
  assert.equal(run(failed, [payment({ status: 'failed', idempotencyKey: 'k1' })], { type: 'retry', idempotencyKey: 'k1' }).reason, 'replay');
  assert.equal(run(failed, [payment({ status: 'failed' })], { type: 'retry', idempotencyKey: 'k2' }, NOW + 60 * MIN).reason, 'expired');
  const five = [1, 2, 3, 4, 5].map((n) => payment({ id: n, attempt: n, status: 'failed' }));
  assert.equal(run(failed, five, { type: 'retry', idempotencyKey: 'k3' }).reason, 'attempts_exhausted');
  assert.equal(run(order(), [payment()], { type: 'retry', idempotencyKey: 'k4' }).reason, 'not_allowed');
});

test('admin mark paid: manual and LeanX; exact amount pays; refused on a manual review and on paid', () => {
  const manual = order({ provider: 'manual' });
  const ok = run(manual, [payment()], { type: 'admin_mark_paid', amountSen: 9900, bankRef: 'R', actor: 'admin:T', actionKey: 'a1' });
  assert.equal(ok.plan.to, 'paid');
  assert.equal(ok.plan.event.actionKey, 'a1');
  assert.equal(ok.plan.payment.set.bankRef, 'R');
  assert.equal(ok.plan.payment.set.method, 'bank_transfer');
  assert.equal(ok.plan.event.detail.method, 'bank_transfer');
  const leanx = run(order(), [payment()], { type: 'admin_mark_paid', amountSen: 9900, bankRef: 'LX-1' });
  assert.equal(leanx.plan.to, 'paid');
  assert.equal(leanx.plan.payment.set.method, 'leanx_portal');
  assert.equal(leanx.plan.event.detail.method, 'leanx_portal');
  assert.deepEqual(leanx.plan.stock, { op: 'reserve_to_sold', sku: 'byki-obd', quantity: 1 });
  const lateLeanx = run(order({ status: 'expired', stockState: 'released' }), [payment({ status: 'expired' })], { type: 'admin_mark_paid', amountSen: 9900 });
  assert.equal(lateLeanx.plan.order.reviewReason, 'paid_after_expiry');
  assert.equal(lateLeanx.plan.payment.set.method, 'leanx_portal');
  assert.equal(run(order({ provider: 'other' }), [payment()], { type: 'admin_mark_paid', amountSen: 9900 }).reason, 'not_allowed');
  assert.equal(run(order({ provider: 'manual', status: 'needs_review' }), [payment()], { type: 'admin_mark_paid', amountSen: 9900 }).reason, 'not_allowed');
  assert.equal(run(order({ provider: 'manual', status: 'paid' }), [payment({ status: 'paid' })], { type: 'admin_mark_paid', amountSen: 9900 }).reason, 'already_paid');
});

test('admin mark paid closes a LeanX review that has no money recorded', () => {
  const review = order({ status: 'needs_review', reviewReason: 'unknown_status' });
  const mark = (o, payments, amountSen = 9900, s = stock) => run(o, payments,
    { type: 'admin_mark_paid', amountSen, bankRef: 'LX-REF', receivedOn: '2027-01-01', actor: 'admin:T', actionKey: 'm1' }, NOW, s);

  const paid = mark(review, [payment()]);
  assert.equal(paid.plan.to, 'paid');
  assert.equal(paid.plan.order.paidSen, 9900);
  assert.equal(paid.plan.order.reviewReason, null);
  assert.equal(paid.plan.order.stockState, 'sold');
  assert.deepEqual(paid.plan.stock, { op: 'reserve_to_sold', sku: 'byki-obd', quantity: 1 });
  assert.deepEqual(paid.plan.payment.from, ['initiated', 'pending', 'failed', 'error', 'expired']);
  assert.equal(paid.plan.payment.set.method, 'leanx_portal');
  assert.equal(paid.plan.event.detail.method, 'leanx_portal');
  assert.deepEqual(paid.plan.emails.map((e) => e.kind), ['payment_received', 'fulfilment_new_order']);

  const wrong = mark(review, [payment()], 9800);
  assert.equal(wrong.plan.to, 'needs_review');
  assert.equal(wrong.plan.order.reviewReason, 'amount_mismatch');
  assert.equal(wrong.plan.order.paidSen, 9800, 'money recorded, so Accept and Refund apply');
  assert.deepEqual(wrong.plan.emails, [], 'already under review: no second review email');
  assert.equal(wrong.plan.stock, null);

  assert.equal(mark(order({ status: 'needs_review', paidSen: 9800 }), [payment({ status: 'paid', paidAmountSen: 9800 })]).reason, 'not_allowed');

  const unread = mark(order({ status: 'needs_review', reviewReason: 'amount_mismatch' }), [payment({ status: 'paid', paidAmountSen: null })]);
  assert.equal(unread.plan.to, 'paid');
  assert.ok(unread.plan.payment.from.includes('paid'));
  assert.equal(unread.plan.payment.set.paidAmountSen, 9900);

  assert.equal(mark(review, [payment(), payment({ id: 11, attempt: 2, status: 'duplicate', paidAmountSen: 9900 })]).reason, 'not_allowed');
  assert.equal(mark(review, [payment({ status: 'refunded' }), payment({ id: 11, attempt: 2 })]).reason, 'not_allowed');
  assert.equal(mark(review, [payment({ status: 'paid', paidAmountSen: 9900 })]).reason, 'not_allowed', 'an amount was read: Accept or Refund');

  const none = mark(order({ status: 'needs_review', reviewReason: 'unknown_status', stockState: 'released' }), [payment()], 9900,
    { sellLimit: 1, reserved: 0, sold: 1 });
  assert.equal(none.plan.to, 'needs_review');
  assert.equal(none.plan.order.reviewReason, 'no_stock');
  assert.equal(none.plan.order.paidSen, 9900);
});

test('admin cancel closes a review with no money recorded and frees its unit once', () => {
  const review = order({ status: 'needs_review', reviewReason: 'unknown_status' });
  const cancel = (o, payments) => run(o, payments, { type: 'admin_cancel', reason: 'No payment in the LeanX portal', actor: 'admin:T', actionKey: 'c1' });
  const r = cancel(review, [payment()]);
  assert.equal(r.plan.to, 'cancelled');
  assert.deepEqual(r.plan.stock, { op: 'release', sku: 'byki-obd', quantity: 1 });
  assert.equal(r.plan.order.stockState, 'released');
  assert.equal(r.plan.expireOpenPayments, true);
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['order_cancelled']);
  assert.equal(r.plan.event.detail.reason, 'No payment in the LeanX portal');
  assert.equal(cancel(order({ status: 'needs_review', stockState: 'released' }), [payment({ status: 'expired' })]).plan.stock, null,
    'a unit already released is not released again');

  assert.equal(cancel(order({ status: 'needs_review', paidSen: 9800 }), [payment({ status: 'paid', paidAmountSen: 9800 })]).reason, 'not_allowed');
  assert.equal(cancel(review, [payment({ status: 'paid', paidAmountSen: null })]).reason, 'not_allowed');
  assert.equal(cancel(review, [payment(), payment({ id: 11, attempt: 2, status: 'duplicate' })]).reason, 'not_allowed');
  assert.equal(cancel(review, [payment({ status: 'refunded' })]).reason, 'not_allowed');
  assert.equal(cancel(order({ status: 'paid', paidSen: 9900 }), [payment({ status: 'paid' })]).reason, 'already_paid');
});

test('admin note: an event on the same status with the text cut to 500, and no other effect; refused once erased', () => {
  for (const status of STATUSES) {
    const r = run(order({ status }), [payment()], { type: 'admin_note', text: 'n'.repeat(600), actor: 'admin:T', actionKey: 'n1' });
    assert.equal(r.ok, true, status);
    assert.equal(r.outcome, 'applied:note');
    assert.equal(r.plan.to, status);
    assert.equal(r.plan.event.action, 'note');
    assert.equal(r.plan.event.actor, 'admin:T');
    assert.equal(r.plan.event.actionKey, 'n1');
    assert.equal(r.plan.event.detail.text, 'n'.repeat(500));
    assert.deepEqual(r.plan.order, {});
    assert.equal(r.plan.payment, null);
    assert.equal(r.plan.stock, null);
    assert.equal(r.plan.newPayment, null);
    assert.equal(r.plan.expireOpenPayments, false);
    assert.equal(r.plan.pioneer, null);
    assert.deepEqual(r.plan.emails, []);
  }
  const erased = run(order({ status: 'paid', personalDataErasedAt: NOW - MIN }), [payment({ status: 'paid' })], { type: 'admin_note', text: 'Packed' });
  assert.equal(erased.ok, false);
  assert.equal(erased.reason, 'erased');
  assert.equal(erased.plan, undefined);
});

test('provider failed keeps the refused payment page host, cut to 100 characters', () => {
  const host = `${'h'.repeat(120)}.example`;
  const r = run(order({ status: 'created' }), [payment({ status: 'initiated' })], { type: 'provider_failed', paymentId: 10, code: 'bad_payment_host', host });
  assert.equal(r.plan.event.action, 'payment_error');
  assert.deepEqual(r.plan.event.detail, { attempt: 1, code: 'bad_payment_host', host: host.slice(0, 100) });
  const plain = run(order({ status: 'created' }), [payment({ status: 'initiated' })], { type: 'provider_failed', paymentId: 10, code: 'timeout' });
  assert.deepEqual(plain.plan.event.detail, { attempt: 1, code: 'timeout' });
});

test('paying an order whose stock was released re-takes stock, or reviews when none is left', () => {
  const released = order({ provider: 'manual', status: 'expired', stockState: 'released', paidSen: 9900, status2: null });
  const review = run({ ...released, status: 'needs_review', reviewReason: 'paid_after_expiry' }, [payment({ status: 'paid' })], { type: 'admin_accept' });
  assert.deepEqual(review.plan.stock, { op: 'take_sold', sku: 'byki-obd', quantity: 1 });
  const full = run({ ...released, status: 'needs_review' }, [payment({ status: 'paid' })], { type: 'admin_accept' }, NOW, { sellLimit: 1, reserved: 0, sold: 1 });
  assert.equal(full.ok, false);
  assert.equal(full.reason, 'no_stock');
});

test('refunds: partial keeps paid, full refunds and retires the number; review orders need a full refund', () => {
  const paid = order({ status: 'paid', paidSen: 9900, stockState: 'sold' });
  const part = run(paid, [payment({ status: 'paid' })], { type: 'admin_refund', amountSen: 1000, actionKey: 'r1' });
  assert.equal(part.plan.to, 'paid');
  assert.equal(part.plan.order.refundedSen, 1000);
  const full = run(paid, [payment({ status: 'paid' })], { type: 'admin_refund', amountSen: 9900, actionKey: 'r2' });
  assert.equal(full.plan.to, 'refunded');
  assert.deepEqual(full.plan.pioneer, { op: 'retire', reason: 'refunded' });
  assert.equal(full.plan.stock, null, 'a refund never returns stock automatically');
  assert.equal(run(paid, [payment({ status: 'paid' })], { type: 'admin_refund', amountSen: 9901 }).reason, 'refund_exceeds_paid');
  const review = order({ status: 'needs_review', paidSen: 9800, stockState: 'reserved' });
  assert.equal(run(review, [payment({ status: 'paid' })], { type: 'admin_refund', amountSen: 100 }).reason, 'refund_must_be_full');
  const r = run(review, [payment({ status: 'paid' })], { type: 'admin_refund', amountSen: 9800 });
  assert.equal(r.plan.to, 'refunded');
  assert.deepEqual(r.plan.stock, { op: 'release', sku: 'byki-obd', quantity: 1 });
});

test('a duplicate payment is refunded by reference and the order is untouched', () => {
  const paid = order({ status: 'paid', paidSen: 9900, stockState: 'sold' });
  const dup = payment({ id: 11, attempt: 2, status: 'duplicate', paidAmountSen: 9900, providerRef: 'BYK-AAAAAA-2' });
  const r = run(paid, [payment({ status: 'paid' }), dup], { type: 'admin_refund', amountSen: 9900, paymentRef: 'BYK-AAAAAA-2', actionKey: 'd1' });
  assert.equal(r.plan.to, 'paid');
  assert.equal(r.plan.payment.set.status, 'refunded');
  assert.equal(r.plan.order.refundedSen, undefined);
});

test('ship: paid and unfulfilled only', () => {
  const r = run(order({ status: 'paid', stockState: 'sold' }), [payment({ status: 'paid' })], { type: 'admin_ship', courier: 'C', trackingNo: 'T' });
  assert.equal(r.plan.order.fulfilment, 'shipped');
  assert.deepEqual(r.plan.emails.map((e) => e.kind), ['order_shipped']);
  assert.equal(run(order(), [payment()], { type: 'admin_ship', courier: 'C', trackingNo: 'T' }).ok, false);
});

test('correct details: paid and unshipped, same zone only', () => {
  const paid = order({ status: 'paid', stockState: 'sold', deliveryZone: 'west' });
  const r = run(paid, [payment({ status: 'paid' })], { type: 'admin_correct', patch: { city: 'Shah Alam', deliveryZone: 'west' }, changed: ['city'] });
  assert.equal(r.plan.order.city, 'Shah Alam');
  assert.equal(r.plan.order.deliveryZone, undefined);
  assert.deepEqual(r.plan.event.detail, { fields: ['city'] });
  assert.equal(run(paid, [payment({ status: 'paid' })], { type: 'admin_correct', patch: { deliveryZone: 'east' }, changed: ['postcode'] }).reason, 'zone_change');
});

test('no event reaches paid from a callback claim or the browser: there is no such event', () => {
  for (const type of ['callback', 'callback_paid', 'redirect', 'browser_paid', 'paid']) {
    for (const status of STATUSES) {
      const r = run(order({ status }), [payment()], { type });
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'unknown_event');
    }
  }
});

test('every event refused in a state it does not apply to has no effects', () => {
  const pairs = [
    ['paid', { type: 'buyer_cancel' }], ['refunded', { type: 'admin_cancel' }], ['expired', { type: 'admin_ship', courier: 'C', trackingNo: 'T' }],
    ['cancelled', { type: 'retry', idempotencyKey: 'x' }], ['paid', { type: 'admin_accept' }], ['created', { type: 'admin_refund', amountSen: 1 }],
  ];
  for (const [status, event] of pairs) {
    const r = run(order({ status, provider: 'manual' }), [payment()], event);
    assert.equal(r.ok, false, `${status} ${event.type}`);
    assert.equal(r.plan, undefined);
  }
});
