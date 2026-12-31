// The verdict's buy action by the store's state (rulings C29 and C30): data.js storeFrom() and order.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeFrom } from './data.js';
import { whenMY, orderFor } from './order.js';
import { when as siteWhen } from '../../commerce/format.js';
import en from '../../content/en/compatibility.js';
import ms from '../../content/ms/compatibility.js';

const NB = '\u00A0';
const OPENS = '2027-01-01T09:00:00+08:00';
const EARLY = '2027-01-01T07:00:00+08:00';
const words = (w, buy) => ({ ...w.verdict.order, buy });
const EN = words(en, 'Buy BYKI OBD');
const MS = words(ms, 'Beli BYKI OBD');

test('the store answer keeps the state and two times only, and anything unknown is closed', () => {
  assert.deepEqual(storeFrom({ state: 'early_access', opensAt: OPENS, stateUntil: OPENS, product: { priceSen: 8900 } }),
    { state: 'early_access', opensAt: OPENS, earlyAt: null });
  assert.deepEqual(storeFrom({ state: 'before_open', opensAt: OPENS, earlyAccessAt: EARLY }), { state: 'before_open', opensAt: OPENS, earlyAt: EARLY });
  assert.deepEqual(storeFrom({ state: 'before_open', opensAt: OPENS, earlyAccessAt: null }), { state: 'before_open', opensAt: OPENS, earlyAt: null });
  assert.equal(storeFrom({ state: 'before_open', opensAt: OPENS, earlyAccessAt: OPENS }).earlyAt, null, 'early access must come before the opening');
  assert.equal(storeFrom({ state: 'before_open', earlyAccessAt: EARLY }).earlyAt, null, 'no members line without the opening time');
  assert.deepEqual(storeFrom({ state: 'open', opensAt: OPENS, earlyAccessAt: EARLY }), { state: 'open', opensAt: null, earlyAt: null });
  for (const body of [null, undefined, 'x', {}, { state: 'waitlist' }, { state: 'nonsense' }, { state: 42 }]) {
    assert.deepEqual(storeFrom(body), { state: 'closed', opensAt: null, earlyAt: null });
  }
  for (const state of ['closed', 'paused', 'sold_out', 'all_reserved']) assert.equal(storeFrom({ state }).state, state);
});

test('times are written as the buy module and /community write them, in Malaysia time', () => {
  assert.deepEqual(whenMY(OPENS, 'en'), { time: `9:00${NB}am`, date: `Friday 1${NB}January${NB}2027` });
  assert.deepEqual(whenMY(EARLY, 'ms'), { time: `7:00${NB}pagi`, date: `Jumaat 1${NB}Januari${NB}2027` });
  for (const v of [OPENS, EARLY, '2027-01-01T12:30:00+08:00', '2027-01-03T23:59+08:00', '2027-01-01T01:00:00Z', '', null, 'soon']) {
    for (const lang of ['en', 'ms']) assert.deepEqual(whenMY(v, lang), siteWhen(v, lang), `${v} ${lang}`);
  }
});

test('open: Buy BYKI OBD, to the order section, with no line', () => {
  assert.deepEqual(orderFor(storeFrom({ state: 'open' }), EN, 'en'), { lines: [], to: '/adapter#order', label: 'Buy BYKI OBD' });
});

test('early access (C30): the members line and the opening time, then Order with your code, to the code form', () => {
  const o = orderFor(storeFrom({ state: 'early_access', opensAt: OPENS }), EN, 'en');
  assert.equal(o.to, '/adapter#order');
  assert.equal(o.label, 'Order with your code');
  assert.deepEqual(o.lines, ['Members can order now with the code shared in the group.', `Everyone can order from 9:00${NB}am${NB}MYT on Friday 1${NB}January${NB}2027.`]);
  const m = orderFor(storeFrom({ state: 'early_access', opensAt: OPENS }), MS, 'ms');
  assert.equal(m.to, '/adapter#order');
  assert.equal(m.label, 'Buat pesanan dengan kod anda');
  assert.deepEqual(m.lines, ['Ahli boleh membuat pesanan sekarang dengan kod yang dikongsi dalam kumpulan.', `Semua orang boleh membuat pesanan mulai Jumaat 1${NB}Januari${NB}2027, pukul 9:00${NB}pagi${NB}MYT.`]);
  // Without a usable opening time, the members line alone.
  assert.deepEqual(orderFor(storeFrom({ state: 'early_access' }), EN, 'en').lines, ['Members can order now with the code shared in the group.']);
});

test('before the opening (C29, C30): when orders open and, while early access is on, the members line; then the community', () => {
  const o = orderFor(storeFrom({ state: 'before_open', opensAt: OPENS, earlyAccessAt: EARLY }), EN, 'en');
  assert.equal(o.to, '/community');
  assert.equal(o.label, 'Join the BYKI Community');
  assert.deepEqual(o.lines, [
    `Orders open at 9:00${NB}am${NB}MYT on Friday 1${NB}January${NB}2027.`,
    `BYKI Community members can order from 7:00${NB}am${NB}MYT on Friday 1${NB}January${NB}2027, with the code shared in the group.`,
  ]);
  const off = orderFor(storeFrom({ state: 'before_open', opensAt: OPENS, earlyAccessAt: null }), MS, 'ms');
  assert.deepEqual(off.lines, [`Pesanan dibuka pada Jumaat 1${NB}Januari${NB}2027, pukul 9:00${NB}pagi${NB}MYT.`]);
  assert.equal(off.label, 'Sertai Komuniti BYKI');
  assert.deepEqual(orderFor(storeFrom({ state: 'before_open' }), EN, 'en').lines, ['Orders open soon.']);
});

test('closed, a waitlist, a failure and the stopped states lead to the community, never to the order form', () => {
  const cases = [
    [{ state: 'closed' }, 'Orders open soon.'],
    [{ state: 'waitlist' }, 'Orders open soon.'],
    [null, 'Orders open soon.'],
    [{ state: 'paused' }, 'Ordering is paused.'],
    [{ state: 'sold_out' }, 'BYKI OBD is sold out for now.'],
    [{ state: 'all_reserved' }, 'All units are in checkout.'],
  ];
  for (const [body, line] of cases) {
    assert.deepEqual(orderFor(storeFrom(body), EN, 'en'), { lines: [line], to: '/community', label: 'Join the BYKI Community' }, JSON.stringify(body));
  }
});

test('every order line exists in both languages, and no line holds a price or a typed time', () => {
  for (const key of ['soon', 'when', 'early', 'now', 'everyone', 'paused', 'soldOut', 'reserved', 'join', 'code']) {
    for (const w of [EN, MS]) {
      assert.equal(typeof w[key], 'string', key);
      assert.ok(w[key].length > 0, key);
      assert.doesNotMatch(w[key], /RM\s?\d|\d{1,2}[:.]\d{2}|\b[79] ?(am|pm|pagi)\b/i, key);
    }
  }
});
