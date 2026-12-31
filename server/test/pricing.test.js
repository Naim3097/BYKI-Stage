// Prices on the server (05 §5): the §5.4 boundary table, config checks, integer totals,
// and the locked price of an order paid after a window ends. server/test/run-tz.mjs
// reruns this file under TZ=UTC, Asia/Kuala_Lumpur and America/Los_Angeles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceAt, quote } from '../commerce/pricing.js';
import { normalizeCommerceConfig } from '../commerce/config.js';
import { commerce as shipped } from '../config/commerce.js';
import { formatDateMY, formatTimeMY, isoMY } from '../lib/time.js';
import { testConfig, makeApp, orderBody, my, TEST_FEES, WITH_LAUNCH } from './helpers/setup.js';

const config = testConfig();
const product = config.products['byki-obd'];

test('price windows at the §5.4 boundaries', () => {
  // Shipped since 31 December: one price, RM89, from 7 am on 1 January 2027, with no end (the owner: "Just 89.").
  assert.equal(priceAt(product, my('2027-01-01T06:59:59.999')), null);
  for (const at of ['2027-01-01T07:00:00.000', '2027-01-03T23:59:59.999', '2027-01-04T00:00:00.000', '2028-01-01T00:00:00.000']) {
    const w = priceAt(product, my(at));
    assert.equal(w.sen, 8900, at);
    assert.equal(w.rule, 'regular', at);
    assert.equal(w.until, null, at);
    assert.equal(w.next, null, at);
  }
  // The code still handles a launch window followed by a regular price (WITH_LAUNCH).
  const launch = testConfig(WITH_LAUNCH).products['byki-obd'];
  assert.equal(priceAt(launch, my('2027-01-01T06:59:59.999')), null);
  assert.equal(priceAt(launch, my('2027-01-01T07:00:00.000')).sen, 8900);
  assert.equal(priceAt(launch, my('2027-01-03T23:59:59.999')).sen, 8900);
  const regular = priceAt(launch, my('2027-01-04T00:00:00.000'));
  assert.equal(regular.sen, 9900);
  assert.equal(regular.rule, 'regular');
  assert.equal(priceAt(launch, my('2027-01-01T09:00:00.000')).until, my('2027-01-04T00:00:00'));
});

test('the storefront state at each §5.4 instant (no EARLY_ACCESS_CODE: early access off)', async (tt) => {
  const rows = [
    ['2027-01-01T06:59:59.999', 'before_open', null],
    ['2027-01-01T07:00:00.000', 'before_open', null],
    ['2027-01-01T08:59:59.999', 'before_open', null],
    ['2027-01-01T09:00:00.000', 'open', 8900],
    ['2027-01-03T23:59:59.999', 'open', 8900],
    ['2027-01-04T00:00:00.000', 'open', 8900],
  ];
  const t = await makeApp();
  tt.after(t.cleanup);
  for (const [at, state, price] of rows) {
    t.clock.set(at);
    const r = await t.call('GET', '/api/store');
    assert.equal(r.json.state, state, at);
    if (state === 'before_open') {
      assert.equal(r.json.opensAt, '2027-01-01T09:00:00+08:00');
      assert.equal(r.json.earlyAccessAt, null, at);
      assert.equal(r.json.product.priceSen, 8900, 'before_open shows the price that applies at opening');
    } else assert.equal(r.json.product.priceSen, price, at);
  }
});

test('with the shipped price nothing changes at 00:00 on 4 January: a request expecting RM89 is created', async (tt) => {
  const t = await makeApp({ now: '2027-01-04T00:00:00' });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 201, r.text);
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.items[0].unitPriceSen, 8900);
  assert.equal(s.json.totalSen, 8900 + TEST_FEES.west);
});

test('at 00:00 on 4 January a request expecting RM89 gets 409 price_changed and nothing is created', async (tt) => {
  const t = await makeApp({ now: '2027-01-04T00:00:00', config: WITH_LAUNCH });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'price_changed');
  assert.equal(r.json.summary.totalSen, 9900 + TEST_FEES.west);
  assert.equal(r.json.summary.priceRule, 'regular');
  const list = await t.admin('GET', '/api/admin/orders?view=all');
  assert.equal(list.json.rows.length, 0);
});

