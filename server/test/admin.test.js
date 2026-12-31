// The admin API (05 §9.9): sign-in, lockout, actor and action ids, actions, store settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeApp, orderBody, SECRETS } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';
import { callbackSignature } from '../commerce/tokens.js';

test('without ADMIN_TOKEN every admin route answers 404', async (tt) => {
  const t = await makeApp({ env: { ADMIN_TOKEN: undefined } });
  tt.after(t.cleanup);
  for (const [method, path] of [['GET', '/api/admin/orders'], ['GET', '/api/admin/health'], ['POST', '/api/admin/store'], ['GET', '/api/admin/export.csv'],
    ['POST', '/api/admin/run-checks'], ['GET', '/api/admin/slips'], ['GET', '/api/admin/summary']]) {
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

test('mark paid: validation, and a LeanX payment seen in the LeanX portal', async (tt) => {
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
  assert.equal((await l.admin('GET', `/api/admin/orders/${o.json.orderNo}`)).json.order.actions.markPaid, true);
  const paid = await l.admin('POST', `/api/admin/orders/${o.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'LX-PORTAL-1', receivedOn: '2027-01-01' } });
  assert.equal(paid.status, 200, paid.text);
  assert.equal(paid.json.order.status, 'paid');
  assert.equal(paid.json.order.payments[0].method, 'leanx_portal');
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

// ---- Review exits (plan build P0-A)

/** A LeanX order sent to review by a verified callback whose status answer is a word the adapter does not know. */
async function leanxReview(t, lx, n) {
  const created = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: `review${n}@example.test`, phone: `012 345 678${n}` } }), key: true });
  assert.equal(created.status, 201, created.text);
  const ref = `${created.json.orderNo}-1`;
  lx.setStatus(ref, 'Weird');
  const sig = callbackSignature(SECRETS.CALLBACK_SECRET, ref);
  const cb = await t.call('POST', `/api/pay/leanx/callback?ref=${ref}&sig=${sig}`, { raw: lx.callbackBody(ref), origin: null });
  assert.equal(cb.status, 200, cb.text);
  const detail = await t.admin('GET', `/api/admin/orders/${created.json.orderNo}`);
  assert.equal(detail.json.order.status, 'needs_review');
  assert.equal(detail.json.order.reviewReason, 'unknown_status');
  assert.equal(detail.json.order.paidSen, 0);
  return { orderNo: created.json.orderNo, ref, detail: detail.json };
}

test('a LeanX review with no money recorded: cancel frees the unit; mark paid with the exact total makes it paid', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const first = await leanxReview(t, lx, 1);
  const { actions } = first.detail.order;
  assert.equal(actions.cancel, true);
  assert.equal(actions.markPaid, true);
  assert.equal(actions.accept, false, 'no money recorded, so nothing to accept');
  const second = await leanxReview(t, lx, 2);
  assert.equal((await t.admin('GET', '/api/admin/store')).json.stock.reserved, 2);

  const cancel = await t.admin('POST', `/api/admin/orders/${first.orderNo}/cancel`, { body: { reason: 'LeanX portal shows no payment' } });
  assert.equal(cancel.status, 200, cancel.text);
  assert.equal(cancel.json.order.status, 'cancelled');
  assert.equal((await t.admin('GET', '/api/admin/store')).json.stock.reserved, 1, 'the unit is free again');

  const paid = await t.admin('POST', `/api/admin/orders/${second.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'LX-PORTAL-2', receivedOn: '2027-01-01' } });
  assert.equal(paid.status, 200, paid.text);
  assert.equal(paid.json.order.status, 'paid');
  const toShip = await t.admin('GET', '/api/admin/orders?view=to_ship');
  assert.deepEqual(toShip.json.rows.map((r) => r.orderNo), [second.orderNo]);
  const store = (await t.admin('GET', '/api/admin/store')).json.stock;
  assert.deepEqual([store.reserved, store.sold], [0, 1]);
});

// ---- Payment checks from the admin page (plan build P0-B)

test('run the payment checks: an admin write, at most once a minute, and listed on Health', async (tt) => {
  const lx = fakeLeanx();
  const t = await makeApp({ env: LEANX_ENV, fetch: lx.fetch });
  tt.after(t.cleanup);
  const path = '/api/admin/run-checks';
  assert.equal((await t.call('POST', path, { body: {}, headers: { 'x-admin-actor': 'T', 'x-action-id': crypto.randomUUID() } })).status, 401);
  const noOrigin = await t.admin('POST', path, { origin: null });
  assert.equal(noOrigin.status, 403);
  const noId = await t.call('POST', path, { body: {}, headers: { authorization: `Bearer ${SECRETS.ADMIN_TOKEN}`, 'x-admin-actor': 'T' } });
  assert.equal(noId.status, 400);
  assert.deepEqual(noId.json.fields, { actionId: 'required' });

  // Paid at LeanX, but the callback never came.
  const created = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(created.status, 201, created.text);
  lx.pay(`${created.json.orderNo}-1`);
  const run = await t.admin('POST', path);
  assert.equal(run.status, 200, run.text);
  assert.equal(run.json.ok, true);
  assert.equal(run.json.payments.checked, 1);
  assert.equal((await t.admin('GET', `/api/admin/orders/${created.json.orderNo}`)).json.order.status, 'paid');

  const again = await t.admin('POST', path);
  assert.equal(again.status, 429);
  assert.equal(again.json.error, 'rate_limited');
  assert.ok(Number(again.headers.get('retry-after')) > 0);
  const health = await t.admin('GET', '/api/admin/health');
  const entry = health.json.cronRuns.find((r) => r.name === 'reconcile_admin');
  assert.ok(entry, JSON.stringify(health.json.cronRuns));
  assert.equal(entry.ok, true);
  t.clock.advance(61_000);
  assert.equal((await t.admin('POST', path)).status, 200, 'a minute later it runs again');
});

// ---- Packing slips and the to-ship CSV (plan builds P1-A and P1-B)

/** Keys anywhere in a JSON value. */
function keysOf(value, out = []) {
  if (Array.isArray(value)) for (const v of value) keysOf(v, out);
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.push(k);
      keysOf(v, out);
    }
  }
  return out;
}

