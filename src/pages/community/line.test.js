import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineFor } from './line.js';
import en from '../../content/en/community.js';
import ms from '../../content/ms/community.js';

const NBSP = '\u00A0';
const SEVEN = '2027-01-01T07:00:00+08:00';
const NINE = '2027-01-01T09:00:00+08:00';
const product = { sku: 'byki-obd', name: 'BYKI OBD adapter', priceSen: 8900, priceRule: 'launch', nextPriceSen: 9900, maxQty: 3 };
const beforeOpen = { state: 'before_open', stateUntil: SEVEN, product, opensAt: NINE, earlyAccessAt: SEVEN };
/** The words' {name} tokens filled as <Text> and fill() do. */
const put = (s, v) => s.replace(/\{([a-zA-Z]+)\}/g, (_, k) => v[k]);

test('no answer keeps what the server rendered', () => {
  assert.equal(lineFor(null, 'en'), null);
  assert.equal(lineFor(undefined, 'en'), null);
  assert.equal(lineFor('closed', 'en'), null);
});

test('closed, waitlist and anything unknown read "Orders open soon." (rulings 11 and C29)', () => {
  for (const body of [{ state: 'closed' }, { state: 'waitlist' }, { state: 'launching' }, {}, { state: 7 }]) {
    assert.deepEqual(lineFor(body, 'en'), { line: 'soon', when: null, earlyAt: null }, JSON.stringify(body));
  }
});

test('before_open with early access on gives the opening time and the members line (C30)', () => {
  assert.deepEqual(lineFor(beforeOpen, 'en'), {
    line: 'when',
    when: { time: `9:00${NBSP}am`, date: `Friday 1${NBSP}January${NBSP}2027` },
    earlyAt: { time: `7:00${NBSP}am`, date: `Friday 1${NBSP}January${NBSP}2027` },
  });
  assert.deepEqual(lineFor(beforeOpen, 'ms'), {
    line: 'when',
    when: { time: `9:00${NBSP}pagi`, date: `Jumaat 1${NBSP}Januari${NBSP}2027` },
    earlyAt: { time: `7:00${NBSP}pagi`, date: `Jumaat 1${NBSP}Januari${NBSP}2027` },
  });
});

test('before_open with early access off has no members line (C30)', () => {
  const off = { ...beforeOpen, earlyAccessAt: null, stateUntil: NINE };
  assert.equal(lineFor(off, 'en').line, 'when');
  assert.equal(lineFor(off, 'en').earlyAt, null);
  const { earlyAccessAt, ...missing } = beforeOpen;
  assert.equal(lineFor(missing, 'en').earlyAt, null);
  // Not a Malaysia instant, or not before the opening: no members line.
  assert.equal(lineFor({ ...beforeOpen, earlyAccessAt: '2026-12-31T23:00:00Z' }, 'en').earlyAt, null);
  assert.equal(lineFor({ ...beforeOpen, earlyAccessAt: NINE }, 'en').earlyAt, null);
  assert.equal(lineFor({ ...beforeOpen, earlyAccessAt: '2027-01-01T10:00:00+08:00' }, 'en').earlyAt, null);
});

test('before_open without a usable opening time falls back to "Orders open soon."', () => {
  for (const opensAt of [undefined, null, '2027-01-01T01:00:00Z', 'Friday', 1735693200000]) {
    assert.deepEqual(lineFor({ ...beforeOpen, opensAt }, 'en'), { line: 'soon', when: null, earlyAt: null }, String(opensAt));
  }
});

test('early_access gives the early access line and the order link (C30)', () => {
  const body = { state: 'early_access', stateUntil: NINE, product, opensAt: NINE };
  assert.deepEqual(lineFor(body, 'en'), { line: 'early', when: null, earlyAt: null });
  assert.deepEqual(lineFor(body, 'ms'), { line: 'early', when: null, earlyAt: null });
});

test('after the opening the "Orders open" line goes (C29)', () => {
  for (const state of ['open', 'paused', 'sold_out', 'all_reserved']) {
    assert.deepEqual(lineFor({ state, product }, 'en'), { line: 'after', when: null, earlyAt: null }, state);
  }
});

test('no price ever leaves lineFor (brief gate 14)', () => {
  for (const state of ['before_open', 'early_access', 'open']) {
    const out = JSON.stringify(lineFor({ ...beforeOpen, state }, 'en'));
    assert.doesNotMatch(out, /89|99|RM|price/i, state);
  }
});

test('the words carry ruling C30\'s lines, filled with the times as the page fills them', () => {
  const en7 = lineFor(beforeOpen, 'en');
  const ms7 = lineFor(beforeOpen, 'ms');
  assert.equal(put(en.early.first, en7.earlyAt),
    `Members can order first, from 7:00${NBSP}am${NBSP}MYT on Friday 1${NBSP}January${NBSP}2027, with the code shared in the group.`);
  assert.equal(put(ms.early.first, ms7.earlyAt),
    `Ahli boleh membuat pesanan lebih awal, mulai Jumaat 1${NBSP}Januari${NBSP}2027, pukul 7:00${NBSP}pagi${NBSP}MYT, dengan kod yang dikongsi dalam kumpulan.`);
  // R1 wave 2: the purchase section's code form below says "Members can order now with the code shared in the group."
  assert.equal(en.early.open, 'Early access is open.');
  assert.equal(ms.early.open, 'Akses awal sudah dibuka.');
  assert.equal(en.early.order, 'Order with your code');
  assert.equal(ms.early.order, 'Buat pesanan dengan kod anda');
});

test('the invitation does not repeat the purchase section\'s state (R1 wave 2, ruling C38)', () => {
  // The section below says "Orders open soon." and the opening time; the invitation keeps C30's lines and the join line.
  for (const w of [en, ms]) {
    assert.equal(w.opening, undefined);
    assert.equal(w.until, undefined);
  }
  assert.equal(en.after, 'Join the BYKI Community Group on WhatsApp for faster updates.'); // R3: the one reason left, folded in
  assert.equal(ms.after, 'Sertai Kumpulan Komuniti BYKI di WhatsApp untuk kemas kini lebih cepat.');
  assert.deepEqual([en.reasons, ms.reasons], [[], []]); // so no one-row list is left under it (CHECK-UI F8)
});
