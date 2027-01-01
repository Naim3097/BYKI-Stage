import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createLeanx, parseCallback, signingHeaders } from '../src/leanx.js';
import { receipt } from '../src/mail.js';
import { createOrders } from '../src/orders.js';
import { memoryStore } from '../src/store.js';
import { parseOrder, phoneDigits, priceOf } from '../../src/lib/order.js';

const quiet = { info() {}, error() {} };
const form = (over = {}) => ({
  name: 'Aina Tan', email: 'Aina@Example.com', phone: '012-345 6789', address1: '1 Jalan Satu', address2: '',
  postcode: '50000', city: 'Kuala Lumpur', state: 'Kuala Lumpur', qty: 1, bank: 'b1', lang: 'en', ...over,
});

function setup() {
  const store = memoryStore();
  const bills = new Map();
  const sent = { team: [], customer: [] };
  const clock = { at: 1_800_000_000_000 };
  const made = [];
  const leanx = {
    banks: async () => [{ id: 'b1', name: 'Bank One', type: 'bank' }],
    async createBill(bill) {
      made.push(bill);
      if (bill.name === 'Refused') return { ok: false };
      bills.set(`bill-${bill.ref}`, { ok: true, status: 'pending', amount: Number(bill.amount), raw: 'PENDING' });
      return { ok: true, billNo: `bill-${bill.ref}`, payUrl: `https://pay.example/${bill.ref}` };
    },
    checkBill: async (billNo) => bills.get(billNo) ?? { ok: false },
  };
  const mailer = {
    ready: true,
    toTeam: async (o) => (sent.team.push(o.ref), true),
    toCustomer: async (o) => (sent.customer.push(o.ref), true),
  };
  const orders = createOrders({ store, leanx, mailer, siteUrl: 'https://byki.example', publicUrl: 'https://pay.byki.example', now: () => clock.at, log: quiet });
  const pay = (ref, amount) => bills.set(`bill-${ref}`, { ok: true, status: 'paid', amount, raw: 'SUCCESS' });
  const settled = () => new Promise((r) => setTimeout(r, 10)); // emails are sent after the answer
  return { store, bills, sent, clock, made, orders, pay, settled };
}

test('the price is worked out from the state, never from the form', () => {
  assert.deepEqual(priceOf({ qty: 1, state: 'Selangor' }), { unit: 8900, items: 8900, delivery: 730, total: 9630 });
  assert.deepEqual(priceOf({ qty: 2, state: 'Sabah' }), { unit: 8900, items: 17800, delivery: 1530, total: 19330 });
  assert.equal(priceOf({ qty: 1, state: 'Labuan' }).delivery, 1530);
  assert.equal(priceOf({ qty: 1, state: '' }).total, null);
  assert.equal(priceOf({ qty: 6, state: 'Johor' }), null);
});

test('phone numbers and the order form are checked', () => {
  assert.equal(phoneDigits('012-345 6789'), '60123456789');
  assert.equal(phoneDigits('+60 11 2345 6789'), '601123456789');
  assert.equal(phoneDigits('12345'), null);
  assert.equal(parseOrder(form()).order.email, 'aina@example.com');
  assert.equal(parseOrder(form({ email: 'nope' })).field, 'email');
  assert.equal(parseOrder(form({ postcode: '5000' })).field, 'postcode');
  assert.equal(parseOrder(form({ state: 'Singapore' })).field, 'state');
  assert.equal(parseOrder(form({ qty: 0 })).field, 'qty');
  assert.equal(parseOrder(form({ qty: 1.5 })).field, 'qty');
});

test('an order is placed with a bill for its own total and addresses built by the server', async () => {
  const { orders, store, made } = setup();
  const placed = await orders.place(form({ state: 'Sarawak', qty: 2, lang: 'ms', total: 1, amount: '0.01' }));
  assert.equal(placed.ok, true);
  assert.equal(made[0].amount, '193.30');
  assert.equal(made[0].redirectUrl, `https://byki.example/ms/order/${placed.ref}`);
  assert.equal(made[0].callbackUrl, 'https://pay.byki.example/callback');
  assert.equal(made[0].phone, '60123456789');
  const order = await store.get(placed.ref);
  assert.equal(order.status, 'pending');
  assert.equal(order.total, 19330);
});

