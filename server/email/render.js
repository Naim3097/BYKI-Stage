// Renders an outbox row at send time from the current order row, so the outbox holds no
// copy of anyone's personal data (05-commerce-architecture.md §11.1).

import { TEMPLATES, STAFF_KINDS } from './templates/index.js';
import { publicOrigin } from '../commerce/origin.js';
import { statusPath, trackingUrlFor } from '../commerce/view.js';
import { transferInstructions } from '../payments/manual.js';
import { ordersCsv } from '../commerce/csv.js';
import { dateKeyMY } from '../lib/time.js';

const DEV_FROM = 'BYKI (development) <orders@byki.invalid>';

function seller(site) {
  return {
    company: site?.company || 'BYKI Auto Tech Sdn Bhd',
    registration: site?.registration || '',
    address: site?.address || '',
    email: site?.email || '',
    phone: site?.phone || site?.whatsapp || '',
  };
}

function links(origin, lang) {
  const prefix = `${origin}${lang === 'ms' ? '/ms' : ''}`;
  return {
    terms: `${prefix}/terms`,
    returns: `${prefix}/returns`,
    warranty: `${prefix}/warranty`,
    privacy: `${prefix}/privacy`,
    shipping: `${prefix}/shipping`,
    guide: `${prefix}/guide#start`,
    support: `${prefix}/support`,
  };
}

/** The values a template needs, from the order view. */
export function orderData(ctx, view, row) {
  const { env, config, site } = ctx;
  const origin = publicOrigin(env, ctx.requestOrigin) ?? '';
  const lang = row.toRole === 'customer' ? view.locale : 'en';
  const product = config.products[view.items[0]?.sku];
  return {
    lang,
    orderNo: view.orderNo,
    environment: view.environment,
    provider: view.provider,
    statusUrl: env.secrets.orderToken && origin ? `${origin}${statusPath(env, view)}` : null,
    adminUrl: `${origin}/admin?order=${encodeURIComponent(view.orderNo)}`,
    links: links(origin, lang),
    items: view.items,
    totalSen: view.totalSen,
    paidSen: view.paidSen || view.totalSen,
    deliverySen: view.deliverySen,
    zone: view.deliveryZone,
    zoneDays: product?.noDelivery ? null : config.shipping[view.deliveryZone]?.days ?? null,
    dispatchDays: config.dispatchWorkingDays,
    noDelivery: Boolean(product?.noDelivery),
    address: view.personalDataErasedAt ? null : {
      name: view.customerName, phone: view.phoneE164, line1: view.addressLine1, line2: view.addressLine2,
      postcode: view.postcode, city: view.city, state: view.stateCode,
    },
    pioneerNumbers: view.pioneerNumbers ?? [],
    createdAt: view.createdAt,
    paidAt: view.paidAt ?? ctx.now,
    expiresAt: view.expiresAt,
    cancelledAt: view.cancelledAt ?? ctx.now,
    transfer: view.provider === 'manual' ? transferInstructions(env, view) : null,
    shipment: view.fulfilment === 'shipped'
      ? { courier: view.courier, trackingNo: view.trackingNo, trackingUrl: trackingUrlFor(config, view.courier, view.trackingNo), shippedAt: view.shippedAt }
      : null,
    refund: row.payload?.amountSen != null ? { amountSen: row.payload.amountSen, at: row.payload.at ?? ctx.now } : null,
    seller: seller(site),
    supportEmail: site?.email || env.email.replyTo || null,
    payload: row.payload ?? null,
    now: ctx.now,
  };
}

/**
 * @returns {Promise<{ message: import('./types.js').EmailMessage } | { cancel: string }>}
 */
export async function renderOutboxRow(ctx, row) {
  const { env } = ctx;
  const template = TEMPLATES[row.kind];
  if (!template) return { cancel: 'unknown_kind' };
  const from = env.email.from ?? DEV_FROM;
  const replyTo = env.email.replyTo ?? (ctx.site?.email || null);
  const origin = publicOrigin(env, ctx.requestOrigin) ?? '';

  if (row.kind === 'daily_digest') {
    const to = [...new Set([...env.email.fulfilmentEmails, ...env.email.ownerEmails])];
    if (!to.length) return { cancel: 'no_recipient' };
    const counts = await ctx.store().digestCounts(ctx.now);
    const attachCsv = env.email.digestAttachCsv;
    const rendered = template.en({
      counts, attachCsv, environment: env.paymentEnv, adminUrl: `${origin}/admin`, dateLabel: row.payload?.date ?? dateKeyMY(ctx.now),
    });
    let attachments = [];
    if (attachCsv) {
      const rows = await ctx.store().exportRows({ unshippedPaid: true });
      attachments = [{
        filename: `byki-orders-to-ship-${row.payload?.date ?? dateKeyMY(ctx.now)}.csv`,
        content: Buffer.from(ordersCsv(rows), 'utf8').toString('base64'),
        contentType: 'text/csv',
      }];
    }
    return { message: { to, from, replyTo, ...rendered, attachments, idempotencyKey: row.dedupeKey } };
  }

  if (row.kind === 'alert') {
    const to = env.email.ownerEmails;
    if (!to.length) return { cancel: 'no_recipient' };
    const rendered = template.en({ payload: row.payload, environment: env.paymentEnv, adminUrl: `${origin}/admin`, now: ctx.now });
    return { message: { to, from, replyTo, ...rendered, idempotencyKey: row.dedupeKey } };
  }

  const view = row.orderId ? await ctx.store().getOrderById(row.orderId) : null;
  if (!view) return { cancel: 'no_order' };
  if (view.personalDataErasedAt) return { cancel: 'erased' };
  let to;
  if (row.toRole === 'customer') to = view.email ? [view.email] : [];
  else if (row.toRole === 'fulfilment') to = env.email.fulfilmentEmails;
  else to = env.email.ownerEmails;
  if (!to.length) return { cancel: 'no_recipient' };
  const d = orderData(ctx, view, row);
  const lang = STAFF_KINDS.includes(row.kind) ? 'en' : d.lang;
  const render = template[lang] ?? template.en;
  const rendered = render(d);
  return { message: { to, from, replyTo, ...rendered, idempotencyKey: row.dedupeKey } };
}
