// Admin order endpoints (05-commerce-architecture.md §9.9, §11.5).
// Every write goes through the state machine with the actor label and the action id, so
// it is audited in order_events and a double click records once.

import { HttpError } from '../lib/errors.js';
import { normalizeText, hasForbiddenChars } from '../lib/text.js';
import { isoMY, dateKeyMY } from '../lib/time.js';
import { isSen } from '../lib/money.js';
import { normalizeOrderNo, ORDER_NO_RE } from '../commerce/tokens.js';
import { validateName, validatePhone, validateAddress } from '../commerce/validate.js';
import { CUSTOMER_EMAIL_KINDS, OPEN_STATUSES } from '../commerce/state-machine.js';
import { runTransition, checkPayment } from '../commerce/orders.js';
import { trackingUrlFor } from '../commerce/view.js';
import { VIEWS } from '../storage/common.js';
import { STATES } from '../commerce/shipping.js';

const REFUND_METHODS = ['leanx_portal', 'bank_transfer', 'other'];

function shortText(value, max, { required = false } = {}) {
  if (value == null || value === '') return required ? { error: 'required' } : { value: null };
  if (typeof value !== 'string') return { error: 'format' };
  const text = normalizeText(value);
  if (!text) return required ? { error: 'required' } : { value: null };
  if (text.length > max || hasForbiddenChars(text)) return { error: 'format' };
  return { value: text };
}

function invalid(fields) {
  return new HttpError(400, 'invalid', { fields });
}

/** The order as staff see it: personal data included, payment links and raw bodies left out. */
function adminOrder(ctx, view) {
  if (!view) return null;
  return {
    orderNo: view.orderNo,
    status: view.status,
    reviewReason: view.reviewReason,
    fulfilment: view.fulfilment,
    environment: view.environment,
    provider: view.provider,
    locale: view.locale,
    configVersion: view.configVersion,
    priceRule: view.priceRule,
    items: view.items.map((i) => ({ sku: i.sku, name: i.name, quantity: i.quantity, unitPriceSen: i.unitPriceSen, lineTotalSen: i.lineTotalSen })),
    subtotalSen: view.subtotalSen,
    deliverySen: view.deliverySen,
    totalSen: view.totalSen,
    paidSen: view.paidSen,
    refundedSen: view.refundedSen,
    deliveryZone: view.deliveryZone,
    customer: view.personalDataErasedAt ? null : {
      name: view.customerName,
      email: view.email,
      phone: view.phoneE164,
      address: {
        line1: view.addressLine1, line2: view.addressLine2, postcode: view.postcode, city: view.city,
        state: view.stateCode, stateName: STATES[view.stateCode]?.en ?? null,
      },
    },
    personalDataErasedAt: isoMY(view.personalDataErasedAt),
    termsVersion: view.termsVersion,
    privacyVersion: view.privacyVersion,
    deviceClass: view.deviceClass,
    stockState: view.stockState,
    createdAt: isoMY(view.createdAt),
    expiresAt: isoMY(view.expiresAt),
    pendingSince: isoMY(view.pendingSince),
    paidAt: isoMY(view.paidAt),
    cancelledAt: isoMY(view.cancelledAt),
    refundedAt: isoMY(view.refundedAt),
    shippedAt: isoMY(view.shippedAt),
    courier: view.courier,
    trackingNo: view.trackingNo,
    trackingUrl: trackingUrlFor(ctx.config, view.courier, view.trackingNo),
    pioneerNumbers: view.pioneerNumbers ?? [],
    payments: view.payments.map((p) => ({
      attempt: p.attempt,
      provider: p.provider,
      reference: p.providerRef,
      billNo: p.providerBillNo,
      invoiceNo: p.providerInvoiceNo,
      status: p.status,
      amountSen: p.amountSen,
      paidAmountSen: p.paidAmountSen,
      method: p.method,
      bank: p.bank,
      bankRef: p.bankRef,
      feeSen: p.feeSen,
      feeByCustomer: p.feeByCustomer,
      createdAt: isoMY(p.createdAt),
      confirmedAt: isoMY(p.confirmedAt),
      lastCheckedAt: isoMY(p.lastCheckedAt),
      checkCount: p.checkCount,
    })),
    actions: allowedActions(view),
  };
}

