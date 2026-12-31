// The order state machine (05-commerce-architecture.md §4).
//
// decide() is pure: it reads the locked order (with its items, payments and stock row),
// an event and the time, and returns either a plan or a refusal. The store applies a
// plan atomically in one transaction that locks the order row (§10.1 `transition`).
// A refusal changes nothing; the caller records it.
//
// Rules enforced here (§4.2):
// - `paid` is reached only from a provider status answer or an admin action, never from
//   a callback's own claim and never from the browser. There is no event for either.
// - A stale event (for an attempt already past that state) is ignored.
// - `refunded` never returns stock: returned units are checked by hand.
// - A test order ignores live provider answers, and the reverse.
//
// Deviations from the §4.2 table, each noted in docs/revamp/05b-backend-notes.md:
// - Admin "mark paid" on an expired or cancelled transfer goes to needs_review, as §8.2
//   and §14.3 (scenario 9) say, not straight to paid as one table row says.
// - Admin "mark paid" on a needs_review order is refused: "Accept" is the action for it,
//   so the same money cannot be recorded twice. One exception (31 December 2026): a LeanX
//   review with no money recorded (an unknown status word, or a paid answer whose amount
//   could not be read) can be marked paid from what the LeanX portal shows, so it is not a
//   dead end. Such a review can also be cancelled, which frees its unit.
// - A retry keeps the order `failed` (or `created`) until the provider accepts the new
//   attempt; then it moves to `pending_payment`, as the table's end state says.
// - The provider-failure guard is "fewer than maxAttempts attempts" (5), not "under 3".
// - A verified SUCCESS callback whose status answer is a value the adapter does not know
//   sends an open order to needs_review (`unknown_status`) rather than leaving it.

export const STATUSES = ['created', 'pending_payment', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'needs_review'];
export const OPEN_STATUSES = ['created', 'pending_payment', 'failed'];
const OPEN = new Set(OPEN_STATUSES);
const PAYABLE_ATTEMPT = ['initiated', 'pending', 'failed', 'error', 'expired'];
// How the admin saw the money: the bank statement (manual) or the LeanX portal (leanx).
const MARK_PAID_METHOD = { manual: 'bank_transfer', leanx: 'leanx_portal' };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const CUSTOMER_EMAIL_KINDS = [
  'order_received_transfer', 'payment_received', 'payment_pending', 'review_started',
  'order_expired', 'order_cancelled', 'order_shipped', 'refund_recorded',
];

function line(order) {
  const item = order.items?.[0];
  return { sku: item?.sku ?? null, quantity: item?.quantity ?? 0 };
}

function isStocked(order, config) {
  const { sku } = line(order);
  return Boolean(sku && config.products[sku]?.stocked !== false && config.products[sku]);
}

function latestPayment(payments) {
  return payments.reduce((a, b) => (a && a.attempt > b.attempt ? a : b), null);
}

function refuse(reason, extra = {}) {
  return { ok: false, reason, outcome: `ignored:${reason}`, ...extra };
}

function email(kind, order, { toRole = 'customer', dedupe = null, payload = null } = {}) {
  return {
    kind,
    toRole,
    locale: toRole === 'customer' ? order.locale : 'en',
    dedupeKey: dedupe ?? `${kind}:${order.orderNo}`,
    payload,
  };
}

function build(order, to, actor, parts) {
  return {
    ok: true,
    outcome: parts.outcome ?? (to === order.status ? `applied:${parts.action ?? 'update'}` : `applied:${to}`),
    plan: {
      from: order.status,
      to,
      order: parts.order ?? {},
      payment: parts.payment ?? null,
      expireOpenPayments: Boolean(parts.expireOpenPayments),
      newPayment: parts.newPayment ?? null,
      stock: parts.stock ?? null,
      pioneer: parts.pioneer ?? null,
      event: {
        actor,
        action: parts.action ?? (to === order.status ? 'update' : 'transition'),
        fromStatus: order.status,
        toStatus: to,
        detail: parts.detail ?? null,
        actionKey: parts.actionKey ?? null,
      },
      emails: parts.emails ?? [],
    },
  };
}

/**
 * The stock and Pemandu Perintis parts of reaching `paid`, or a refusal when a released
 * reservation cannot be taken again.
 */
