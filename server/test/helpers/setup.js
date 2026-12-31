// Test setup: environments, configs, clocks, a capturing email provider, temp stores and
// a request helper. Used only by server/test/*.test.js; nothing in the site imports it.

import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { readEnv } from '../../config/env.js';
import { commerce as shipped } from '../../config/commerce.js';
import { normalizeCommerceConfig } from '../../commerce/config.js';
import { createFileStore } from '../../storage/file.js';
import { createApp } from '../../app.js';
import { createHandler } from '../../router.js';
import { silentLogger } from '../../lib/log.js';
import { EmailError } from '../../lib/errors.js';

export const ORIGIN = 'http://localhost:5190';

function randomIp() {
  const b = crypto.randomBytes(3);
  return `10.${b[0]}.${b[1]}.${b[2]}`;
}

// Random per run, so no test depends on a fixed secret.
export const SECRETS = {
  ORDER_TOKEN_SECRET: crypto.randomBytes(32).toString('base64url'),
  CALLBACK_SECRET: crypto.randomBytes(32).toString('base64url'),
  ADMIN_TOKEN: crypto.randomBytes(32).toString('base64url'),
  CRON_SECRET: crypto.randomBytes(24).toString('base64url'),
};

/** A local, open store with the manual provider. Overrides replace or remove (undefined) keys. */
export function testEnvSource(overrides = {}) {
  const source = {
    COMMERCE_MODE: 'open',
    PAYMENT_PROVIDER: 'manual',
    STORE_STORAGE: 'file',
    EMAIL_PROVIDER: 'log',
    SITE_URL: ORIGIN,
    OWNER_EMAIL: 'owner@example.test',
    FULFILMENT_EMAIL: 'packer@example.test',
    ...SECRETS,
    ...overrides,
  };
  for (const [k, v] of Object.entries(source)) if (v === undefined) delete source[k];
  return source;
}

export function testEnv(overrides = {}) {
  return readEnv(testEnvSource(overrides));
}

// TEST VALUES, NOT BYKI'S FEES: the shipped config leaves fees empty (Q13).
export const TEST_FEES = { west: 1000, east: 1800 };

function merge(base, over) {
  if (Array.isArray(over) || over === null || typeof over !== 'object') return over;
  const out = { ...(base && typeof base === 'object' && !Array.isArray(base) ? base : {}) };
  for (const [k, v] of Object.entries(over)) out[k] = merge(base?.[k], v);
  return out;
}

/** The shipped config with test delivery fees, plus any patch. */
export function testConfig(patch = {}) {
  return normalizeCommerceConfig(merge(shipped, merge({
    shipping: { west: { feeSen: TEST_FEES.west }, east: { feeSen: TEST_FEES.east } },
    couriers: [{ id: 'testpost', name: 'Test Post', trackingUrl: 'https://track.example.test/?n={tracking}' }],
  }, patch)));
}

/**
 * Price windows for the code paths that only a 'launch' window reaches: the per-customer cap (C6), the
 * promotion terms rule (05 §2.1 rule 4) and price_changed when a window ends. Since 31 December the shipped
 * config has one price with no end (the owner: "Just 89."), so the tests of those paths pass this patch to
 * testConfig() or makeApp({ config }). The windows are the 30 December proposal, kept as a test fixture.
 */
export const WITH_LAUNCH = {
  products: {
    'byki-obd': {
      prices: [
        { rule: 'launch', sen: 8900, from: '2027-01-01T07:00:00+08:00', until: '2027-01-04T00:00:00+08:00' },
        { rule: 'regular', sen: 9900, from: '2027-01-04T00:00:00+08:00', until: null },
      ],
      launchCustomerCap: 3,
    },
  },
};

/** Malaysia time to milliseconds: "2027-01-01T09:00:00" (no offset) or a full ISO string. */
export function my(value) {
  return Date.parse(/[+-]\d{2}:\d{2}$|Z$/.test(value) ? value : `${value}+08:00`);
}

export function fakeClock(start = '2027-01-01T10:00:00') {
  let t = typeof start === 'number' ? start : my(start);
  return {
    now: () => t,
    set(value) {
      t = typeof value === 'number' ? value : my(value);
    },
    advance(ms) {
      t += ms;
    },
  };
}

/** An email provider that keeps what it is asked to send. */
export function captureEmail() {
  const sent = [];
  let failures = [];
  return {
    name: 'capture',
    sent,
    failNext(code = 'http_500', retryable = true, times = 1) {
      for (let i = 0; i < times; i += 1) failures.push({ code, retryable });
    },
    async send(msg) {
      if (failures.length) {
        const f = failures.shift();
        throw new EmailError(f.code, f.retryable);
      }
      sent.push(msg);
      return { id: `capture-${sent.length}` };
    },
    kinds() {
      return sent.map((m) => m.idempotencyKey.split(':')[0]);
    },
    clear() {
      sent.length = 0;
      failures = [];
    },
  };
}