/**
 * The actions the admin page offers in the current state (§11.5). The server checks again.
 * A review with no money recorded (for example a LeanX status word the adapter does not know) has two exits
 * (plan build P0-A): mark paid, for a LeanX payment staff can see in the LeanX portal, and cancel, which frees the
 * unit when the portal shows no successful payment.
 */
export function allowedActions(view) {
  const open = OPEN_STATUSES.includes(view.status);
  const hasDuplicate = view.payments.some((p) => p.status === 'duplicate');
  const noMoneyReview = view.status === 'needs_review' && !(view.paidSen > 0);
  const anyAttempt = (states) => view.payments.some((p) => states.includes(p.status));
  return {
    markPaid: (view.provider === 'manual' || view.provider === 'leanx')
      && (open || view.status === 'expired' || view.status === 'cancelled'
        || (view.provider === 'leanx' && noMoneyReview && !anyAttempt(['duplicate', 'refunded']))),
    accept: view.status === 'needs_review' && view.paidSen > 0,
    refund: view.status === 'paid' || (view.status === 'needs_review' && view.paidSen > view.refundedSen) || hasDuplicate,
    cancel: open || (noMoneyReview && !anyAttempt(['paid', 'duplicate', 'refunded'])),
    recheck: view.provider !== 'manual' && view.payments.length > 0,
    resendEmail: !view.personalDataErasedAt,
    correctDetails: view.status === 'paid' && view.fulfilment === 'unfulfilled' && !view.personalDataErasedAt,
    markShipped: view.status === 'paid' && view.fulfilment === 'unfulfilled',
    note: !view.personalDataErasedAt,
  };
}

function rowOut(r) {
  return {
    ...r,
    createdAt: isoMY(r.createdAt),
    paidAt: isoMY(r.paidAt),
    expiresAt: isoMY(r.expiresAt),
    shippedAt: isoMY(r.shippedAt),
  };
}

/** GET /api/admin/orders?view=&q=&status=&cursor= */
export async function listOrders(ctx, url) {
  const view = url.searchParams.get('view') ?? 'needs_action';
  if (!VIEWS.includes(view)) throw invalid({ view: 'unknown' });
  const q = (url.searchParams.get('q') ?? '').slice(0, 120);
  const status = url.searchParams.get('status') || null;
  const cursor = url.searchParams.get('cursor') || null;
  const result = await ctx.store().listOrders({ view, q, status }, cursor, 50);
  return { rows: result.rows.map(rowOut), next: result.next };
}

async function loadOrder(ctx, rawOrderNo) {
  const orderNo = normalizeOrderNo(rawOrderNo);
  if (!orderNo || !ORDER_NO_RE.test(orderNo)) throw new HttpError(404, 'not_found');
  const detail = await ctx.store().getOrderDetail(orderNo);
  if (!detail) throw new HttpError(404, 'not_found');
  ctx.orderNo = orderNo;
  return detail;
}

/** GET /api/admin/orders/{orderNo} */
export async function orderDetail(ctx, rawOrderNo) {
  const detail = await loadOrder(ctx, rawOrderNo);
  return {
    order: adminOrder(ctx, detail.view),
    events: detail.events.map((e) => ({ at: isoMY(e.at), actor: e.actor, action: e.action, fromStatus: e.fromStatus, toStatus: e.toStatus, detail: e.detail })),
    paymentEvents: detail.paymentEvents.map((e) => ({
      at: isoMY(e.receivedAt), source: e.source, signatureOk: e.signatureOk, reportedStatus: e.reportedStatus,
      mappedState: e.mappedState, amountSen: e.amountSen, outcome: e.outcome,
    })),
    emails: detail.emails.map((m) => ({ ...m, createdAt: isoMY(m.createdAt), sentAt: isoMY(m.sentAt) })),
  };
}