function paidEffects(order, stock, config, now) {
  const { sku, quantity } = line(order);
  const stocked = isStocked(order, config);
  let stockOp = null;
  if (stocked) {
    if (order.stockState === 'reserved') stockOp = { op: 'reserve_to_sold', sku, quantity };
    else if (order.stockState === 'released' || order.stockState === 'none') {
      const available = stock ? stock.sellLimit - stock.reserved - stock.sold : 0;
      if (available < quantity) return { noStock: true };
      stockOp = { op: 'take_sold', sku, quantity };
    }
  }
  const p = config.pioneer;
  const pioneer = stocked && p.enabled && now >= p.from
    ? { op: 'assign', cap: p.cap, units: p.per === 'unit' ? quantity : 1 }
    : null;
  return { stockOp, pioneer, stockState: stocked ? 'sold' : order.stockState };
}

function paidPlan(order, stock, config, now, actor, extra) {
  const fx = paidEffects(order, stock, config, now);
  if (fx.noStock) return null;
  return build(order, 'paid', actor, {
    order: { status: 'paid', reviewReason: null, paidSen: extra.paidSen, paidAt: extra.paidAt ?? now, stockState: fx.stockState },
    payment: extra.payment ?? null,
    stock: fx.stockOp,
    pioneer: fx.pioneer,
    emails: [email('payment_received', order), email('fulfilment_new_order', order, { toRole: 'fulfilment' })],
    detail: extra.detail ?? null,
    actionKey: extra.actionKey ?? null,
  });
}

function reviewPlan(order, reason, actor, extra) {
  return build(order, 'needs_review', actor, {
    order: { status: 'needs_review', reviewReason: reason, ...(extra.order ?? {}) },
    payment: extra.payment ?? null,
    emails: order.status === 'needs_review' ? [] : [email('review_started', order)],
    detail: { reason, ...(extra.detail ?? {}) },
    actionKey: extra.actionKey ?? null,
    outcome: `needs_review:${reason}`,
  });
}

/**
 * @param {{ order: Object, payments: Object[], stock: { sellLimit: number, reserved: number, sold: number }|null }} locked
 * @param {Object} event
 * @param {number} now  milliseconds
 * @param {Object} config  normalised commerce config
 * @returns {{ ok: true, plan: Object, outcome: string } | { ok: false, reason: string, outcome: string }}
 */
