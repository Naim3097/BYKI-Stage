// One behaviour contract for every store (05 §10.1): the same flows, through the real
// handlers, must give the same answers on the file store and on Postgres.
// server/test/storage.contract.test.js runs it for the file store, and for Postgres when
// TEST_DATABASE_URL is set.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeApp, orderBody, TEST_FEES, WITH_LAUNCH } from './setup.js';
import { fakeLeanx, LEANX_ENV } from './leanx-fake.js';
import { callbackSignature } from '../../commerce/tokens.js';
import { SECRETS } from './setup.js';

const HOURS = 3_600_000;
const W = TEST_FEES.west;

/**
 * @param {string} label
 * @param {() => Promise<{ store: Object, cleanup?: Function }>} makeStore  a fresh, empty store
 * @param {{ skip?: string|false }} [options]
 */
export function storeContract(label, makeStore, { skip = false } = {}) {
  async function app(tt, options = {}) {
    const s = await makeStore();
    const t = await makeApp({ ...options, store: s.store });
    tt.after(async () => {
      t.cleanup();
      await s.cleanup?.();
    });
    return t;
  }

  const it = (name, fn) => test(`[${label}] ${name}`, { skip }, fn);

  it('health and an empty store', async (tt) => {
    const t = await app(tt, { sellLimit: null });
    const h = await t.store.health();
    assert.equal(h.ok, true);
    assert.equal(h.schemaVersion, '001');
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 0, reserved: 0, sold: 0 });
    assert.deepEqual(await t.store.getSettings(), { paused: false, pausedReason: null });
    assert.deepEqual((await t.call('GET', '/api/store')).json, { state: 'closed' });
  });

  it('manual flow: order, status, mark paid, to ship, shipped, CSV', async (tt) => {
    const t = await app(tt);
    const r = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W }), key: true });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.json.next.type, 'status', 'a transfer order goes to its status page');
    const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
    assert.equal(s.json.status, 'pending_payment');
    assert.equal(s.json.items[0].quantity, 2);
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 10, reserved: 2, sold: 0 });
    const paid = await t.admin('POST', `/api/admin/orders/${r.json.orderNo}/mark-paid`, { body: { amountSen: 2 * 8900 + W, bankRef: 'MBB1', receivedOn: '2027-01-01' } });
    assert.equal(paid.status, 200, paid.text);
    assert.equal(paid.json.order.status, 'paid');
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 10, reserved: 0, sold: 2 });
    const toShip = await t.admin('GET', '/api/admin/orders?view=to_ship');
    assert.deepEqual(toShip.json.rows.map((o) => o.orderNo), [r.json.orderNo]);
    const ship = await t.admin('POST', `/api/admin/orders/${r.json.orderNo}/mark-shipped`, { body: { courier: 'Test Post', trackingNo: 'TP 123' } });
    assert.equal(ship.json.order.fulfilment, 'shipped');
    assert.equal(ship.json.order.trackingNo, 'TP123');
    assert.equal((await t.admin('GET', '/api/admin/orders?view=to_ship')).json.rows.length, 0);
    assert.equal((await t.admin('GET', '/api/admin/orders?view=shipped')).json.rows.length, 1);
    const csv = await t.admin('GET', '/api/admin/export.csv');
    assert.match(csv.text, new RegExp(r.json.orderNo));
    const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
    assert.deepEqual(detail.json.events.map((e) => [e.actor, e.action, e.toStatus]), [
      ['buyer', 'created', 'created'], ['system', 'transition', 'pending_payment'],
      ['admin:Tester', 'transition', 'paid'], ['admin:Tester', 'shipped', 'paid'],
    ]);
    assert.ok(detail.json.emails.some((m) => m.kind === 'order_shipped' && m.status === 'sent'));
    assert.deepEqual(t.email.kinds().sort(), ['fulfilment_new_order', 'order_received_transfer', 'order_shipped', 'payment_received']);
  });

  it('LeanX flow: callback, duplicate callback, reconcile, retry after a provider failure', async (tt) => {
    const lx = fakeLeanx();
    const t = await app(tt, { env: LEANX_ENV, fetch: lx.fetch });
    lx.mode.create = 'http_500';
    const key = crypto.randomUUID();
    const failed = await t.call('POST', '/api/orders', { body: orderBody(), key });
    assert.equal(failed.status, 502);
    lx.mode.create = 'ok';
    const retry = await t.call('POST', `/api/orders/${failed.json.publicId}/retry`, { body: {}, key: true, token: failed.json.token });
    assert.equal(retry.status, 200, retry.text);
    const ref = `${failed.json.orderNo}-2`;
    assert.ok(await t.store.getPaymentByRef(ref));
    lx.pay(ref);
    const sig = callbackSignature(SECRETS.CALLBACK_SECRET, ref);
    const body = lx.callbackBody(ref);
    for (let i = 0; i < 3; i += 1) {
      const cb = await t.call('POST', `/api/pay/leanx/callback?ref=${ref}&sig=${sig}`, { raw: body, origin: null });
      assert.equal(cb.status, 200, cb.text);
    }
    const detail = await t.admin('GET', `/api/admin/orders/${failed.json.orderNo}`);
    assert.equal(detail.json.order.status, 'paid');
    assert.equal(detail.json.events.filter((e) => e.toStatus === 'paid').length, 1);
    assert.equal(detail.json.paymentEvents.filter((e) => e.source === 'callback').length, 1);
    assert.deepEqual(detail.json.order.payments.map((p) => p.status), ['error', 'paid']);

    const second = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'two@example.test', phone: '0191111111' } }), key: true });
    lx.pay(`${second.json.orderNo}-1`);
    t.clock.advance(3 * 60_000);
    const run = await t.cron('reconcile');
    // Also checked: the first order's failed attempt 1, in case a bill was made after all.
    assert.equal(run.json.payments.checked, 2);
    assert.equal((await t.admin('GET', `/api/admin/orders/${second.json.orderNo}`)).json.order.status, 'paid');
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 10, reserved: 0, sold: 2 });
  });

  it('pending at the bank: notice once, kept 24 hours, then expired with stock released', async (tt) => {
    const lx = fakeLeanx();
    const t = await app(tt, { env: LEANX_ENV, fetch: lx.fetch });
    const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
    lx.setStatus(`${r.json.orderNo}-1`, 'PENDING');
    t.clock.advance(11 * 60_000);
    await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
    t.clock.advance(20 * 60_000);
    await t.cron('reconcile');
    assert.equal(t.email.kinds().filter((k) => k === 'payment_pending').length, 1);
    assert.equal((await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`)).json.order.status, 'pending_payment');
    t.clock.advance(24 * HOURS);
    await t.cron('reconcile');
    assert.equal((await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`)).json.order.status, 'expired');
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 10, reserved: 0, sold: 0 });
  });

  it('stock, launch cap and idempotency', async (tt) => {
    const t = await app(tt, { sellLimit: 4, config: WITH_LAUNCH });
    const key = crypto.randomUUID();
    const [a, b] = await Promise.all([
      t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W }), key }),
      t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W }), key }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [200, 201]);
    const conflict = await t.call('POST', '/api/orders', { body: orderBody(), key });
    assert.equal(conflict.json.error, 'idempotency_conflict');
    const cap = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W, customer: { phone: '0190000000' } }), key: true });
    assert.equal(cap.json.error, 'customer_limit');
    assert.equal(cap.json.remaining, 1);
    const other = { email: 'other@example.test', phone: '0192222222' };
    const three = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 3, expectedTotalSen: 3 * 8900 + W, customer: other }), key: true });
    assert.equal(three.json.error, 'qty_unavailable');
    assert.equal(three.json.available, 2);
    const two = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W, customer: other }), key: true });
    assert.equal(two.status, 201);
    const none = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'x@example.test', phone: '0193333333' } }), key: true });
    assert.equal(none.json.error, 'sold_out');
    await t.call('POST', `/api/orders/${two.json.publicId}/cancel`, { body: {}, token: two.json.token });
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 4, reserved: 2, sold: 0 });
    t.clock.advance(25 * HOURS);
    await t.cron('reconcile');
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 4, reserved: 0, sold: 0 });
  });

  it('admin: duplicate action ids, refunds, pioneer numbers, store settings and events', async (tt) => {
    const t = await app(tt, { config: { pioneer: { enabled: true, cap: 3, per: 'unit', from: '2027-01-01T07:00:00+08:00' } } });
    const a = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W }), key: true });
    const actionId = crypto.randomUUID();
    const body = { amountSen: 2 * 8900 + W, bankRef: 'R', receivedOn: '2027-01-01' };
    await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body, actionId });
    const dup = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body, actionId });
    assert.equal(dup.json.duplicate, true);
    assert.deepEqual((await t.admin('GET', `/api/admin/orders/${a.json.orderNo}`)).json.order.pioneerNumbers, [1, 2]);
    const partial = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/refund`, { body: { amountSen: 500, method: 'bank_transfer', reference: 'P1' } });
    assert.equal(partial.json.order.status, 'paid');
    assert.equal(partial.json.order.refundedSen, 500);
    const full = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/refund`, { body: { amountSen: 2 * 8900 + W - 500, method: 'bank_transfer', reference: 'P2' } });
    assert.equal(full.json.order.status, 'refunded');
    assert.deepEqual((await t.admin('GET', `/api/admin/orders/${a.json.orderNo}`)).json.order.pioneerNumbers, []);
    const b = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W, customer: { email: 'b@example.test', phone: '0194444444' } }), key: true });
    await t.admin('POST', `/api/admin/orders/${b.json.orderNo}/mark-paid`, { body: { ...body } });
    assert.deepEqual((await t.admin('GET', `/api/admin/orders/${b.json.orderNo}`)).json.order.pioneerNumbers, [3], 'the cap stops at 3');

    const storeAction = crypto.randomUUID();
    const pause = await t.admin('POST', '/api/admin/store', { body: { paused: true, pausedReason: 'Count' }, actionId: storeAction });
    assert.equal(pause.status, 200, pause.text);
    const again = await t.admin('POST', '/api/admin/store', { body: { paused: true, pausedReason: 'Count' }, actionId: storeAction });
    assert.equal(again.json.duplicate, true);
    const low = await t.admin('POST', '/api/admin/store', { body: { sellLimit: 1 } });
    assert.equal(low.json.reason, 'below_reserved_and_sold');
    const events = await t.store.storeEvents(5);
    assert.equal(events.length, 2, 'the initial limit and the pause');
    assert.deepEqual(events[0].detail.after, { sellLimit: 10, paused: true, pausedReason: 'Count' });
    assert.equal(events[0].actionKey, undefined);
  });

  it('outbox: dedupe, retries, failure alert; rate limit windows; cron runs; retention', async (tt) => {
    const t = await app(tt, { config: { limits: { transferHours: 72 } } });
    t.email.failNext('http_500', true, 10);
    const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
    for (let i = 0; i < 11; i += 1) {
      t.clock.advance(6 * HOURS + 60_000);
      await t.cron('reconcile');
    }
    const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
    const email = detail.json.emails.find((m) => m.kind === 'order_received_transfer');
    assert.equal(email.status, 'failed');
    assert.equal(email.attempts, 10);
    assert.ok(t.email.sent.some((m) => m.idempotencyKey === `alert:email_failed:${email.id}`));
    const summary = await t.store.outboxSummary(t.clock.now());
    assert.equal(typeof summary.failed, 'number');
    const row = { kind: 'alert', orderId: null, locale: 'en', toRole: 'owner', dedupeKey: 'alert:contract', payload: { reason: 'rules_failing', rules: ['x'] } };
    assert.equal((await t.store.queueEmail(row, t.clock.now())).inserted, true);
    assert.equal((await t.store.queueEmail(row, t.clock.now())).inserted, false);

    const start = Math.floor(t.clock.now() / 60_000) * 60_000;
    assert.equal(await t.store.peek('contract-bucket', start), 0);
    assert.equal(await t.store.hit('contract-bucket', start), 1);
    assert.equal(await t.store.hit('contract-bucket', start), 2);
    assert.equal(await t.store.peek('contract-bucket', start), 2);
    assert.equal(await t.store.peek('contract-bucket', start + 60_000), 0);
    // unhit gives one hit back (a slot taken before a try that turned out not to count), never below 0.
    assert.equal(await t.store.unhit('contract-bucket', start), 1);
    assert.equal(await t.store.peek('contract-bucket', start), 1);
    assert.equal(await t.store.unhit('contract-bucket', start), 0);
    assert.equal(await t.store.unhit('contract-bucket', start), 0, 'never below 0');
    assert.equal(await t.store.unhit('contract-bucket', start + 60_000), 0, 'a window with no hits');
    assert.equal(await t.store.peek('contract-bucket', start + 60_000), 0);
    assert.equal(await t.store.hit('contract-bucket', start), 1);

    const daily = await t.cron('daily');
    assert.equal(daily.status, 200, daily.text);
    const runs = await t.store.getCronRuns();
    assert.ok(runs.some((c) => c.name === 'daily' && c.ok === true));
    assert.ok(runs.some((c) => c.name === 'reconcile' && c.ok === true));

    await t.call('POST', `/api/orders/${r.json.publicId}/cancel`, { body: {}, token: r.json.token });
    t.clock.advance(91 * 24 * HOURS);
    const kept = await t.store.applyRetention(t.clock.now());
    assert.ok(kept.erased >= 1);
    const erased = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
    assert.equal(erased.json.order.customer, null);
    assert.ok(!JSON.stringify(erased.json).includes('aisyah@example.test'));
    assert.equal((await t.admin('GET', '/api/admin/orders?view=all&q=aisyah')).json.rows.length, 0);
  });

  it('lists: needs action, search by order number, email and phone, paging', async (tt) => {
    const t = await app(tt, { sellLimit: 100 });
    t.clock.set('2027-01-04T10:00:00');
    const made = [];
    for (let i = 0; i < 55; i += 1) {
      const r = await t.call('POST', '/api/orders', {
        body: orderBody({ expectedTotalSen: 8900 + W, customer: { email: `p${i}@example.test`, phone: `0170000${String(i).padStart(3, '0')}` } }),
        key: true,
      });
      assert.equal(r.status, 201, r.text);
      made.push(r.json.orderNo);
    }
    const page1 = await t.admin('GET', '/api/admin/orders?view=needs_action');
    assert.equal(page1.json.rows.length, 50);
    assert.ok(page1.json.next);
    const page2 = await t.admin('GET', `/api/admin/orders?view=needs_action&cursor=${encodeURIComponent(page1.json.next)}`);
    assert.equal(page2.json.rows.length, 5);
    assert.equal(page2.json.next, null);
    const all = new Set([...page1.json.rows, ...page2.json.rows].map((o) => o.orderNo));
    assert.equal(all.size, 55);
    const byNo = await t.admin('GET', `/api/admin/orders?view=all&q=${made[7].replace('-', '').toLowerCase()}`);
    assert.deepEqual(byNo.json.rows.map((o) => o.orderNo), [made[7]]);
    assert.equal((await t.admin('GET', '/api/admin/orders?view=all&q=P7@EXAMPLE.TEST')).json.rows.length, 1);
    assert.equal((await t.admin('GET', '/api/admin/orders?view=all&q=%2B60170000007')).json.rows.length, 1);
    assert.equal((await t.admin('GET', '/api/admin/orders?view=all&q=0170000007')).json.rows.length, 1);
  });
}
