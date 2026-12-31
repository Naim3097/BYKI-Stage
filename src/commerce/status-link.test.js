import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readStatusQuery } from './status-link.js';

const ID = 'AbCdEfGhIjKlMnOpQrSt_-'; // 22 characters
const TOKEN = 'Tk_-0123456789abcdefXYZ'; // 23 characters

test('readStatusQuery reads a clean status link', () => {
  assert.deepEqual(readStatusQuery(`?order=${ID}&t=${TOKEN}`), { order: ID, t: TOKEN });
  assert.deepEqual(readStatusQuery(`order=${ID}&t=${TOKEN}`), { order: ID, t: TOKEN });
  assert.deepEqual(readStatusQuery(`?t=${TOKEN}&order=${ID}`), { order: ID, t: TOKEN });
});

test('readStatusQuery cuts a query that LeanX adds with a second "?"', () => {
  assert.deepEqual(readStatusQuery(`?order=${ID}&t=${TOKEN}?status=1&invoice=x`), { order: ID, t: TOKEN });
  assert.deepEqual(readStatusQuery(`?t=${TOKEN}&order=${ID}?x`), { order: ID, t: TOKEN });
  assert.deepEqual(readStatusQuery(`?order=${ID}&t=${TOKEN}%23frag`), { order: ID, t: TOKEN });
});

test('readStatusQuery keeps working with extra parameters after "&"', () => {
  assert.deepEqual(readStatusQuery(`?order=${ID}&t=${TOKEN}&status=1`), { order: ID, t: TOKEN });
  assert.deepEqual(readStatusQuery(`?status=1&invoice=BYK-AAAAAA-1&order=${ID}&t=${TOKEN}`), { order: ID, t: TOKEN });
});

test('readStatusQuery gives null for a bad pattern or a missing value', () => {
  for (const search of [
    '', null, undefined, '?', `?order=${ID}`, `?t=${TOKEN}`,
    `?order=${ID.slice(1)}&t=${TOKEN}`, `?order=${ID}x&t=${TOKEN}`, `?order=${ID}&t=short`,
    `?order=${ID}&t=${'a'.repeat(65)}`, `?order=${ID}&t=${TOKEN.slice(0, 10)}!${TOKEN.slice(10)}`,
    `?order=${ID}&t=?${TOKEN}`, `?order=?${ID}&t=${TOKEN}`, `?order=${ID.replace('A', '.')}&t=${TOKEN}`,
  ]) {
    assert.equal(readStatusQuery(search), null, String(search));
  }
});
