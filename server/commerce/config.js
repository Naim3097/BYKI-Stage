// Checks server/config/commerce.js and turns it into the shape the server uses:
// instants as milliseconds, every rule of 05-commerce-architecture.md §5.1 enforced.
// A bad config throws ConfigError; the router then treats the store as closed.

import { readFileSync } from 'node:fs';
import { commerce as shipped } from '../config/commerce.js';
import { ConfigError } from '../lib/errors.js';
import { parseMYInstant } from '../lib/time.js';
import { priceAt } from './pricing.js';

const MAX_SEN = 1_000_000;

/**
 * Normalises and validates a commerce config. Throws ConfigError listing every problem.
 * @param {Object} raw
 */
export function normalizeCommerceConfig(raw) {
  const problems = [];
  const fail = (msg) => problems.push(msg);
  const instant = (value, where) => {
    const ms = parseMYInstant(value);
    if (ms == null) fail(`${where}: "${value}" is not an instant with the +08:00 offset`);
    return ms;
  };
  const intIn = (value, min, max, where) => {
    if (!Number.isInteger(value) || value < min || value > max) fail(`${where}: must be a whole number from ${min} to ${max}`);
    return value;
  };
  const range = (value, where, max) => {
    if (!Array.isArray(value) || value.length !== 2) {
      fail(`${where}: must be [min, max]`);
      return null;
    }
    intIn(value[0], 0, max, `${where}[0]`);
    intIn(value[1], 0, max, `${where}[1]`);
    if (value[0] > value[1]) fail(`${where}: min is above max`);
    return [value[0], value[1]];
  };

  if (!raw || typeof raw !== 'object') throw new ConfigError(['config is not an object']);
  if (typeof raw.version !== 'string' || !raw.version) fail('version: required');
  if (raw.currency !== 'MYR') fail('currency: must be MYR');
  intIn(raw.maxQtyPerOrder, 1, 10, 'maxQtyPerOrder');

  const products = {};
  for (const [sku, p] of Object.entries(raw.products ?? {})) {
    const where = `products.${sku}`;
    if (!/^[a-z0-9-]{2,40}$/.test(sku)) fail(`${where}: bad sku`);
    if (!p?.name?.en || !p?.name?.ms) fail(`${where}.name: needs en and ms`);
    const prices = [];
    if (!Array.isArray(p?.prices) || p.prices.length === 0) fail(`${where}.prices: at least one window`);
    for (const [i, w] of (p?.prices ?? []).entries()) {
      const wWhere = `${where}.prices[${i}]`;
      if (typeof w.rule !== 'string' || !/^[a-z]{2,20}$/.test(w.rule)) fail(`${wWhere}.rule: bad rule name`);
      intIn(w.sen, 1, MAX_SEN, `${wWhere}.sen`);
      const from = instant(w.from, `${wWhere}.from`);
      const until = w.until == null ? null : instant(w.until, `${wWhere}.until`);
      if (from != null && until != null && until <= from) fail(`${wWhere}: until is not after from`);
      prices.push({ rule: w.rule, sen: w.sen, from, until, fromIso: w.from, untilIso: w.until ?? null });
    }
    prices.sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
    for (let i = 0; i < prices.length - 1; i += 1) {
      const a = prices[i];
      const b = prices[i + 1];
      if (a.until == null) fail(`${where}.prices: a window without an end is followed by another window`);
      else if (a.until > b.from) fail(`${where}.prices: windows overlap at ${b.fromIso}`);
      else if (a.until < b.from) fail(`${where}.prices: gap between ${a.untilIso} and ${b.fromIso}`);
    }
    const cap = p?.launchCustomerCap ?? null;
    if (cap !== null) intIn(cap, 1, 100, `${where}.launchCustomerCap`);
    products[sku] = {
      sku,
      name: { en: p?.name?.en ?? '', ms: p?.name?.ms ?? '' },
      hidden: Boolean(p?.hidden),
      noDelivery: Boolean(p?.noDelivery),
      stocked: p?.stocked !== false,
      launchCustomerCap: cap,
      prices,
    };
  }
  if (!Object.keys(products).length) fail('products: none');

  const opensAt = instant(raw.sale?.opensAt, 'sale.opensAt');
  // Early access (ruling C30): from earlyAccessAt the BYKI Community can order with EARLY_ACCESS_CODE,
  // everyone from opensAt. It must start before opensAt, and every visible product needs a price from
  // that instant, so members can buy the moment it starts. null turns it off.
  const earlyAccessAt = raw.sale?.earlyAccessAt == null ? null : instant(raw.sale.earlyAccessAt, 'sale.earlyAccessAt');
  if (earlyAccessAt != null && opensAt != null && earlyAccessAt >= opensAt) fail('sale.earlyAccessAt: not before opensAt');
  if (earlyAccessAt != null) {
    for (const p of Object.values(products)) {
      if (!p.hidden && !priceAt(p, earlyAccessAt)) fail(`sale.earlyAccessAt: products.${p.sku} has no price at ${raw.sale.earlyAccessAt}`);
    }
  }

  intIn(raw.launchEndedNoteDays, 0, 60, 'launchEndedNoteDays');

  const shipping = {};
  for (const zone of ['west', 'east']) {
    const z = raw.shipping?.[zone];
    if (!z) {
      fail(`shipping.${zone}: missing`);
      continue;
    }
    if (z.feeSen !== null) intIn(z.feeSen, 0, MAX_SEN, `shipping.${zone}.feeSen`);
    shipping[zone] = { feeSen: z.feeSen ?? null, days: range(z.days, `shipping.${zone}.days`, 60) };
  }

  const dispatchWorkingDays = raw.dispatchWorkingDays == null ? null : range(raw.dispatchWorkingDays, 'dispatchWorkingDays', 30);

  const pioneerRaw = raw.pioneer ?? {};
  const pioneer = {
    enabled: pioneerRaw.enabled === true,
    cap: pioneerRaw.cap,
    per: pioneerRaw.per,
    from: instant(pioneerRaw.from, 'pioneer.from'),
  };
  intIn(pioneer.cap, 1, 100_000, 'pioneer.cap');
  if (!['order', 'unit'].includes(pioneer.per)) fail('pioneer.per: order or unit');

  const l = raw.limits ?? {};
  const limits = {
    onlineMinutes: intIn(l.onlineMinutes, 5, 1440, 'limits.onlineMinutes'),
    onlinePendingHours: intIn(l.onlinePendingHours, 1, 72, 'limits.onlinePendingHours'),
    transferHours: intIn(l.transferHours, 1, 168, 'limits.transferHours'),
    maxAttempts: intIn(l.maxAttempts, 1, 5, 'limits.maxAttempts'),
  };

  const couriers = [];
  for (const [i, c] of (raw.couriers ?? []).entries()) {
    const where = `couriers[${i}]`;
    if (!c?.id || !/^[a-z0-9-]{2,30}$/.test(c.id)) fail(`${where}.id: bad id`);
    if (!c?.name) fail(`${where}.name: required`);
    if (c?.trackingUrl != null && !(/^https:\/\//.test(c.trackingUrl) && c.trackingUrl.includes('{tracking}'))) {
      fail(`${where}.trackingUrl: an https address containing {tracking}`);
    }
    couriers.push({ id: c?.id, name: c?.name, trackingUrl: c?.trackingUrl ?? null });
  }

  let deliveryNotice = null;
  if (raw.deliveryNotice != null) {
    if (typeof raw.deliveryNotice.en !== 'string' || typeof raw.deliveryNotice.ms !== 'string') fail('deliveryNotice: needs en and ms');
    else deliveryNotice = { en: raw.deliveryNotice.en, ms: raw.deliveryNotice.ms };
  }

  if (problems.length) throw new ConfigError(problems);
  return Object.freeze({
    version: raw.version,
    currency: 'MYR',
    maxQtyPerOrder: raw.maxQtyPerOrder,
    products,
    sale: { opensAt, earlyAccessAt, opensAtIso: raw.sale.opensAt },
    launchEndedNoteDays: raw.launchEndedNoteDays,
    shipping,
    dispatchWorkingDays,
    pioneer,
    limits,
    couriers,
    deliveryNotice,
  });
}

const cache = new Map();

/**
 * The shipped config, or (local development only) the shipped config with a JSON file
 * merged over it: COMMERCE_CONFIG_PATH. env.js refuses that variable on Vercel and with
 * NODE_ENV=production, so production always uses server/config/commerce.js as written.
 */
export function loadCommerceConfig(env) {
  const path = env?.commerceConfigPath ?? null;
  if (cache.has(path)) return cache.get(path);
  let raw = shipped;
  if (path) {
    const override = JSON.parse(readFileSync(path, 'utf8'));
    delete override._note;
    raw = deepMerge(shipped, override);
  }
  const config = normalizeCommerceConfig(raw);
  cache.set(path, config);
  return config;
}

function deepMerge(base, over) {
  if (Array.isArray(over) || over === null || typeof over !== 'object') return over;
  const out = { ...(base && typeof base === 'object' && !Array.isArray(base) ? base : {}) };
  for (const [key, value] of Object.entries(over)) out[key] = deepMerge(base?.[key], value);
  return out;
}
