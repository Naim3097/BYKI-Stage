import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  instant, rm, dateMY, timeMY, when, windowEnd, dayRange, methodWords,
  postcodeZone, stateZone, normalPhone, emailOk, checkForm, formZone, uuid,
} from './format.js';

const NBSP = '\u00A0';

test('instant accepts only Malaysia instants from the server', () => {
  assert.equal(instant('2027-01-01T09:00:00+08:00'), Date.parse('2027-01-01T01:00:00Z'));
  assert.equal(instant('2027-01-01T09:00+08:00'), Date.parse('2027-01-01T01:00:00Z'));
  assert.equal(instant('2027-01-01T01:00:00Z'), null);
  assert.equal(instant(null), null);
  assert.equal(instant(1735693200000), null);
});

test('rm writes sen as ringgit, with cents in checkout', () => {
  assert.equal(rm(8900), 'RM89');
  assert.equal(rm(8900, { cents: true }), 'RM89.00');
  assert.equal(rm(9950), 'RM99.50');
  assert.equal(rm(123456789, { cents: true }), 'RM1,234,567.89');
  assert.equal(rm(0, { cents: true }), 'RM0.00');
  assert.equal(rm(-1), null);
  assert.equal(rm(89.5), null);
  assert.equal(rm('8900'), null);
});

test('dates and times are written in Malaysia time, as /community writes them', () => {
  const nine = instant('2027-01-01T09:00:00+08:00');
  assert.equal(dateMY(nine, 'en'), `Friday 1${NBSP}January${NBSP}2027`);
  assert.equal(dateMY(nine, 'ms'), `Jumaat 1${NBSP}Januari${NBSP}2027`);
  assert.equal(dateMY(nine, 'en', { weekday: false }), `1${NBSP}January${NBSP}2027`);
  assert.equal(timeMY(nine, 'en'), `9:00${NBSP}am`);
  assert.equal(timeMY(nine, 'ms'), `9:00${NBSP}pagi`);
  // Late at night in Malaysia is still the same Malaysian day, whatever the machine's zone.
  const late = instant('2027-01-03T23:59:00+08:00');
  assert.equal(dateMY(late, 'en'), `Sunday 3${NBSP}January${NBSP}2027`);
  assert.equal(timeMY(late, 'en'), `11:59${NBSP}pm`);
  assert.equal(timeMY(late, 'ms'), `11:59${NBSP}malam`);
  assert.deepEqual(when('2027-01-01T07:00:00+08:00', 'en'), { time: `7:00${NBSP}am`, date: `Friday 1${NBSP}January${NBSP}2027` });
  assert.equal(when('soon', 'en'), null);
});

test('a price window ending at midnight is shown as its last minute, and the next price from that day', () => {
  assert.deepEqual(windowEnd('2027-01-04T00:00:00+08:00', 'en'), {
    time: `11:59${NBSP}pm`, date: `3${NBSP}January${NBSP}2027`, nextDate: `4${NBSP}January${NBSP}2027`,
  });
  assert.equal(windowEnd(null, 'en'), null);
});

test('delivery days and payment methods in words', () => {
  assert.equal(dayRange([2, 4], '{min} to {max}'), '2 to 4');
  assert.equal(dayRange([2, 4], '{min} hingga {max}'), '2 hingga 4');
  assert.equal(dayRange([3, 3], '{min} to {max}'), '3');
  assert.equal(dayRange(null), null);
  assert.equal(dayRange([2]), null);
  const words = { FPX: 'FPX online banking', bank_transfer: 'bank transfer', duitnow: 'DuitNow transfer', join: '{a} or {b}' };
  assert.equal(methodWords(['FPX'], words), 'FPX online banking');
  assert.equal(methodWords(['bank_transfer', 'duitnow'], words), 'bank transfer or DuitNow transfer');
  assert.equal(methodWords(['bank_transfer', 'duitnow', 'FPX'], words), 'bank transfer, DuitNow transfer or FPX online banking');
  assert.equal(methodWords(['cash'], words), null);
  assert.equal(methodWords(null, words), null);
});

test('postcodes and states give the delivery zone, as the server does', () => {
  assert.equal(postcodeZone('50450'), 'west');
  assert.equal(postcodeZone('88000'), 'east');
  assert.equal(postcodeZone('87000'), 'east');
  assert.equal(postcodeZone('93050'), 'east');
  assert.equal(postcodeZone('00100'), null);
  assert.equal(postcodeZone('92000'), null);
  assert.equal(postcodeZone('99000'), null);
  assert.equal(postcodeZone('5045'), null);
  assert.equal(postcodeZone('5045a'), null);
  assert.equal(stateZone('MY-10'), 'west');
  assert.equal(stateZone('MY-12'), 'east');
  assert.equal(stateZone('MY-15'), 'east');
  assert.equal(stateZone('MY-99'), null);
});

test('phone numbers and emails are checked like the server checks them', () => {
  assert.equal(normalPhone('012 345 6789'), '+60123456789');
  assert.equal(normalPhone('+60 12-345 6789'), '+60123456789');
  assert.equal(normalPhone('6011-2345 6789'), '+601123456789');
  assert.equal(normalPhone('(012) 345.6789'), '+60123456789');
  assert.equal(normalPhone('03 1234 5678'), null);
  assert.equal(normalPhone('12345'), null);
  assert.equal(emailOk('aisyah@example.com'), true);
  assert.equal(emailOk(' aisyah@example.com '), true);
  assert.equal(emailOk('aisyah@example'), false);
  assert.equal(emailOk('a b@example.com'), false);
  assert.equal(emailOk('a@@example.com'), false);
  assert.equal(emailOk('a@example..com'), false);
});

const good = {
  name: 'Aisyah binti Ahmad', email: 'aisyah@example.com', phone: '012 345 6789',
  line1: '12 Jalan Bukit', line2: '', postcode: '50450', city: 'Kuala Lumpur', state: 'MY-14', confirm: true,
};

test('the checkout form passes when every field is right', () => {
  assert.deepEqual(checkForm(good), {});
  assert.equal(formZone(good), 'west');
  assert.deepEqual(checkForm({ ...good, name: "Nur 'Ain O’Neil-Lim" }), {});
});

test('each field gives its own error code, in the order of the form', () => {
  const r = checkForm({ name: 'A', email: 'x', phone: '1', line1: 'ab', line2: 'x'.repeat(121), postcode: '1', city: 'K', state: '', confirm: false });
  assert.deepEqual(Object.keys(r), ['name', 'email', 'phone', 'line1', 'line2', 'postcode', 'city', 'state', 'confirm']);
  assert.equal(checkForm({ ...good, name: '1234' }).name, 'name');
  assert.equal(checkForm({ ...good, name: 'Ali <b>' }).name, 'name');
});

test('a postcode and a state in different zones are named on the state', () => {
  assert.equal(checkForm({ ...good, postcode: '88000' }).state, 'zoneEast');
  assert.equal(checkForm({ ...good, state: 'MY-12' }).state, 'zoneWest');
  assert.equal(formZone({ ...good, state: 'MY-12' }), null);
  assert.equal(formZone({ ...good, postcode: '88000', state: 'MY-12' }), 'east');
});

test('uuid gives version 4 UUIDs the server accepts', () => {
  const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  for (let i = 0; i < 20; i += 1) assert.match(uuid(), re);
});
