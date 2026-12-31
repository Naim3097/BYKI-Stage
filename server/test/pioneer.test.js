// Pioneer numbers (05 §5.6, C9), on the file store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody } from './helpers/setup.js';

const pioneerOn = (cap = 500, per = 'order') => ({ pioneer: { enabled: true, cap, per, from: '2027-01-01T07:00:00+08:00' } });
let n = 0;
const buyer = () => {
  n += 1;
  return { email: `buyer${n}@example.test`, phone: `01${String(10000000 + n).slice(-8)}` };
};

async function placeAndPay(t, { quantity = 1, sku = 'byki-obd', accessCode = null } = {}) {
  const expectedTotalSen = sku === 'live-check' ? 100 : quantity * 8900 + 1000;
  const r = await t.call('POST', '/api/orders', { body: orderBody({ quantity, sku, accessCode, expectedTotalSen, customer: buyer() }), key: true });
  assert.equal(r.status, 201, r.text);
  const paid = await t.admin('POST', `/api/admin/orders/${r.json.orderNo}/mark-paid`, { body: { amountSen: expectedTotalSen, bankRef: 'R', receivedOn: '2027-01-01' } });
  assert.equal(paid.status, 200, paid.text);
  return r.json;
}

const pioneerNo = async (t, created) => (await t.call('GET', `/api/orders/${created.publicId}`, { token: created.token })).json.pioneerNo;

test('numbers follow payment order, not order creation', async (tt) => {
  const t = await makeApp({ config: pioneerOn() });
  tt.after(t.cleanup);
  const first = await t.call('POST', '/api/orders', { body: orderBody({ customer: buyer() }), key: true });
  const second = await t.call('POST', '/api/orders', { body: orderBody({ customer: buyer() }), key: true });
  await t.admin('POST', `/api/admin/orders/${second.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  await t.admin('POST', `/api/admin/orders/${first.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  assert.equal(await pioneerNo(t, second.json), 1);
  assert.equal(await pioneerNo(t, first.json), 2);
});

test('live-check never gets a number; a refund retires it; the next payment gets the next number', async (tt) => {
  const t = await makeApp({ config: pioneerOn(), env: { LIVE_CHECK_CODE: 'live-check-code-123' } });
  tt.after(t.cleanup);
  const a = await placeAndPay(t);
  const check = await placeAndPay(t, { sku: 'live-check', accessCode: 'live-check-code-123' });
  assert.equal(await pioneerNo(t, check), null);
  assert.equal(await pioneerNo(t, a), 1);
  await t.admin('POST', `/api/admin/orders/${a.orderNo}/refund`, { body: { amountSen: 9900, method: 'bank_transfer', reference: 'RF' } });
  assert.equal(await pioneerNo(t, a), null);
  const b = await placeAndPay(t);
  assert.equal(await pioneerNo(t, b), 2, 'a retired number is not given again');
});

test('per unit: one number per unit; the cap gives no number and no error', async (tt) => {
  const t = await makeApp({ config: pioneerOn(3, 'unit') });
  tt.after(t.cleanup);
  const a = await placeAndPay(t, { quantity: 2 });
  const detail = await t.admin('GET', `/api/admin/orders/${a.orderNo}`);
  assert.deepEqual(detail.json.order.pioneerNumbers, [1, 2]);
  const b = await placeAndPay(t, { quantity: 2 });
  assert.deepEqual((await t.admin('GET', `/api/admin/orders/${b.orderNo}`)).json.order.pioneerNumbers, [3]);
  const c = await placeAndPay(t);
  assert.equal(await pioneerNo(t, c), null);
  const s = await t.call('GET', `/api/orders/${c.publicId}`, { token: c.token });
  assert.equal(s.json.status, 'paid');
});

test('off by default: no numbers', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await placeAndPay(t);
  assert.equal(await pioneerNo(t, a), null);
});
