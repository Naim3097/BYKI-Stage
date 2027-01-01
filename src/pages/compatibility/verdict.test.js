import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readAnswers, answersQuery, settle, makesFrom, modelsFor, missing, verdictFor, YEARS, EMPTY,
} from './verdict.js';
import * as launch from '../../data/tested-cars.js';
import { facts } from '../../content/facts.js';

const data = {
  expectedFrom: 2010,
  makes: [{ id: 'honda', name: 'Honda again' }, { id: 'chery', name: 'Chery' }, { id: 'perodua', name: 'Perodua again' }, { id: 'other', name: 'Nope' }],
  models: {
    perodua: [{ id: 'myvi', name: 'Myvi' }, { id: 'kancil', name: 'Kancil', notTested: true }],
  },
  tested: [{ make: 'perodua', model: 'myvi', from: 2018, to: 2024, date: '2027-01-15' }],
};
const car = (a) => ({ ...EMPTY, ...a });

test('the launch data says nothing is tested, names no models and keeps the threshold out of sight', () => {
  assert.deepEqual(launch.tested, []);
  assert.deepEqual(launch.makes, []);
  assert.deepEqual(launch.models, {});
  assert.ok(Number.isInteger(launch.expectedFrom));
});

test('the checker\'s threshold year matches the provisional fact cars.expectedFrom (request compatibility-001)', () => {
  // Two copies, so the checker's chunk does not load facts.js: the owner changes both together.
  assert.equal(String(launch.expectedFrom), facts['cars.expectedFrom'].en);
  assert.equal(facts['cars.expectedFrom'].en, facts['cars.expectedFrom'].ms);
});

test('the years run from 2027 down to 1995', () => {
  assert.equal(YEARS[0], '2027');
  assert.equal(YEARS.at(-1), '1995');
  assert.equal(YEARS.length, 33);
});

test('answers come only from the form\'s own values', () => {
  assert.deepEqual(readAnswers('?make=Perodua&year=2016&fuel=petrol&origin=new'), { make: 'perodua', model: '', year: '2016', fuel: 'petrol', origin: 'new' });
  assert.deepEqual(readAnswers('?make=%3Cscript%3E&year=1990&fuel=lpg&origin=x&model=a%20b'), EMPTY);
  assert.equal(readAnswers('?year=unknown').year, 'unknown');
  assert.equal(answersQuery({ make: 'proton', model: '', year: '2012', fuel: 'petrol', origin: '' }), 'make=proton&year=2012&fuel=petrol');
});

test('Perodua and Proton come first, then the other listed makes, then the data\'s makes; unknown makes become Other make', () => {
  const listed = ['perodua', 'proton', 'bmw', 'honda', 'hyundai', 'kia', 'lexus', 'mazda', 'mercedes-benz', 'mitsubishi', 'nissan', 'subaru', 'suzuki', 'toyota', 'volkswagen'];
  assert.deepEqual(makesFrom(null).map((m) => m.id), listed);
  assert.deepEqual(makesFrom(data).map((m) => m.id), [...listed, 'chery']);
  assert.equal(makesFrom(data).find((m) => m.id === 'honda').name, 'Honda');
  assert.equal(settle(car({ make: 'toyota' }), null).make, 'toyota'); // a listed make, known before the data loads
  assert.equal(settle(car({ make: 'tata' }), null).make, 'other');
  assert.equal(settle(car({ make: 'honda' }), data).make, 'honda');
  assert.equal(settle(car({ make: 'perodua', model: 'myvi' }), null).model, '');
  assert.equal(settle(car({ make: 'perodua', model: 'myvi' }), data).model, 'myvi');
  assert.deepEqual(modelsFor('other', data), []);
});

test('the form asks for the fuel, and for the year of a petrol car', () => {
  assert.deepEqual(missing(car({})), { fuel: true, year: false });
  assert.deepEqual(missing(car({ fuel: 'petrol' })), { fuel: false, year: true });
  assert.deepEqual(missing(car({ fuel: 'hybrid' })), { fuel: false, year: false });
});

test('diesel, plug-in hybrids and electric cars are not supported, whatever else is said', () => {
  for (const fuel of ['diesel', 'phev', 'ev']) {
    assert.deepEqual(verdictFor(car({ fuel, year: '2020', make: 'perodua', model: 'myvi' }), data), { kind: 'no', reason: fuel, track: 'not_supported' });
  }
});

test('petrol hybrids, unknown years, marked models and older cars are not tested yet', () => {
  assert.equal(verdictFor(car({ fuel: 'hybrid' }), data).reason, 'hybrid');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: 'unknown' }), data).reason, 'unknown');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2009' }), data).reason, 'older');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2009', origin: 'recond' }), data).reason, 'recond');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2020', make: 'perodua', model: 'kancil' }), data).reason, 'model');
  for (const r of ['hybrid', 'unknown', 'older', 'recond']) assert.equal(verdictFor(car({ fuel: r === 'hybrid' ? 'hybrid' : 'petrol', year: r === 'unknown' ? 'unknown' : '2009', origin: r === 'recond' ? 'recond' : '' }), data).kind, 'untested');
});

test('a petrol car from the threshold year on is expected to work, recond or not', () => {
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2010' }), data).kind, 'expected');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2016', origin: 'recond' }), data).kind, 'expected');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2016' }), launch).kind, 'expected');
});

test('only a tested-cars entry gives Tested, and only for petrol', () => {
  const v = verdictFor(car({ fuel: 'petrol', year: '2020', make: 'perodua', model: 'myvi' }), data);
  assert.equal(v.kind, 'tested');
  assert.equal(v.entry.date, '2027-01-15');
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2025', make: 'perodua', model: 'myvi' }), data).kind, 'expected');
  assert.equal(verdictFor(car({ fuel: 'hybrid', year: '2020', make: 'perodua', model: 'myvi' }), data).kind, 'untested');
  for (const year of YEARS) {
    assert.notEqual(verdictFor(car({ fuel: 'petrol', year, make: 'perodua' }), launch).kind, 'tested');
  }
});

test('nothing is decided without a fuel, a petrol car\'s year, or a threshold', () => {
  assert.equal(verdictFor(car({}), data), null);
  assert.equal(verdictFor(car({ fuel: 'petrol' }), data), null);
  assert.equal(verdictFor(car({ fuel: 'petrol', year: '2016' }), { ...data, expectedFrom: undefined }), null);
});
