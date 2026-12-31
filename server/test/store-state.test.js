// What decides whether anyone can buy (05 §2.1, §3.1): each rule failing on its own gives
// `closed`; the states' precedence; a closed answer carries no price.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import crypto from 'node:crypto';
import { readEnv } from '../config/env.js';
import { createFileStore } from '../storage/file.js';
import { storefront, senderOnSiteDomain } from '../commerce/store-state.js';
import { testEnv, testEnvSource, testConfig, tempDir, makeApp, my, WITH_LAUNCH } from './helpers/setup.js';

const SITE = { company: 'BYKI Auto Tech Sdn Bhd', registration: '202601000001 (0000000-X)', address: '1 Jalan Test, 50000 Kuala Lumpur', email: 'help@byki.example', whatsapp: '60120000000' };
const LEGAL = {
  terms: { published: true, version: '1.0' }, shipping: { published: true, version: '1.0' }, returns: { published: true, version: '1.0' },
  warranty: { published: true, version: '1.0' }, privacy: { published: true, version: '1.0' }, promotion_launch: { published: true, version: '1.0' },
};

/** Production with every rule passing. Each test breaks one thing. */
function productionSource(overrides = {}) {
  return testEnvSource({
    VERCEL: '1', VERCEL_ENV: 'production', STORE_STORAGE: undefined, SITE_URL: 'https://byki.example', SALES_APPROVED: 'yes',
    EMAIL_PROVIDER: 'resend', EMAIL_API_KEY: 're_test_not_a_key', EMAIL_FROM: 'BYKI <orders@byki.example>',
    MANUAL_ACCOUNT_NAME: 'BYKI Auto Tech Sdn Bhd', MANUAL_BANK_NAME: 'Test Bank', MANUAL_ACCOUNT_NO: '0000000000',
    ...overrides,
  });
}

async function stateFor({ env, site = SITE, legal = LEGAL, config = testConfig(), now = my('2027-01-02T12:00:00'), sellLimit = 10, paused = false }) {
  const tmp = tempDir();
  const store = createFileStore({ env: testEnv(), filePath: path.join(tmp.dir, 'store.json') });
  await store.updateStore({ sellLimit, ...(paused ? { paused: true } : {}) }, 'test', now);
  const ctx = { env, site, legal, config, configError: null, now, store: () => store };
  const r = await storefront(ctx, {});
  tmp.cleanup();
  return r;
}

test('production with every rule passing is open', async () => {
  const r = await stateFor({ env: readEnv(productionSource()) });
  assert.equal(r.state, 'open', JSON.stringify(r.rules.filter((x) => !x.ok)));
});

test('each §2.1 rule failing on its own gives closed', async () => {
  const cases = [
    ['mode', { env: readEnv(productionSource({ COMMERCE_MODE: undefined })) }],
    ['mode', { env: readEnv(productionSource({ COMMERCE_MODE: 'opne' })) }],
    ['sales_approved', { env: readEnv(productionSource({ SALES_APPROVED: 'true' })) }],
    ['company_details', { env: readEnv(productionSource()), site: { ...SITE, registration: '' } }],
    ['company_details', { env: readEnv(productionSource()), site: { ...SITE, email: '' } }],
    ['company_details', { env: readEnv(productionSource()), site: { ...SITE, whatsapp: '' } }],
    ['policies', { env: readEnv(productionSource()), legal: null }],
    ['policies', { env: readEnv(productionSource()), legal: { ...LEGAL, returns: { published: false, version: null } } }],
    ['policies', { env: readEnv(productionSource()), legal: { ...LEGAL, promotion_launch: undefined }, config: testConfig(WITH_LAUNCH) }],
    ['site_url', { env: readEnv(productionSource({ SITE_URL: undefined })) }],
    ['secrets', { env: readEnv(productionSource({ ORDER_TOKEN_SECRET: undefined })) }],
    ['provider', { env: readEnv(productionSource({ PAYMENT_PROVIDER: undefined })) }],
    ['provider', { env: readEnv(productionSource({ MANUAL_ACCOUNT_NO: undefined })) }],
    ['email', { env: readEnv(productionSource({ EMAIL_API_KEY: undefined })) }],
    ['email', { env: readEnv(productionSource({ EMAIL_FROM: 'BYKI <orders@gmail.com>' })) }],
    ['email', { env: readEnv(productionSource({ FULFILMENT_EMAIL: undefined })) }],
    ['product', { env: readEnv(productionSource()), sellLimit: 0 }],
    // No delivery fee in either zone, as in the shipped file until the owner's fees are in (Q13).
    ['product', { env: readEnv(productionSource()), config: testConfig({ shipping: { west: { feeSen: null }, east: { feeSen: null } } }) }],
  ];
  for (const [rule, input] of cases) {
    const r = await stateFor(input);
    assert.equal(r.state, 'closed', rule);
    assert.equal(r.reason, rule, `expected ${rule}, got ${r.reason}`);
  }
});

