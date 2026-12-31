// The admin API (05 §9.9): sign-in, lockout, actor and action ids, actions, store settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeApp, orderBody, SECRETS } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';

test('without ADMIN_TOKEN every admin route answers 404', async (tt) => {
  const t = await makeApp({ env: { ADMIN_TOKEN: undefined } });
  tt.after(t.cleanup);
  for (const [method, path] of [['GET', '/api/admin/orders'], ['GET', '/api/admin/health'], ['POST', '/api/admin/store'], ['GET', '/api/admin/export.csv']]) {
    const r = await t.admin(method, path);
    assert.equal(r.status, 404, path);
    assert.deepEqual(r.json, { error: 'not_found' });
  }
});

test('wrong or missing token: 401; five failures from one address lock it out for the window and alert once', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const ip = '198.51.100.40';
  const tryWith = (token) => t.call('GET', '/api/admin/orders', { ip, headers: { authorization: `Bearer ${token}`, 'x-admin-actor': 'T' } });
  assert.equal((await t.call('GET', '/api/admin/orders', { ip })).status, 401);
  for (let i = 0; i < 4; i += 1) assert.equal((await tryWith('wrong')).status, 401);
  const locked = await tryWith(SECRETS.ADMIN_TOKEN);
  assert.equal(locked.status, 429, 'even the right token waits out the window');
  assert.ok(Number(locked.headers.get('retry-after')) > 0);
  assert.equal(t.email.sent.filter((m) => m.idempotencyKey.startsWith('alert:admin_lockout')).length, 1);
  const other = await t.call('GET', '/api/admin/orders', { ip: '198.51.100.41', headers: { authorization: `Bearer ${SECRETS.ADMIN_TOKEN}`, 'x-admin-actor': 'T' } });
  assert.equal(other.status, 200);
  t.clock.advance(15 * 60_000);
  assert.equal((await tryWith(SECRETS.ADMIN_TOKEN)).status, 200);
});

test('actor label and action id are required; a repeated action id records once', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const path = `/api/admin/orders/${a.json.orderNo}/mark-paid`;
  const body = { amountSen: 9900, bankRef: 'MBB123', receivedOn: '2027-01-01' };
  const noActor = await t.admin('POST', path, { body, actor: '' });
  assert.equal(noActor.status, 400);
  assert.deepEqual(noActor.json.fields, { actor: 'required' });
  assert.equal((await t.admin('POST', path, { body, actor: '<script>' })).status, 400);
  const noId = await t.call('POST', path, { body, headers: { authorization: `Bearer ${SECRETS.ADMIN_TOKEN}`, 'x-admin-actor': 'Danisy' } });
  assert.equal(noId.status, 400);
  assert.deepEqual(noId.json.fields, { actionId: 'required' });
  const actionId = crypto.randomUUID();
  const first = await t.admin('POST', path, { body, actionId, actor: 'Danisy' });
  assert.equal(first.status, 200, first.text);
  assert.equal(first.json.order.status, 'paid');
  const again = await t.admin('POST', path, { body, actionId, actor: 'Danisy' });
  assert.equal(again.status, 200);
  assert.equal(again.json.duplicate, true);
  const detail = await t.admin('GET', `/api/admin/orders/${a.json.orderNo}`);
  assert.equal(detail.json.events.filter((e) => e.toStatus === 'paid').length, 1);
  assert.equal(detail.json.events.find((e) => e.toStatus === 'paid').actor, 'admin:Danisy');
  assert.equal(t.email.kinds().filter((k) => k === 'payment_received').length, 1);
});

