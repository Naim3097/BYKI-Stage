// The file store: development only (05-commerce-architecture.md §10.3).
//
// - Refuses to run on Vercel or in production: the constructor throws if VERCEL or
//   VERCEL_ENV is set, or NODE_ENV is production.
// - One JSON file, by default os.tmpdir()/byki-commerce-dev/store.json, outside the repo,
//   so no test data with names or addresses can be committed.
// - One in-process mutex per file serialises every operation. The file is read at the
//   start of each operation and written to a temporary file, then renamed, so a crash
//   never leaves half a file.
// - Same rules as Postgres: reservations, unique keys, conditional transitions, counters.
//   It is not for concurrency testing; that runs against Postgres only.

import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StoreError } from '../lib/errors.js';
import { normalizeOrderNo } from '../commerce/tokens.js';
import {
  SCHEMA_VERSION, EMAIL_MAX_ATTEMPTS, nextEmailAttemptAt, SENDING_STALE_MS, RETENTION, UNPAID_FINAL,
  RECONCILE, CAP_STATUSES, PERSONAL_FIELDS, encodeCursor, decodeCursor,
} from './common.js';

const locks = new Map();

function withLock(file, fn) {
  const previous = locks.get(file) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  locks.set(file, run.catch(() => {}));
  return run;
}

function emptyDoc() {
  return {
    format: 1,
    schemaVersion: SCHEMA_VERSION,
    seq: { orders: 0, payments: 0, paymentEvents: 0, outbox: 0, orderEvents: 0, storeEvents: 0 },
    orders: [],
    orderItems: [],
    payments: [],
    paymentEvents: [],
    inventory: { 'byki-obd': { sellLimit: 0, reserved: 0, sold: 0, updatedAt: null, updatedBy: null } },
    counters: { pioneer: 0, live_check: 0 },
    pioneerNumbers: [],
    outbox: [],
    orderEvents: [],
    settings: { paused: false, pausedReason: null, updatedAt: null, updatedBy: null },
    rateLimits: {},
    cronRuns: {},
    storeEvents: [],
  };
}

class Abort extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

const clone = (v) => structuredClone(v);
const PAUSE = new Int32Array(new SharedArrayBuffer(4));

/**
 * @param {{ env: Object, filePath?: string }} options  env from readEnv()
 * @returns {import('./types.js').Store}
 */
