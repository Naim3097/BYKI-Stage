// Input validation (05 §9.5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateOrderRequest, validateName, validatePhone, validateEmail, honeypotFilled } from '../commerce/validate.js';
import { testConfig, orderBody, makeApp } from './helpers/setup.js';

const config = testConfig();
const check = (body) => validateOrderRequest(body, { config });

test('a valid body is normalised', () => {
  const r = check(orderBody({ customer: { name: '  Nur   Aisyah ', email: 'Aisyah@Example.TEST', phone: '+60 12-345 6789' } }));
  assert.equal(r.ok, true, JSON.stringify(r.fields));
  assert.equal(r.value.customer.name, 'Nur Aisyah');
  assert.equal(r.value.customer.email, 'Aisyah@example.test');
  assert.equal(r.value.customer.emailNorm, 'aisyah@example.test');
  assert.equal(r.value.customer.phoneE164, '+60123456789');
  assert.equal(r.value.address.zone, 'west');
  assert.equal(r.value.address.line2, null);
});

test('names: A/L, a/p, Malay, Chinese and Tamil characters pass; no letters or markup fail', () => {
  for (const name of ['Muthu A/L Rajan', 'Siti a/p Ali', 'Nur Aisyah binti Ahmad', '陈美玲', 'முத்து', "O'Neil-Tan", 'Ahmad @ Ali']) {
    assert.ok(validateName(name).value, name);
  }
  for (const name of ['A', '12345', '<b>Ali</b>', 'Ali\u0007', 'x'.repeat(101), '']) assert.ok(validateName(name).error, name);
});

test('phones in each prefix form; landlines and others rejected', () => {
  for (const p of ['012 345 6789', '+60123456789', '60123456789', '0123456789', '011-2345 6789', '(012) 345-6789', '123456789']) {
    assert.ok(validatePhone(p).value, p);
  }
  assert.equal(validatePhone('011 2345 6789').value, '+601123456789');
  for (const p of ['03 1234 5678', '+65 9123 4567', '0123', 'phone', '']) assert.ok(validatePhone(p).error, p);
});

test('emails', () => {
  assert.ok(validateEmail('a.b+c@example.co.my').value);
  for (const e of ['no-at', 'a@b', 'a b@example.com', 'a@@example.com', `${'a'.repeat(250)}@x.com`]) assert.ok(validateEmail(e).error, e);
});

test('quantity must be a JSON integer from 1 to 3', () => {
  for (const q of [0, 4, -1, 1.5, '2', null]) {
    const r = check(orderBody({ quantity: q }));
    assert.equal(r.ok, false, String(q));
    assert.ok(r.fields.quantity, String(q));
  }
  assert.equal(check(orderBody({ quantity: 3 })).ok, true);
});

test('unknown keys, locale, requirements, totals, access codes', () => {
  assert.equal(check({ ...orderBody(), extra: 1 }).fields.extra, 'unknown_key');
  assert.ok(check(orderBody({ locale: 'zh' })).fields.locale);
  assert.ok(check(orderBody({ requirementsConfirmed: 'yes' })).fields.requirementsConfirmed);
  assert.ok(check(orderBody({ expectedTotalSen: 0 })).fields.expectedTotalSen);
  assert.ok(check(orderBody({ expectedTotalSen: 99.5 })).fields.expectedTotalSen);
  assert.ok(check(orderBody({ accessCode: 'abc' })).fields.accessCode);
  assert.ok(check(orderBody({ address: { postcode: '88000' } })).fields['address.postcode']);
  assert.ok(check(orderBody({ address: { state: 'MY-99' } })).fields['address.state']);
  assert.ok(check(orderBody({ address: { colour: 'red' } })).fields['address.colour']);
});

test('the honeypot', () => {
  assert.equal(honeypotFilled(orderBody()), false);
  assert.equal(honeypotFilled(orderBody({ website: 'http://spam.example' })), true);
});

test('through the API: field codes, an 8 KB + 1 body, a filled honeypot', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const bad = await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'nope' }, address: { postcode: '88000' } }), key: true });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error, 'invalid');
  assert.equal(bad.json.fields['customer.email'], 'email_format');
  assert.equal(bad.json.fields['address.postcode'], 'postcode_zone_mismatch');

  const big = JSON.stringify({ ...orderBody(), pad: 'x'.repeat(8 * 1024) }).slice(0, 8 * 1024 + 1);
  const tooBig = await t.call('POST', '/api/orders', { raw: big, key: true });
  assert.equal(tooBig.status, 413);
  assert.equal(tooBig.json.error, 'too_large');

  const honey = await t.call('POST', '/api/orders', { body: orderBody({ website: 'x' }), key: true });
  assert.equal(honey.status, 400);
  assert.deepEqual(honey.json, { error: 'invalid', fields: {} });

  const noKey = await t.call('POST', '/api/orders', { body: orderBody() });
  assert.equal(noKey.status, 400);
  assert.equal(noKey.json.fields['Idempotency-Key'], 'required');

  const notJson = await t.call('POST', '/api/orders', { raw: '{not json', key: true });
  assert.equal(notJson.status, 400);

  const list = await t.admin('GET', '/api/admin/orders?view=all');
  assert.equal(list.json.rows.length, 0, 'nothing was created');
});