export function decide(locked, event, now, config) {
  const { order, payments = [], stock = null } = locked;
  const actor = event.actor ?? 'system';
  const findPayment = (id) => payments.find((p) => p.id === id) ?? null;

  switch (event.type) {
    case 'provider_accepted': {
      const payment = findPayment(event.paymentId);
      if (!payment || payment.status !== 'initiated') return refuse('stale');
      if (order.status !== 'created' && order.status !== 'failed') return refuse('not_allowed');
      const manual = order.provider === 'manual';
      return build(order, 'pending_payment', actor, {
        order: { status: 'pending_payment', pendingSince: now },
        payment: {
          id: payment.id,
          from: ['initiated'],
          set: { status: 'pending', providerBillNo: event.billNo ?? null, paymentUrl: event.paymentUrl ?? null },
        },
        emails: manual ? [email('order_received_transfer', order)] : [],
        detail: { attempt: payment.attempt },
      });
    }

    case 'provider_failed': {
      const payment = findPayment(event.paymentId);
      if (!payment || payment.status !== 'initiated') return refuse('stale');
      return build(order, order.status, actor, {
        action: 'payment_error',
        payment: { id: payment.id, from: ['initiated'], set: { status: 'error' } },
        detail: {
          attempt: payment.attempt, code: String(event.code ?? 'unknown').slice(0, 60),
          // The payment page host LeanX gave, when it was refused: the host only, never the URL.
          ...(event.host ? { host: String(event.host).slice(0, 100) } : {}),
        },
        outcome: 'applied:payment_error',
      });
    }

    case 'status':
      return decideStatus(locked, event, now, config, actor, findPayment);

    case 'expire': {
      if (!OPEN.has(order.status)) return refuse('not_open');
      if (now < order.expiresAt) return refuse('not_due');
      const { sku, quantity } = line(order);
      return build(order, 'expired', actor, {
        order: { status: 'expired', stockState: order.stockState === 'reserved' ? 'released' : order.stockState },
        stock: order.stockState === 'reserved' ? { op: 'release', sku, quantity } : null,
        expireOpenPayments: true,
        emails: order.provider === 'manual' ? [email('order_expired', order)] : [],
      });
    }

    case 'buyer_cancel': {
      if (order.provider !== 'manual') return refuse('not_allowed');
      if (order.status !== 'created' && order.status !== 'pending_payment') {
        return refuse(order.status === 'paid' ? 'already_paid' : 'not_allowed');
      }
      return cancelPlan(order, actor, now, {});
    }

    case 'retry': {
      if (payments.some((p) => p.idempotencyKey && p.idempotencyKey === event.idempotencyKey)) return refuse('replay');
      if (order.status === 'paid' || order.status === 'refunded') return refuse('already_paid');
      if (order.status !== 'failed' && order.status !== 'created') return refuse('not_allowed');
      if (now >= order.expiresAt) return refuse('expired');
      const last = latestPayment(payments);
      if (last && last.status !== 'failed' && last.status !== 'error') return refuse('not_allowed');
      if (payments.length >= config.limits.maxAttempts) return refuse('attempts_exhausted');
      return build(order, order.status, actor, {
        action: 'retry',
        newPayment: { provider: order.provider, amountSen: order.totalSen, idempotencyKey: event.idempotencyKey ?? null },
        detail: { attempt: payments.length + 1 },
        outcome: 'applied:retry',
      });
    }

    case 'admin_mark_paid': {
      const method = Object.hasOwn(MARK_PAID_METHOD, order.provider) ? MARK_PAID_METHOD[order.provider] : null;
      if (!method) return refuse('not_allowed');
      if (order.status === 'paid' || order.status === 'refunded') return refuse('already_paid');
      const review = order.status === 'needs_review';
      // A review is closed this way only for LeanX, and only while no money is recorded on it.
      if (review && (order.provider !== 'leanx' || order.paidSen > 0
        || payments.some((p) => p.status === 'duplicate' || p.status === 'refunded'))) return refuse('not_allowed');
      const payment = latestPayment(payments);
      // A LeanX "paid" answer whose amount could not be read left the attempt paid with no amount.
      const paidNoAmount = review && payment?.status === 'paid' && payment.paidAmountSen == null;
      if (!payment || !(PAYABLE_ATTEMPT.includes(payment.status) || paidNoAmount)) return refuse('not_allowed');
      const paymentPatch = {
        id: payment.id,
        from: paidNoAmount ? [...PAYABLE_ATTEMPT, 'paid'] : PAYABLE_ATTEMPT,
        set: {
          status: 'paid', paidAmountSen: event.amountSen, method, bankRef: event.bankRef ?? null,
          confirmedAt: now,
        },
      };
      const detail = { attempt: payment.attempt, amountSen: event.amountSen, receivedOn: event.receivedOn ?? null, method };
      if (order.status === 'expired' || order.status === 'cancelled') {
        return reviewPlan(order, order.status === 'expired' ? 'paid_after_expiry' : 'paid_after_cancel', actor, {
          payment: paymentPatch, order: { paidSen: event.amountSen, paidAt: now }, detail, actionKey: event.actionKey,
        });
      }
      if (!OPEN.has(order.status) && !review) return refuse('not_allowed');
      if (event.amountSen !== order.totalSen) {
        return reviewPlan(order, 'amount_mismatch', actor, {
          payment: paymentPatch, order: { paidSen: event.amountSen, paidAt: now }, detail, actionKey: event.actionKey,
        });
      }
      const plan = paidPlan(order, stock, config, now, actor, {
        paidSen: event.amountSen, payment: paymentPatch, detail, actionKey: event.actionKey,
      });
      return plan ?? reviewPlan(order, 'no_stock', actor, {
        payment: paymentPatch, order: { paidSen: event.amountSen, paidAt: now }, detail, actionKey: event.actionKey,
      });
    }

    case 'admin_accept': {
      if (order.status !== 'needs_review') return refuse(order.status === 'paid' ? 'already_paid' : 'not_allowed');
      if (!(order.paidSen > 0)) return refuse('no_payment_recorded');
      const plan = paidPlan(order, stock, config, now, actor, {
        paidSen: order.paidSen, paidAt: order.paidAt ?? now, detail: { accepted: order.reviewReason }, actionKey: event.actionKey,
      });
      return plan ?? refuse('no_stock');
    }

    case 'admin_refund':
      return decideRefund(locked, event, now, actor);

    case 'admin_cancel': {
      // A review with no money recorded and no attempt paid can be closed too (the LeanX portal shows no
      // payment). Reconcile still asks LeanX about the expired attempts, so a late success becomes a
      // paid_after_cancel review.
      const reviewNoMoney = order.status === 'needs_review' && !(order.paidSen > 0)
        && !payments.some((p) => p.status === 'paid' || p.status === 'duplicate' || p.status === 'refunded');
      if (!OPEN.has(order.status) && !reviewNoMoney) return refuse(order.status === 'paid' ? 'already_paid' : 'not_allowed');
      return cancelPlan(order, actor, now, { actionKey: event.actionKey, detail: { reason: event.reason ? String(event.reason).slice(0, 200) : null } });
    }

    case 'admin_note': {
      // An internal note, kept as an order event: no change to status, stock, payments or email.
      if (order.personalDataErasedAt) return refuse('erased');
      return build(order, order.status, actor, {
        action: 'note',
        detail: { text: String(event.text ?? '').slice(0, 500) },
        actionKey: event.actionKey,
        outcome: 'applied:note',
      });
    }

    case 'admin_ship': {
      if (order.status !== 'paid') return refuse('not_allowed');
      if (order.fulfilment === 'shipped') return refuse('already_shipped');
      return build(order, 'paid', actor, {
        action: 'shipped',
        order: { fulfilment: 'shipped', shippedAt: now, courier: event.courier, trackingNo: event.trackingNo },
        emails: [email('order_shipped', order)],
        detail: { courier: event.courier },
        actionKey: event.actionKey,
        outcome: 'applied:shipped',
      });
    }

    case 'admin_correct': {
      if (order.status !== 'paid' || order.fulfilment !== 'unfulfilled') return refuse('not_allowed');
      if (order.personalDataErasedAt) return refuse('erased');
      if (event.patch.deliveryZone && event.patch.deliveryZone !== order.deliveryZone) return refuse('zone_change');
      const patch = { ...event.patch };
      delete patch.deliveryZone;
      return build(order, 'paid', actor, {
        action: 'details_corrected',
        order: patch,
        detail: { fields: event.changed },
        actionKey: event.actionKey,
        outcome: 'applied:details_corrected',
      });
    }

    case 'admin_resend': {
      if (order.personalDataErasedAt) return refuse('erased');
      if (!resendAllowed(order, event.kind)) return refuse('not_allowed');
      const payload = event.kind === 'refund_recorded' ? { amountSen: order.refundedSen, at: order.refundedAt ?? now } : null;
      return build(order, order.status, actor, {
        action: 'email_resent',
        emails: [email(event.kind, order, { dedupe: `${event.kind}:${order.orderNo}:resend:${event.actionKey}`, payload })],
        detail: { kind: event.kind },
        actionKey: event.actionKey,
        outcome: 'applied:email_resent',
      });
    }

    default:
      return refuse('unknown_event');
  }
}