export function tempDir(prefix = 'byki-test-') {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/**
 * A full app on a temporary file store, with a fake clock and captured email.
 * @param {Object} [o]
 * @param {Object} [o.env]       variable overrides (see testEnvSource)
 * @param {Object} [o.config]    config patch (see testConfig), or a normalised config in o.normalisedConfig
 * @param {string|number} [o.now]
 * @param {number|null} [o.sellLimit]  set the sell limit before the test (default 10)
 * @param {Function} [o.fetch]   fetch for providers (the fake LeanX)
 * @param {Object|null} [o.legal]
 * @param {Object} [o.site]
 * @param {Object|null} [o.store] a store to use instead of a temp file store; null: the store the environment picks
 */
export async function makeApp(o = {}) {
  const env = testEnv(o.env ?? {});
  const config = o.normalisedConfig ?? testConfig(o.config ?? {});
  const clock = o.clock ?? fakeClock(o.now ?? '2027-01-01T10:00:00'); // o.clock: { now, set, advance }, for clocks that tick
  const email = o.email === null ? null : (o.email ?? captureEmail());
  const tmp = tempDir();
  const store = o.store === null ? null : (o.store ?? createFileStore({ env, filePath: path.join(tmp.dir, 'store.json') }));
  const app = createApp({
    env,
    config,
    store: store ?? undefined,
    clock: clock.now,
    log: o.log ?? silentLogger,
    emailProvider: email,
    fetch: o.fetch,
    legal: o.legal === undefined ? null : o.legal,
    site: o.site ?? { company: 'BYKI Auto Tech Sdn Bhd', registration: '', address: '', email: 'help@example.test', whatsapp: '' },
    providerFactory: o.providerFactory,
  });
  const handler = createHandler(app);
  if (o.sellLimit !== null) await store.updateStore({ sellLimit: o.sellLimit ?? 10 }, 'test', clock.now());

  // Each call comes from a new client address unless `ip` is given, so rate limits only
  // apply where a test asks for them.
  async function call(method, urlPath, { body, headers = {}, origin = ORIGIN, key, raw, token, ip } = {}) {
    const h = { 'x-forwarded-for': ip ?? randomIp(), ...headers };
    if (origin) h.origin = origin;
    if (body !== undefined || raw !== undefined) h['content-type'] ??= 'application/json';
    if (key === true) h['idempotency-key'] = crypto.randomUUID();
    else if (key) h['idempotency-key'] = key;
    if (token) h['x-order-token'] = token;
    const init = { method, headers: h };
    if (raw !== undefined) init.body = raw;
    else if (body !== undefined) init.body = JSON.stringify(body);
    const res = await handler(new Request(`${ORIGIN}${urlPath}`, init));
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, json, text };
  }

  const admin = (method, urlPath, { body, actionId, actor = 'Tester', token = SECRETS.ADMIN_TOKEN, origin = ORIGIN } = {}) => call(method, urlPath, {
    body: body ?? (method === 'POST' ? {} : undefined),
    origin,
    headers: {
      authorization: `Bearer ${token}`,
      'x-admin-actor': actor,
      ...(method === 'POST' ? { 'x-action-id': actionId ?? crypto.randomUUID() } : {}),
    },
  });

  const cron = (name, token = SECRETS.CRON_SECRET) => call('GET', `/api/cron/${name}`, { origin: null, headers: { authorization: `Bearer ${token}` } });

  return { env, config, clock, email, store, app, handler, call, admin, cron, cleanup: tmp.cleanup, dir: tmp.dir };
}

/** A valid order body for the current price. */
export function orderBody(overrides = {}) {
  const { customer, address, ...rest } = overrides;
  return {
    sku: 'byki-obd',
    quantity: 1,
    locale: 'en',
    customer: { name: 'Nur Aisyah binti Ahmad', email: 'aisyah@example.test', phone: '012 345 6789', ...(customer ?? {}) },
    address: { line1: '12 Jalan SS 2/24', line2: '', postcode: '47300', city: 'Petaling Jaya', state: 'MY-10', ...(address ?? {}) },
    requirementsConfirmed: true,
    expectedTotalSen: 8900 + TEST_FEES.west,
    accessCode: null,
    website: '',
    ...rest,
  };
}

/** Reads the status token and public id out of a create-order answer. */
export function statusOf(created) {
  return { publicId: created.json.publicId, token: created.json.token };
}