function parseMarkPaid(ctx, body) {
  const fields = {};
  if (!isSen(body.amountSen, { min: 1 })) fields.amountSen = 'format';
  const ref = shortText(body.bankRef, 80, { required: true });
  if (ref.error) fields.bankRef = ref.error;
  let receivedOn = null;
  if (typeof body.receivedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.receivedOn) || Number.isNaN(Date.parse(`${body.receivedOn}T00:00:00+08:00`))) {
    fields.receivedOn = 'format';
  } else if (body.receivedOn > dateKeyMY(ctx.now)) {
    fields.receivedOn = 'future';
  } else receivedOn = body.receivedOn;
  if (Object.keys(fields).length) throw invalid(fields);
  return { type: 'admin_mark_paid', amountSen: body.amountSen, bankRef: ref.value, receivedOn };
}

function parseShip(body) {
  const fields = {};
  const courier = shortText(body.courier, 60, { required: true });
  if (courier.error) fields.courier = courier.error;
  const tracking = shortText(body.trackingNo, 60, { required: true });
  if (tracking.error) fields.trackingNo = tracking.error;
  else if (!/^[A-Za-z0-9 -]+$/.test(tracking.value)) fields.trackingNo = 'format';
  if (Object.keys(fields).length) throw invalid(fields);
  return { type: 'admin_ship', courier: courier.value, trackingNo: tracking.value.replace(/\s+/g, '') };
}

function parseCorrect(view, body) {
  const fields = {};
  const patch = {};
  const changed = [];
  const unknown = Object.keys(body).filter((k) => !['name', 'phone', 'address'].includes(k));
  for (const k of unknown) fields[k] = 'unknown_key';
  if (body.name !== undefined) {
    const r = validateName(body.name);
    if (r.error) fields.name = r.error;
    else if (r.value !== view.customerName) {
      patch.customerName = r.value;
      changed.push('name');
    }
  }
  if (body.phone !== undefined) {
    const r = validatePhone(body.phone);
    if (r.error) fields.phone = r.error;
    else if (r.value !== view.phoneE164) {
      patch.phoneE164 = r.value;
      changed.push('phone');
    }
  }
  if (body.address !== undefined) {
    const r = validateAddress(body.address, 'address');
    if (!r.value) Object.assign(fields, r.fields);
    else {
      const a = r.value;
      const map = { addressLine1: a.line1, addressLine2: a.line2, postcode: a.postcode, city: a.city, stateCode: a.stateCode };
      for (const [k, v] of Object.entries(map)) {
        if (v !== view[k]) {
          patch[k] = v;
          changed.push(k);
        }
      }
      patch.deliveryZone = a.zone;
    }
  }
  if (Object.keys(fields).length) throw invalid(fields);
  if (!changed.length) throw invalid({ body: 'no_change' });
  return { type: 'admin_correct', patch, changed };
}

function parseRefund(body) {
  const fields = {};
  if (!isSen(body.amountSen, { min: 1 })) fields.amountSen = 'format';
  if (!REFUND_METHODS.includes(body.method)) fields.method = 'unknown';
  const reference = shortText(body.reference, 80);
  if (reference.error) fields.reference = reference.error;
  const note = shortText(body.note, 200);
  if (note.error) fields.note = note.error;
  const paymentRef = shortText(body.paymentRef, 20);
  if (paymentRef.error) fields.paymentRef = paymentRef.error;
  if (Object.keys(fields).length) throw invalid(fields);
  return {
    type: 'admin_refund', amountSen: body.amountSen, method: body.method, reference: reference.value, note: note.value,
    paymentRef: paymentRef.value,
  };
}

/** The body keys each action accepts; anything else is refused, as on the order form. */
const ACTION_KEYS = {
  'mark-paid': ['amountSen', 'bankRef', 'receivedOn'],
  'mark-shipped': ['courier', 'trackingNo'],
  'correct-details': ['name', 'phone', 'address'],
  cancel: ['reason'],
  refund: ['amountSen', 'method', 'reference', 'note', 'paymentRef'],
  resolve: ['action'],
  'resend-email': ['kind'],
  recheck: [],
  note: ['text'],
};