function cancelPlan(order, actor, now, { actionKey = null, detail = null }) {
  const { sku, quantity } = line(order);
  return build(order, 'cancelled', actor, {
    order: {
      status: 'cancelled', cancelledAt: now, stockState: order.stockState === 'reserved' ? 'released' : order.stockState,
    },
    stock: order.stockState === 'reserved' ? { op: 'release', sku, quantity } : null,
    expireOpenPayments: true,
    emails: [email('order_cancelled', order)],
    detail,
    actionKey,
  });
}

function decideStatus(locked, event, now, config, actor, findPayment) {
  const { order, payments, stock } = locked;
  const result = event.result ?? {};
  if (event.environment && event.environment !== order.environment) return refuse('environment_mismatch');
  const payment = findPayment(event.paymentId);
  if (!payment) return refuse('unknown_payment');

  if (result.state === 'paid') {
    if (['paid', 'duplicate', 'refunded'].includes(payment.status)) return refuse('already_recorded');
    const amount = Number.isInteger(result.amountSen) ? result.amountSen : null;
    const set = {
      status: 'paid', paidAmountSen: amount, providerInvoiceNo: result.providerInvoiceNo ?? null,
      method: result.method ?? null, bank: result.bank ?? null, bankRef: result.bankRef ?? null,
      feeSen: Number.isInteger(result.feeSen) ? result.feeSen : null,
      feeByCustomer: typeof result.feeByCustomer === 'boolean' ? result.feeByCustomer : null,
      confirmedAt: now,
    };
    const paymentPatch = { id: payment.id, from: PAYABLE_ATTEMPT, set };
    const detail = { attempt: payment.attempt, reported: String(result.reported ?? '').slice(0, 40) };
    const otherPaid = payments.some((p) => p.id !== payment.id && (p.status === 'paid' || p.status === 'refunded'));

    if (order.status === 'paid' || order.status === 'refunded' || (order.status === 'needs_review' && otherPaid)) {
      return build(order, order.status, actor, {
        action: 'duplicate_payment',
        payment: { ...paymentPatch, set: { ...set, status: 'duplicate' } },
        detail,
        outcome: 'duplicate',
      });
    }
    if (order.status === 'needs_review') {
      // Money for an order already under review (for example after `unknown_status`): record it, keep the review.
      return build(order, 'needs_review', actor, {
        action: 'payment_recorded',
        payment: paymentPatch,
        order: { paidSen: amount ?? 0, paidAt: order.paidAt ?? now },
        detail,
        outcome: 'recorded:needs_review',
      });
    }
    if (order.status === 'expired' || order.status === 'cancelled') {
      return reviewPlan(order, order.status === 'expired' ? 'paid_after_expiry' : 'paid_after_cancel', actor, {
        payment: paymentPatch, order: { paidSen: amount ?? 0, paidAt: now }, detail,
      });
    }
    if (!OPEN.has(order.status)) return refuse('not_allowed');

    let reason = null;
    if (amount === null || amount !== payment.amountSen) reason = 'amount_mismatch';
    else if (result.feeByCustomer === true) reason = 'fee_by_customer';
    else if (now >= order.expiresAt) reason = 'paid_after_expiry';
    if (reason) {
      return reviewPlan(order, reason, actor, { payment: paymentPatch, order: { paidSen: amount ?? 0, paidAt: now }, detail });
    }
    const plan = paidPlan(order, stock, config, now, actor, { paidSen: amount, payment: paymentPatch, detail });
    return plan ?? reviewPlan(order, 'no_stock', actor, { payment: paymentPatch, order: { paidSen: amount, paidAt: now }, detail });
  }

  if (result.state === 'pending') {
    if (!['initiated', 'pending', 'error'].includes(payment.status)) return refuse('stale');
    const isLatest = latestPayment(payments)?.id === payment.id;
    const paymentPatch = payment.status === 'pending' ? null : { id: payment.id, from: ['initiated', 'error'], set: { status: 'pending' } };
    if (order.status === 'created' && isLatest) {
      // The bill exists although our create call failed or timed out.
      return build(order, 'pending_payment', actor, {
        order: { status: 'pending_payment', pendingSince: now },
        payment: paymentPatch,
        detail: { attempt: payment.attempt, reported: String(result.reported ?? '').slice(0, 40) },
      });
    }
    if (order.status !== 'pending_payment') return refuse('not_pending');
    const online = order.provider !== 'manual';
    const extended = online ? Math.max(order.expiresAt, order.createdAt + config.limits.onlinePendingHours * HOUR) : order.expiresAt;
    const since = order.pendingSince ?? order.createdAt;
    const noticeDue = online && order.pendingNoticeAt == null && now - since >= 10 * MINUTE;
    if (extended === order.expiresAt && !noticeDue && !paymentPatch) return refuse('no_change');
    const patch = {};
    if (extended !== order.expiresAt) patch.expiresAt = extended;
    if (noticeDue) patch.pendingNoticeAt = now;
    return build(order, 'pending_payment', actor, {
      action: 'pending',
      order: patch,
      payment: paymentPatch,
      emails: noticeDue ? [email('payment_pending', order)] : [],
      detail: { attempt: payment.attempt, extendedTo: patch.expiresAt ?? null },
      outcome: 'applied:pending',
    });
  }

  if (result.state === 'failed') {
    if (!['initiated', 'pending', 'error'].includes(payment.status)) return refuse('stale');
    const isLatest = latestPayment(payments)?.id === payment.id;
    const moveOrder = isLatest && (order.status === 'pending_payment' || order.status === 'created');
    return build(order, moveOrder ? 'failed' : order.status, actor, {
      action: moveOrder ? 'transition' : 'payment_failed',
      order: moveOrder ? { status: 'failed' } : {},
      payment: { id: payment.id, from: ['initiated', 'pending', 'error'], set: { status: 'failed' } },
      detail: { attempt: payment.attempt, reported: String(result.reported ?? '').slice(0, 40) },
      outcome: moveOrder ? 'applied:failed' : 'applied:payment_failed',
    });
  }

  if (result.state === 'unknown' && event.afterVerifiedCallback && OPEN.has(order.status)) {
    return reviewPlan(order, 'unknown_status', actor, {
      detail: { attempt: payment.attempt, reported: String(result.reported ?? '').slice(0, 40) },
    });
  }
  if (result.state === 'not_found') return refuse('not_found');
  return refuse('unknown_state');
}

