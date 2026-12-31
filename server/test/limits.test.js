// Stock, the launch cap per buyer and the rate limits (05 §5.2, §6.2, §9.10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, TEST_FEES, WITH_LAUNCH } from './helpers/setup.js';
import { LIMITS } from '../commerce/ratelimit.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';

const total = (qty, zone = 'west') => qty * 8900 + TEST_FEES[zone];
const stockOf = async (t) => (await t.admin('GET', '/api/admin/store')).json.stock;

test('the sell limit is never passed: the last unit goes once, then 409 sold_out', async (tt) => {
  const t = await makeApp({ sellLimit: 2 });
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: total(2) }), key: true });
  assert.equal(a.status, 201);
  const b = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'b@example.test', phone: '0198765432' } }), key: true });
  assert.equal(b.status, 409);
  assert.equal(b.json.error, 'sold_out');
  assert.equal(b.json.available, 0);
  assert.deepEqual(await stockOf(t), { sellLimit: 2, reserved: 2, sold: 0, available: 0 });
});

test('a quantity over what is left: 409 qty_unavailable with what is available', async (tt) => {
  const t = await makeApp({ sellLimit: 2 });
  tt.after(t.cleanup);
  assert.equal((await t.call('POST', '/api/orders', { body: orderBody(), key: true })).status, 201);
  const r = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: total(2), customer: { email: 'b@example.test', phone: '0198765432' } }), key: true });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'qty_unavailable');
  assert.equal(r.json.available, 1);
});

test('expiry and buyer cancel release reserved stock', async (tt) => {
  const t = await makeApp({ sellLimit: 2 });
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const b = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'b@example.test', phone: '0198765432' } }), key: true });
  assert.equal((await stockOf(t)).reserved, 2);
  await t.call('POST', `/api/orders/${a.json.publicId}/cancel`, { body: {}, token: a.json.token });
  assert.equal((await stockOf(t)).reserved, 1);
  t.clock.advance(25 * 3600_000); // transfer orders expire after 24 hours (C10)
  await t.cron('reconcile');
  assert.deepEqual(await stockOf(t), { sellLimit: 2, reserved: 0, sold: 0, available: 2 });
  const s = await t.call('GET', `/api/orders/${b.json.publicId}`, { token: b.json.token });
  assert.equal(s.json.status, 'expired');
});

test('the store sweeps expired orders when every unit looks reserved', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ sellLimit: 1, env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(a.status, 201);
  assert.deepEqual((await t.call('GET', '/api/store')).json, { state: 'all_reserved' });
  // The payment was never started at the gateway (no status): it can expire without a check.
  lx.mode.status = 'code';
  t.clock.advance(31 * 60_000);
  const store = await t.call('GET', '/api/store');
  // A LeanX order whose payment may still be in progress is not expired without asking LeanX.
  assert.equal(store.json.state, 'all_reserved');
  lx.mode.status = 'ok';
  await t.cron('reconcile');
  assert.equal((await t.call('GET', '/api/store')).json.state, 'open');
});