test('mark paid: validation, and refused for online payments', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const path = `/api/admin/orders/${a.json.orderNo}/mark-paid`;
  const bad = await t.admin('POST', path, { body: { amountSen: '99', bankRef: '', receivedOn: '2027-01-09' } });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.json.fields).sort(), ['amountSen', 'bankRef', 'receivedOn']);
  assert.equal(bad.json.fields.receivedOn, 'future');
  assert.equal((await t.admin('POST', path, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01', extra: 1 } })).status, 400);
  assert.equal((await t.admin('POST', '/api/admin/orders/BYK-0000000/mark-paid', { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } })).status, 404);

  const lx = fakeLeanx();
  const l = await makeApp({ env: LEANX_ENV, fetch: lx.fetch });
  tt.after(l.cleanup);
  const o = await l.call('POST', '/api/orders', { body: orderBody(), key: true });
  const refused = await l.admin('POST', `/api/admin/orders/${o.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  assert.equal(refused.status, 409);
  assert.equal(refused.json.error, 'not_allowed');
  assert.equal(refused.json.status, 'pending_payment');
});

test('lists, detail with allowed actions, and the order number typed loosely', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const loose = a.json.orderNo.replace('-', '').toLowerCase();
  const detail = await t.admin('GET', `/api/admin/orders/${loose}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.json.order.orderNo, a.json.orderNo);
  assert.equal(detail.json.order.actions.markPaid, true);
  assert.equal(detail.json.order.actions.cancel, true);
  assert.equal(detail.json.order.actions.markShipped, false);
  assert.equal(detail.json.order.actions.recheck, false, 'a transfer has no status to recheck');
  const needs = await t.admin('GET', '/api/admin/orders?view=needs_action');
  assert.equal(needs.json.rows.length, 1, 'a transfer to check needs action');
  const search = await t.admin('GET', '/api/admin/orders?view=all&q=aisyah@example.test');
  assert.equal(search.json.rows.length, 1);
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all&q=nobody@example.test')).json.rows.length, 0);
  assert.equal((await t.admin('GET', '/api/admin/orders?view=bogus')).status, 400);
  assert.equal(detail.headers.get('cache-control'), 'no-store');
});

test('cancel, correct details and resend', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  const fix = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/correct-details`, { body: { address: { line1: '14 Jalan SS 2/24', line2: '', postcode: '47300', city: 'Petaling Jaya', state: 'MY-10' } } });
  assert.equal(fix.status, 200, fix.text);
  assert.equal(fix.json.order.customer.address.line1, '14 Jalan SS 2/24');
  const crossZone = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/correct-details`, { body: { address: { line1: '1 Jalan Gaya', line2: '', postcode: '88000', city: 'Kota Kinabalu', state: 'MY-12' } } });
  assert.equal(crossZone.status, 409, crossZone.text);
  assert.equal(crossZone.json.error, 'zone_change', 'a new zone changes the price, so it needs a cancel and a new order');
  const resend = await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/resend-email`, { body: { kind: 'payment_received' } });
  assert.equal(resend.status, 200, resend.text);
  assert.equal(t.email.kinds().filter((k) => k === 'payment_received').length, 2);
  const b = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'b@example.test', phone: '0198765432' } }), key: true });
  const cancel = await t.admin('POST', `/api/admin/orders/${b.json.orderNo}/cancel`, { body: { reason: 'Customer asked by phone' } });
  assert.equal(cancel.json.order.status, 'cancelled');
  assert.equal((await t.admin('GET', '/api/admin/store')).json.stock.reserved, 0);
});

test('store settings: pause with a reason, sell limit not below reserved plus sold, audit trail', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  await t.call('POST', '/api/orders', { body: orderBody({ quantity: 2, expectedTotalSen: 18800 }), key: true });
  const low = await t.admin('POST', '/api/admin/store', { body: { sellLimit: 1 } });
  assert.equal(low.status, 409);
  assert.equal(low.json.reason, 'below_reserved_and_sold');
  assert.equal((await t.admin('POST', '/api/admin/store', { body: { sellLimit: -1 } })).status, 400);
  assert.equal((await t.admin('POST', '/api/admin/store', { body: { color: 'red' } })).status, 400);
  const pause = await t.admin('POST', '/api/admin/store', { body: { paused: true, pausedReason: 'Stock count' } });
  assert.equal(pause.status, 200, pause.text);
  assert.deepEqual((await t.call('GET', '/api/store')).json, { state: 'paused' });
  const store = await t.admin('GET', '/api/admin/store');
  assert.equal(store.json.paused, true);
  assert.equal(store.json.recentChanges[0].actor, 'admin:Tester');
  assert.deepEqual(store.json.recentChanges[0].after, { sellLimit: 10, paused: true, pausedReason: 'Stock count' });
  await t.admin('POST', '/api/admin/store', { body: { paused: false } });
  assert.equal((await t.call('GET', '/api/store')).json.state, 'open');
});

test('health shows every rule and no secret values', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const r = await t.admin('GET', '/api/admin/health');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.json.rules));
  assert.equal(r.json.state, 'open');
  assert.equal(r.json.storage, 'file');
  assert.equal(r.json.schemaVersion, '001');
  assert.ok(r.json.rules.every((rule) => rule.ok), JSON.stringify(r.json.rules));
  for (const secret of Object.values(SECRETS)) assert.ok(!r.text.includes(secret));
});
