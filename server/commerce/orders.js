// Order flows: create, replay, retry, cancel, read with a status check, apply provider
// answers, expire (05-commerce-architecture.md §9.3, §9.4, §9.7, §9.8).
//
// The browser is trusted for what the buyer wants, never for a price, fee, zone, total
// or status (§8.5). Provider calls happen outside database transactions.

import { HttpError, StoreError, ProviderError } from '../lib/errors.js';
import { reveal } from '../lib/secret.js';
import { describeError } from '../lib/log.js';
import { MINUTE, HOUR, isoMY } from '../lib/time.js';
import { decide, OPEN_STATUSES } from './state-machine.js';
import { validateOrderRequest, honeypotFilled } from './validate.js';
import { quote, launchEndedBefore } from './pricing.js';
import { storefront, liveCheckAllowed, staticRules } from './store-state.js';
import {
  newOrderNo, newPublicId, requestHash, ipHash, safeEqual, sha256Hex, verifyStatusToken, callbackSignature, PUBLIC_ID_RE,
} from './tokens.js';
import { consume, LIMITS } from './ratelimit.js';
import { publicOrigin } from './origin.js';
import { orderCreatedBody, statusPath } from './view.js';
import { earlyAccessCodeMatches } from './early-access.js';
import { flushEmails } from '../email/outbox.js';

const STATUS_CHECK_INTERVAL_MS = 10_000; // at most one status query per payment per 10 s (09 F8.3)
const LIVE_CHECK_RULES = ['mode', 'config', 'site_url', 'secrets', 'provider', 'email'];
export const BUDGET_MS = 14_000; // jobs stop starting provider calls after this; the function may run 20 s

function latest(payments) {
  return payments.reduce((a, b) => (a && a.attempt > b.attempt ? a : b), null);
}

function ipKeySecret(env) {
  return env.secrets.orderToken ?? env.secrets.admin ?? env.secrets.callback ?? 'byki-no-secret';
}

export function hashedIp(env, ip) {
  return ipHash(ipKeySecret(env), ip);
}

/** Runs a transition and sends the emails it queued. */
export async function runTransition(ctx, orderId, event, options = {}) {
  const store = ctx.store();
  const now = ctx.now;
  const result = await store.transition(orderId, (locked) => decide(locked, event, now, ctx.config), now, options);
  if (result.applied && result.emailIds?.length) await flushEmails(ctx, result.emailIds);
  return result;
}

/** The URL the provider sends the buyer back to, and the signed callback URL (§8.3). */
function providerUrls(ctx, view, payment) {
  const { env } = ctx;
  const origin = publicOrigin(env, ctx.requestOrigin);
  if (!origin) return null;
  const returnUrl = `${origin}${statusPath(env, view)}`;
  let callbackUrl = null;
  if (view.provider === 'leanx' && env.secrets.callback) {
    const sig = callbackSignature(env.secrets.callback, payment.providerRef);
    // The path form (leanx.md L5): our reference and signature survive a query that LeanX adds or drops.
    // The query form (?ref=&sig=) of bills made before stays accepted (server/payments/leanx.js verifyCallback).
    callbackUrl = `${origin}/api/pay/leanx/callback/${encodeURIComponent(payment.providerRef)}/${sig}`;
    // Preview only: lets the sandbox reach a protected deployment (09 F7). Never on redirect_url.
    if (env.deployment === 'preview' && env.secrets.bypass) {
      callbackUrl += `?x-vercel-protection-bypass=${encodeURIComponent(reveal(env.secrets.bypass))}`;
    }
  }
  return { returnUrl, callbackUrl };
}

/**
 * Calls the provider for a payment attempt, then records the outcome.
 * @returns {Promise<{ ok: boolean, next?: Object, view: Object }>}
 */
