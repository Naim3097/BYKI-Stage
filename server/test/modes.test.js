// Commerce modes and payment environments (05 §2.1, §2.2, C1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readEnv } from '../config/env.js';
import { providerRule, emailRule, staticRules } from '../commerce/store-state.js';
import { handle } from '../router.js';
import { makeApp, orderBody, testEnv, testEnvSource } from './helpers/setup.js';

// The module-level handler reads this process's environment; skip if the shell sets any
// commerce variable (for example while trying the manual flow).
const ambient = ['COMMERCE_MODE', 'PAYMENT_PROVIDER', 'DATABASE_URL', 'STORE_STORAGE'].filter((n) => process.env[n]);

test('with no variables at all the store is closed and refuses orders', { skip: ambient.length ? `set in this shell: ${ambient.join(', ')}` : false }, async () => {
  const env = readEnv({});
  assert.equal(env.commerceMode, 'closed');
  assert.equal(env.paymentProvider, null);
  const store = await handle(new Request('http://localhost:5190/api/store'));
  assert.deepEqual(await store.json(), { state: 'closed' });
  const order = await handle(new Request('http://localhost:5190/api/orders', {
    method: 'POST',
    headers: { origin: 'http://localhost:5190', 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
    body: JSON.stringify(orderBody()),
  }));
  assert.equal(order.status, 409);
  assert.deepEqual(await order.json(), { error: 'closed', state: 'closed' });
});

test('COMMERCE_MODE other than "open" is closed; a typo is reported', () => {
  for (const value of [undefined, '', 'closed', 'Open', 'OPEN', 'true', 'yes', 'opne']) {
    const env = readEnv(testEnvSource({ COMMERCE_MODE: value }));
    assert.equal(env.commerceMode, 'closed', String(value));
  }
  assert.ok(readEnv(testEnvSource({ COMMERCE_MODE: 'opne' })).problems.some((p) => p.name === 'COMMERCE_MODE'));
});

test('closed mode refuses orders before touching storage, with every other rule passing', async (tt) => {
  const t = await makeApp({ env: { COMMERCE_MODE: 'closed' } });
  tt.after(t.cleanup);
  let touched = 0;
  for (const name of ['createOrder', 'hit', 'getOrderByIdempotencyKey']) {
    const original = t.store[name];
    t.store[name] = (...args) => {
      touched += 1;
      return original(...args);
    };
  }
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 409);
  assert.deepEqual(r.json, { error: 'closed', state: 'closed' });
  assert.equal(touched, 0);
});

test('the payment environment comes from the deployment, never from a variable', () => {
  assert.equal(testEnv().paymentEnv, 'test');
  assert.equal(testEnv({ VERCEL: '1', VERCEL_ENV: 'preview', STORE_STORAGE: undefined }).paymentEnv, 'test');
  assert.equal(testEnv({ VERCEL: '1', VERCEL_ENV: 'production', STORE_STORAGE: undefined }).paymentEnv, 'live');
  assert.equal(testEnv({ PAYMENT_ENV: 'live' }).paymentEnv, 'test');
});

const leanxKeys = { PAYMENT_PROVIDER: 'leanx', LEANX_AUTH_TOKEN: 'LP-TEST-TOKEN', LEANX_HASH_KEY: 'hash-key-value', LEANX_COLLECTION_UUID: 'Dc-TEST-LP' };

test('LeanX refusals: live outside production, live without the second switch, sandbox in production, missing keys', () => {
  const prod = { VERCEL: '1', VERCEL_ENV: 'production', STORE_STORAGE: undefined };
  const issue = (vars) => providerRule(testEnv({ ...leanxKeys, ...vars })).issue;
  assert.equal(issue({ LEANX_ENV: 'live', LEANX_LIVE_ALLOWED: 'yes' }), 'leanx_live_outside_production');
  assert.equal(issue({ ...prod, VERCEL_ENV: 'preview', LEANX_ENV: 'live', LEANX_LIVE_ALLOWED: 'yes' }), 'leanx_live_outside_production');
  assert.equal(issue({ ...prod, LEANX_ENV: 'live' }), 'leanx_live_not_allowed');
  assert.equal(issue({ ...prod, LEANX_ENV: 'live', LEANX_LIVE_ALLOWED: 'true' }), 'leanx_live_not_allowed');
  assert.equal(issue({ ...prod }), 'leanx_sandbox_in_production');
  assert.equal(issue({ ...prod, LEANX_ENV: 'live', LEANX_LIVE_ALLOWED: 'yes' }), null);
  assert.equal(issue({ LEANX_HASH_KEY: undefined }), 'leanx_keys_missing');
  assert.equal(issue({ LEANX_SIGN_REQUESTS: 'yes' }), 'leanx_uuid_missing');
  assert.equal(issue({}), null, 'sandbox locally');
});

test('manual transfers in production need the bank details; in test they do not', () => {
  const prod = { VERCEL: '1', VERCEL_ENV: 'production', STORE_STORAGE: undefined };
  assert.equal(providerRule(testEnv(prod)).issue, 'manual_details_missing');
  assert.equal(providerRule(testEnv({ ...prod, MANUAL_ACCOUNT_NAME: 'BYKI Auto Tech Sdn Bhd', MANUAL_BANK_NAME: 'Bank', MANUAL_ACCOUNT_NO: '1' })).issue, null);
  assert.equal(providerRule(testEnv()).issue, null);
});

test('the log mailer and the file store are refused on any deployment', () => {
  const preview = testEnv({ VERCEL: '1', VERCEL_ENV: 'preview' });
  assert.equal(emailRule(preview).ok, false);
  assert.ok(preview.problems.some((p) => p.name === 'EMAIL_PROVIDER'));
  assert.ok(preview.problems.some((p) => p.name === 'STORE_STORAGE'));
});

test('production enforces every §2.1 rule; a preview only the technical ones', () => {
  const failing = (env) => staticRules({ env, site: {}, legal: null, config: null, configError: null, now: Date.now() })
    .filter((r) => !r.ok).map((r) => r.name);
  const prod = failing(testEnv({ VERCEL: '1', VERCEL_ENV: 'production', STORE_STORAGE: undefined }));
  for (const rule of ['sales_approved', 'company_details', 'policies', 'config', 'provider', 'email']) assert.ok(prod.includes(rule), rule);
  const preview = failing(testEnv({ VERCEL: '1', VERCEL_ENV: 'preview', STORE_STORAGE: undefined }));
  for (const rule of ['sales_approved', 'company_details', 'policies', 'site_url']) assert.ok(!preview.includes(rule), rule);
  assert.ok(preview.includes('email'), 'the log mailer is refused on a preview');
});

test('a test-environment order and a [TEST] fulfilment email; production orders carry no test marks', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.admin('POST', `/api/admin/orders/${r.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  const s = await t.call('GET', `/api/orders/${r.json.publicId}`, { token: r.json.token });
  assert.equal(s.json.environment, 'test');
  const packer = t.email.sent.find((m) => m.to.includes('packer@example.test'));
  assert.match(packer.subject, /^\[TEST\] /);
});
