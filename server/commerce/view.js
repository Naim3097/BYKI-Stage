// What the API shows: the storefront (05 §9.2) and an order's status (05 §9.7).
// The status view carries no name, phone or address (C11): anyone holding a bill link can
// reach the status page, so it reveals little.

import { isoMY } from '../lib/time.js';
import { maskEmail } from '../lib/text.js';
import { priceAt } from './pricing.js';
import { launchEndedAt, earlyAccessOn } from './store-state.js';
import { statusToken } from './tokens.js';
import { transferInstructions } from '../payments/manual.js';
import { OPEN_STATUSES } from './state-machine.js';
import { MINUTE } from '../lib/time.js';

/**
 * When the browser should ask again (05 §9.2): the next change of state or price.
 * - before_open: earlyAccessAt while early access is on and still ahead (C30), else opensAt.
 * - early_access: opensAt, or the end of the price window if that came first (it does not in the
 *   shipped config, where one launch price covers both).
 * - open: the end of the price window, or null.
 */
function nextChange(ctx, state, window) {
  const { config } = ctx;
  if (state === 'before_open') {
    const earlyAhead = earlyAccessOn(ctx.env, config) && ctx.now < config.sale.earlyAccessAt;
    return earlyAhead ? config.sale.earlyAccessAt : config.sale.opensAt;
  }
  if (state === 'early_access') return window.until == null ? config.sale.opensAt : Math.min(config.sale.opensAt, window.until);
  return window.until ?? null;
}

/**
 * The body of GET /api/store for a storefront result. early_access (C30) has the open body, the
 * price now included, plus opensAt. No state ever carries the early access code.
 */
export function storeBody(ctx, result, locale) {
  const { env, config } = ctx;
  if (result.state === 'closed') return { state: 'closed' };
  if (['paused', 'sold_out', 'all_reserved'].includes(result.state)) return { state: result.state };

  const product = config.products['byki-obd'];
  const at = result.priceAtMs;
  const window = priceAt(product, at);
  const shipping = {};
  for (const zone of ['west', 'east']) {
    const z = config.shipping[zone];
    shipping[zone] = z.feeSen == null ? null : { feeSen: z.feeSen, days: z.days };
  }
  const methods = env.paymentProvider === 'leanx'
    ? ['FPX']
    : env.paymentEnv === 'live' && !env.manual.duitnowId ? ['bank_transfer'] : ['bank_transfer', 'duitnow'];
  const ended = launchEndedAt(config, product, ctx.now);
  const body = {
    state: result.state,
    environment: env.paymentEnv,
    stateUntil: isoMY(nextChange(ctx, result.state, window)),
    product: {
      sku: 'byki-obd',
      name: product.name[locale] ?? product.name.en,
      priceSen: window.sen,
      priceRule: window.rule,
      priceUntil: isoMY(window.until ?? null),
      nextPriceSen: window.next?.sen ?? null,
      maxQty: config.maxQtyPerOrder,
      launchCustomerCap: window.rule === 'launch' ? product.launchCustomerCap : null,
    },
    shipping,
    dispatchWorkingDays: config.dispatchWorkingDays,
    deliveryNotice: config.deliveryNotice ? config.deliveryNotice[locale] ?? null : null,
    payment: { provider: env.paymentProvider, methods },
    pioneer: config.pioneer.enabled ? { cap: config.pioneer.cap, per: config.pioneer.per, from: isoMY(config.pioneer.from) } : null,
    launchEndedAt: ended ? isoMY(ended) : null,
    configVersion: config.version,
  };
  if (result.state === 'before_open') {
    body.opensAt = isoMY(config.sale.opensAt);
    body.earlyAccessAt = earlyAccessOn(env, config) ? isoMY(config.sale.earlyAccessAt) : null;
  }
  if (result.state === 'early_access') body.opensAt = isoMY(config.sale.opensAt);
  return body;
}

/** The status link: /checkout/status?order=<publicId>&t=<token>, or /ms/... for a Malay order (C11). */
export function statusPath(env, view) {
  const token = statusToken(env.secrets.orderToken, view.publicId);
  return `${view.locale === 'ms' ? '/ms' : ''}/checkout/status?order=${view.publicId}&t=${token}`;
}

function latest(payments) {
  return payments.reduce((a, b) => (a && a.attempt > b.attempt ? a : b), null);
}

export function trackingUrlFor(config, courier, trackingNo) {
  const match = config.couriers.find((c) => c.name === courier || c.id === courier);
  if (!match?.trackingUrl || !trackingNo) return null;
  return match.trackingUrl.replace('{tracking}', encodeURIComponent(trackingNo));
}

/** The body of GET /api/orders/{publicId}. */
export function orderStatusBody(ctx, view) {
  const { env, config } = ctx;
  const now = ctx.now;
  const last = latest(view.payments);
  const open = OPEN_STATUSES.includes(view.status);
  const canRetry = (view.status === 'failed' || (view.status === 'created' && last?.status === 'error'))
    && now < view.expiresAt && view.payments.length < config.limits.maxAttempts;
  const canCancel = view.provider === 'manual' && (view.status === 'created' || view.status === 'pending_payment');
  const resumeUrl = view.provider === 'leanx' && view.status === 'pending_payment' && now - view.createdAt < 30 * MINUTE
    && last?.status === 'pending' && last.paymentUrl ? last.paymentUrl : null;
  let transfer = null;
  if (view.provider === 'manual' && (view.status === 'created' || view.status === 'pending_payment')) {
    const t = transferInstructions(env, view);
    transfer = { ...t, payBy: isoMY(t.payBy) };
  }
  return {
    orderNo: view.orderNo,
    status: view.status,
    fulfilment: view.fulfilment,
    environment: view.environment,
    provider: view.provider,
    locale: view.locale,
    items: view.items.map((i) => ({ sku: i.sku, name: i.name, quantity: i.quantity, unitPriceSen: i.unitPriceSen })),
    deliveryZone: view.deliveryZone,
    subtotalSen: view.subtotalSen,
    deliverySen: view.deliverySen,
    totalSen: view.totalSen,
    paidSen: view.paidSen,
    refundedSen: view.refundedSen,
    emailMasked: maskEmail(view.email),
    createdAt: isoMY(view.createdAt),
    expiresAt: isoMY(view.expiresAt),
    paidAt: view.status === 'paid' || view.status === 'refunded' ? isoMY(view.paidAt) : null,
    pendingSince: isoMY(view.pendingSince),
    cancelledAt: isoMY(view.cancelledAt),
    refundedAt: isoMY(view.refundedAt),
    actions: { retry: canRetry, cancel: canCancel, resumeUrl },
    transfer,
    pioneerNo: view.pioneerNumbers?.[0] ?? null,
    shipment: view.fulfilment === 'shipped'
      ? { courier: view.courier, trackingNo: view.trackingNo, trackingUrl: trackingUrlFor(config, view.courier, view.trackingNo), shippedAt: isoMY(view.shippedAt) }
      : null,
    dispatchWorkingDays: config.dispatchWorkingDays,
    deliveryDays: config.shipping[view.deliveryZone]?.days ?? null,
    checkAgainAfterMs: open ? 3000 : null,
  };
}

/** The body answered when an order is created, replayed or retried (05 §9.3). */
export function orderCreatedBody(env, view, next) {
  return {
    orderNo: view.orderNo,
    publicId: view.publicId,
    token: statusToken(env.secrets.orderToken, view.publicId),
    status: view.status,
    statusUrl: statusPath(env, view),
    next,
  };
}
