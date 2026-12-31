// Environment parsing and secret handling (05 §12, §9.10 "Logging").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import util from 'node:util';
import { readEnv, SECRET_NAMES } from '../config/env.js';
import { createLogger, describeError } from '../lib/log.js';
import { Secret, reveal } from '../lib/secret.js';
import { testEnvSource } from './helpers/setup.js';

test('readEnv never throws, whatever it is given', () => {
  const inputs = [undefined, null, {}, { COMMERCE_MODE: 5 }, { SITE_URL: 'not a url' }, { DATABASE_URL: 'mysql://x' },
    { ORDER_TOKEN_SECRET: 'short' }, { LEANX_PAYMENT_HOSTS: '*,..' }, { COMMERCE_FAKE_NOW: 'yesterday' }, { EMAIL_FROM: 'a\r\nBcc: x@y.z' },
    Object.create(null), { VERCEL: '1', STORE_STORAGE: 'file', EMAIL_PROVIDER: 'log', COMMERCE_FAKE_NOW: '2027-01-01T09:00:00+08:00' }];
  for (const input of inputs) assert.doesNotThrow(() => readEnv(input), JSON.stringify(input));
});

test('problems are reported by variable name, never with the value', () => {
  const env = readEnv({ ORDER_TOKEN_SECRET: 'short-but-secret', SITE_URL: 'http://byki.example', VERCEL_ENV: 'production', EMAIL_FROM: 'a\r\nBcc: x@y.z' });
  const names = env.problems.map((p) => p.name);
  assert.ok(names.includes('ORDER_TOKEN_SECRET'));
  assert.ok(names.includes('SITE_URL'), 'production needs https');
  assert.ok(names.includes('EMAIL_FROM'), 'header injection refused');
  assert.ok(!JSON.stringify(env.problems).includes('short-but-secret'));
  assert.equal(env.secrets.orderToken, null);
});

test('secrets print as [redacted] in JSON, strings and inspection', () => {
  const source = testEnvSource({ EMAIL_API_KEY: 're_live_abcdefghijklmnop', DATABASE_URL: 'postgres://user:pw-secret@host/db' });
  const env = readEnv(source);
  const printed = [JSON.stringify(env), String(env.secrets.admin), util.inspect(env, { depth: 10 }), `${env.email.apiKey}`];
  for (const text of printed) {
    for (const name of SECRET_NAMES) {
      const value = source[name];
      if (value && value.length >= 8) assert.ok(!text.includes(value), `${name} leaked`);
    }
    assert.ok(!text.includes('pw-secret'));
  }
  assert.equal(reveal(env.secrets.admin), source.ADMIN_TOKEN);
  assert.equal(env.secrets.admin instanceof Secret, true);
  assert.ok(Object.isFrozen(env));
  assert.ok(!Object.keys(env).includes('secretValues'), 'the scrub list is not enumerable');
});

test('the logger scrubs configured secret values from every line', () => {
  const lines = [];
  const sink = { log: (l) => lines.push(l), error: (l) => lines.push(l) };
  const log = createLogger({ secrets: ['super-secret-token-value', 'short'], sink });
  log.info({ msg: 'x', header: 'Bearer super-secret-token-value' });
  log.error({ msg: 'y', err: describeError(new Error('failed with super-secret-token-value')) });
  log.warn({ msg: 'short is not scrubbed (under 6 characters)' });
  assert.equal(lines.length, 3);
  assert.ok(lines.every((l) => !l.includes('super-secret-token-value')));
  assert.match(lines[0], /\[redacted\]/);
  for (const l of lines) assert.doesNotThrow(() => JSON.parse(l));
  const circular = {};
  circular.self = circular;
  assert.doesNotThrow(() => log.info({ circular }));
});

test('deployment, local-only features and switches', () => {
  const local = readEnv({ COMMERCE_FAKE_NOW: '2027-01-01T09:00:00+08:00', COMMERCE_CONFIG_PATH: 'x.json' });
  assert.equal(local.localOnly, true);
  assert.equal(local.fakeNow, Date.parse('2027-01-01T01:00:00Z'));
  const vercel = readEnv({ VERCEL: '1', VERCEL_ENV: 'preview', COMMERCE_FAKE_NOW: '2027-01-01T09:00:00+08:00', COMMERCE_CONFIG_PATH: 'x.json' });
  assert.equal(vercel.fakeNow, null, 'a fake clock is refused on Vercel');
  assert.equal(vercel.commerceConfigPath, null);
  assert.equal(readEnv({ NODE_ENV: 'production' }).localOnly, false);
  assert.equal(readEnv({ SALES_APPROVED: 'Yes' }).salesApproved, false, 'only the exact word yes');
  assert.equal(readEnv({ LEANX_LIVE_ALLOWED: 'true' }).leanx.liveAllowed, false);
  assert.equal(readEnv({ SITE_URL: 'https://byki.example/' }).siteUrl, 'https://byki.example');
  assert.equal(readEnv({ SITE_URL: 'https://byki.example/shop' }).siteUrl, null);
  assert.deepEqual(readEnv({ FULFILMENT_EMAIL: 'a@example.test, b@example.test' }).email.fulfilmentEmails, ['a@example.test', 'b@example.test']);
});
