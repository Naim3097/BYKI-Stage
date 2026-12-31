// What decides whether anyone can buy (05-commerce-architecture.md §2.1), and the
// storefront state a visitor sees (§3.1).
//
// The rules run in order; the first that fails makes the store `closed`. Nothing
// visitor-facing says which rule failed: the admin health page shows the list.
// Rules after rule 1 can need the database; they are not evaluated (and the database is
// not touched) when an earlier rule already failed, unless `all` is asked for.
//
// Additions to §2.1, noted in docs/revamp/05b-backend-notes.md:
// - `site_url`: production needs SITE_URL (links in emails, return URLs, the Origin check).
// - `secrets`: ORDER_TOKEN_SECRET is needed for status links; CALLBACK_SECRET for LeanX.
// - `config`: server/config/commerce.js must pass its start-up check.
// - Rule 5 also refuses the LeanX sandbox in production (a live store must take live money).
// - Rule 8 also needs at least one delivery zone with a fee; the shipped config has none.
//
// Precedence of the §3.1 states: closed, paused, before_open, sold_out, all_reserved,
// early_access, open. (sold_out and all_reserved are checked before early_access and open,
// since they override them.)
//
// early_access (ruling C30): from sale.earlyAccessAt until sale.opensAt, when early access is
// on (the config sets earlyAccessAt and EARLY_ACCESS_CODE is valid), BYKI Community members can
// buy with the code; before_open then ends at earlyAccessAt. Early access never closes the
// store: with the code missing or invalid, before_open simply runs until opensAt.

import { priceAt, launchEndedBefore, anyZoneServed } from './pricing.js';
import { addressOf } from '../lib/text.js';
import { DAY } from '../lib/time.js';
import { SCHEMA_VERSION } from '../storage/common.js';

export { SCHEMA_VERSION };
export const RULE_NAMES = [
  'mode', 'sales_approved', 'company_details', 'policies', 'config', 'site_url', 'secrets',
  'provider', 'email', 'storage', 'product',
];
export const REQUIRED_POLICIES = ['terms', 'shipping', 'returns', 'warranty', 'privacy'];

/** The rules that need neither the database nor the clock, for the live check and health. */
export function staticRules(ctx) {
  const { env, site, legal, config, configError } = ctx;
  const rules = [];
  const rule = (name, ok, issue = null) => rules.push({ name, ok: Boolean(ok), issue: ok ? null : issue });
  const prod = env.isProduction;

  rule('mode', env.commerceMode === 'open', env.problems.some((p) => p.name === 'COMMERCE_MODE') ? 'invalid' : 'closed');
  rule('sales_approved', !prod || env.salesApproved, 'not_approved');

  const phone = site?.phone || site?.whatsapp;
  const companyOk = !prod || Boolean(site?.registration && site?.address && site?.email && phone);
  rule('company_details', companyOk, 'missing');

  let policiesOk = true;
  let policiesIssue = null;
  if (prod) {
    if (!legal) {
      policiesOk = false;
      policiesIssue = 'registry_missing';
    } else {
      const missing = REQUIRED_POLICIES.filter((k) => !(legal[k]?.published && legal[k]?.version));
      const promotionOn = Boolean(config && (config.pioneer.enabled || promotionWindowActive(config, ctx.now)));
      const promotionOk = !promotionOn || Object.entries(legal).some(([k, v]) => k.startsWith('promotion') && v?.published && v?.version);
      policiesOk = missing.length === 0 && promotionOk;
      policiesIssue = missing.length ? `missing:${missing.join(',')}` : 'missing:promotion';
    }
  }
  rule('policies', policiesOk, policiesIssue);

  rule('config', Boolean(config) && !configError, 'invalid');
  rule('site_url', !prod || Boolean(env.siteUrl), 'missing');

  const needsCallback = env.paymentProvider === 'leanx';
  rule('secrets', Boolean(env.secrets.orderToken) && (!needsCallback || Boolean(env.secrets.callback)), 'missing');

  rules.push(providerRule(env));
  rules.push(emailRule(env));
  return rules;
}

function promotionWindowActive(config, now) {
  if (now == null) return false;
  return Object.values(config.products).some((p) => !p.hidden && priceAt(p, now)?.rule === 'launch');
}

/** §2.1 rule 5. */
export function providerRule(env) {
  const out = (ok, issue) => ({ name: 'provider', ok, issue: ok ? null : issue });
  if (!env.paymentProvider) return out(false, 'missing');
  if (env.paymentProvider === 'manual') {
    if (env.paymentEnv === 'live') {
      const m = env.manual;
      if (!m.accountName || !m.bankName || !m.accountNo) return out(false, 'manual_details_missing');
    }
    return out(true);
  }
  const lx = env.leanx;
  if (!lx.authToken || !lx.hashKey || !lx.collectionUuid) return out(false, 'leanx_keys_missing');
  if (lx.signRequests && !lx.uuid) return out(false, 'leanx_uuid_missing');
  if (lx.env === 'live' && !env.isProduction) return out(false, 'leanx_live_outside_production');
  if (lx.env === 'live' && !lx.liveAllowed) return out(false, 'leanx_live_not_allowed');
  if (lx.env !== 'live' && env.isProduction) return out(false, 'leanx_sandbox_in_production');
  return out(true);
}