test('packing slips: paid and not shipped only, oldest paid first, with no price, email or token', async (tt) => {
  const t = await makeApp({ site: { company: 'BYKI Auto Tech Sdn Bhd', address: '', phone: '+60 3-0000 0000', email: 'help@example.test' } });
  tt.after(t.cleanup);
  const place = (n) => t.call('POST', '/api/orders', { body: orderBody({ customer: { email: `slip${n}@example.test`, phone: `013 345 678${n}` } }), key: true });
  const markPaid = (no) => t.admin('POST', `/api/admin/orders/${no}/mark-paid`, { body: { amountSen: 9900, bankRef: `R${no.slice(-3)}`, receivedOn: '2027-01-01' } });
  const a = (await place(1)).json.orderNo;
  const b = (await place(2)).json.orderNo;
  const pending = (await place(3)).json.orderNo;
  const shipped = (await place(4)).json.orderNo;
  assert.equal((await markPaid(b)).status, 200); // b is paid first, although a was placed first
  t.clock.advance(60_000);
  assert.equal((await markPaid(a)).status, 200);
  assert.equal((await markPaid(shipped)).status, 200);
  assert.equal((await t.admin('POST', `/api/admin/orders/${shipped}/mark-shipped`, { body: { courier: 'Test Post', trackingNo: 'TP123' } })).status, 200);

  assert.equal((await t.call('GET', '/api/admin/slips')).status, 401);
  const r = await t.admin('GET', '/api/admin/slips');
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.slips.map((s) => s.orderNo), [b, a]);
  assert.equal(r.json.total, 2);
  assert.equal(r.json.next, null);
  assert.deepEqual(r.json.sender, { company: 'BYKI Auto Tech Sdn Bhd', phone: '+60 3-0000 0000' }, 'a blank address is left out');
  const slip = r.json.slips[1];
  assert.equal(slip.name, 'Nur Aisyah binti Ahmad');
  assert.equal(slip.phone, '+60133456781');
  assert.deepEqual(slip.address, { line1: '12 Jalan SS 2/24', line2: null, postcode: '47300', city: 'Petaling Jaya', state: 'MY-10', stateName: 'Selangor', zone: 'west' });
  assert.deepEqual(slip.items, [{ name: slip.items[0].name, quantity: 1 }]);
  assert.equal(slip.units, 1);
  assert.match(slip.paidAt, /^2027-01-01T10:01:00\+08:00$/);
  assert.deepEqual(keysOf(r.json).filter((k) => /price|Sen$|email|token/i.test(k)), []);
  assert.ok(!r.text.includes('@'), 'no email address');

  const one = await t.admin('GET', `/api/admin/slips?orderNo=${shipped.replace('-', '').toLowerCase()}`);
  assert.equal(one.status, 200, 'a shipped order can be printed again');
  assert.deepEqual(one.json.slips.map((s) => s.orderNo), [shipped]);
  assert.equal((await t.admin('GET', `/api/admin/slips?orderNo=${pending}`)).status, 404, 'not paid');
  assert.equal((await t.admin('GET', '/api/admin/slips?orderNo=BYK-ZZZZZZ')).status, 404);
  assert.equal((await t.admin('GET', '/api/admin/slips?orderNo=nonsense')).status, 404);

  const csv = await t.admin('GET', '/api/admin/export.csv?status=to_ship');
  const lines = csv.text.split('\r\n').filter(Boolean);
  assert.equal(lines.length, 3, 'the header and the two paid orders not yet shipped');
  assert.ok(lines.slice(1).every((l) => l.includes(a) || l.includes(b)));
});