function decideRefund(locked, event, now, actor) {
  const { order, payments } = locked;
  const amount = event.amountSen;
  const detail = {
    amountSen: amount,
    method: event.method ?? null,
    reference: event.reference ? String(event.reference).slice(0, 80) : null,
    note: event.note ? String(event.note).slice(0, 200) : null,
  };
  const refundEmail = email('refund_recorded', order, {
    dedupe: `refund_recorded:${order.orderNo}:${event.actionKey}`,
    payload: { amountSen: amount, at: now },
  });

  if (event.paymentRef) {
    const payment = payments.find((p) => p.providerRef === event.paymentRef);
    if (!payment) return refuse('unknown_payment');
    if (payment.status === 'duplicate') {
      if (amount !== payment.paidAmountSen) return refuse('amount_mismatch');
      return build(order, order.status, actor, {
        action: 'refund_recorded',
        payment: { id: payment.id, from: ['duplicate'], set: { status: 'refunded' } },
        emails: [refundEmail],
        detail: { ...detail, attempt: payment.attempt, duplicate: true },
        actionKey: event.actionKey,
        outcome: 'applied:duplicate_refunded',
      });
    }
  }

  const paidPayment = payments.find((p) => p.status === 'paid') ?? null;
  if (order.status === 'paid') {
    const remaining = order.paidSen - order.refundedSen;
    if (!Number.isInteger(amount) || amount < 1 || amount > remaining) return refuse('refund_exceeds_paid');
    const refunded = order.refundedSen + amount;
    const full = refunded === order.paidSen;
    return build(order, full ? 'refunded' : 'paid', actor, {
      action: 'refund_recorded',
      order: full ? { status: 'refunded', refundedSen: refunded, refundedAt: now } : { refundedSen: refunded },
      payment: full && paidPayment ? { id: paidPayment.id, from: ['paid'], set: { status: 'refunded' } } : null,
      pioneer: full ? { op: 'retire', reason: 'refunded' } : null,
      emails: [refundEmail],
      detail: { ...detail, full },
      actionKey: event.actionKey,
      outcome: full ? 'applied:refunded' : 'applied:partial_refund',
    });
  }
  if (order.status === 'needs_review') {
    const remaining = order.paidSen - order.refundedSen;
    if (!(remaining > 0) || amount !== remaining) return refuse('refund_must_be_full');
    const { sku, quantity } = line(order);
    return build(order, 'refunded', actor, {
      action: 'refund_recorded',
      order: {
        status: 'refunded', refundedSen: order.paidSen, refundedAt: now,
        stockState: order.stockState === 'reserved' ? 'released' : order.stockState,
      },
      payment: paidPayment ? { id: paidPayment.id, from: ['paid'], set: { status: 'refunded' } } : null,
      stock: order.stockState === 'reserved' ? { op: 'release', sku, quantity } : null,
      emails: [refundEmail],
      detail: { ...detail, full: true },
      actionKey: event.actionKey,
      outcome: 'applied:refunded',
    });
  }
  return refuse('not_allowed');
}

function resendAllowed(order, kind) {
  switch (kind) {
    case 'order_received_transfer': return order.provider === 'manual' && order.status === 'pending_payment';
    case 'payment_received': return order.status === 'paid';
    case 'payment_pending': return order.status === 'pending_payment' && order.provider !== 'manual';
    case 'review_started': return order.status === 'needs_review';
    case 'order_expired': return order.status === 'expired' && order.provider === 'manual';
    case 'order_cancelled': return order.status === 'cancelled';
    case 'order_shipped': return order.fulfilment === 'shipped';
    case 'refund_recorded': return order.refundedSen > 0;
    default: return false;
  }
}