test('a bank that is not on the list, or a bill Lean.x refuses, places nothing to pay', async () => {
  const { orders, store } = setup();
  assert.deepEqual(await orders.place(form({ bank: 'other' })), { ok: false, error: 'invalid_order', field: 'bank' });
  const refused = await orders.place(form({ name: 'Refused' }));
  assert.equal(refused.error, 'payment_unavailable');
  assert.equal([...store.orders.values()][0].status, 'failed');
});

test('an order is paid only when Lean.x says so, once, and the emails go out once', async () => {
  const { orders, store, sent, pay, settled } = setup();
  const { ref } = await orders.place(form());

  await orders.called(ref); // a callback before any payment changes nothing
  assert.equal((await store.get(ref)).status, 'pending');

  pay(ref, 96.3);
  await Promise.all([orders.called(ref), orders.called(ref), orders.status(ref)]);
  await orders.sweep();
  await settled();
  assert.equal((await store.get(ref)).status, 'paid');
  assert.deepEqual(sent, { team: [ref], customer: [ref] });
  assert.equal((await store.get(ref)).teamMail, 'sent');
});

test('a paid amount that is not the total is held for a person, and the buyer gets no receipt', async () => {
  const { orders, store, sent, pay, settled } = setup();
  const { ref } = await orders.place(form());
  pay(ref, 1);
  await orders.called(ref);
  await settled();
  assert.equal((await store.get(ref)).status, 'review');
  assert.equal((await orders.status(ref)).status, 'pending');
  assert.deepEqual(sent, { team: [ref], customer: [] });
});

test('an unpaid order expires after three hours, and is still paid if the money arrives later', async () => {
  const { orders, store, clock, pay, sent, settled } = setup();
  const { ref } = await orders.place(form());
  clock.at += 2 * 60 * 60 * 1000;
  await orders.sweep();
  assert.equal((await store.get(ref)).status, 'pending');
  clock.at += 2 * 60 * 60 * 1000;
  await orders.sweep();
  assert.equal((await store.get(ref)).status, 'expired');
  clock.at += 60 * 1000;
  pay(ref, 96.3);
  await orders.called(ref);
  await settled();
  assert.equal((await store.get(ref)).status, 'paid');
  assert.deepEqual(sent.customer, [ref]);
});

test('a failed payment is recorded, and an email that could not be sent is tried again', async () => {
  const { orders, store, bills } = setup();
  const { ref } = await orders.place(form());
  bills.set(`bill-${ref}`, { ok: true, status: 'failed', amount: 96.3, raw: 'FAILED' });
  assert.equal((await orders.status(ref)).status, 'failed');

  const down = setup();
  let up = false;
  const store2 = down.store;
  const sent = [];
  const orders2 = createOrders({
    store: store2,
    leanx: { banks: async () => [{ id: 'b1', name: 'Bank One', type: 'bank' }], createBill: async (b) => ({ ok: true, billNo: `n-${b.ref}`, payUrl: 'https://pay.example' }), checkBill: async () => ({ ok: true, status: 'paid', amount: 96.3, raw: 'SUCCESS' }) },
    mailer: { ready: true, toTeam: async (o) => up && (sent.push(o.ref), true), toCustomer: async () => up },
    siteUrl: 'https://byki.example', publicUrl: 'https://pay.byki.example', log: quiet,
  });
  const placed = await orders2.place(form());
  await orders2.called(placed.ref);
  await down.settled();
  assert.equal((await store2.get(placed.ref)).teamMail, 'due');
  up = true;
  await orders2.sweep();
  assert.equal((await store2.get(placed.ref)).teamMail, 'sent');
  assert.deepEqual(sent, [placed.ref]);
});

test('a callback is read whether it is JSON, a form or a token, and names only the order', () => {
  const claims = Buffer.from(JSON.stringify({ client_data: { invoice_ref: 'BYKI-A-1', merchant_invoice_no: 'dp-1-lx' }, invoice_status: 'SUCCESS' })).toString('base64url');
  assert.deepEqual(parseCallback(JSON.stringify({ data: `x.${claims}.y`, response_code: 2000 }), 'application/json'), { ref: 'BYKI-A-1' });
  assert.deepEqual(parseCallback(JSON.stringify({ invoice_ref: 'BYKI-A-2', status: 'success' }), 'application/json'), { ref: 'BYKI-A-2' });
  assert.deepEqual(parseCallback('invoice_ref=BYKI-A-3&status=success', 'application/x-www-form-urlencoded'), { ref: 'BYKI-A-3' });
  assert.deepEqual(parseCallback('not anything', ''), { ref: null });
});