const REFUSAL_CODES = new Set(['already_paid', 'already_shipped', 'not_allowed', 'zone_change', 'erased', 'no_stock',
  'no_payment_recorded', 'refund_exceeds_paid', 'refund_must_be_full', 'amount_mismatch', 'unknown_payment']);

/** POST /api/admin/orders/{orderNo}/{action} */
export async function orderAction(ctx, rawOrderNo, action, body, auth) {
  if (!Object.hasOwn(ACTION_KEYS, action)) throw new HttpError(404, 'not_found');
  const detail = await loadOrder(ctx, rawOrderNo);
  const view = detail.view;
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const unknown = Object.keys(b).filter((k) => !ACTION_KEYS[action].includes(k));
  if (unknown.length) throw invalid(Object.fromEntries(unknown.map((k) => [k, 'unknown_key'])));
  let event;
  switch (action) {
    case 'mark-paid': event = parseMarkPaid(ctx, b); break;
    case 'mark-shipped': event = parseShip(b); break;
    case 'correct-details': event = parseCorrect(view, b); break;
    case 'cancel': {
      const reason = shortText(b.reason, 200);
      if (reason.error) throw invalid({ reason: reason.error });
      event = { type: 'admin_cancel', reason: reason.value };
      break;
    }
    case 'refund': event = parseRefund(b); break;
    case 'resolve':
      if (b.action !== 'accept') throw invalid({ action: 'unknown' });
      event = { type: 'admin_accept' };
      break;
    case 'resend-email':
      if (!CUSTOMER_EMAIL_KINDS.includes(b.kind)) throw invalid({ kind: 'unknown' });
      event = { type: 'admin_resend', kind: b.kind };
      break;
    case 'note': {
      // Append-only (plan build P1-D): kept as an order event, so it stays after the personal data is erased.
      const text = shortText(b.text, 500, { required: true });
      if (text.error) throw invalid({ text: text.error });
      event = { type: 'admin_note', text: text.value };
      break;
    }
    case 'recheck':
      return recheck(ctx, view, auth);
    default:
      throw new HttpError(404, 'not_found');
  }
  const result = await runTransition(ctx, view.id, { ...event, actor: auth.actor, actionKey: auth.actionKey }, { actionKey: auth.actionKey });
  if (result.duplicateAction) return { ok: true, duplicate: true, order: adminOrder(ctx, result.view) };
  if (!result.applied) {
    const code = REFUSAL_CODES.has(result.reason) ? result.reason : 'not_allowed';
    throw new HttpError(409, code, { status: result.view?.status ?? view.status, reason: result.reason });
  }
  ctx.log.info({ msg: 'admin_action', action, orderNo: view.orderNo, actor: auth.actor, outcome: result.outcome });
  return { ok: true, outcome: result.outcome, order: adminOrder(ctx, result.view) };
}

/** POST .../recheck: runs queryStatus now for the latest attempt (LeanX orders). */
async function recheck(ctx, view, auth) {
  if (view.provider === 'manual') throw new HttpError(409, 'not_allowed', { status: view.status, reason: 'manual_has_no_status' });
  const last = view.payments.reduce((a, b) => (a && a.attempt > b.attempt ? a : b), null);
  if (!last) throw new HttpError(409, 'not_allowed', { status: view.status, reason: 'no_payment' });
  const r = await checkPayment(ctx, view, last, { source: 'admin', actor: auth.actor, timeoutMs: 8000, throttle: false });
  if (!r.checked) throw new HttpError(502, 'provider_unavailable', { reason: r.error ?? 'not_checked' });
  return {
    ok: true,
    reported: r.result?.reported ?? null,
    mappedState: r.result?.state ?? null,
    outcome: r.transition?.applied ? r.transition.outcome : `ignored:${r.transition?.reason ?? 'none'}`,
    order: adminOrder(ctx, r.view),
  };
}
