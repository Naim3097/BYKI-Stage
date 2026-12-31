// Early access for the BYKI Community (ruling C30): the config check, EARLY_ACCESS_CODE, the
// storefront states around 7 am and 9 am on 1 January 2027 (Malaysia time), GET /api/store,
// POST /api/early-access, POST /api/orders in the window, the live check, admin health, and the
// code never leaving the server. server/test/run-tz.mjs reruns this file in three time zones.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import util from 'node:util';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readEnv, SECRET_NAMES } from '../config/env.js';
import { normalizeCommerceConfig } from '../commerce/config.js';
import { commerce as shipped } from '../config/commerce.js';
import { normalizeAccessCode } from '../lib/text.js';
import { reveal } from '../lib/secret.js';
import { createLogger } from '../lib/log.js';
import { earlyAccessCodeMatches } from '../commerce/early-access.js';
import { hashedIp } from '../commerce/orders.js';
import { LIMITS, windowStart } from '../commerce/ratelimit.js';
import { makeApp, orderBody, testEnv, testEnvSource, testConfig, my, TEST_FEES } from './helpers/setup.js';

// A new code on every run (12 letters and digits), so no test depends on a fixed value.
const CODE = `EA${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
const WITH_CODE = { EARLY_ACCESS_CODE: CODE };
// How a member might type it: lower case, with spaces and a hyphen.
const TYPED = ` ${CODE.slice(0, 4).toLowerCase()} ${CODE.slice(4, 8).toLowerCase()}-${CODE.slice(8).toLowerCase()} `;

const T = {
  before: '2027-01-01T06:59:59.999',
  early: '2027-01-01T07:00:00.000',
  lastEarly: '2027-01-01T08:59:59.999',
  open: '2027-01-01T09:00:00.000',
};
const AT_7 = '2027-01-01T07:00:00+08:00';
const AT_9 = '2027-01-01T09:00:00+08:00';
const STORE_CACHE = 'public, max-age=0, s-maxage=15, stale-while-revalidate=15';
const FEE = TEST_FEES.west;

const unlock = (t, body, options = {}) => t.call('POST', '/api/early-access', { body, ...options });

let customerNo = 0;
/** An order body from a new customer, so the launch cap and the email limit stay out of the way. */
function buyer(overrides = {}) {
  customerNo += 1;
  const n = String(customerNo).padStart(2, '0');
  return orderBody({ customer: { email: `member${n}@example.test`, phone: `0197654${n}00` }, ...overrides });
}

// ---- Config and environment ---------------------------------------------------------

test('config: early access from 7 am, strictly before opensAt, at an instant with a price', () => {
  const config = normalizeCommerceConfig(shipped);
  assert.equal(config.sale.earlyAccessAt, my('2027-01-01T07:00:00'));
  assert.equal(config.sale.opensAt, my('2027-01-01T09:00:00'));
  // The version is each order's price record and rises on every change to the file (go-live 3.8): '2027-01-01.3'
  // with the one price of 31 December, higher once the owner's fees are in. So this pins the format, not a value.
  assert.match(shipped.version, /^2027-01-01\.\d+$/);
  assert.ok(Number(shipped.version.split('.').at(-1)) >= 3, `the version was raised with the one price: ${shipped.version}`);
  const withSale = (earlyAccessAt) => ({ ...shipped, sale: { ...shipped.sale, earlyAccessAt } });
  assert.equal(normalizeCommerceConfig(withSale(null)).sale.earlyAccessAt, null, 'null turns early access off');
  const refused = [
    ['2027-01-01T09:00:00+08:00', /sale\.earlyAccessAt: not before opensAt/],
    ['2027-01-01T10:00:00+08:00', /sale\.earlyAccessAt: not before opensAt/],
    ['2027-01-01T06:59:59+08:00', /sale\.earlyAccessAt: products\.byki-obd has no price/],
    ['2027-01-01T07:00:00Z', /\+08:00 offset/],
  ];
  for (const [at, why] of refused) assert.throws(() => normalizeCommerceConfig(withSale(at)), why, at);

  // A hidden product (like the live check) needs no price then; a visible one does.
  const later = { name: { en: 'Later', ms: 'Kemudian' }, prices: [{ rule: 'later', sen: 100, from: '2027-02-01T00:00:00+08:00', until: null }] };
  const hidden = { ...shipped, products: { ...shipped.products, later: { ...later, hidden: true } } };
  assert.doesNotThrow(() => normalizeCommerceConfig(hidden));
  const visible = { ...shipped, products: { ...shipped.products, later } };
  assert.throws(() => normalizeCommerceConfig(visible), /products\.later has no price at 2027-01-01T07:00:00\+08:00/);
});

test('normalizeAccessCode: upper case, without spaces, hyphens or their look-alikes', () => {
  assert.equal(normalizeAccessCode(' byki-2027 code '), 'BYKI2027CODE');
  assert.equal(normalizeAccessCode('byki\u00a02027\u2011code'), 'BYKI2027CODE', 'no-break space, non-breaking hyphen');
  assert.equal(normalizeAccessCode('BY\u200bKI\u00ad2027\u2013CO\u2212DE\t'), 'BYKI2027CODE', 'zero-width space, soft hyphen, dashes, tab');
  assert.equal(normalizeAccessCode('\uff22\uff39\uff2b\uff29\uff12\uff10\uff12\uff17'), 'BYKI2027', 'full-width letters and digits');
  assert.equal(normalizeAccessCode('BYKI.2027'), 'BYKI.2027', 'other punctuation stays, so it cannot match');
  for (const value of [undefined, null, 12345678, {}, ['BYKI2027']]) assert.equal(normalizeAccessCode(value), '');
});

test('EARLY_ACCESS_CODE: normalised, then 6 to 32 letters or digits; anything else is a problem without the value', () => {
  const valid = [
    [' testcode-42 ', 'TESTCODE42'],
    ['Test Code 42', 'TESTCODE42'],
    ['abc-123', 'ABC123'],
    ['A'.repeat(32), 'A'.repeat(32)],
    ['byki\u00a0early\u2011code', 'BYKIEARLYCODE'],
  ];
  for (const [raw, normal] of valid) {
    const env = readEnv({ EARLY_ACCESS_CODE: raw });
    assert.equal(reveal(env.earlyAccessCode), normal, raw);
    assert.equal(env.problems.length, 0, raw);
  }
  for (const raw of ['abc12', 'ab-c1-2', 'A'.repeat(33), 'BYKI.2027', 'kod_awal_2027', 'BYKI2027!', '\u00c4BCDEF1']) {
    const env = readEnv({ EARLY_ACCESS_CODE: raw });
    assert.equal(env.earlyAccessCode, null, raw);
    assert.deepEqual(env.problems, [{ name: 'EARLY_ACCESS_CODE', issue: 'invalid' }], raw);
    assert.ok(!JSON.stringify(env.problems).includes(raw));
  }
  for (const raw of [undefined, '', '   ']) {
    const env = readEnv({ EARLY_ACCESS_CODE: raw });
    assert.equal(env.earlyAccessCode, null);
    assert.equal(env.problems.length, 0, 'missing is not a problem: early access is simply off');
  }
});

test('the code is a secret: listed, printed as [redacted], scrubbed from log lines as set and normalised', () => {
  assert.ok(SECRET_NAMES.includes('EARLY_ACCESS_CODE'));
  const raw = 'byki-early-2027';
  const env = readEnv(testEnvSource({ EARLY_ACCESS_CODE: raw }));
  assert.equal(reveal(env.earlyAccessCode), 'BYKIEARLY2027');
  for (const text of [JSON.stringify(env), util.inspect(env, { depth: 10 }), String(env.earlyAccessCode), `${env.earlyAccessCode}`]) {
    assert.ok(!text.includes('BYKIEARLY2027'));
    assert.ok(!text.includes(raw));
  }
  const lines = [];
  const log = createLogger({ secrets: env.secretValues, sink: { log: (l) => lines.push(l), error: (l) => lines.push(l) } });
  log.info({ msg: 'x', a: raw, b: 'BYKIEARLY2027' });
  assert.ok(!lines[0].includes(raw) && !lines[0].includes('BYKIEARLY2027'), lines[0]);
});

test('log lines scrub the code at every valid length, 6 and 7 characters included, as set and normalised', () => {
  for (const [raw, normal] of [['ab-c123', 'ABC123'], ['XY7Q2ZK', 'XY7Q2ZK'], ['Kod 2027', 'KOD2027']]) {
    const env = readEnv(testEnvSource({ EARLY_ACCESS_CODE: raw }));
    assert.equal(reveal(env.earlyAccessCode), normal);
    const lines = [];
    const log = createLogger({ secrets: env.secretValues, sink: { log: (l) => lines.push(l), error: (l) => lines.push(l) } });
    log.info({ msg: 'x', a: raw, b: normal });
    assert.ok(!lines[0].includes(raw) && !lines[0].includes(normal), lines[0]);
    assert.doesNotThrow(() => JSON.parse(lines[0]));
  }
  // An invalid code is not a code: nothing short is added to the scrub list for it.
  assert.ok(!readEnv(testEnvSource({ EARLY_ACCESS_CODE: 'no!' })).secretValues.includes('no!'));
});

test('codes are compared as SHA-256 digests through crypto.timingSafeEqual, whatever their lengths', () => {
  const env = testEnv(WITH_CODE);
  const spy = mock.method(crypto, 'timingSafeEqual');
  try {
    const tries = [CODE, TYPED, 'WRONGCODE1', CODE.slice(0, -1), `${CODE}X`, 'A'.repeat(500)];
    const results = tries.map((c) => earlyAccessCodeMatches(env, c));
    assert.deepEqual(results, [true, true, false, false, false, false]);
    assert.equal(spy.mock.callCount(), tries.length, 'one comparison per try, with no early exit on length');
    for (const call of spy.mock.calls) {
      assert.equal(call.arguments[0].length, 32);
      assert.equal(call.arguments[1].length, 32);
    }
  } finally {
    spy.mock.restore();
  }
  assert.equal(earlyAccessCodeMatches(testEnv(), CODE), false, 'no code configured: nothing matches');
  assert.equal(earlyAccessCodeMatches(env, 12345678), false);
});

// ---- The storefront states ----------------------------------------------------------

const MATRIX = [
  [T.before, { set: 'before_open', missing: 'before_open', invalid: 'before_open' }],
  [T.early, { set: 'early_access', missing: 'before_open', invalid: 'before_open' }],
  [T.lastEarly, { set: 'early_access', missing: 'before_open', invalid: 'before_open' }],
  [T.open, { set: 'open', missing: 'open', invalid: 'open' }],
];
const CODE_CASES = { set: WITH_CODE, missing: {}, invalid: { EARLY_ACCESS_CODE: 'no!' } };

test('states at 06:59:59.999, 07:00, 08:59:59.999 and 09:00, with the code set, missing and invalid', async (tt) => {
  for (const [name, env] of Object.entries(CODE_CASES)) {
    const t = await makeApp({ env });
    tt.after(t.cleanup);
    for (const [at, states] of MATRIX) {
      t.clock.set(at);
      const r = await t.call('GET', '/api/store');
      assert.equal(r.status, 200);
      assert.equal(r.json.state, states[name], `code ${name} at ${at}`);
      if (r.json.state === 'before_open') {
        assert.equal(r.json.earlyAccessAt, name === 'set' ? AT_7 : null, `code ${name} at ${at}`);
        assert.equal(r.json.stateUntil, name === 'set' ? AT_7 : AT_9, `code ${name} at ${at}`);
      }
    }
  }
});

test('precedence: closed, paused, sold_out and all_reserved all come before early_access', async (tt) => {
  const closed = await makeApp({ env: { ...WITH_CODE, COMMERCE_MODE: undefined }, now: T.early });
  tt.after(closed.cleanup);
  assert.equal((await closed.call('GET', '/api/store')).text, '{"state":"closed"}');

  const paused = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(paused.cleanup);
  await paused.admin('POST', '/api/admin/store', { body: { paused: true, pausedReason: 'stock count' } });
  assert.equal((await paused.call('GET', '/api/store')).text, '{"state":"paused"}');

  const t = await makeApp({ env: WITH_CODE, now: T.early, sellLimit: 1 });
  tt.after(t.cleanup);
  const order = await t.call('POST', '/api/orders', { body: buyer({ accessCode: CODE }), key: true });
  assert.equal(order.status, 201, order.text);
  assert.equal((await t.call('GET', '/api/store')).text, '{"state":"all_reserved"}');
  assert.deepEqual((await unlock(t, { code: CODE })).json, { error: 'closed', state: 'all_reserved' });
  await t.admin('POST', `/api/admin/orders/${order.json.orderNo}/mark-paid`, { body: { amountSen: 8900 + FEE, bankRef: 'R', receivedOn: '2027-01-01' } });
  assert.equal((await t.call('GET', '/api/store')).text, '{"state":"sold_out"}');
});

test('a hand-made config without a price in the window reads before_open, never a priceless early_access', async (tt) => {
  const base = testConfig();
  const config = { ...base, sale: { ...base.sale, earlyAccessAt: my('2027-01-01T06:00:00') } };
  const t = await makeApp({ env: WITH_CODE, normalisedConfig: config, now: '2027-01-01T06:30:00' });
  tt.after(t.cleanup);
  const r = await t.call('GET', '/api/store');
  assert.equal(r.json.state, 'before_open');
  assert.equal(r.json.stateUntil, AT_9);
});

// ---- GET /api/store bodies ----------------------------------------------------------

test('GET /api/store: before_open names earlyAccessAt; early_access is the open body plus opensAt, never the code', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.before });
  tt.after(t.cleanup);
  const before = await t.call('GET', '/api/store');
  assert.equal(before.json.state, 'before_open');
  assert.equal(before.json.earlyAccessAt, AT_7);
  assert.equal(before.json.stateUntil, AT_7, 'the next change is 7 am');
  assert.equal(before.json.opensAt, AT_9);
  assert.equal(before.headers.get('cache-control'), STORE_CACHE);

  t.clock.set(T.early);
  const early = await t.call('GET', '/api/store');
  assert.equal(early.json.state, 'early_access');
  assert.equal(early.json.stateUntil, AT_9);
  assert.equal(early.json.opensAt, AT_9);
  assert.equal(early.json.environment, 'test');
  assert.deepEqual(early.json.product, {
    sku: 'byki-obd', name: 'BYKI OBD adapter', priceSen: 8900, priceRule: 'regular', priceUntil: null,
    nextPriceSen: null, maxQty: 3, launchCustomerCap: null,
  });
  assert.deepEqual(early.json.shipping, { west: { feeSen: TEST_FEES.west, days: [1, 3] }, east: { feeSen: TEST_FEES.east, days: [3, 7] } });
  assert.deepEqual(early.json.payment, { provider: 'manual', methods: ['bank_transfer', 'duitnow'] });
  assert.equal(early.json.pioneer, null);
  assert.equal(early.json.configVersion, t.config.version);
  assert.equal(early.json.earlyAccessAt, undefined);
  assert.equal(early.headers.get('cache-control'), STORE_CACHE);
  assert.equal((await t.call('GET', '/api/store?locale=ms')).json.product.name, 'Penyesuai BYKI OBD');

  t.clock.set(T.open);
  const open = await t.call('GET', '/api/store');
  assert.equal(open.json.state, 'open');
  assert.equal(open.json.stateUntil, null, 'one price with no end: nothing changes after 9 am');
  const { state: s1, stateUntil: u1, opensAt, ...earlyRest } = early.json;
  const { state: s2, stateUntil: u2, ...openRest } = open.json;
  assert.deepEqual(earlyRest, openRest, 'the same body as open, apart from state, stateUntil and opensAt');
  for (const r of [before, early, open]) {
    assert.ok(!r.text.includes(CODE) && !r.text.toLowerCase().includes(CODE.toLowerCase()));
    assert.ok(!Object.keys(r.json).some((k) => /code/i.test(k)));
  }

  const off = await makeApp({ now: T.before });
  tt.after(off.cleanup);
  const offBody = (await off.call('GET', '/api/store')).json;
  assert.equal(offBody.earlyAccessAt, null, 'off: null');
  assert.equal(offBody.stateUntil, AT_9);
});

// ---- POST /api/early-access ---------------------------------------------------------

test('POST /api/early-access: the right code, in any case and with spaces or hyphens, gets 200 until opensAt', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  for (const code of [CODE, CODE.toLowerCase(), TYPED, `${CODE.slice(0, 6)}\u2011${CODE.slice(6)}`]) {
    const r = await unlock(t, { code });
    assert.equal(r.status, 200, `${JSON.stringify(code)}: ${r.text}`);
    assert.deepEqual(r.json, { ok: true, until: AT_9 });
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  t.clock.set(T.lastEarly);
  assert.equal((await unlock(t, { code: CODE })).status, 200, 'still at 08:59:59.999');
});

test('POST /api/early-access: a wrong or missing code, or one that is not a string, gets 403', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  const bodies = [
    { code: 'WRONGCODE1' }, { code: CODE.slice(0, -1) }, { code: `${CODE}X` }, { code: '' }, {}, { code: null },
    { code: 12345678 }, { code: { value: CODE } }, { code: [CODE] }, { code: true },
  ];
  for (const body of bodies) {
    const r = await unlock(t, body);
    assert.equal(r.status, 403, JSON.stringify(body));
    assert.deepEqual(r.json, { error: 'early_access_code' });
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
});

test('POST /api/early-access: the request checks of POST /api/orders, and 400 for a body that is not { code }', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  const ip = '198.51.100.70';
  const checks = [
    [await unlock(t, { code: CODE }, { ip, origin: 'https://evil.example' }), 403, { error: 'origin' }],
    [await unlock(t, { code: CODE }, { ip, origin: null }), 403, { error: 'origin' }],
    [await unlock(t, { code: CODE }, { ip, headers: { 'sec-fetch-site': 'cross-site' } }), 403, { error: 'origin' }],
    [await unlock(t, undefined, { ip, raw: JSON.stringify({ code: CODE }), headers: { 'content-type': 'text/plain' } }), 415, { error: 'unsupported_type' }],
    [await unlock(t, undefined, { ip, raw: JSON.stringify({ code: 'A'.repeat(1100) }) }), 413, { error: 'too_large' }],
    [await unlock(t, undefined, { ip, raw: '{"code":' }), 400, { error: 'invalid', fields: { body: 'json' } }],
    [await unlock(t, [CODE], { ip }), 400, { error: 'invalid', fields: { body: 'required' } }],
    [await unlock(t, { code: CODE, remember: true }, { ip }), 400, { error: 'invalid', fields: { remember: 'unknown_key' } }],
  ];
  for (const [r, status, json] of checks) {
    assert.equal(r.status, status, r.text);
    assert.deepEqual(r.json, json);
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  const get = await t.call('GET', '/api/early-access');
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  assert.equal(get.headers.get('cache-control'), 'no-store');
  // None of those was a try: the same address still has every try.
  for (let i = 0; i < LIMITS.earlyAccessFailIp10m.max; i += 1) assert.equal((await unlock(t, { code: 'WRONGCODE1' }, { ip })).status, 403);
});

test('POST /api/early-access outside the window: 409 closed with the state, the right code included', async (tt) => {
  const cases = [
    [{ env: WITH_CODE, now: T.before }, 'before_open'],
    [{ env: WITH_CODE, now: T.open }, 'open'],
    [{ now: T.early }, 'before_open'], // no code configured: early access is off
    [{ env: { EARLY_ACCESS_CODE: 'no!' }, now: T.early }, 'before_open'],
    [{ env: { ...WITH_CODE, COMMERCE_MODE: undefined }, now: T.early }, 'closed'],
  ];
  for (const [options, state] of cases) {
    const t = await makeApp(options);
    tt.after(t.cleanup);
    for (const code of [CODE, 'WRONGCODE1']) {
      const r = await unlock(t, { code });
      assert.equal(r.status, 409, `${state}: ${r.text}`);
      assert.deepEqual(r.json, { error: 'closed', state });
      assert.equal(r.headers.get('cache-control'), 'no-store');
    }
  }
});

test('wrong tries: 30 per address in 10 minutes, then 429 before comparing; right tries are never counted', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  const ip = '203.0.113.50';
  const { max } = LIMITS.earlyAccessFailIp10m;
  assert.equal(max, 30, 'raised from 10 at integration for carrier NAT (contracts §13.3)');
  for (let i = 0; i < 25; i += 1) assert.equal((await unlock(t, { code: CODE }, { ip })).status, 200, 'right tries are not counted');
  for (let i = 0; i < max; i += 1) assert.equal((await unlock(t, { code: `WRONGCODE${i}` }, { ip })).status, 403, `wrong try ${i + 1}`);

  const spy = mock.method(crypto, 'timingSafeEqual');
  let limited;
  try {
    limited = await unlock(t, { code: CODE }, { ip });
    assert.equal(spy.mock.callCount(), 0, 'nothing is compared once the address is over the limit');
  } finally {
    spy.mock.restore();
  }
  assert.equal(limited.status, 429);
  assert.equal(limited.json.error, 'rate_limited');
  assert.equal(Number(limited.headers.get('retry-after')), 600);
  assert.equal(limited.json.retryAfterSeconds, 600);
  assert.equal(limited.headers.get('cache-control'), 'no-store');
  assert.equal((await unlock(t, { code: 'WRONGCODE9' }, { ip })).status, 429);
  assert.equal((await unlock(t, { code: CODE }, { ip: '203.0.113.51' })).status, 200, 'another address is not affected');

  t.clock.advance(10 * 60_000);
  assert.equal((await unlock(t, { code: CODE }, { ip })).status, 200, 'a new window');
});

// One clock reading per request (handover-early-access, correctness-2 should-fix 1): a request that
// straddles 7 am must not answer before_open with the times of early access, or the other way round.
test('a request that straddles 7 am answers one state, whole: the clock is read once per request', async (tt) => {
  let ticking = false;
  let reads = 0;
  const clock = {
    now: () => (ticking && reads++ > 0 ? my(T.early) : my(T.before)), // the first reading of a request is 06:59:59.999
    set() {},
    advance() {},
  };
  const t = await makeApp({ env: WITH_CODE, clock });
  tt.after(t.cleanup);
  ticking = true;
  const r = await t.call('GET', '/api/store');
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.state, 'before_open');
  assert.equal(r.json.stateUntil, '2027-01-01T07:00:00+08:00', 'the next change is early access, not the opening');
  assert.equal(r.json.earlyAccessAt, '2027-01-01T07:00:00+08:00');
  reads = 0;
  const u = await unlock(t, { code: CODE });
  assert.deepEqual(u.json, { error: 'closed', state: 'before_open' }, 'the code is not compared on a later reading');
});

// Requests sent at the same moment: each try takes its slot before the comparison, so they cannot
// all pass the check together; a right code, and a try refused with 429, give the slot back.
const failBucket = (t, ip) => `early-access:fail:${hashedIp(t.env, ip)}`;
const failWindow = (t) => windowStart(t.clock.now(), LIMITS.earlyAccessFailIp10m.windowMs);

test('wrong tries sent at once from one address: exactly max are compared, the rest get 429', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  const ip = '203.0.113.80';
  const { max } = LIMITS.earlyAccessFailIp10m;
  const spy = mock.method(crypto, 'timingSafeEqual');
  let answers;
  try {
    answers = await Promise.all(Array.from({ length: 50 }, (_, i) => unlock(t, { code: `WRONGCODE${i}` }, { ip })));
    assert.equal(spy.mock.callCount(), max, 'only the tries within the limit are compared');
  } finally {
    spy.mock.restore();
  }
  assert.equal(answers.filter((r) => r.status === 403).length, max);
  const limited = answers.filter((r) => r.status === 429);
  assert.equal(limited.length, 50 - max);
  for (const r of limited) {
    // 1 second while the refusal could still come from tries in flight; the window's end once max are kept.
    assert.equal(r.json.error, 'rate_limited');
    assert.ok([1, 600].includes(r.json.retryAfterSeconds), String(r.json.retryAfterSeconds));
    assert.equal(Number(r.headers.get('retry-after')), r.json.retryAfterSeconds);
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  assert.equal(await t.store.peek(failBucket(t, ip), failWindow(t)), max, 'the tries refused with 429 gave their slots back');
  assert.equal(await t.store.peek(`${failBucket(t, ip)}:kept`, failWindow(t)), max, 'the wrong tries compared are kept');
  const after = await unlock(t, { code: CODE }, { ip });
  assert.equal(after.status, 429, 'the right code waits too');
  assert.equal(after.json.retryAfterSeconds, 600, 'max wrong tries are kept: wait for the window to end');
  assert.equal((await unlock(t, { code: CODE }, { ip: '203.0.113.81' })).status, 200, 'another address is not affected');
});

test('right codes sent at once are never counted, even when some of them wait', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  const { max } = LIMITS.earlyAccessFailIp10m;
  const burst = (ip, n) => Promise.all(Array.from({ length: n }, () => unlock(t, { code: TYPED }, { ip })));

  // A fresh address: the first max tries always get in; while more are in flight, some can get 429,
  // and that 429 says to ask again in a second (no wrong try is kept), not at the window's end.
  const ip = '203.0.113.82';
  const n = 2 * max + 10;
  const answers = await burst(ip, n);
  const ok = answers.filter((r) => r.status === 200).length;
  assert.ok(ok >= max, `${ok} of ${n} got in`);
  const waited = answers.filter((r) => r.status === 429);
  assert.equal(ok + waited.length, n);
  for (const r of waited) {
    assert.equal(r.json.retryAfterSeconds, 1);
    assert.equal(r.headers.get('retry-after'), '1');
  }
  assert.equal(await t.store.peek(failBucket(t, ip), failWindow(t)), 0, 'no slot is kept');
  for (let i = 0; i < max; i += 1) assert.equal((await unlock(t, { code: `WRONGCODE${i}` }, { ip })).status, 403, `wrong try ${i + 1}`);
  assert.equal((await unlock(t, { code: CODE }, { ip })).status, 429);

  // An address one wrong try from the limit: a burst of right codes lets one in at least, and the
  // count is left as it was, so the next wrong try is still compared.
  const near = '203.0.113.83';
  for (let i = 0; i < max - 1; i += 1) assert.equal((await unlock(t, { code: `WRONGCODE${i}` }, { ip: near })).status, 403);
  const more = await burst(near, 5);
  assert.ok(more.some((r) => r.status === 200));
  assert.ok(more.every((r) => r.status === 200 || r.status === 429));
  assert.equal(await t.store.peek(failBucket(t, near), failWindow(t)), max - 1);
  assert.equal((await unlock(t, { code: 'WRONGCODE9' }, { ip: near })).status, 403, 'the last wrong try is compared');
  assert.equal((await unlock(t, { code: CODE }, { ip: near })).status, 429);
});

// ---- POST /api/orders ---------------------------------------------------------------

test('POST /api/orders in early_access: no code or a wrong one gets 403; the right one orders; replays answer the same order', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  for (const accessCode of [undefined, null, 'WRONGCODE1', `${CODE}X`, 12345678]) {
    const body = buyer();
    if (accessCode === undefined) delete body.accessCode;
    else body.accessCode = accessCode;
    const r = await t.call('POST', '/api/orders', { body, key: true });
    assert.equal(r.status, 403, `${JSON.stringify(accessCode)}: ${r.text}`);
    assert.deepEqual(r.json, { error: 'early_access_code', state: 'early_access' });
  }
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all')).json.rows.length, 0, 'a refused order creates nothing');

  const key = crypto.randomUUID();
  const body = buyer({ accessCode: TYPED });
  const created = await t.call('POST', '/api/orders', { body, key });
  assert.equal(created.status, 201, created.text);
  assert.equal(created.json.status, 'pending_payment');
  const replay = await t.call('POST', '/api/orders', { body, key });
  assert.equal(replay.status, 200);
  assert.equal(replay.json.orderNo, created.json.orderNo);
  t.clock.set(T.open);
  const later = await t.call('POST', '/api/orders', { body, key });
  assert.equal(later.status, 200, 'the replay still answers after 9 am');
  assert.equal(later.json.orderNo, created.json.orderNo);

  const detail = await t.admin('GET', `/api/admin/orders/${created.json.orderNo}`);
  assert.equal(detail.json.order.totalSen, 8900 + FEE, 'the launch price, as for everyone');
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all')).json.rows.length, 1);
});

test('POST /api/orders at 08:59:59.999 still needs the code; from 09:00 the field is not looked at', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.lastEarly });
  tt.after(t.cleanup);
  assert.equal((await t.call('POST', '/api/orders', { body: buyer(), key: true })).status, 403);
  assert.equal((await t.call('POST', '/api/orders', { body: buyer({ accessCode: CODE }), key: true })).status, 201);
  t.clock.set(T.open);
  for (const accessCode of [null, 'WRONGCODE1', CODE]) {
    const r = await t.call('POST', '/api/orders', { body: buyer({ accessCode }), key: true });
    assert.equal(r.status, 201, `${JSON.stringify(accessCode)}: ${r.text}`);
  }
  const noField = buyer();
  delete noField.accessCode;
  assert.equal((await t.call('POST', '/api/orders', { body: noField, key: true })).status, 201);
});

test('POST /api/orders before 7 am, or with early access off, is closed for everyone with or without the code', async (tt) => {
  const cases = [[{ env: WITH_CODE, now: T.before }], [{ now: T.early }], [{ env: { EARLY_ACCESS_CODE: 'no!' }, now: T.lastEarly }]];
  for (const [options] of cases) {
    const t = await makeApp(options);
    tt.after(t.cleanup);
    for (const accessCode of [CODE, null]) {
      const r = await t.call('POST', '/api/orders', { body: buyer({ accessCode }), key: true });
      assert.equal(r.status, 409, r.text);
      assert.deepEqual(r.json, { error: 'closed', state: 'before_open' });
    }
  }
});

test('code guesses through POST /api/orders meet its own per-address limit, taken before the comparison', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early, sellLimit: 100 });
  tt.after(t.cleanup);
  const ip = '203.0.113.60';
  for (let i = 0; i < LIMITS.ordersIp10m.max; i += 1) {
    assert.equal((await t.call('POST', '/api/orders', { body: buyer({ accessCode: `WRONGCODE${i}` }), key: true, ip })).status, 403);
  }
  const r = await t.call('POST', '/api/orders', { body: buyer({ accessCode: CODE }), key: true, ip });
  assert.equal(r.status, 429);
  assert.equal(r.json.error, 'rate_limited');
});

test('a code matches only at 6 to 64 characters as typed, the order field\'s format, so both routes agree', async (tt) => {
  const t = await makeApp({ env: WITH_CODE, now: T.early });
  tt.after(t.cleanup);
  const padded = (n) => `${CODE.slice(0, 6)}${'-'.repeat(n - CODE.length)}${CODE.slice(6)}`;
  assert.equal(padded(64).length, 64);
  assert.equal((await unlock(t, { code: padded(64) })).status, 200);
  const ordered = await t.call('POST', '/api/orders', { body: buyer({ accessCode: padded(64) }), key: true });
  assert.equal(ordered.status, 201, ordered.text);
  assert.deepEqual((await unlock(t, { code: padded(65) })).json, { error: 'early_access_code' });
  const tooLong = await t.call('POST', '/api/orders', { body: buyer({ accessCode: padded(65) }), key: true });
  assert.deepEqual(tooLong.json, { error: 'early_access_code', state: 'early_access' });

  // NFKC can also lengthen a code: two Roman numerals twelve become XIIXII, but two characters are
  // too short for the order field, so they do not match here either.
  const roman = await makeApp({ env: { EARLY_ACCESS_CODE: 'XIIXII' }, now: T.early });
  tt.after(roman.cleanup);
  assert.equal((await unlock(roman, { code: '\u216b\u216b' })).status, 403);
  assert.equal((await unlock(roman, { code: 'xii-xii' })).status, 200);
});

test('the live check (C21) is unchanged in the early access window, and the two codes stay apart', async (tt) => {
  const LIVE = 'live-check-code-123';
  const t = await makeApp({ env: { ...WITH_CODE, LIVE_CHECK_CODE: LIVE }, now: T.early });
  tt.after(t.cleanup);
  const check = (accessCode, extra = {}) => t.call('POST', '/api/orders', {
    body: buyer({ sku: 'live-check', expectedTotalSen: 100, accessCode, ...extra }), key: true,
  });
  const viaEarlyCode = await check(CODE);
  assert.equal(viaEarlyCode.status, 400, 'the early access code does not unlock the live check');
  assert.equal(viaEarlyCode.json.fields.sku, 'sku_unknown');
  const adapterWithLiveCode = await t.call('POST', '/api/orders', { body: buyer({ accessCode: LIVE }), key: true });
  assert.deepEqual(adapterWithLiveCode.json, { error: 'early_access_code', state: 'early_access' }, 'the live check code is not an early access code');
  const ok = await check(LIVE);
  assert.equal(ok.status, 201, ok.text);
  assert.equal((await check(LIVE)).status, 400, 'still once per code');

  const before = await makeApp({ env: { ...WITH_CODE, LIVE_CHECK_CODE: LIVE }, now: T.before });
  tt.after(before.cleanup);
  const early = await before.call('POST', '/api/orders', { body: buyer({ sku: 'live-check', expectedTotalSen: 100, accessCode: LIVE }), key: true });
  assert.equal(early.status, 201, 'before 7 am too, as before this change');
});

test('LIVE_CHECK_CODE equal to the early access code (ignoring case, spaces and hyphens) turns the live check off, not early access', async (tt) => {
  const env = readEnv({ EARLY_ACCESS_CODE: 'Byki Launch 2027', LIVE_CHECK_CODE: 'byki-launch-2027' });
  assert.equal(env.liveCheckCode, null);
  assert.equal(reveal(env.earlyAccessCode), 'BYKILAUNCH2027');
  assert.deepEqual(env.problems, [{ name: 'LIVE_CHECK_CODE', issue: 'same_as_early_access' }]);
  const apart = readEnv({ EARLY_ACCESS_CODE: 'Byki Launch 2027', LIVE_CHECK_CODE: 'byki-launch-2027-x' });
  assert.equal(reveal(apart.liveCheckCode), 'byki-launch-2027-x');
  assert.equal(apart.problems.length, 0);
  assert.equal(reveal(readEnv({ LIVE_CHECK_CODE: 'byki-launch-2027' }).liveCheckCode), 'byki-launch-2027', 'no early access code: no clash');

  const LIVE = CODE.toLowerCase(); // 12 printable characters, so a valid live check code, and the early access code once normalised
  const t = await makeApp({ env: { ...WITH_CODE, LIVE_CHECK_CODE: LIVE }, now: T.early });
  tt.after(t.cleanup);
  const check = await t.call('POST', '/api/orders', { body: buyer({ sku: 'live-check', expectedTotalSen: 100, accessCode: LIVE }), key: true });
  assert.equal(check.status, 400, check.text);
  assert.equal(check.json.fields.sku, 'sku_unknown', 'the shared code does not buy the live-check product');
  assert.equal((await t.call('POST', '/api/orders', { body: buyer({ accessCode: LIVE }), key: true })).status, 201, 'early access still works');
  const h = await t.admin('GET', '/api/admin/health');
  assert.ok(h.json.envProblems.some((p) => p.name === 'LIVE_CHECK_CODE' && p.issue === 'same_as_early_access'));
  assert.deepEqual(h.json.earlyAccess, { on: true, from: AT_7, until: AT_9, code: 'set' });
  assert.ok(!h.text.toLowerCase().includes(LIVE));
});

// ---- Admin health -------------------------------------------------------------------

test('admin health: the early access block, never the code; an invalid code is named but does not close the store', async (tt) => {
  const cases = [
    [WITH_CODE, { on: true, from: AT_7, until: AT_9, code: 'set' }, 'early_access'],
    [{}, { on: false, from: AT_7, until: AT_9, code: 'missing' }, 'before_open'],
    [{ EARLY_ACCESS_CODE: 'no!' }, { on: false, from: AT_7, until: AT_9, code: 'invalid' }, 'before_open'],
  ];
  for (const [env, block, state] of cases) {
    const t = await makeApp({ env, now: T.early });
    tt.after(t.cleanup);
    const h = await t.admin('GET', '/api/admin/health');
    assert.equal(h.status, 200, h.text);
    assert.deepEqual(h.json.earlyAccess, block);
    assert.equal(h.json.state, state);
    assert.equal(h.json.envProblems.some((p) => p.name === 'EARLY_ACCESS_CODE' && p.issue === 'invalid'), block.code === 'invalid');
    assert.ok(h.json.rules.every((r) => r.ok), 'every rule passes: the code never closes the store');
    assert.ok(!h.text.includes(CODE) && !h.text.includes('no!'));
    assert.equal((await t.admin('GET', '/api/admin/store')).json.state, state);
  }
  const off = await makeApp({ env: WITH_CODE, config: { sale: { earlyAccessAt: null } }, now: T.early });
  tt.after(off.cleanup);
  assert.deepEqual((await off.admin('GET', '/api/admin/health')).json.earlyAccess, { on: false, from: null, until: null, code: 'set' });
  assert.equal((await off.call('GET', '/api/store')).json.state, 'before_open', 'no earlyAccessAt: before_open until 9 am');
});

// ---- The code stays on the server -----------------------------------------------------

test('no response body or header, log line, email or stored record holds the code', async (tt) => {
  const lines = [];
  // No scrubbing here, so a leak would show.
  const log = createLogger({ sink: { log: (l) => lines.push(l), error: (l) => lines.push(l) } });
  const t = await makeApp({ env: WITH_CODE, now: T.before, log });
  tt.after(t.cleanup);
  const answers = [];
  const keep = async (p) => {
    const r = await p;
    answers.push(r);
    return r;
  };
  await keep(t.call('GET', '/api/store'));
  await keep(unlock(t, { code: CODE }));
  t.clock.set(T.early);
  await keep(t.call('GET', '/api/store'));
  await keep(t.call('GET', '/api/store?locale=ms'));
  await keep(unlock(t, { code: TYPED }));
  await keep(unlock(t, { code: CODE.toLowerCase() }));
  await keep(unlock(t, { code: 'WRONGCODE1' }));
  await keep(t.call('POST', '/api/orders', { body: buyer(), key: true }));
  await keep(t.call('POST', '/api/orders', { body: buyer({ accessCode: 'WRONGCODE1' }), key: true }));
  const key = crypto.randomUUID();
  const body = buyer({ accessCode: TYPED });
  const created = await keep(t.call('POST', '/api/orders', { body, key }));
  assert.equal(created.status, 201, created.text);
  await keep(t.call('POST', '/api/orders', { body, key }));
  await keep(t.call('GET', `/api/orders/${created.json.publicId}`, { token: created.json.token }));
  await keep(t.admin('GET', '/api/admin/health'));
  await keep(t.admin('GET', '/api/admin/store'));
  await keep(t.admin('GET', '/api/admin/orders?view=all'));
  await keep(t.admin('GET', `/api/admin/orders/${created.json.orderNo}`));
  await keep(t.admin('GET', '/api/admin/export.csv'));
  await keep(t.admin('POST', `/api/admin/orders/${created.json.orderNo}/mark-paid`, { body: { amountSen: 8900 + FEE, bankRef: 'R', receivedOn: '2027-01-01' } }));
  t.clock.set(T.open);
  await keep(t.call('GET', '/api/store'));
  await keep(unlock(t, { code: CODE }));

  // The code as configured, and as typed; compared without case. (12 characters: no random token
  // in a response can contain it by chance.)
  const forms = [CODE, TYPED.trim()];
  const leaks = (text) => forms.some((f) => text.toLowerCase().includes(f.toLowerCase()));
  for (const r of answers) {
    assert.ok(!leaks(r.text), `response ${r.status}: ${r.text.slice(0, 200)}`);
    for (const [name, value] of r.headers) assert.ok(!leaks(value), `header ${name}`);
  }
  assert.ok(lines.length > 0);
  for (const line of lines) assert.ok(!leaks(line), line);
  assert.ok(lines.some((l) => JSON.parse(l).msg === 'early_access' && JSON.parse(l).outcome === 'accepted'));
  assert.ok(lines.some((l) => JSON.parse(l).msg === 'early_access' && JSON.parse(l).outcome === 'refused'));
  assert.ok(t.email.sent.length > 0);
  for (const m of t.email.sent) assert.ok(!leaks(JSON.stringify(m)), `email ${m.idempotencyKey}`);
  assert.ok(!leaks(readFileSync(path.join(t.dir, 'store.json'), 'utf8')), 'the stored records');
});