test('requests are signed when Lean.x asks for it, and the bank list is read in each shape', async () => {
  const token = 'LP-ABC-MM|uuid-1|hash-key';
  const headers = signingHeaders('POST', 'https://api.leanx.io/api/v1/merchant/x?y=1', token, 1_700_000_000_000, 'nonce');
  assert.equal(headers['x-signature'], createHmac('sha256', 'hash-key').update(`POST|uuid-1|/api/v1/merchant/x|1700000000|${token}|nonce`).digest('hex'));
  assert.equal(signingHeaders('POST', 'https://api.leanx.io/x', 'plain-token'), null);

  const calls = [];
  const fake = async (url, init) => {
    calls.push({ url, init });
    const json = (body) => ({ status: 200, json: async () => body });
    if (!init.headers['x-signature']) return json({ response_code: 4002, description: 'Missing X-Signature header' });
    const type = JSON.parse(init.body).payment_type;
    return type === 'WEB_PAYMENT'
      ? json({ response_code: 2000, data: { list: { data: [{ WEB_PAYMENT: [{ payment_service_id: 7, payment_service_name: 'Maybank2u' }, { payment_service_id: 8, payment_service_name: 'Off', status: 'inactive' }] }] } } })
      : json({ response_code: 2000, data: [{ payment_service_id: 'w1', name: 'Boost' }] });
  };
  const leanx = createLeanx({ host: 'https://api.leanx.io', authToken: token, collectionUuid: 'c', fetch: fake, log: quiet });
  assert.deepEqual(await leanx.banks(), [{ id: '7', name: 'Maybank2u', type: 'bank' }, { id: 'w1', name: 'Boost', type: 'wallet' }]);
  assert.equal(calls.at(-1).init.headers['auth-token'], token);
});

test('the receipt is written in the buyer\'s language and escapes what they typed', () => {
  const order = { ref: 'BYKI-A-1', lang: 'ms', qty: 1, items: 8900, deliveryFee: 730, total: 9630, customer: { name: '<b>Ali</b>', email: 'a@b.c', phone: '60123456789' }, delivery: { address1: '1 Jalan', address2: '', postcode: '50000', city: 'KL', state: 'Kuala Lumpur' } };
  const mail = receipt(order);
  assert.match(mail.subject, /Pesanan BYKI OBD anda BYKI-A-1/);
  assert.match(mail.text, /Jumlah dibayar: RM96.30/);
  assert.ok(!mail.html.includes('<b>Ali</b>'));
});

test('over HTTP: only the BYKI site may place an order, and an order page names nobody', async () => {
  const { orders, pay } = setup();
  const server = createServer(createApp({ orders, origins: ['https://byki.example'], log: quiet }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, origin) => fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) });
  try {
    assert.equal((await post('/orders', form(), 'https://evil.example')).status, 403);
    assert.equal((await post('/orders', form())).status, 403);

    const bad = await post('/orders', form({ email: '' }), 'https://byki.example');
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), { error: 'invalid_order', field: 'email' });

    const res = await post('/orders', form(), 'https://byki.example');
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://byki.example');
    const { ref, payUrl } = await res.json();
    assert.match(payUrl, /^https:\/\/pay\.example\//);

    const banks = await (await fetch(`${base}/banks`)).json();
    assert.equal(banks.banks.length, 1);

    pay(ref, 96.3);
    assert.equal((await post('/callback', { invoice_ref: ref, status: 'success' })).status, 200);
    assert.equal((await post('/callback', { invoice_ref: 'someone-else' })).status, 200);
    const seen = await (await fetch(`${base}/orders/${ref}`)).json();
    assert.deepEqual(seen, { ref, status: 'paid', qty: 1, items: 8900, delivery: 730, total: 9630 });
    assert.equal((await fetch(`${base}/orders/BYKI-AAAAAA-000000000000`)).status, 404);
    assert.equal((await fetch(`${base}/orders/..%2Fx`)).status, 404);

    const preflight = await fetch(`${base}/orders`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
    assert.equal(preflight.headers.get('access-control-allow-origin'), null);
  } finally {
    server.close();
  }
});
