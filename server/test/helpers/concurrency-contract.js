// Races that only a real database can show (05 §14.1, concurrency.pg.test.js): many
// buyers for the last units, the same callback many times at once, many payments at once
// for pioneer numbers. On the file store every operation is serialised, so these pass
// trivially there; they matter on Postgres.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, TEST_FEES, SECRETS, WITH_LAUNCH } from './setup.js';
import { fakeLeanx, LEANX_ENV } from './leanx-fake.js';
import { callbackSignature } from '../../commerce/tokens.js';

const W = TEST_FEES.west;
const buyer = (i) => ({ email: `race${i}@example.test`, phone: `0160000${String(i).padStart(3, '0')}` });

/**
 * @param {string} label
 * @param {() => Promise<{ store: Object, cleanup?: Function }>} makeStore
 * @param {{ skip?: string|false }} [options]
 */
export function concurrencyContract(label, makeStore, { skip = false } = {}) {
  async function app(tt, options = {}) {
    const s = await makeStore();
    const t = await makeApp({ ...options, store: s.store });
    tt.after(async () => {
      t.cleanup();
      await s.cleanup?.();
    });
    return t;
  }
  const it = (name, fn) => test(`[${label}] ${name}`, { skip, timeout: 120_000 }, fn);

  it('20 buyers at once for 5 units: exactly 5 orders, never oversold', async (tt) => {
    const t = await app(tt, { sellLimit: 5 });
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => t.call('POST', '/api/orders', {
      body: orderBody({ customer: buyer(i) }), key: true,
    })));
    const created = results.filter((r) => r.status === 201);
    const soldOut = results.filter((r) => r.status === 409 && r.json.error === 'sold_out');
    assert.equal(created.length, 5, results.map((r) => r.status).join(','));
    assert.equal(soldOut.length, 15);
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 5, reserved: 5, sold: 0 });
  });

  it('one buyer, many tabs: the launch cap holds across parallel orders', async (tt) => {
    const t = await app(tt, { sellLimit: 50, config: WITH_LAUNCH });
    // Two units each against a cap of 3: only one order fits. The per-email rate limit
    // (3 an hour) turns away the other three requests first.
    const results = await Promise.all(Array.from({ length: 6 }, () => t.call('POST', '/api/orders', {
      body: orderBody({ quantity: 2, expectedTotalSen: 2 * 8900 + W }), key: true,
    })));
    const count = (pred) => results.filter(pred).length;
    assert.equal(count((r) => r.status === 201), 1, results.map((r) => r.status).join(','));
    assert.equal(count((r) => r.json?.error === 'customer_limit'), 2);
    assert.equal(count((r) => r.json?.error === 'rate_limited'), 3);
  });

  it('the same callback 10 times at once: one paid transition, one receipt', async (tt) => {
    const lx = fakeLeanx();
    const t = await app(tt, { env: LEANX_ENV, fetch: lx.fetch });
    const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
    const ref = `${r.json.orderNo}-1`;
    lx.pay(ref);
    const sig = callbackSignature(SECRETS.CALLBACK_SECRET, ref);
    const body = lx.callbackBody(ref);
    const answers = await Promise.all(Array.from({ length: 10 }, () => t.call('POST', `/api/pay/leanx/callback?ref=${ref}&sig=${sig}`, { raw: body, origin: null })));
    assert.ok(answers.every((a) => a.status === 200), answers.map((a) => a.status).join(','));
    const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
    assert.equal(detail.json.order.status, 'paid');
    assert.equal(detail.json.events.filter((e) => e.toStatus === 'paid' && e.fromStatus !== 'paid').length, 1);
    assert.equal(t.email.kinds().filter((k) => k === 'payment_received').length, 1);
    assert.deepEqual(await t.store.getStock('byki-obd'), { sellLimit: 10, reserved: 0, sold: 1 });
  });

  it('10 payments at once: pioneer numbers 1 to 10 with no gaps or repeats', async (tt) => {
    const t = await app(tt, { sellLimit: 20, config: { pioneer: { enabled: true, cap: 500, per: 'order', from: '2027-01-01T07:00:00+08:00' } } });
    const orders = [];
    for (let i = 0; i < 10; i += 1) {
      const r = await t.call('POST', '/api/orders', { body: orderBody({ customer: buyer(100 + i) }), key: true });
      assert.equal(r.status, 201, r.text);
      orders.push(r.json);
    }
    await Promise.all(orders.map((o) => t.admin('POST', `/api/admin/orders/${o.orderNo}/mark-paid`, { body: { amountSen: 8900 + W, bankRef: 'R', receivedOn: '2027-01-01' } })));
    const numbers = [];
    for (const o of orders) numbers.push(...(await t.admin('GET', `/api/admin/orders/${o.orderNo}`)).json.order.pioneerNumbers);
    assert.deepEqual(numbers.sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('a payment and an expiry at the same moment: the order ends paid or in review, never both expired and paid', async (tt) => {
    const lx = fakeLeanx();
    const t = await app(tt, { env: LEANX_ENV, fetch: lx.fetch });
    const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
    const ref = `${r.json.orderNo}-1`;
    lx.pay(ref);
    t.clock.advance(30 * 60_000 + 1);
    const sig = callbackSignature(SECRETS.CALLBACK_SECRET, ref);
    await Promise.all([
      t.call('POST', `/api/pay/leanx/callback?ref=${ref}&sig=${sig}`, { raw: lx.callbackBody(ref), origin: null }),
      t.cron('reconcile'),
      t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token }),
    ]);
    const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
    assert.ok(['paid', 'needs_review'].includes(detail.json.order.status), detail.json.order.status);
    const stock = await t.store.getStock('byki-obd');
    assert.equal(stock.reserved + stock.sold <= 1, true, JSON.stringify(stock));
  });
}