// ---- Counts strip and the alert email (plan build P1-C)

test('summary: counts, stock and whether an alert email is set; Health says set or missing, never the address', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  assert.equal((await t.call('GET', '/api/admin/summary')).status, 401);
  const before = await t.admin('GET', '/api/admin/summary');
  assert.equal(before.status, 200, before.text);
  assert.equal(before.json.alertEmail, 'set');
  assert.equal(before.json.counts.toShip, 0);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  const after = await t.admin('GET', '/api/admin/summary');
  assert.equal(after.json.counts.toShip, 1);
  assert.equal(after.json.counts.paidLast24h, 1);
  assert.deepEqual(after.json.stock, { sellLimit: 10, reserved: 0, sold: 1, available: 9 });
  const health = await t.admin('GET', '/api/admin/health');
  assert.equal(health.json.alertEmail, 'set');
  assert.equal(health.json.fulfilmentEmail, 'set');
  assert.ok(!health.text.includes('owner@example.test') && !health.text.includes('packer@example.test'));

  const bare = await makeApp({ env: { OWNER_EMAIL: undefined, FULFILMENT_EMAIL: undefined } });
  tt.after(bare.cleanup);
  assert.equal((await bare.admin('GET', '/api/admin/summary')).json.alertEmail, 'missing');
  const h2 = await bare.admin('GET', '/api/admin/health');
  assert.deepEqual([h2.json.alertEmail, h2.json.fulfilmentEmail], ['missing', 'missing']);
});

// ---- Notes (plan build P1-D)

test('notes: appended with the actor, recorded once per action id, checked, and refused once the data is erased', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const no = a.json.orderNo;
  const path = `/api/admin/orders/${no}/note`;
  assert.equal((await t.admin('GET', `/api/admin/orders/${no}`)).json.order.actions.note, true);
  const actionId = crypto.randomUUID();
  const text = 'Customer asked us to call before delivery.';
  const first = await t.admin('POST', path, { body: { text }, actionId, actor: 'Danisy' });
  assert.equal(first.status, 200, first.text);
  assert.equal(first.json.order.status, 'pending_payment', 'a note changes nothing else');
  const again = await t.admin('POST', path, { body: { text }, actionId, actor: 'Danisy' });
  assert.equal(again.status, 200);
  assert.equal(again.json.duplicate, true);
  const notes = (await t.admin('GET', `/api/admin/orders/${no}`)).json.events.filter((e) => e.action === 'note');
  assert.equal(notes.length, 1);
  assert.equal(notes[0].actor, 'admin:Danisy');
  assert.equal(notes[0].detail.text, text);

  for (const [body, field] of [[{ text: '' }, 'required'], [{}, 'required'], [{ text: 'x'.repeat(501) }, 'format'], [{ text: 'a <b> c' }, 'format'], [{ text: 5 }, 'format']]) {
    const r = await t.admin('POST', path, { body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.deepEqual(r.json.fields, { text: field });
  }
  assert.equal((await t.admin('POST', path, { body: { text: 'ok', extra: 1 } })).status, 400);
  assert.equal((await t.admin('POST', path, { body: { text: 'y'.repeat(500) } })).status, 200, '500 characters is the limit');

  // Erased: cancelled, then past the 90-day retention for unpaid orders.
  assert.equal((await t.admin('POST', `/api/admin/orders/${no}/cancel`, { body: {} })).status, 200);
  t.clock.advance(91 * 24 * 3600 * 1000);
  await t.store.applyRetention(t.clock.now());
  const erasedDetail = await t.admin('GET', `/api/admin/orders/${no}`);
  assert.ok(erasedDetail.json.order.personalDataErasedAt);
  assert.equal(erasedDetail.json.order.actions.note, false);
  const refused = await t.admin('POST', path, { body: { text: 'too late' } });
  assert.equal(refused.status, 409);
  assert.equal(refused.json.error, 'erased');
});