test('an order created at 23:50 on 3 January keeps RM89 when paid at 00:10 (within its 30 minutes)', async (tt) => {
  const { fakeLeanx, LEANX_ENV } = await import('./helpers/leanx-fake.js');
  const lx = fakeLeanx();
  const t = await makeApp({ now: '2027-01-03T23:50:00', env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 201, r.text);
  const ref = `${r.json.orderNo}-1`;
  lx.pay(ref);
  t.clock.set('2027-01-04T00:10:00');
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.status, 'paid');
  assert.equal(s.json.items[0].unitPriceSen, 8900);
  assert.equal(s.json.items[0].sku, 'byki-obd', 'the status page names the item in its own language (request commerce-ui-005)');
  assert.equal(s.json.totalSen, 8900 + TEST_FEES.west);
});

test('an order created at 23:50 on 3 January and paid at 09:00 on 4 January goes to review (paid_after_expiry)', async (tt) => {
  const { fakeLeanx, LEANX_ENV } = await import('./helpers/leanx-fake.js');
  const lx = fakeLeanx();
  const t = await makeApp({ now: '2027-01-03T23:50:00', env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  // Nobody looks at the order until after its 30 minutes; the reconcile job then expires it.
  t.clock.set('2027-01-04T00:21:00');
  await t.cron('reconcile');
  const s1 = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s1.json.status, 'expired');
  lx.pay(`${r.json.orderNo}-1`);
  t.clock.set('2027-01-04T09:00:00');
  await t.cron('reconcile');
  const s2 = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s2.json.status, 'needs_review');
});

test('quote: totals in integer sen, one delivery fee per order', () => {
  const q = quote(config, { sku: 'byki-obd', quantity: 3, zone: 'east', at: my('2027-01-02T12:00:00') });
  assert.equal(q.subtotalSen, 3 * 8900);
  assert.equal(q.deliverySen, TEST_FEES.east);
  assert.equal(q.totalSen, 3 * 8900 + TEST_FEES.east);
  assert.ok(Number.isInteger(q.totalSen));
  // A zone without a fee is not served (feeSen null, as in the shipped file until the owner's fees are in, Q13).
  const unserved = testConfig({ shipping: { west: { feeSen: null } } });
  const none = quote(unserved, { sku: 'byki-obd', quantity: 1, zone: 'west', at: my('2027-01-02T12:00:00') });
  assert.deepEqual(none, { ok: false, error: 'zone_not_served' });
  const check = quote(config, { sku: 'live-check', quantity: 1, zone: 'west', at: my('2027-01-02T12:00:00') });
  assert.equal(check.totalSen, 100);
});

function withPrices(prices) {
  return { ...shipped, products: { ...shipped.products, 'byki-obd': { ...shipped.products['byki-obd'], prices } } };
}

test('the config check refuses overlaps, gaps, other offsets and non-integer sen', () => {
  assert.doesNotThrow(() => normalizeCommerceConfig(shipped));
  const bad = [
    withPrices([{ rule: 'a', sen: 8900, from: '2027-01-01T07:00:00+08:00', until: '2027-01-04T00:00:00+08:00' },
      { rule: 'b', sen: 9900, from: '2027-01-03T00:00:00+08:00', until: null }]),
    withPrices([{ rule: 'a', sen: 8900, from: '2027-01-01T07:00:00+08:00', until: '2027-01-04T00:00:00+08:00' },
      { rule: 'b', sen: 9900, from: '2027-01-05T00:00:00+08:00', until: null }]),
    withPrices([{ rule: 'a', sen: 8900, from: '2027-01-01T07:00:00Z', until: null }]),
    withPrices([{ rule: 'a', sen: 89.5, from: '2027-01-01T07:00:00+08:00', until: null }]),
    { ...shipped, shipping: { ...shipped.shipping, west: { feeSen: 10.5, days: [1, 3] } } },
    // Early access (C30) must start before opensAt, at an instant with a price (early-access.test.js has the rest).
    { ...shipped, sale: { opensAt: '2027-01-01T09:00:00+08:00', earlyAccessAt: '2027-01-01T09:00:00+08:00' } },
    { ...shipped, sale: { opensAt: '2027-01-01T09:00:00+08:00', earlyAccessAt: '2027-01-01T06:00:00+08:00' } },
  ];
  for (const raw of bad) assert.throws(() => normalizeCommerceConfig(raw), /commerce config invalid/);
});

test('dates and times are Malaysia time whatever TZ is', () => {
  const at = my('2027-01-03T23:59:00');
  assert.equal(isoMY(at), '2027-01-03T23:59:00+08:00');
  assert.equal(formatDateMY(at, 'en'), 'Sunday 3 January 2027');
  assert.equal(formatDateMY(at, 'ms'), 'Ahad 3 Januari 2027');
  assert.match(formatTimeMY(at, 'en'), /^11:59\s?pm$/i);
});