export async function startPayment(ctx, view, payment) {
  const provider = ctx.provider(view.provider);
  const urls = providerUrls(ctx, view, payment);
  if (!provider || !urls) {
    const t = await runTransition(ctx, view.id, { type: 'provider_failed', paymentId: payment.id, code: !provider ? 'provider_disabled' : 'no_site_url' });
    return { ok: false, view: t.view ?? view };
  }
  let created;
  try {
    created = await provider.createPayment({ order: view, payment, ...urls });
  } catch (err) {
    // A refused payment page host is kept (the host only), so the owner sees what LEANX_PAYMENT_HOSTS needs.
    const host = err instanceof ProviderError && typeof err.detail?.host === 'string' ? err.detail.host : null;
    if (!(err instanceof ProviderError)) ctx.log.error({ msg: 'provider_create_failed', orderNo: view.orderNo, err: describeError(err) });
    else ctx.log.warn({ msg: 'provider_create_failed', orderNo: view.orderNo, code: err.code, ...(host ? { host } : {}) });
    const t = await runTransition(ctx, view.id, {
      type: 'provider_failed', paymentId: payment.id, code: err?.code ?? 'error', ...(host ? { host } : {}),
    });
    return { ok: false, view: t.view ?? view };
  }
  const t = await runTransition(ctx, view.id, {
    type: 'provider_accepted', paymentId: payment.id, billNo: created.billNo ?? null, paymentUrl: created.url ?? null,
  });
  const next = created.type === 'redirect' ? { type: 'redirect', url: created.url } : { type: 'status' };
  return { ok: true, next, view: t.view ?? view };
}

/** The `next` step for an order that already exists (replay): the stored link, or the status page. */
function nextFor(view) {
  const last = latest(view.payments);
  if (view.provider === 'leanx' && view.status === 'pending_payment' && last?.status === 'pending' && last.paymentUrl) {
    return { type: 'redirect', url: last.paymentUrl };
  }
  return { type: 'status' };
}

function providerUnavailable(env, view) {
  const body = orderCreatedBody(env, view, null);
  return new HttpError(502, 'provider_unavailable', {
    orderNo: body.orderNo, publicId: body.publicId, token: body.token, statusUrl: body.statusUrl,
  });
}

/** Same key, same body: the same answer. A create that failed at the provider is tried again (§9.3, step 6). */
async function replay(ctx, view) {
  const { env, config } = ctx;
  const last = latest(view.payments);
  if (view.status === 'created' && last?.status === 'error' && ctx.now < view.expiresAt && view.payments.length < config.limits.maxAttempts) {
    const t = await runTransition(ctx, view.id, { type: 'retry', idempotencyKey: null, actor: 'buyer' });
    if (t.applied && t.createdPayment) {
      const started = await startPayment(ctx, t.view, t.createdPayment);
      if (!started.ok) throw providerUnavailable(env, started.view);
      return { status: 200, body: orderCreatedBody(env, started.view, started.next) };
    }
  }
  return { status: 200, body: orderCreatedBody(env, view, nextFor(view)) };
}

function priceChangedSummary(ctx, q, locale) {
  const product = ctx.config.products[q.sku];
  const ended = q.priceRule !== 'launch' ? launchEndedBefore(product, ctx.now) : null;
  return {
    items: q.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPriceSen: i.unitPriceSen, lineTotalSen: i.lineTotalSen })),
    deliverySen: q.deliverySen,
    totalSen: q.totalSen,
    priceRule: q.priceRule,
    priceUntil: isoMY(q.priceUntil),
    launchEndedAt: ended ? isoMY(ended.until) : null,
    locale,
  };
}

/**
 * POST /api/orders after the HTTP checks (method, type, size, Origin).
 * @param {Object} ctx
 * @param {{ body: unknown, idempotencyKey: string, ip: string, deviceClass: string }} req
 * @returns {Promise<{ status: number, body: Object }>}
 */
