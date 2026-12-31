// S5 (the purchase review): checkout shows no delivery fee and no total until the postcode and state agree on a zone.
// The rule lives in src/pages/Checkout.jsx (a .jsx file node cannot import), so this checks its source and words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { formZone } from './format.js';
import en from '../content/en/checkout.js';
import ms from '../content/ms/checkout.js';

const src = fs.readFileSync(new URL('../pages/Checkout.jsx', import.meta.url), 'utf8');

test('the fee comes only from the zone the postcode and state agree on', () => {
  assert.match(src, /const fee = served\(body, zone\) \? body\.shipping\[zone\]\.feeSen : null;/);
  assert.doesNotMatch(src, /assumed/); // no Peninsular Malaysia stand-in before the state is chosen
  assert.equal(formZone({ postcode: '50450', state: '' }), null);
  assert.equal(formZone({ postcode: '', state: 'Selangor' }), null);
});

test('Pay and the phone bar show no total before the zone is known', () => {
  assert.match(src, /total === null \? w\.pay\.onlineNoTotal : fill\(w\.pay\.online, \{ total: money\(total\) \}\)/);
  assert.match(src, /<PayBar label=\{total === null \? fill\(w\.summary\.line, \{ name: p\.name, qty \}\) : w\.summary\.total\}/);
  assert.equal(en.pay.onlineNoTotal, 'Pay');
  assert.equal(ms.pay.onlineNoTotal, 'Bayar');
  assert.ok(en.summary.deliveryLater && ms.summary.deliveryLater);
});