/** §2.1 rule 6. In production the sender must be on the site's own domain. */
export function emailRule(env) {
  const out = (ok, issue) => ({ name: 'email', ok, issue: ok ? null : issue });
  const e = env.email;
  if (!e.provider) return out(false, 'missing');
  if (e.provider === 'resend' && (!e.apiKey || !e.from)) return out(false, 'resend_settings_missing');
  if (e.provider === 'log' && !env.localOnly) return out(false, 'log_is_local_only');
  if (env.isProduction) {
    if (!e.fulfilmentEmails.length) return out(false, 'fulfilment_email_missing');
    if (!senderOnSiteDomain(e.from, env.siteUrl)) return out(false, 'sender_not_on_site_domain');
  }
  return out(true);
}

/**
 * True when the sender's domain is the site's host (without "www.") or a subdomain of it,
 * or the other way round. An approximation of "the registrable domain": it needs no public
 * suffix list and errs on the strict side.
 */
export function senderOnSiteDomain(from, siteUrl) {
  if (!from || !siteUrl) return false;
  const address = addressOf(from);
  const domain = address.slice(address.lastIndexOf('@') + 1).toLowerCase();
  const host = new URL(siteUrl).hostname.toLowerCase().replace(/^www\./, '');
  return domain === host || domain.endsWith(`.${host}`) || host.endsWith(`.${domain}`);
}

/**
 * Evaluates every rule and the storefront state.
 * @param {Object} ctx  { env, config, configError, site, legal, store, now }
 * @param {{ all?: boolean, sku?: string }} [options]  all: evaluate every rule (health page)
 * @returns {Promise<{ state: string, rules: Object[], stock?: Object, settings?: Object, price?: Object }>}
 */
export async function storefront(ctx, { all = false, sku = 'byki-obd' } = {}) {
  const rules = staticRules(ctx);
  let firstFail = rules.find((r) => !r.ok);
  if (firstFail && !all) return { state: 'closed', rules, reason: firstFail.name };

  // Rule 7: storage reachable and migrated.
  let health = null;
  try {
    health = await ctx.store().health();
  } catch {
    health = { ok: false, schemaVersion: null };
  }
  const storageOk = Boolean(health?.ok) && health.schemaVersion === SCHEMA_VERSION;
  rules.push({ name: 'storage', ok: storageOk, issue: storageOk ? null : health?.ok ? 'schema_mismatch' : 'unreachable' });

  let stock = null;
  let settings = null;
  if (storageOk) {
    try {
      [stock, settings] = await Promise.all([ctx.store().getStock(sku), ctx.store().getSettings()]);
    } catch {
      stock = null;
    }
  }

  // Rule 8: a price at the opening instant or now, stock to sell, a zone to deliver to.
  const config = ctx.config;
  const product = config?.products[sku];
  const at = config ? Math.max(ctx.now, config.sale.opensAt ?? ctx.now) : ctx.now;
  let productIssue = null;
  if (!product || product.hidden) productIssue = 'unknown_product';
  else if (!priceAt(product, at)) productIssue = 'no_price';
  else if (!anyZoneServed(config)) productIssue = 'no_delivery_fee';
  else if (!stock || !(stock.sellLimit > 0)) productIssue = 'sell_limit_zero';
  rules.push({ name: 'product', ok: !productIssue, issue: productIssue });

  firstFail = rules.find((r) => !r.ok);
  if (firstFail) return { state: 'closed', rules, reason: firstFail.name, stock, settings };

  if (settings?.paused) return { state: 'paused', rules, stock, settings };
  const beforeOpen = config.sale.opensAt != null && ctx.now < config.sale.opensAt;
  if (beforeOpen && !inEarlyAccess(ctx, product)) {
    return { state: 'before_open', rules, stock, settings, priceAtMs: config.sale.opensAt };
  }
  if (stock.sold >= stock.sellLimit) return { state: 'sold_out', rules, stock, settings };
  if (stock.reserved + stock.sold >= stock.sellLimit) return { state: 'all_reserved', rules, stock, settings };
  if (beforeOpen) return { state: 'early_access', rules, stock, settings, priceAtMs: ctx.now };
  return { state: 'open', rules, stock, settings, priceAtMs: ctx.now };
}

/** Ruling C30: early access is on when the config sets earlyAccessAt and EARLY_ACCESS_CODE is valid. */
export function earlyAccessOn(env, config) {
  return Boolean(config?.sale?.earlyAccessAt != null && env?.earlyAccessCode);
}

/**
 * True from earlyAccessAt (before opensAt) while early access is on. The config check already
 * refuses an earlyAccessAt at which a visible product has no price; the price test here keeps a
 * hand-made config from offering a product without one (it then reads before_open).
 */
function inEarlyAccess(ctx, product) {
  return earlyAccessOn(ctx.env, ctx.config) && ctx.now >= ctx.config.sale.earlyAccessAt && Boolean(priceAt(product, ctx.now));
}

/**
 * The live check (C21) needs the technical rules only: open mode, config, site URL,
 * secrets, provider, email and storage. Certification, company details, policies, the
 * adapter's price and its stock do not apply to a RM1.00 test that is refunded.
 */
export async function liveCheckAllowed(ctx) {
  const rules = staticRules(ctx).filter((r) => ['mode', 'config', 'site_url', 'secrets', 'provider', 'email'].includes(r.name));
  if (rules.some((r) => !r.ok)) return false;
  try {
    const health = await ctx.store().health();
    if (!health.ok || health.schemaVersion !== SCHEMA_VERSION) return false;
    const settings = await ctx.store().getSettings();
    return !settings.paused;
  } catch {
    return false;
  }
}

/** The launch-ended note (§3.1): the instant a launch window ended, if within launchEndedNoteDays. */
export function launchEndedAt(config, product, now) {
  if (!config.launchEndedNoteDays) return null;
  const ended = launchEndedBefore(product, now);
  if (!ended || now - ended.until > config.launchEndedNoteDays * DAY) return null;
  return ended.until;
}
