import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELDS, LIMITS, parseTester, wrongFields } from './tester.js';

const ok = { name: 'Aisyah binti Ahmad', email: 'Aisyah@Example.com', phone: '012-345 6789', lang: 'ms' };

test('parseTester: a good sign-up comes back cleaned (email in lower case, phone with +60, lang)', () => {
  assert.deepEqual(parseTester(ok), {
    ok: true,
    tester: { name: 'Aisyah binti Ahmad', email: 'aisyah@example.com', phone: '+60123456789', lang: 'ms' },
  });
});

test('parseTester: spaces are tidied, and any lang but ms is en', () => {
  const r = parseTester({ ...ok, name: '  Kumar   a/l  Rajan ', email: ' k@example.my ', lang: 'fr' });
  assert.equal(r.tester.name, 'Kumar a/l Rajan');
  assert.equal(r.tester.email, 'k@example.my');
  assert.equal(r.tester.lang, 'en');
});

test('parseTester: Malaysian numbers in the usual forms all come out the same', () => {
  for (const p of ['0123456789', '012 345 6789', '+60 12-345 6789', '60123456789', '(012) 345-6789']) {
    assert.equal(parseTester({ ...ok, phone: p }).tester.phone, '+60123456789', p);
  }
  assert.equal(parseTester({ ...ok, phone: '011-2345 6789' }).tester.phone, '+601123456789');
});

test('parseTester: names the first wrong field, in the form order', () => {
  assert.deepEqual(parseTester({}), { ok: false, field: 'name' });
  assert.deepEqual(parseTester(null), { ok: false, field: 'name' });
  assert.deepEqual(parseTester({ ...ok, name: '   ' }), { ok: false, field: 'name' });
  assert.deepEqual(parseTester({ ...ok, name: '12345' }), { ok: false, field: 'name' });
  assert.deepEqual(parseTester({ ...ok, name: 'Visit https://spam.example' }), { ok: false, field: 'name' });
  assert.deepEqual(parseTester({ ...ok, name: 'x'.repeat(LIMITS.name + 1) }), { ok: false, field: 'name' });
  assert.deepEqual(parseTester({ ...ok, email: 'not-an-email' }), { ok: false, field: 'email' });
  assert.deepEqual(parseTester({ ...ok, email: 'a b@example.com' }), { ok: false, field: 'email' });
  assert.deepEqual(parseTester({ ...ok, phone: '12345' }), { ok: false, field: 'phone' });
  assert.deepEqual(parseTester({ ...ok, phone: '+44 20 7946 0958' }), { ok: false, field: 'phone' });
  assert.deepEqual(parseTester({ ...ok, phone: '0'.repeat(LIMITS.phone + 1) }), { ok: false, field: 'phone' });
  assert.deepEqual(parseTester({ ...ok, phone: 12345 }), { ok: false, field: 'phone' });
});

test('wrongFields: every wrong field, in the form order', () => {
  assert.deepEqual(FIELDS, ['name', 'email', 'phone']);
  assert.deepEqual(wrongFields({}), ['name', 'email', 'phone']);
  assert.deepEqual(wrongFields({ ...ok, email: '' }), ['email']);
  assert.deepEqual(wrongFields(ok), []);
});