export function createFileStore({ env, filePath } = {}) {
  if (!env || !env.localOnly) {
    throw new Error('The file store is for local development only');
  }
  const file = path.resolve(filePath ?? env.storage?.filePath ?? path.join(os.tmpdir(), 'byki-commerce-dev', 'store.json'));

  function load() {
    if (!existsSync(file)) return emptyDoc();
    return JSON.parse(readFileSync(file, 'utf8'));
  }

  let saves = 0;
  function save(doc) {
    mkdirSync(path.dirname(file), { recursive: true });
    saves += 1;
    const tmp = `${file}.${process.pid}.${saves}.tmp`;
    writeFileSync(tmp, JSON.stringify(doc));
    // On Windows a virus scanner or sync client can hold the file for a moment: retry briefly.
    for (let attempt = 1; ; attempt += 1) {
      try {
        renameSync(tmp, file);
        return;
      } catch (err) {
        if (attempt >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(err?.code)) throw err;
        Atomics.wait(PAUSE, 0, 0, 25);
      }
    }
  }

  /** Runs fn on the document under the lock; writes it back when fn returns { write: true }. */
  function op(fn) {
    return withLock(file, async () => {
      const doc = load();
      const out = await fn(doc);
      if (out && out.__write) {
        save(doc);
        return out.value;
      }
      return out;
    });
  }
  const write = (value) => ({ __write: true, value });

  const nextId = (doc, table) => {
    doc.seq[table] += 1;
    return doc.seq[table];
  };

  function view(doc, order) {
    if (!order) return null;
    return clone({
      ...order,
      items: doc.orderItems.filter((i) => i.orderId === order.id).sort((a, b) => a.lineNo - b.lineNo),
      payments: doc.payments.filter((p) => p.orderId === order.id).sort((a, b) => a.attempt - b.attempt),
      pioneerNumbers: doc.pioneerNumbers.filter((n) => n.orderId === order.id && !n.retiredAt).map((n) => n.number).sort((a, b) => a - b),
    });
  }

  function stockOf(doc, sku) {
    const row = doc.inventory[sku];
    return row ? { sellLimit: row.sellLimit, reserved: row.reserved, sold: row.sold } : null;
  }

  function insertEvent(doc, orderId, now, e) {
    doc.orderEvents.push({
      id: nextId(doc, 'orderEvents'), orderId, at: now, actor: e.actor, action: e.action,
      fromStatus: e.fromStatus ?? null, toStatus: e.toStatus ?? null, detail: e.detail ?? null, actionKey: e.actionKey ?? null,
    });
  }

  function queueEmailRow(doc, row, now) {
    if (doc.outbox.some((o) => o.dedupeKey === row.dedupeKey)) return { inserted: false, id: null };
    const id = nextId(doc, 'outbox');
    doc.outbox.push({
      id, kind: row.kind, orderId: row.orderId ?? null, locale: row.locale, toRole: row.toRole, dedupeKey: row.dedupeKey,
      status: 'queued', attempts: 0, nextAttemptAt: now, lastError: null, providerMessageId: null,
      payload: row.payload ?? null, createdAt: now, sentAt: null, updatedAt: now,
    });
    return { inserted: true, id };
  }

  function insertPayment(doc, order, { provider, amountSen, idempotencyKey = null }, now) {
    const existing = doc.payments.filter((p) => p.orderId === order.id);
    const attempt = existing.length + 1;
    if (attempt > 5) throw new Abort('attempts_exhausted');
    if (idempotencyKey && doc.payments.some((p) => p.idempotencyKey === idempotencyKey)) throw new Abort('replay');
    const providerRef = `${order.orderNo}-${attempt}`;
    if (doc.payments.some((p) => p.providerRef === providerRef)) throw new Abort('ref_conflict');
    const payment = {
      id: nextId(doc, 'payments'), orderId: order.id, attempt, provider, providerRef, providerBillNo: null,
      providerInvoiceNo: null, status: 'initiated', amountSen, paidAmountSen: null, method: null, bank: null,
      bankRef: null, feeSen: null, feeByCustomer: null, paymentUrl: null, idempotencyKey, createdAt: now,
      confirmedAt: null, lastCheckedAt: null, checkCount: 0,
    };
    doc.payments.push(payment);
    return payment;
  }

  function capUnits(doc, { environment, rule, emailNorm, phoneE164 }) {
    let units = 0;
    for (const o of doc.orders) {
      if (o.environment !== environment || o.priceRule !== rule || !CAP_STATUSES.includes(o.status)) continue;
      if (!(o.emailNorm === emailNorm || o.phoneE164 === phoneE164)) continue;
      for (const i of doc.orderItems) if (i.orderId === o.id) units += i.quantity;
    }
    return units;
  }

  function applyPlan(doc, order, plan, now) {
    let createdPayment = null;
    if (plan.payment) {
      const p = doc.payments.find((x) => x.id === plan.payment.id);
      if (!p || !plan.payment.from.includes(p.status)) throw new Abort('payment_state_changed');
      Object.assign(p, plan.payment.set);
    }
    if (plan.expireOpenPayments) {
      for (const p of doc.payments) {
        if (p.orderId === order.id && ['initiated', 'pending', 'error'].includes(p.status)) p.status = 'expired';
      }
    }
    if (plan.newPayment) createdPayment = insertPayment(doc, order, plan.newPayment, now);
    if (plan.stock) {
      const inv = doc.inventory[plan.stock.sku];
      const q = plan.stock.quantity;
      if (!inv) throw new Abort('stock_mismatch');
      if (plan.stock.op === 'reserve_to_sold') {
        if (inv.reserved < q) throw new Abort('stock_mismatch');
        inv.reserved -= q;
        inv.sold += q;
      } else if (plan.stock.op === 'take_sold') {
        if (inv.reserved + inv.sold + q > inv.sellLimit) throw new Abort('no_stock');
        inv.sold += q;
      } else if (plan.stock.op === 'release') {
        if (inv.reserved < q) throw new Abort('stock_mismatch');
        inv.reserved -= q;
      }
      inv.updatedAt = now;
    }
    Object.assign(order, plan.order, { updatedAt: now });
    if (plan.pioneer?.op === 'assign') {
      for (let unit = 1; unit <= plan.pioneer.units; unit += 1) {
        if (doc.counters.pioneer >= plan.pioneer.cap) break;
        if (doc.pioneerNumbers.some((n) => n.orderId === order.id && n.unit === unit)) continue;
        doc.counters.pioneer += 1;
        doc.pioneerNumbers.push({ number: doc.counters.pioneer, orderId: order.id, unit, assignedAt: now, retiredAt: null, retiredReason: null });
      }
    } else if (plan.pioneer?.op === 'retire') {
      for (const n of doc.pioneerNumbers) {
        if (n.orderId === order.id && !n.retiredAt) {
          n.retiredAt = now;
          n.retiredReason = plan.pioneer.reason;
        }
      }
    }
    insertEvent(doc, order.id, now, plan.event);
    const emailIds = [];
    for (const e of plan.emails) {
      const r = queueEmailRow(doc, { ...e, orderId: order.id }, now);
      if (r.inserted) emailIds.push(r.id);
    }
    return { createdPayment, emailIds };
  }

  const store = {
    kind: 'file',
    file,

    health: () => op((doc) => ({ ok: true, schemaVersion: doc.schemaVersion ?? null })),

    getSettings: () => op((doc) => ({ paused: Boolean(doc.settings.paused), pausedReason: doc.settings.pausedReason ?? null })),

    getStock: (sku) => op((doc) => stockOf(doc, sku) ?? { sellLimit: 0, reserved: 0, sold: 0 }),

    createOrder: (input, now) => op((doc) => {
      const o = input.order;
      const existing = doc.orders.find((x) => x.idempotencyKey === o.idempotencyKey);
      if (existing) {
        if (existing.requestHash !== o.requestHash) throw new StoreError('idempotency_conflict');
        return { view: view(doc, existing), replayed: true };
      }
      if (doc.orders.some((x) => x.orderNo === o.orderNo || x.publicId === o.publicId)) throw new StoreError('order_no_collision');
      if (input.cap) {
        const used = capUnits(doc, { environment: o.environment, rule: input.cap.rule, emailNorm: input.cap.emailNorm, phoneE164: input.cap.phoneE164 });
        if (used + input.cap.quantity > input.cap.cap) throw new StoreError('customer_limit', { remaining: Math.max(0, input.cap.cap - used) });
      }
      if (input.counter) {
        const value = doc.counters[input.counter.name] ?? 0;
        if (value >= input.counter.max) throw new StoreError('live_check_used');
        doc.counters[input.counter.name] = value + 1;
      }
      if (input.reserve) {
        const inv = doc.inventory[input.reserve.sku];
        const available = inv ? Math.max(0, inv.sellLimit - inv.reserved - inv.sold) : 0;
        if (available < input.reserve.quantity) throw new StoreError(available === 0 ? 'sold_out' : 'qty_unavailable', { available });
        inv.reserved += input.reserve.quantity;
        inv.updatedAt = now;
      }
      const order = {
        id: nextId(doc, 'orders'),
        ...o,
        status: 'created', reviewReason: null, fulfilment: 'unfulfilled', paidSen: 0, refundedSen: 0,
        personalDataErasedAt: null, stockState: input.reserve ? 'reserved' : 'none',
        createdAt: now, pendingSince: null, pendingNoticeAt: null, paidAt: null, cancelledAt: null, refundedAt: null,
        shippedAt: null, courier: null, trackingNo: null, updatedAt: now,
      };
      doc.orders.push(order);
      for (const item of input.items) doc.orderItems.push({ ...item, orderId: order.id });
      insertPayment(doc, order, input.payment, now);
      insertEvent(doc, order.id, now, { actor: 'buyer', action: 'created', toStatus: 'created', detail: input.eventDetail ?? null });
      return write({ view: view(doc, order), replayed: false });
    }),

    getOrderById: (id) => op((doc) => view(doc, doc.orders.find((o) => o.id === id))),
    getOrderByPublicId: (publicId) => op((doc) => view(doc, doc.orders.find((o) => o.publicId === publicId))),
    getOrderByNo: (orderNo) => op((doc) => view(doc, doc.orders.find((o) => o.orderNo === orderNo))),
    getOrderByIdempotencyKey: (key) => op((doc) => view(doc, doc.orders.find((o) => o.idempotencyKey === key))),

    getPaymentByRef: (ref) => op((doc) => {
      const payment = doc.payments.find((p) => p.providerRef === ref);
      if (!payment) return null;
      return { view: view(doc, doc.orders.find((o) => o.id === payment.orderId)), payment: clone(payment) };
    }),

    transition: (orderId, decideFn, now, { actionKey = null } = {}) => op((doc) => {
      const order = doc.orders.find((o) => o.id === orderId);
      if (!order) return { applied: false, reason: 'not_found' };
      const current = view(doc, order);
      if (actionKey && doc.orderEvents.some((e) => e.actionKey === actionKey)) {
        return { applied: false, duplicateAction: true, reason: 'duplicate_action', view: current };
      }
      const sku = current.items[0]?.sku;
      const decision = decideFn({ order: current, payments: current.payments, stock: sku ? stockOf(doc, sku) : null });
      if (!decision.ok) return { applied: false, reason: decision.reason, outcome: decision.outcome, view: current };
      try {
        const { createdPayment, emailIds } = applyPlan(doc, order, decision.plan, now);
        return write({
          applied: true, outcome: decision.outcome, plan: decision.plan, view: view(doc, order),
          createdPayment: createdPayment ? clone(createdPayment) : null, emailIds,
        });
      } catch (err) {
        if (err instanceof Abort) return { applied: false, reason: err.reason, outcome: `ignored:${err.reason}`, view: current };
        throw err;
      }
    }),

    recordPaymentEvent: (event) => op((doc) => {
      if (doc.paymentEvents.some((e) => e.eventKey === event.eventKey)) return { inserted: false, id: null };
      const id = nextId(doc, 'paymentEvents');
      doc.paymentEvents.push({
        id, paymentId: event.paymentId ?? null, orderId: event.orderId ?? null, source: event.source, eventKey: event.eventKey,
        signatureOk: event.signatureOk ?? null, reportedStatus: event.reportedStatus ?? null, mappedState: event.mappedState ?? null,
        amountSen: event.amountSen ?? null, outcome: event.outcome ?? null, payload: event.payload ?? null,
        rawBody: event.rawBody ?? null, receivedAt: event.receivedAt,
      });
      return write({ inserted: true, id });
    }),

    setPaymentEventOutcome: (id, outcome) => op((doc) => {
      const e = doc.paymentEvents.find((x) => x.id === id);
      if (!e) return undefined;
      e.outcome = outcome;
      return write(undefined);
    }),

    touchPaymentCheck: (paymentId, now, minIntervalMs) => op((doc) => {
      const p = doc.payments.find((x) => x.id === paymentId);
      if (!p) return false;
      if (p.lastCheckedAt != null && p.lastCheckedAt > now - minIntervalMs) return false;
      p.lastCheckedAt = now;
      p.checkCount += 1;
      return write(true);
    }),

    releasePaymentCheck: (paymentId) => op((doc) => {
      const p = doc.payments.find((x) => x.id === paymentId);
      if (!p) return undefined;
      p.lastCheckedAt = null;
      return write(undefined);
    }),

    paymentsToReconcile: (now, limit) => op((doc) => {
      const out = doc.payments.filter((p) => {
        if (p.provider !== 'leanx' || p.createdAt < now - RECONCILE.lookbackMs) return false;
        if (RECONCILE.openStatuses.includes(p.status)) return p.lastCheckedAt == null || p.lastCheckedAt <= now - RECONCILE.openIntervalMs;
        if (p.status === 'expired') return p.lastCheckedAt == null || p.lastCheckedAt <= now - RECONCILE.expiredIntervalMs;
        return false;
      });
      out.sort((a, b) => (a.lastCheckedAt ?? 0) - (b.lastCheckedAt ?? 0) || a.createdAt - b.createdAt);
      return out.slice(0, limit).map((p) => ({ orderId: p.orderId, paymentId: p.id }));
    }),

    ordersToExpire: (now, limit) => op((doc) => doc.orders
      .filter((o) => ['created', 'pending_payment', 'failed'].includes(o.status) && o.expiresAt <= now)
      .sort((a, b) => a.expiresAt - b.expiresAt)
      .slice(0, limit)
      .map((o) => o.id)),

    queueEmail: (row, now) => op((doc) => {
      const r = queueEmailRow(doc, row, now);
      return r.inserted ? write(r) : r;
    }),

    claimEmails: ({ ids = null, now, limit }) => op((doc) => {
      const due = doc.outbox.filter((o) => (ids ? ids.includes(o.id) : true)
        && ((o.status === 'queued' && o.nextAttemptAt <= now) || (o.status === 'sending' && o.updatedAt <= now - SENDING_STALE_MS)));
      due.sort((a, b) => a.nextAttemptAt - b.nextAttemptAt || a.id - b.id);
      const picked = due.slice(0, limit);
      for (const o of picked) {
        o.status = 'sending';
        o.updatedAt = now;
      }
      return picked.length ? write(clone(picked)) : [];
    }),

    finishEmail: (id, result, now) => op((doc) => {
      const o = doc.outbox.find((x) => x.id === id);
      if (!o) return undefined;
      o.updatedAt = now;
      if (result.sent) {
        o.status = 'sent';
        o.sentAt = now;
        o.attempts += 1;
        o.providerMessageId = result.providerMessageId ?? null;
        o.lastError = null;
      } else if (result.cancelled) {
        o.status = 'cancelled';
        o.lastError = result.cancelled;
      } else if (result.release) {
        o.status = 'queued';
      } else {
        o.attempts += 1;
        o.lastError = result.code ?? 'error';
        if (!result.retryable || o.attempts >= EMAIL_MAX_ATTEMPTS) o.status = 'failed';
        else {
          o.status = 'queued';
          o.nextAttemptAt = nextEmailAttemptAt(o.attempts, now);
        }
      }
      return write(undefined);
    }),

    hit: (bucket, windowStart) => op((doc) => {
      const key = `${bucket}|${windowStart}`;
      doc.rateLimits[key] = (doc.rateLimits[key] ?? 0) + 1;
      return write(doc.rateLimits[key]);
    }),

    peek: (bucket, windowStart) => op((doc) => doc.rateLimits[`${bucket}|${windowStart}`] ?? 0),

    unhit: (bucket, windowStart) => op((doc) => {
      const key = `${bucket}|${windowStart}`;
      if (!doc.rateLimits[key]) return 0;
      doc.rateLimits[key] -= 1;
      return write(doc.rateLimits[key]);
    }),

    listOrders: (filter, cursor, limit = 50) => op((doc) => {
      const q = (filter.q ?? '').trim();
      const offset = decodeCursor(cursor);
      let rows = doc.orders.slice();
      const refundNeeded = new Set(doc.payments.filter((p) => p.status === 'duplicate').map((p) => p.orderId));
      const emailFailed = new Set(doc.outbox.filter((o) => o.status === 'failed' && o.orderId).map((o) => o.orderId));
      switch (filter.view) {
        case 'needs_action':
          rows = rows.filter((o) => (o.status === 'pending_payment' && o.provider === 'manual') || o.status === 'needs_review'
            || refundNeeded.has(o.id) || emailFailed.has(o.id));
          rows.sort((a, b) => a.createdAt - b.createdAt || a.id - b.id);
          break;
        case 'to_ship':
          rows = rows.filter((o) => o.status === 'paid' && o.fulfilment === 'unfulfilled');
          rows.sort((a, b) => (a.paidAt ?? 0) - (b.paidAt ?? 0) || a.id - b.id);
          break;
        case 'shipped':
          rows = rows.filter((o) => o.fulfilment === 'shipped');
          rows.sort((a, b) => (b.shippedAt ?? 0) - (a.shippedAt ?? 0) || b.id - a.id);
          break;
        default:
          rows.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
      }
      if (filter.status) rows = rows.filter((o) => o.status === filter.status);
      if (q) {
        const orderNo = normalizeOrderNo(q.replace(/-[1-5]$/, ''));
        const lower = q.toLowerCase();
        const digits = q.replace(/\D/g, '');
        const refOrders = new Set(doc.payments.filter((p) => p.providerRef.toLowerCase() === lower).map((p) => p.orderId));
        rows = rows.filter((o) => (orderNo && o.orderNo === orderNo) || o.emailNorm === lower || refOrders.has(o.id)
          || (digits.length >= 9 && o.phoneE164 && o.phoneE164.endsWith(digits.replace(/^(60|0)/, ''))));
      }
      const page = rows.slice(offset, offset + limit).map((o) => summary(doc, o, refundNeeded, emailFailed));
      return { rows: page, next: offset + limit < rows.length ? encodeCursor(offset + limit) : null };
    }),

    getOrderDetail: (orderNo) => op((doc) => {
      const order = doc.orders.find((o) => o.orderNo === orderNo);
      if (!order) return null;
      return {
        view: view(doc, order),
        events: clone(doc.orderEvents.filter((e) => e.orderId === order.id).sort((a, b) => a.at - b.at || a.id - b.id)),
        paymentEvents: clone(doc.paymentEvents.filter((e) => e.orderId === order.id)
          .sort((a, b) => a.receivedAt - b.receivedAt || a.id - b.id)
          .map(({ rawBody, ...rest }) => rest)),
        emails: clone(doc.outbox.filter((o) => o.orderId === order.id).map((o) => ({
          id: o.id, kind: o.kind, toRole: o.toRole, status: o.status, attempts: o.attempts, lastError: o.lastError,
          createdAt: o.createdAt, sentAt: o.sentAt,
        }))),
      };
    }),

    updateStore: (patch, actor, now, { actionKey = null } = {}) => op((doc) => {
      doc.storeEvents ??= [];
      doc.seq.storeEvents ??= 0;
      if (actionKey && doc.storeEvents.some((e) => e.actionKey === actionKey)) return { duplicate: true };
      const sku = patch.sku ?? 'byki-obd';
      doc.inventory[sku] ??= { sellLimit: 0, reserved: 0, sold: 0, updatedAt: null, updatedBy: null };
      const inv = doc.inventory[sku];
      const before = { sellLimit: inv.sellLimit, paused: Boolean(doc.settings.paused), pausedReason: doc.settings.pausedReason ?? null };
      const after = { ...before };
      if (patch.sellLimit !== undefined) {
        if (patch.sellLimit < inv.reserved + inv.sold) throw new StoreError('not_allowed', { reserved: inv.reserved, sold: inv.sold });
        inv.sellLimit = patch.sellLimit;
        inv.updatedAt = now;
        inv.updatedBy = actor;
        after.sellLimit = patch.sellLimit;
      }
      if (patch.paused !== undefined) {
        doc.settings.paused = Boolean(patch.paused);
        doc.settings.pausedReason = patch.paused ? (patch.pausedReason ?? null) : null;
        doc.settings.updatedAt = now;
        doc.settings.updatedBy = actor;
        after.paused = doc.settings.paused;
        after.pausedReason = doc.settings.pausedReason;
      }
      doc.storeEvents.push({ id: nextId(doc, 'storeEvents'), at: now, actor, action: 'store_updated', detail: { sku, before, after }, actionKey });
      return write({ duplicate: false, before, after });
    }),

    storeEvents: (limit = 20) => op((doc) => clone((doc.storeEvents ?? []).slice().sort((a, b) => b.at - a.at || b.id - a.id)
      .slice(0, limit).map(({ actionKey, ...rest }) => rest))),

    applyRetention: (now) => op((doc) => {
      let erased = 0;
      for (const o of doc.orders) {
        if (o.personalDataErasedAt) continue;
        const unpaidDue = UNPAID_FINAL.includes(o.status) && o.createdAt < now - RETENTION.unpaidMs;
        const paidDue = !UNPAID_FINAL.includes(o.status) && o.createdAt < now - RETENTION.paidMs;
        if (!unpaidDue && !paidDue) continue;
        for (const f of PERSONAL_FIELDS) o[f] = null;
        o.personalDataErasedAt = now;
        o.updatedAt = now;
        for (const p of doc.payments) if (p.orderId === o.id) p.paymentUrl = null;
        for (const m of doc.outbox) {
          if (m.orderId === o.id && m.status === 'queued') {
            m.status = 'cancelled';
            m.lastError = 'erased';
          }
        }
        erased += 1;
      }
      let rawCleared = 0;
      for (const e of doc.paymentEvents) {
        if (e.rawBody != null && e.receivedAt < now - RETENTION.rawBodyMs) {
          e.rawBody = null;
          rawCleared += 1;
        }
      }
      let rateRows = 0;
      for (const key of Object.keys(doc.rateLimits)) {
        const start = Number(key.slice(key.lastIndexOf('|') + 1));
        if (start < now - RETENTION.rateLimitMs) {
          delete doc.rateLimits[key];
          rateRows += 1;
        }
      }
      return write({ erased, rawCleared, rateRows });
    }),

    recordCronRun: (name, run) => op((doc) => {
      doc.cronRuns[name] = { name, ...doc.cronRuns[name], ...run };
      return write(undefined);
    }),

    getCronRuns: () => op((doc) => clone(Object.values(doc.cronRuns))),

    outboxSummary: (now) => op((doc) => {
      const queued = doc.outbox.filter((o) => o.status === 'queued' || o.status === 'sending');
      return {
        queued: queued.length,
        failed: doc.outbox.filter((o) => o.status === 'failed').length,
        oldestQueuedMs: queued.length ? now - Math.min(...queued.map((o) => o.createdAt)) : null,
      };
    }),

    digestCounts: (now) => op((doc) => ({
      paidLast24h: doc.orders.filter((o) => o.paidAt != null && o.paidAt >= now - 86_400_000 && ['paid', 'refunded'].includes(o.status)).length,
      toShip: doc.orders.filter((o) => o.status === 'paid' && o.fulfilment === 'unfulfilled').length,
      transfersToCheck: doc.orders.filter((o) => o.status === 'pending_payment' && o.provider === 'manual').length,
      needsReview: doc.orders.filter((o) => o.status === 'needs_review').length,
      refundsNeeded: doc.payments.filter((p) => p.status === 'duplicate').length,
    })),

    exportRows: (filter) => op((doc) => {
      let rows = doc.orders.slice();
      if (filter.unshippedPaid) rows = rows.filter((o) => o.status === 'paid' && o.fulfilment === 'unfulfilled');
      if (filter.status) rows = rows.filter((o) => o.status === filter.status);
      if (filter.from != null) rows = rows.filter((o) => o.createdAt >= filter.from);
      if (filter.to != null) rows = rows.filter((o) => o.createdAt < filter.to);
      rows.sort((a, b) => (a.paidAt ?? a.createdAt) - (b.paidAt ?? b.createdAt) || a.id - b.id);
      return rows.map((o) => {
        const v = view(doc, o);
        const paid = v.payments.find((p) => p.status === 'paid' || p.status === 'refunded') ?? null;
        return { ...v, paidPayment: paid };
      });
    }),
  };
  return store;
}

function summary(doc, o, refundNeeded, emailFailed) {
  const items = doc.orderItems.filter((i) => i.orderId === o.id);
  const pioneer = doc.pioneerNumbers.filter((n) => n.orderId === o.id && !n.retiredAt).map((n) => n.number);
  return {
    orderNo: o.orderNo, status: o.status, fulfilment: o.fulfilment, reviewReason: o.reviewReason, provider: o.provider,
    environment: o.environment, totalSen: o.totalSen, paidSen: o.paidSen, refundedSen: o.refundedSen,
    quantity: items.reduce((n, i) => n + i.quantity, 0), deliveryZone: o.deliveryZone, customerName: o.customerName,
    createdAt: o.createdAt, paidAt: o.paidAt, expiresAt: o.expiresAt, shippedAt: o.shippedAt,
    pioneerNumbers: pioneer, refundNeeded: refundNeeded.has(o.id), emailFailed: emailFailed.has(o.id),
  };
}