export async function placeOrder(ctx, { body, idempotencyKey, ip, deviceClass }) {
  const { env } = ctx;
  const now = ctx.now;

  // The rules that need no database come first, so a closed store answers 409 closed
  // without touching storage (05 §2.1). The live check (C21) has its own, smaller set.
  const code = typeof body?.accessCode === 'string' ? body.accessCode : null;
  const liveCheckUnlocked = body?.sku === 'live-check' && Boolean(env.liveCheckCode) && code !== null
    && safeEqual(reveal(env.liveCheckCode), code);
  const gate = liveCheckUnlocked ? LIVE_CHECK_RULES : null;
  if (staticRules(ctx).some((r) => !r.ok && (!gate || gate.includes(r.name)))) throw new HttpError(409, 'closed', { state: 'closed' });
  const config = ctx.config;
  const store = ctx.store();

  // Replays answer before any limit: the same key and body never make a second order.
  const existing = await store.getOrderByIdempotencyKey(idempotencyKey);
  if (existing) {
    if (existing.requestHash !== requestHash(body)) throw new HttpError(409, 'idempotency_conflict');
    return replay(ctx, existing);
  }

  const ipKey = hashedIp(env, ip);
  await consume(store, `orders:ip10m:${ipKey}`, LIMITS.ordersIp10m, now);
  await consume(store, `orders:ipday:${ipKey}`, LIMITS.ordersIpDay, now);

  // The honeypot gets a normal-looking answer and was counted above.
  if (honeypotFilled(body)) throw new HttpError(400, 'invalid', { fields: {} });

  // Storefront state (§2.1, §3.1), now with the rules that need storage.
  if (liveCheckUnlocked) {
    if (!(await liveCheckAllowed(ctx))) throw new HttpError(409, 'closed', { state: 'closed' });
  } else {
    let sf = await storefront(ctx);
    if (sf.state === 'all_reserved') {
      // Free reservations whose time has passed before refusing (no provider calls here).
      await expireDue(ctx, { limit: 3, checkProvider: false }).catch(() => {});
      sf = await storefront(ctx);
    }
    if (sf.state === 'sold_out' || sf.state === 'all_reserved') throw new HttpError(409, 'sold_out', { available: 0, state: sf.state });
    // Ruling C30: until opensAt only the BYKI Community's code opens the store; from opensAt the
    // field is not looked at. The per-address limits above were taken before this comparison,
    // so they also limit guesses made here.
    if (sf.state === 'early_access') {
      if (!earlyAccessCodeMatches(env, body?.accessCode)) throw new HttpError(403, 'early_access_code', { state: 'early_access' });
    } else if (sf.state !== 'open') throw new HttpError(409, 'closed', { state: sf.state });
  }

  const v = validateOrderRequest(body, { config, liveCheckUnlocked });
  if (!v.ok) throw new HttpError(400, 'invalid', { fields: v.fields });
  const req = v.value;
  const product = config.products[req.sku];

  const q = quote(config, { sku: req.sku, quantity: req.quantity, zone: req.address.zone, at: now, locale: req.locale });
  if (!q.ok) {
    if (q.error === 'zone_not_served') throw new HttpError(409, 'zone_not_served');
    throw new HttpError(409, 'closed', { state: 'closed' });
  }
  if (req.expectedTotalSen !== q.totalSen) {
    throw new HttpError(409, 'price_changed', { summary: priceChangedSummary(ctx, q, req.locale) });
  }

  // Its 429 says scope 'email', so checkout names the email, not the connection (contracts §13.4). What counts is
  // unchanged: every try that gets here, cancelled orders included; replays answer above and never get here (05 §9.10).
  await consume(store, `orders:email:${sha256Hex(`email:${req.customer.emailNorm}`).slice(0, 32)}`, LIMITS.ordersEmailHour, now, 'email');

  const providerName = env.paymentProvider;
  const expiresAt = providerName === 'manual'
    ? now + config.limits.transferHours * HOUR
    : now + config.limits.onlineMinutes * MINUTE;
  const legal = ctx.legal ?? {};
  const base = {
    environment: env.paymentEnv,
    provider: providerName,
    locale: req.locale,
    configVersion: config.version,
    priceRule: q.priceRule,
    subtotalSen: q.subtotalSen,
    deliverySen: q.deliverySen,
    totalSen: q.totalSen,
    deliveryZone: req.address.zone,
    customerName: req.customer.name,
    email: req.customer.email,
    emailNorm: req.customer.emailNorm,
    phoneE164: req.customer.phoneE164,
    addressLine1: req.address.line1,
    addressLine2: req.address.line2,
    postcode: req.address.postcode,
    city: req.address.city,
    stateCode: req.address.stateCode,
    ipHash: ipKey,
    requirementsConfirmed: true,
    termsVersion: legal.terms?.published && legal.terms?.version ? String(legal.terms.version) : 'draft',
    privacyVersion: legal.privacy?.published && legal.privacy?.version ? String(legal.privacy.version) : 'draft',
    idempotencyKey,
    requestHash: requestHash(body),
    deviceClass,
    expiresAt,
  };
  const input = {
    items: q.items.map((i) => ({ ...i })),
    payment: { provider: providerName, amountSen: q.totalSen },
    reserve: product.stocked ? { sku: req.sku, quantity: req.quantity } : null,
    cap: q.priceRule === 'launch' && product.launchCustomerCap
      ? { cap: product.launchCustomerCap, rule: 'launch', emailNorm: req.customer.emailNorm, phoneE164: req.customer.phoneE164, quantity: req.quantity }
      : null,
    counter: liveCheckUnlocked ? { name: `live_check:${sha256Hex(`live-check:${code}`).slice(0, 16)}`, max: 1 } : null,
    eventDetail: { sku: req.sku, quantity: req.quantity, priceRule: q.priceRule, totalSen: q.totalSen, configVersion: config.version },
  };

  let created = null;
  for (let tries = 0; tries < 3 && !created; tries += 1) {
    try {
      created = await store.createOrder({ ...input, order: { ...base, orderNo: newOrderNo(), publicId: newPublicId() } }, now);
    } catch (err) {
      if (err instanceof StoreError) {
        if (err.code === 'order_no_collision') continue;
        if (err.code === 'idempotency_conflict') throw new HttpError(409, 'idempotency_conflict');
        if (err.code === 'customer_limit') throw new HttpError(409, 'customer_limit', { remaining: err.detail.remaining, cap: product.launchCustomerCap });
        if (err.code === 'sold_out' || err.code === 'qty_unavailable') throw new HttpError(409, err.code, { available: err.detail.available });
        if (err.code === 'live_check_used') throw new HttpError(400, 'invalid', { fields: { sku: 'sku_unknown' } });
      }
      throw err;
    }
  }
  if (!created) throw new Error('could not allocate an order number');
  if (created.replayed) return replay(ctx, created.view);

  const view = created.view;
  ctx.orderNo = view.orderNo;
  const started = await startPayment(ctx, view, view.payments[0]);
  if (!started.ok) throw providerUnavailable(env, started.view);
  return { status: 201, body: orderCreatedBody(env, started.view, started.next) };
}

