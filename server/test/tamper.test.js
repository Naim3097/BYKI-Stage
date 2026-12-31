// Tamper protection (05 §9.10, §8.5): the browser cannot set a price, fee, zone, total or
// status; a wrong expected total creates nothing; provider amounts are compared in sen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, TEST_FEES } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';

test('price, total, zone, status or fee fields are rejected as unknown keys', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  for (const key of ['priceSen', 'totalSen', 'zone', 'status', 'deliverySen', 'unitPriceSen', 'paid']) {
    const r = await t.call('POST', '/api/orders', { body: { ...orderBody(), [key]: 1 }, key: true });
    assert.equal(r.status, 400, key);
    assert.equal(r.json.fields[key], 'unknown_key', key);
  }
  const nested = await t.call('POST', '/api/orders', { body: orderBody({ customer: { discount: 50 } }), key: true });
  assert.equal(nested.status, 400);
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all')).json.rows.length, 0);
});

test('a wrong expectedTotalSen gives 409 price_changed and creates nothing', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  for (const expected of [1, 8900, 8900 + TEST_FEES.west - 1, 8900 + TEST_FEES.east]) {
    const r = await t.call('POST', '/api/orders', { body: orderBody({ expectedTotalSen: expected }), key: true });
    assert.equal(r.status, 409);
    assert.equal(r.json.error, 'price_changed');
    assert.equal(r.json.summary.totalSen, 8900 + TEST_FEES.west);
  }
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all')).json.rows.length, 0);
  assert.equal((await t.admin('GET', '/api/admin/store')).json.stock.reserved, 0);
});

test('the server prices East Malaysia from the postcode, whatever the browser displayed', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const east = { postcode: '88000', state: 'MY-12', city: 'Kota Kinabalu' };
  const wrong = await t.call('POST', '/api/orders', { body: orderBody({ address: east }), key: true });
  assert.equal(wrong.status, 409);
  const right = await t.call('POST', '/api/orders', { body: orderBody({ address: east, expectedTotalSen: 8900 + TEST_FEES.east }), key: true });
  assert.equal(right.status, 201, right.text);
});

test('live-check without the code is an unknown product', async (tt) => {
  const t = await makeApp({ env: { LIVE_CHECK_CODE: 'live-check-code-123' } });
  tt.after(t.cleanup);
  const noCode = await t.call('POST', '/api/orders', { body: orderBody({ sku: 'live-check', expectedTotalSen: 100 }), key: true });
  assert.equal(noCode.status, 400);
  assert.equal(noCode.json.fields.sku, 'sku_unknown');
  const wrongCode = await t.call('POST', '/api/orders', { body: orderBody({ sku: 'live-check', expectedTotalSen: 100, accessCode: 'live-check-code-999' }), key: true });
  assert.equal(wrongCode.status, 400);
  const ok = await t.call('POST', '/api/orders', { body: orderBody({ sku: 'live-check', expectedTotalSen: 100, accessCode: 'live-check-code-123' }), key: true });
  assert.equal(ok.status, 201, ok.text);
  const twice = await t.call('POST', '/api/orders', { body: orderBody({ sku: 'live-check', expectedTotalSen: 100, accessCode: 'live-check-code-123', customer: { email: 'x@example.test' } }), key: true });
  assert.equal(twice.status, 400, 'a code works once');
  assert.equal((await t.admin('GET', '/api/admin/store')).json.stock.reserved, 0, 'the live check takes no stock');
});

test('a provider amount that differs by one sen goes to review, never to paid', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  lx.pay(`${r.json.orderNo}-1`, { amount: '98.99' });
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.status, 'needs_review');
});
