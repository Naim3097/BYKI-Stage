// States, postcodes and zones (05 §6.4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneOfPostcode, deliveryZone, STATES, zoneName } from '../commerce/shipping.js';

test('West and East postcodes; unused prefixes and bad formats rejected', () => {
  for (const p of ['01000', '50450', '62000', '79000', '86900']) assert.equal(zoneOfPostcode(p).zone, 'west', p);
  for (const p of ['87000', '88000', '91309', '93000', '98859']) assert.equal(zoneOfPostcode(p).zone, 'east', p);
  for (const p of ['00123', '92000', '99999', '4730', '473001', 'ABCDE', '']) assert.ok(zoneOfPostcode(p).error, p);
});

test('the zone of the postcode and the state must agree; within a zone a mismatch is accepted', () => {
  assert.equal(deliveryZone('50450', 'MY-10').zone, 'west', 'Kuala Lumpur postcode with Selangor');
  assert.equal(deliveryZone('47300', 'MY-14').zone, 'west', 'Selangor postcode with Kuala Lumpur');
  assert.ok(deliveryZone('88000', 'MY-10').error, 'Sabah postcode with Selangor');
  assert.ok(deliveryZone('50450', 'MY-12').error, 'Kuala Lumpur postcode with Sabah');
  assert.equal(deliveryZone('87000', 'MY-15').zone, 'east');
  assert.ok(deliveryZone('50450', 'MY-17').error);
});

test('sixteen states with ISO codes and both names', () => {
  assert.equal(Object.keys(STATES).length, 16);
  assert.equal(STATES['MY-14'].ms, 'Wilayah Persekutuan Kuala Lumpur');
  assert.equal(STATES['MY-12'].zone, 'east');
  assert.equal(zoneName('east', 'ms'), 'Sabah, Sarawak dan Labuan');
});
