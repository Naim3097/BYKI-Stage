import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, cleanLocation, events, placements } from './track-events.js';
import { track } from './track.js';

test('unknown events are dropped', () => {
  assert.equal(sanitize('signup', { email: 'a@b.c' }), null);
});

test('unknown parameters and values are dropped', () => {
  const r = sanitize('contact_click', { method: 'email', placement: 'footer', email: 'a@b.c' });
  assert.deepEqual(r.params, { method: 'email', placement: 'footer' });
  assert.deepEqual(r.dropped, ['email']);
  assert.deepEqual(sanitize('contact_click', { method: 'fax', placement: 'nowhere' }).params, {});
});

test('page_location keeps the origin, the path and utm_* only', () => {
  assert.equal(cleanLocation('https://x.test/checkout/status?order=AB12&t=secret&utm_source=box#top'), 'https://x.test/checkout/status?utm_source=box');
  const r = sanitize('page_view', { language: 'ms', page: 'checkout-status', page_location: 'https://x.test/ms/checkout/status?t=secret' });
  assert.equal(r.params.page_location, 'https://x.test/ms/checkout/status');
});

test('the demo uses 04 step names and the commerce events follow 05', () => {
  assert.ok(events.demo_step.step.includes('understand'));
  assert.ok(!events.demo_step.step.includes('scan'));
  assert.deepEqual(events.add_shipping_info, { zone: ['west', 'east'] });
  assert.ok(!('referral' in events.begin_checkout));
  assert.ok(!('coupon' in events.purchase));
  assert.equal(placements.length, 12);
});

test('track() does nothing at launch and never throws', () => {
  assert.equal(track('page_view', { language: 'en', page: 'home' }), undefined);
  assert.equal(track('nope'), undefined);
});