test('a late payment with no stock left goes to review (no_stock)', async (tt) => {
  const t = await makeApp({ sellLimit: 1 });
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  t.clock.advance(73 * 3600_000);
  await t.cron('reconcile');
  // 73 hours later the price is the same: one price since 31 December.
  const regularTotal = 8900 + TEST_FEES.west;
  const b = await t.call('POST', '/api/orders', { body: orderBody({ expectedTotalSen: regularTotal, customer: { email: 'b@example.test', phone: '0198765432' } }), key: true });
  assert.equal(b.status, 201, b.text);
  await t.admin('POST', `/api/admin/orders/${b.json.orderNo}/mark-paid`, { body: { amountSen: regularTotal, bankRef: 'B', receivedOn: '2027-01-04' } });
  // The first buyer's transfer arrives after expiry; the owner records it.
  const late = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body: { amountSen: total(1), bankRef: 'A', receivedOn: '2027-01-04' } });
  assert.equal(late.status, 200, late.text);
  assert.equal(late.json.order.status, 'needs_review');
  const accept = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/resolve`, { body: { action: 'accept' } });
  assert.equal(accept.status, 409);
  assert.equal(accept.json.error, 'no_stock');
  assert.deepEqual(await stockOf(t), { sellLimit: 1, reserved: 0, sold: 1, available: 0 });
});

test('the launch cap: 3 units per email or phone across orders while the launch price applies', async (tt) => {
  const t = await makeApp({ sellLimit: 20, config: WITH_LAUNCH });
  tt.after(t.cleanup);
  assert.equal((await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: total(2) }), key: true })).status, 201);
  const sameEmail = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: total(2), customer: { phone: '0198765432' } }), key: true });
  assert.equal(sameEmail.status, 409);
  assert.equal(sameEmail.json.error, 'customer_limit');
  assert.equal(sameEmail.json.remaining, 1);
  const samePhoneOtherEmail = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: total(2), customer: { email: 'AISYAH2@example.test' } }), key: true });
  assert.equal(samePhoneOtherEmail.status, 409, 'same phone, different email');
  assert.equal((await t.call('POST', '/api/orders', { body: orderBody(), key: true })).status, 201, 'one more unit is allowed');
  // At the regular price the cap no longer applies.
  t.clock.set('2027-01-04T10:00:00');
  const regular = await t.call('POST', '/api/orders', { body: orderBody({ quantity: 3, expectedTotalSen: 3 * 9900 + TEST_FEES.west }), key: true });
  assert.equal(regular.status, 201, regular.text);
});

test('order rate limit per address: 10 in 10 minutes, then 429 with Retry-After', async (tt) => {
  const t = await makeApp({ sellLimit: 100 });
  tt.after(t.cleanup);
  assert.equal(LIMITS.ordersIp10m.max, 10, 'raised from 5 at integration for carrier NAT (contracts §13.3)');
  assert.equal(LIMITS.ordersIpDay.max, 20, 'the daily cap is unchanged');
  for (let i = 0; i < LIMITS.ordersIp10m.max; i += 1) {
    const r = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: `p${i}@example.test`, phone: `01987654${String(i).padStart(2, '0')}` } }), key: true, ip: '203.0.113.9' });
    assert.equal(r.status, 201, r.text);
  }
  const r = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'p9@example.test', phone: '0198765499' } }), key: true, ip: '203.0.113.9' });
  assert.equal(r.status, 429);
  assert.equal(r.json.error, 'rate_limited');
  assert.ok(Number(r.headers.get('retry-after')) >= 1);
  assert.equal(Number(r.headers.get('retry-after')), r.json.retryAfterSeconds);
  assert.equal('scope' in r.json, false, 'a per-address 429 has no scope (contracts §13.4)');
});

test('order rate limit per email: 3 an hour from any address, then 429 with scope email and Retry-After', async (tt) => {
  const t = await makeApp({ sellLimit: 100 });
  tt.after(t.cleanup);
  t.clock.set('2027-01-04T10:00:00'); // regular price: the launch cap does not interfere
  const body = orderBody({ expectedTotalSen: 8900 + TEST_FEES.west, customer: { email: 'same@example.test' } });
  for (let i = 0; i < 3; i += 1) assert.equal((await t.call('POST', '/api/orders', { body, key: true })).status, 201);
  const r = await t.call('POST', '/api/orders', { body, key: true, ip: '203.0.113.30' });
  assert.equal(r.status, 429);
  assert.equal(r.json.error, 'rate_limited');
  assert.equal(r.json.scope, 'email', 'checkout can name the email, not the connection (contracts §13.4)');
  const retry = Number(r.headers.get('retry-after'));
  assert.ok(retry >= 1 && retry <= 3600, `Retry-After ${retry}`);
  assert.equal(retry, r.json.retryAfterSeconds);
  assert.deepEqual(Object.keys(r.json).sort(), ['error', 'retryAfterSeconds', 'scope']);
});

test('status reads: 240 a minute per address, then 429 with Retry-After', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  // Raised from 60 in Phase 4c: 12 new status pages behind one carrier address (contracts §13.3).
  assert.equal(LIMITS.statusIpMinute.max, 240);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  for (let i = 0; i < 240; i += 1) {
    assert.equal((await t.call('GET', `/api/orders/${a.json.publicId}`, { token: a.json.token, ip: '203.0.113.20' })).status, 200, `read ${i + 1}`);
  }
  const r = await t.call('GET', `/api/orders/${a.json.publicId}`, { token: a.json.token, ip: '203.0.113.20' });
  assert.equal(r.status, 429);
  assert.equal(r.json.error, 'rate_limited');
  assert.equal('scope' in r.json, false);
  const retry = Number(r.headers.get('retry-after'));
  assert.ok(retry >= 1 && retry <= 60, `Retry-After ${retry}`);
  assert.equal(retry, r.json.retryAfterSeconds);
  // Another address is not affected.
  assert.equal((await t.call('GET', `/api/orders/${a.json.publicId}`, { token: a.json.token, ip: '203.0.113.21' })).status, 200);
  t.clock.advance(61_000);
  assert.equal((await t.call('GET', `/api/orders/${a.json.publicId}`, { token: a.json.token, ip: '203.0.113.20' })).status, 200);
});