test('the shipped config needs no promotion terms: one price and no launch window (the owner, 31 December)', async () => {
  const legal = { ...LEGAL, promotion_launch: undefined };
  const code = `EA${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const rows = [['2027-01-01T07:00:00', 'early_access'], ['2027-01-01T09:00:00', 'open'], ['2027-01-04T00:00:00', 'open']];
  for (const [at, state] of rows) {
    const r = await stateFor({ env: readEnv(productionSource({ EARLY_ACCESS_CODE: code })), legal, now: my(at) });
    assert.equal(r.state, state, `${at}: ${JSON.stringify(r.rules.filter((x) => !x.ok))}`);
  }
});

test('storage unreachable gives closed', async () => {
  const env = readEnv(productionSource());
  const ctx = {
    env, site: SITE, legal: LEGAL, config: testConfig(), configError: null, now: my('2027-01-02T12:00:00'),
    store: () => { throw new Error('no database'); },
  };
  const r = await storefront(ctx, {});
  assert.equal(r.state, 'closed');
  assert.equal(r.reason, 'storage');
});

test('precedence: closed, paused, before_open, sold_out, all_reserved, open', async () => {
  const env = testEnv();
  assert.equal((await stateFor({ env, paused: true, now: my('2027-01-01T08:00:00') })).state, 'paused');
  assert.equal((await stateFor({ env, now: my('2027-01-01T08:00:00') })).state, 'before_open');
  assert.equal((await stateFor({ env, sellLimit: 0 })).state, 'closed');
});

test('sold_out and all_reserved', async (tt) => {
  const t = await makeApp({ sellLimit: 1 });
  tt.after(t.cleanup);
  const { orderBody } = await import('./helpers/setup.js');
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 201);
  assert.deepEqual((await t.call('GET', '/api/store')).json, { state: 'all_reserved' });
  await t.admin('POST', `/api/admin/orders/${r.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  assert.deepEqual((await t.call('GET', '/api/store')).json, { state: 'sold_out' });
});

test('closed answers carry only the state: no price, fee or provider', async (tt) => {
  const t = await makeApp({ env: { COMMERCE_MODE: undefined } });
  tt.after(t.cleanup);
  const r = await t.call('GET', '/api/store');
  assert.equal(r.text, '{"state":"closed"}');
  assert.equal(r.headers.get('cache-control'), 'public, max-age=0, s-maxage=15, stale-while-revalidate=15');
  const paused = await makeApp();
  tt.after(paused.cleanup);
  await paused.admin('POST', '/api/admin/store', { body: { paused: true, pausedReason: 'stock count' } });
  assert.equal((await paused.call('GET', '/api/store')).text, '{"state":"paused"}');
});

test('the sender domain check', () => {
  assert.equal(senderOnSiteDomain('BYKI <orders@byki.example>', 'https://byki.example'), true);
  assert.equal(senderOnSiteDomain('orders@mail.byki.example', 'https://www.byki.example'), true);
  assert.equal(senderOnSiteDomain('orders@byki.example.evil.test', 'https://byki.example'), false);
  assert.equal(senderOnSiteDomain('onboarding@resend.dev', 'https://byki.example'), false);
});
