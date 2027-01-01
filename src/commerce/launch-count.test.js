// The launch offer's order counter: only a real whole count is ever read, and the offer's size in
// src/site.config.js matches the number the words show (launch.orders in src/content/facts.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readCount, launchLimit, counterFigures } from './launch-count.js';
import { launch } from '../site.config.js';
import { facts } from '../content/facts.js';

test('readCount takes only a whole, non-negative number of orders', () => {
  assert.equal(readCount({ orders: 0 }), 0);
  assert.equal(readCount({ orders: 312 }), 312);
  for (const bad of [null, undefined, 'x', 5, [], {}, { orders: -1 }, { orders: 1.5 }, { orders: '312' }, { orders: NaN },
    { orders: Infinity }, { orders: 2 ** 60 }, { count: 312 }]) {
    assert.equal(readCount(bad), null, JSON.stringify(bad));
  }
});

test('counterFigures never shows more than the offer, and says when it is full', () => {
  assert.deepEqual(counterFigures(312, 1000), { taken: 312, left: 688, full: false, share: 0.312 });
  assert.deepEqual(counterFigures(1000, 1000), { taken: 1000, left: 0, full: true, share: 1 });
  assert.deepEqual(counterFigures(1207, 1000), { taken: 1000, left: 0, full: true, share: 1 });
  assert.equal(counterFigures(null, 1000), null);
  assert.equal(counterFigures(5, 0), null);
});

test('the counter stays off until the payment service has its count route', () => {
  assert.equal(launch.counter, false);
});

test('the offer size matches the launch.orders fact in both languages', () => {
  const limit = launchLimit(launch);
  assert.equal(limit, 1000);
  const fact = facts['launch.orders'];
  assert.ok(fact, 'launch.orders fact');
  for (const lang of ['en', 'ms']) {
    if (!fact[lang]) continue; // an empty fact hides the offer everywhere
    assert.equal(Number(fact[lang].replace(/,/g, '')), limit, lang);
    assert.equal(limit.toLocaleString('en-MY'), fact[lang], `${lang} is written as the counter writes it`);
  }
});