/** Loads an order by public id and token; one 404 for both failures, so it reveals nothing. */
export async function loadByToken(ctx, publicId, token) {
  if (!PUBLIC_ID_RE.test(publicId ?? '') || !ctx.env.secrets.orderToken) throw new HttpError(404, 'not_found');
  const view = await ctx.store().getOrderByPublicId(publicId);
  const ok = verifyStatusToken(ctx.env.secrets.orderToken, publicId, token ?? '');
  if (!view || !ok) throw new HttpError(404, 'not_found');
  ctx.orderNo = view.orderNo;
  return view;
}

/**
 * Asks the provider for a payment's status and applies the answer (§8.3, §9.7).
 * Never throws for provider problems: they are logged and the order stays as it is.
 */
export async function checkPayment(ctx, view, payment, {
  source, actor = source, timeoutMs = 5000, afterVerifiedCallback = false, throttle = true, releaseOnFailure = false,
}) {
  const store = ctx.store();
  const now = ctx.now;
  if (throttle) {
    const won = await store.touchPaymentCheck(payment.id, now, STATUS_CHECK_INTERVAL_MS);
    if (!won) return { checked: false, view };
  } else {
    await store.touchPaymentCheck(payment.id, now, 0);
  }
  const provider = ctx.provider(view.provider);
  if (!provider) return { checked: false, view };
  let result;
  try {
    result = await provider.queryStatus(payment, { timeoutMs });
  } catch (err) {
    if (err instanceof ProviderError) ctx.log.warn({ msg: 'status_query_failed', orderNo: view.orderNo, code: err.code });
    else ctx.log.error({ msg: 'status_query_failed', orderNo: view.orderNo, err: describeError(err) });
    // After a verified callback, a failed query leaves the payment first in line for reconcile (05 §9.8).
    if (releaseOnFailure) await store.releasePaymentCheck(payment.id).catch(() => {});
    return { checked: false, error: err?.code ?? 'error', view };
  }
  const providerEnv = view.provider === 'leanx' ? (ctx.env.leanx.env === 'live' ? 'live' : 'test') : view.environment;
  const t = await runTransition(ctx, view.id, {
    type: 'status', paymentId: payment.id, result, environment: providerEnv, afterVerifiedCallback, actor,
  });
  await store.recordPaymentEvent({
    paymentId: payment.id,
    orderId: view.id,
    // The answer came from the status API; the callback only prompted the query.
    source: source === 'callback' ? 'status_query' : source,
    eventKey: `${view.provider}:q:${payment.providerRef}:${String(result.reported).slice(0, 40)}`,
    reportedStatus: String(result.reported).slice(0, 40),
    mappedState: result.state,
    amountSen: result.amountSen,
    outcome: t.applied ? t.outcome : `ignored:${t.reason}`,
    payload: result.raw ?? null,
    receivedAt: now,
  });
  return { checked: true, result, transition: t, view: t.view ?? view };
}

