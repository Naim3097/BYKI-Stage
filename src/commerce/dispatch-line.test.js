// F5 (the purchase review): the paid status page's dispatch line takes the range the server sends.
// server/commerce/config.js normalises dispatchWorkingDays to [min, max] or null; CheckoutStatus.jsx must read that
// shape (it once wanted a single integer, so the line never showed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dayRange } from './format.js';
import en from '../content/en/checkout-status.js';
import ms from '../content/ms/checkout-status.js';

const line = (w, days) => {
  const d = dayRange(days, w.paid.range);
  return d ? w.paid.dispatch.replace('{days}', d) : null;
};

test('the dispatch line reads a [min, max] range in both languages', () => {
  assert.match(line(en, [1, 2]), /within 1 to 2 working days/);
  assert.match(line(ms, [1, 2]), /dalam masa 1 hingga 2 hari bekerja/);
  assert.match(line(en, [2, 2]), /within 2 working days/);
  assert.match(line(ms, [3, 3]), /dalam masa 3 hari bekerja/);
});

test('no dispatch line until the owner sets the days', () => {
  assert.equal(line(en, null), null);
  assert.equal(line(ms, undefined), null);
  assert.equal(line(en, 2), null); // a bare number is not the server's shape
});

test('CheckoutStatus.jsx reads the range through dayRange, not as an integer', () => {
  const src = fs.readFileSync(new URL('../pages/CheckoutStatus.jsx', import.meta.url), 'utf8');
  assert.match(src, /dayRange\(body\.dispatchWorkingDays, w\.paid\.range\)/);
  assert.doesNotMatch(src, /Number\.isInteger\(body\.dispatchWorkingDays\)/);
});
