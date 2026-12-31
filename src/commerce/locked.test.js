// The purchase section's state-to-view mapping (ruling C38; plan 3.5; PKG-2 B3) and its words. Owner: BUY.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { view, announcement, priceOf } from './locked.js';
import { site } from '../site.config.js';
import enCommerce from '../content/en/commerce.js';
import msCommerce from '../content/ms/commerce.js';
import enCheckout from '../content/en/checkout.js';
import msCheckout from '../content/ms/checkout.js';

const ready = (body) => ({ status: 'ready', body });
const PRICE = { priceSen: 8900, priceRule: 'launch', priceUntil: '2027-01-04T00:00:00+08:00', nextPriceSen: 9900, maxQty: 3 };
const OPENS = '2027-01-01T09:00:00+08:00';
const EARLY = '2027-01-01T07:00:00+08:00';

test('before an answer the section is loading: locked, the slot keeps its room, no members line', () => {
  for (const entry of [undefined, null, { status: 'idle' }, { status: 'loading', body: null }]) {
    assert.deepEqual(view(entry), { state: 'loading', locked: true, slot: null, why: 'loading', members: null });
  }
});

test('a failed request is locked, says so and offers Try again (fail closed, never a price)', () => {
  assert.deepEqual(view({ status: 'error', body: null }), { state: 'error', locked: true, slot: null, why: 'error', members: 'retry' });
});

test('closed, waitlist, unknown and odd answers show "Orders open soon." with the Community action, locked', () => {
  const closed = { state: 'closed', locked: true, slot: null, why: 'soon', members: 'join' };
  for (const body of [{ state: 'closed' }, { state: 'waitlist' }, { state: 'later' }, {}, null]) {
    assert.deepEqual(view(ready(body)), closed, JSON.stringify(body));
  }
});

test('before_open is locked with the opening time and no price, even when the answer carries one (C39)', () => {
  const body = { state: 'before_open', opensAt: OPENS, earlyAccessAt: EARLY, product: PRICE };
  assert.deepEqual(view(ready(body)), { state: 'before_open', locked: true, slot: 'time', why: 'when', members: 'early' });
  assert.deepEqual(view(ready(body), { showPrice: false }).slot, 'time');
  // Without early access: no members' line, only the Community action.
  assert.equal(view(ready({ state: 'before_open', opensAt: OPENS, product: PRICE })).members, 'join');
});

test('the price before opening is a switch: only showPrice === true and a real price show it', () => {
  const body = { state: 'before_open', opensAt: OPENS, product: PRICE };
  assert.equal(view(ready(body), { showPrice: true }).slot, 'price');
  assert.equal(view(ready(body), { showPrice: 'yes' }).slot, 'time');
  assert.equal(view(ready({ ...body, product: { priceSen: 0 } }), { showPrice: true }).slot, 'time');
  assert.equal(view(ready({ state: 'before_open', opensAt: OPENS }), { showPrice: true }).slot, 'time');
  assert.equal(view(ready(body), { showPrice: true }).locked, true, 'still locked');
});

test('the switch is off by default in site.config.js (C39)', () => {
  assert.equal(site.sale?.showPriceBeforeOpen === true, false);
});

test('early_access and open with a price are live: the price in the slot, no reason line', () => {
  for (const state of ['early_access', 'open']) {
    assert.deepEqual(view(ready({ state, product: PRICE })), { state, locked: false, slot: 'price', why: null, members: null });
  }
});

test('early_access and open without a price are never shown as open: the closed view', () => {
  for (const product of [undefined, {}, { priceSen: 0 }, { priceSen: -100 }, { priceSen: 89.5 }, { priceSen: '8900' }]) {
    assert.equal(view(ready({ state: 'open', product })).state, 'closed');
    assert.equal(view(ready({ state: 'early_access', product })).locked, true);
  }
});

test('paused, sold out and all reserved are locked with their own words and the two state actions', () => {
  for (const state of ['paused', 'sold_out', 'all_reserved']) {
    assert.deepEqual(view(ready({ state, product: PRICE })), { state, locked: true, slot: 'state', why: 'halted', members: 'actions' });
  }
});

test('priceOf accepts only a whole positive number of sen', () => {
  assert.equal(priceOf({ product: { priceSen: 8900 } }), 8900);
  for (const v of [0, -1, 1.5, '8900', null, undefined]) assert.equal(priceOf({ product: { priceSen: v } }), null);
  assert.equal(priceOf(null), null);
});

test('one announcement per change: early access, then open; none for the first answer or no change', () => {
  assert.equal(announcement(null, 'before_open'), null);
  assert.equal(announcement(null, 'early_access'), null);
  assert.equal(announcement('before_open', 'before_open'), null);
  assert.equal(announcement('before_open', 'early_access'), 'early');
  assert.equal(announcement('loading', 'early_access'), 'early');
  assert.equal(announcement('early_access', 'open'), 'open');
  assert.equal(announcement('before_open', 'open'), 'open');
  assert.equal(announcement('closed', 'open'), 'open');
  assert.equal(announcement('open', 'paused'), null);
  assert.equal(announcement('open', 'closed'), null);
});

test('the words: the product lines, the locked control and the announcements, in both languages', () => {
  for (const [lang, c, k] of [['en', enCommerce, enCheckout], ['ms', msCommerce, msCheckout]]) {
    const p = c.buy.product;
    for (const key of ['heading', 'lead', 'box', 'phones']) assert.equal(typeof p[key], 'string', `${lang} buy.product.${key}`);
    assert.match(p.phones, /\{fact:app\.platforms\}/, `${lang} phones uses the platforms fact`);
    assert.match(p.box, /\{fact:adapter\.box\}/, `${lang} the box line holds the box fact (hidden while it is empty)`);
    assert.equal(typeof c.buy.locked.label, 'string');
    assert.equal(typeof c.buy.closed.soon, 'string', `${lang} closed.soon (/community reads it)`);
    for (const key of ['early', 'open']) assert.equal(typeof k.buy.announce[key], 'string', `${lang} buy.announce.${key}`);
    for (const key of ['error', 'retry']) assert.equal(typeof k.buy.locked[key], 'string', `${lang} buy.locked.${key}`);
    // No price, no countdown words before opening (C39, C40).
    const text = JSON.stringify([c.buy, k.buy.locked, k.buy.announce]);
    assert.doesNotMatch(text, /RM\s?\d/, `${lang}: no price in the section's words`);
  }
  assert.equal(enCheckout.buy.announce.early, 'Early access has started.');
  assert.equal(enCheckout.buy.announce.open, 'Ordering is open.');
  assert.equal(enCommerce.buy.product.heading, 'Get BYKI OBD');
  assert.equal(enCommerce.buy.locked.label, 'Buy BYKI OBD');
});