/** Expires an open order whose time has passed (read-time expiry, so it never depends on cron alone). */
export async function expireIfDue(ctx, view, actor = 'system') {
  if (!OPEN_STATUSES.includes(view.status) || ctx.now < view.expiresAt) return view;
  const t = await runTransition(ctx, view.id, { type: 'expire', actor });
  return t.view ?? view;
}

/**
 * Expires orders past expires_at (§9.9 reconcile step 2). A LeanX order with an open
 * attempt is checked first, so one that LeanX still reports pending is kept (up to 24 h).
 * Without provider checks (the storefront's sweep), such LeanX orders are skipped and do not
 * use up the limit: it looks further ahead and stops after `limit` orders it processed, so
 * abandoned bills at the front cannot keep a failed hold behind them from being freed.
 */
export async function expireDue(ctx, { limit = 50, started = Date.now(), checkProvider = true } = {}) {
  const store = ctx.store();
  const ids = await store.ordersToExpire(ctx.now, checkProvider ? limit : Math.min(limit * 10, 30));
  let expired = 0;
  let considered = 0;
  let processed = 0;
  for (const id of ids) {
    if (!checkProvider && processed >= limit) break;
    considered += 1;
    let view = await store.getOrderById(id);
    if (!view) continue;
    if (checkProvider && view.provider !== 'manual' && Date.now() - started < BUDGET_MS) {
      const last = view.payments.reduce((a, b) => (a && a.attempt > b.attempt ? a : b), null);
      if (last && ['initiated', 'pending', 'error'].includes(last.status)) {
        const r = await checkPayment(ctx, view, last, { source: 'reconcile', timeoutMs: 4000, throttle: true });
        view = r.view ?? view;
      }
    } else if (!checkProvider && view.provider !== 'manual') {
      const last = view.payments.reduce((a, b) => (a && a.attempt > b.attempt ? a : b), null);
      if (last && ['initiated', 'pending'].includes(last.status)) continue; // leave it for a run that can ask LeanX
    }
    processed += 1;
    const after = await expireIfDue(ctx, view, 'system');
    if (after.status === 'expired' && view.status !== 'expired') expired += 1;
  }
  return { due: considered, expired };
}

/** GET /api/orders/{publicId}: may run one status query (2.5 s) and read-time expiry. */
export async function readOrder(ctx, view) {
  let current = view;
  if (current.provider !== 'manual' && OPEN_STATUSES.includes(current.status)) {
    const last = latest(current.payments);
    if (last && ['initiated', 'pending', 'error'].includes(last.status)) {
      const r = await checkPayment(ctx, current, last, { source: 'status_query', timeoutMs: 2500 });
      current = r.view ?? current;
    }
  }
  current = await expireIfDue(ctx, current);
  return current;
}

/** POST /api/orders/{publicId}/retry (§9.7). */
export async function retryOrder(ctx, view, idempotencyKey) {
  const { env } = ctx;
  const t = await runTransition(ctx, view.id, { type: 'retry', idempotencyKey, actor: 'buyer' });
  if (!t.applied) {
    if (t.reason === 'replay') {
      const payment = t.view.payments.find((p) => p.idempotencyKey === idempotencyKey);
      const next = payment?.status === 'pending' && payment.paymentUrl && t.view.provider === 'leanx'
        ? { type: 'redirect', url: payment.paymentUrl } : { type: 'status' };
      return { status: 200, body: orderCreatedBody(env, t.view, next) };
    }
    const code = t.reason === 'already_paid' ? 'already_paid' : 'not_allowed';
    throw new HttpError(409, code, { status: t.view?.status ?? view.status });
  }
  const started = await startPayment(ctx, t.view, t.createdPayment);
  if (!started.ok) throw providerUnavailable(env, started.view);
  return { status: 200, body: orderCreatedBody(env, started.view, started.next) };
}

/** POST /api/orders/{publicId}/cancel: transfer orders only (§9.7). */
export async function cancelByBuyer(ctx, view) {
  const t = await runTransition(ctx, view.id, { type: 'buyer_cancel', actor: 'buyer' });
  if (!t.applied) {
    const code = t.reason === 'already_paid' ? 'already_paid' : 'not_allowed';
    throw new HttpError(409, code, { status: t.view?.status ?? view.status });
  }
  return t.view;
}
