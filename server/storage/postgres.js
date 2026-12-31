// The Postgres store (05-commerce-architecture.md §10.2): Neon, Singapore.
//
// `db` is a small adapter: { query(text, params) → { rows, rowCount }, transaction(fn) }.
// server/storage/neon.js builds it from DATABASE_URL: HTTP for single statements, a Pool
// over WebSocket (created and ended inside the request) for the transactions that must
// branch on locked rows. Tests can pass any adapter with the same shape.
//
// Locks: the order row (`for update`) for every transition, then its inventory row, then
// the counters row; an advisory lock per email and phone for the launch cap. No network
// call happens inside a transaction. Isolation: read committed.

import { StoreError } from '../lib/errors.js';
import { normalizeOrderNo } from '../commerce/tokens.js';
import {
  SCHEMA_VERSION, EMAIL_MAX_ATTEMPTS, nextEmailAttemptAt, SENDING_STALE_MS, RETENTION, UNPAID_FINAL, RECONCILE,
  CAP_STATUSES, encodeCursor, decodeCursor,
} from './common.js';

const ts = (ms) => (ms == null ? null : new Date(ms).toISOString());
const msOf = (v) => (v == null ? null : v instanceof Date ? v.getTime() : Date.parse(v));
const num = (v) => (v == null ? null : Number(v));

// js key -> [column, type]
const ORDER_COLUMNS = {
  orderNo: ['order_no', 'text'], publicId: ['public_id', 'text'], environment: ['environment', 'text'],
  provider: ['provider', 'text'], status: ['status', 'text'], reviewReason: ['review_reason', 'text'],
  fulfilment: ['fulfilment', 'text'], locale: ['locale', 'text'], configVersion: ['config_version', 'text'],
  priceRule: ['price_rule', 'text'], subtotalSen: ['subtotal_sen', 'int'], deliverySen: ['delivery_sen', 'int'],
  totalSen: ['total_sen', 'int'], paidSen: ['paid_sen', 'int'], refundedSen: ['refunded_sen', 'int'],
  deliveryZone: ['delivery_zone', 'text'], customerName: ['customer_name', 'text'], email: ['email', 'text'],
  emailNorm: ['email_norm', 'text'], phoneE164: ['phone_e164', 'text'], addressLine1: ['address_line1', 'text'],
  addressLine2: ['address_line2', 'text'], postcode: ['postcode', 'text'], city: ['city', 'text'],
  stateCode: ['state_code', 'text'], ipHash: ['ip_hash', 'text'], personalDataErasedAt: ['personal_data_erased_at', 'ts'],
  requirementsConfirmed: ['requirements_confirmed', 'bool'], termsVersion: ['terms_version', 'text'],
  privacyVersion: ['privacy_version', 'text'], idempotencyKey: ['idempotency_key', 'text'],
  requestHash: ['request_hash', 'text'], deviceClass: ['device_class', 'text'], stockState: ['stock_state', 'text'],
  createdAt: ['created_at', 'ts'], expiresAt: ['expires_at', 'ts'], pendingSince: ['pending_since', 'ts'],
  pendingNoticeAt: ['pending_notice_at', 'ts'], paidAt: ['paid_at', 'ts'], cancelledAt: ['cancelled_at', 'ts'],
  refundedAt: ['refunded_at', 'ts'], shippedAt: ['shipped_at', 'ts'], courier: ['courier', 'text'],
  trackingNo: ['tracking_no', 'text'], updatedAt: ['updated_at', 'ts'],
};

const PAYMENT_COLUMNS = {
  orderId: ['order_id', 'int'], attempt: ['attempt', 'int'], provider: ['provider', 'text'],
  providerRef: ['provider_ref', 'text'], providerBillNo: ['provider_bill_no', 'text'],
  providerInvoiceNo: ['provider_invoice_no', 'text'], status: ['status', 'text'], amountSen: ['amount_sen', 'int'],
  paidAmountSen: ['paid_amount_sen', 'int'], method: ['method', 'text'], bank: ['bank', 'text'], bankRef: ['bank_ref', 'text'],
  feeSen: ['fee_sen', 'int'], feeByCustomer: ['fee_by_customer', 'bool'], paymentUrl: ['payment_url', 'text'],
  idempotencyKey: ['idempotency_key', 'text'], createdAt: ['created_at', 'ts'], confirmedAt: ['confirmed_at', 'ts'],
  lastCheckedAt: ['last_checked_at', 'ts'], checkCount: ['check_count', 'int'],
};

function fromRow(row, columns) {
  const out = { id: num(row.id) };
  for (const [key, [col, type]] of Object.entries(columns)) {
    const v = row[col];
    if (type === 'ts') out[key] = msOf(v);
    else if (type === 'int') out[key] = num(v);
    else out[key] = v ?? null;
  }
  return out;
}

const toDb = (value, type) => (type === 'ts' ? ts(value) : value ?? null);
const cast = (type) => (type === 'ts' ? '::timestamptz' : '');

/** "set a = $2, b = $3" for a patch, with params appended to `params`. */
function setClause(patch, columns, params) {
  const parts = [];
  for (const [key, value] of Object.entries(patch)) {
    const spec = columns[key];
    if (!spec) throw new Error(`unknown column for ${key}`);
    params.push(toDb(value, spec[1]));
    parts.push(`${spec[0]} = $${params.length}${cast(spec[1])}`);
  }
  return parts.join(', ');
}

class Abort extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

const isUnique = (err, needle) => err?.code === '23505' && String(err.constraint ?? err.detail ?? err.message ?? '').includes(needle);

/**
 * @param {{ db: { query: Function, transaction: Function } }} options
 * @returns {import('./types.js').Store}
 */
export function createPostgresStore({ db }) {
  async function loadView(q, orderId) {
    const o = await q.query('select * from orders where id = $1', [orderId]);
    if (!o.rows.length) return null;
    const [items, payments, pioneer] = await Promise.all([
      q.query('select * from order_items where order_id = $1 order by line_no', [orderId]),
      q.query('select * from payments where order_id = $1 order by attempt', [orderId]),
      q.query('select number from pioneer_numbers where order_id = $1 and retired_at is null order by number', [orderId]),
    ]);
    return {
      ...fromRow(o.rows[0], ORDER_COLUMNS),
      items: items.rows.map((r) => ({
        orderId: num(r.order_id), lineNo: num(r.line_no), sku: r.sku, name: r.name,
        unitPriceSen: num(r.unit_price_sen), quantity: num(r.quantity), lineTotalSen: num(r.line_total_sen),
      })),
      payments: payments.rows.map((r) => fromRow(r, PAYMENT_COLUMNS)),
      pioneerNumbers: pioneer.rows.map((r) => num(r.number)),
    };
  }

  // Sequential reads inside a transaction: one client cannot run queries in parallel.
  async function loadViewTx(tx, orderId) {
    const o = await tx.query('select * from orders where id = $1', [orderId]);
    if (!o.rows.length) return null;
    const items = await tx.query('select * from order_items where order_id = $1 order by line_no', [orderId]);
    const payments = await tx.query('select * from payments where order_id = $1 order by attempt', [orderId]);
    const pioneer = await tx.query('select number from pioneer_numbers where order_id = $1 and retired_at is null order by number', [orderId]);
    return {
      ...fromRow(o.rows[0], ORDER_COLUMNS),
      items: items.rows.map((r) => ({
        orderId: num(r.order_id), lineNo: num(r.line_no), sku: r.sku, name: r.name,
        unitPriceSen: num(r.unit_price_sen), quantity: num(r.quantity), lineTotalSen: num(r.line_total_sen),
      })),
      payments: payments.rows.map((r) => fromRow(r, PAYMENT_COLUMNS)),
      pioneerNumbers: pioneer.rows.map((r) => num(r.number)),
    };
  }

  async function idBy(column, value) {
    const r = await db.query(`select id from orders where ${column} = $1`, [value]);
    return r.rows.length ? num(r.rows[0].id) : null;
  }

  async function insertPayment(tx, order, { provider, amountSen, idempotencyKey = null }, now) {
    const c = await tx.query('select count(*)::int as n from payments where order_id = $1', [order.id]);
    const attempt = num(c.rows[0].n) + 1;
    if (attempt > 5) throw new Abort('attempts_exhausted');
    if (idempotencyKey) {
      const dup = await tx.query('select 1 from payments where idempotency_key = $1', [idempotencyKey]);
      if (dup.rows.length) throw new Abort('replay');
    }
    const r = await tx.query(
      `insert into payments (order_id, attempt, provider, provider_ref, amount_sen, idempotency_key, created_at)
       values ($1, $2, $3, $4, $5, $6, $7::timestamptz) returning *`,
      [order.id, attempt, provider, `${order.orderNo}-${attempt}`, amountSen, idempotencyKey, ts(now)],
    );
    return fromRow(r.rows[0], PAYMENT_COLUMNS);
  }

  async function insertOrderEvent(tx, orderId, now, e) {
    await tx.query(
      `insert into order_events (order_id, at, actor, action, from_status, to_status, detail, action_key)
       values ($1, $2::timestamptz, $3, $4, $5, $6, $7::jsonb, $8)`,
      [orderId, ts(now), e.actor, e.action, e.fromStatus ?? null, e.toStatus ?? null,
        e.detail == null ? null : JSON.stringify(e.detail), e.actionKey ?? null],
    );
  }

  async function queueEmailRow(q, row, now) {
    const r = await q.query(
      `insert into outbox (kind, order_id, locale, to_role, dedupe_key, payload, next_attempt_at, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7::timestamptz, $7::timestamptz, $7::timestamptz)
       on conflict (dedupe_key) do nothing returning id`,
      [row.kind, row.orderId ?? null, row.locale, row.toRole, row.dedupeKey,
        row.payload == null ? null : JSON.stringify(row.payload), ts(now)],
    );
    return r.rows.length ? { inserted: true, id: num(r.rows[0].id) } : { inserted: false, id: null };
  }

  async function applyPlan(tx, order, plan, now) {
    let createdPayment = null;
    if (plan.payment) {
      const params = [plan.payment.id, plan.payment.from];
      const set = setClause(plan.payment.set, PAYMENT_COLUMNS, params);
      const r = await tx.query(`update payments set ${set} where id = $1 and status = any($2::text[])`, params);
      if (r.rowCount !== 1) throw new Abort('payment_state_changed');
    }
    if (plan.expireOpenPayments) {
      await tx.query(`update payments set status = 'expired' where order_id = $1 and status in ('initiated','pending','error')`, [order.id]);
    }
    if (plan.newPayment) createdPayment = await insertPayment(tx, order, plan.newPayment, now);
    if (plan.stock) {
      const { op, sku, quantity } = plan.stock;
      let r;
      if (op === 'reserve_to_sold') {
        r = await tx.query(`update inventory set reserved = reserved - $2, sold = sold + $2, updated_at = $3::timestamptz
                            where sku = $1 and reserved >= $2`, [sku, quantity, ts(now)]);
        if (r.rowCount !== 1) throw new Abort('stock_mismatch');
      } else if (op === 'take_sold') {
        r = await tx.query(`update inventory set sold = sold + $2, updated_at = $3::timestamptz
                            where sku = $1 and reserved + sold + $2 <= sell_limit`, [sku, quantity, ts(now)]);
        if (r.rowCount !== 1) throw new Abort('no_stock');
      } else if (op === 'release') {
        r = await tx.query(`update inventory set reserved = reserved - $2, updated_at = $3::timestamptz
                            where sku = $1 and reserved >= $2`, [sku, quantity, ts(now)]);
        if (r.rowCount !== 1) throw new Abort('stock_mismatch');
      }
    }
    const params = [order.id];
    const set = setClause({ ...plan.order, updatedAt: now }, ORDER_COLUMNS, params);
    await tx.query(`update orders set ${set} where id = $1`, params);

    if (plan.pioneer?.op === 'assign') {
      for (let unit = 1; unit <= plan.pioneer.units; unit += 1) {
        const has = await tx.query('select 1 from pioneer_numbers where order_id = $1 and unit = $2', [order.id, unit]);
        if (has.rows.length) continue;
        const c = await tx.query(`update counters set value = value + 1 where name = 'pioneer' and value < $1 returning value`, [plan.pioneer.cap]);
        if (!c.rows.length) break; // cap reached: no number, no error
        await tx.query('insert into pioneer_numbers (number, order_id, unit, assigned_at) values ($1, $2, $3, $4::timestamptz)',
          [num(c.rows[0].value), order.id, unit, ts(now)]);
      }
    } else if (plan.pioneer?.op === 'retire') {
      await tx.query(`update pioneer_numbers set retired_at = $2::timestamptz, retired_reason = $3
                      where order_id = $1 and retired_at is null`, [order.id, ts(now), plan.pioneer.reason]);
    }
    await insertOrderEvent(tx, order.id, now, plan.event);
    const emailIds = [];
    for (const e of plan.emails) {
      const r = await queueEmailRow(tx, { ...e, orderId: order.id }, now);
      if (r.inserted) emailIds.push(r.id);
    }
    return { createdPayment, emailIds };
  }

  const store = {
    kind: 'postgres',

    async health() {
      try {
        const r = await db.query('select max(version) as v from schema_migrations');
        return { ok: true, schemaVersion: r.rows[0]?.v ?? null };
      } catch {
        return { ok: false, schemaVersion: null };
      }
    },

    async getSettings() {
      const r = await db.query('select paused, paused_reason from store_settings where id');
      return { paused: Boolean(r.rows[0]?.paused), pausedReason: r.rows[0]?.paused_reason ?? null };
    },

    async getStock(sku) {
      const r = await db.query('select sell_limit, reserved, sold from inventory where sku = $1', [sku]);
      const row = r.rows[0];
      return row ? { sellLimit: num(row.sell_limit), reserved: num(row.reserved), sold: num(row.sold) } : { sellLimit: 0, reserved: 0, sold: 0 };
    },

    async createOrder(input, now) {
      const o = input.order;
      const lookup = async () => {
        const r = await db.query('select id, request_hash from orders where idempotency_key = $1', [o.idempotencyKey]);
        if (!r.rows.length) return null;
        if (r.rows[0].request_hash !== o.requestHash) throw new StoreError('idempotency_conflict');
        return { view: await loadView(db, num(r.rows[0].id)), replayed: true };
      };
      const replay = await lookup();
      if (replay) return replay;
      try {
        return await db.transaction(async (tx) => {
          // A double submit runs this twice at once. The lock makes the second wait for the
          // first to commit, then replay it, before any cap or stock check can refuse it.
          if (o.idempotencyKey) {
            await tx.query('select pg_advisory_xact_lock(hashtext($1))', [`idem:${o.idempotencyKey}`]);
            const prior = await tx.query('select id, request_hash from orders where idempotency_key = $1', [o.idempotencyKey]);
            if (prior.rows.length) {
              if (prior.rows[0].request_hash !== o.requestHash) throw new StoreError('idempotency_conflict');
              return { view: await loadViewTx(tx, num(prior.rows[0].id)), replayed: true };
            }
          }
          if (input.cap) {
            const keys = [`cap:e:${input.cap.emailNorm}`, `cap:p:${input.cap.phoneE164}`].sort();
            for (const key of keys) await tx.query('select pg_advisory_xact_lock(hashtext($1))', [key]);
            const used = await tx.query(
              `select coalesce(sum(i.quantity), 0)::int as units from orders o join order_items i on i.order_id = o.id
               where o.environment = $1 and o.price_rule = $2 and o.status = any($3::text[])
                 and (o.email_norm = $4 or o.phone_e164 = $5)`,
              [o.environment, input.cap.rule, CAP_STATUSES, input.cap.emailNorm, input.cap.phoneE164],
            );
            const units = num(used.rows[0].units);
            if (units + input.cap.quantity > input.cap.cap) {
              throw new StoreError('customer_limit', { remaining: Math.max(0, input.cap.cap - units) });
            }
          }
          if (input.counter) {
            await tx.query('insert into counters (name) values ($1) on conflict do nothing', [input.counter.name]);
            const c = await tx.query('update counters set value = value + 1 where name = $1 and value < $2 returning value',
              [input.counter.name, input.counter.max]);
            if (!c.rows.length) throw new StoreError('live_check_used');
          }
          if (input.reserve) {
            const r = await tx.query(
              `update inventory set reserved = reserved + $2, updated_at = $3::timestamptz
               where sku = $1 and reserved + sold + $2 <= sell_limit returning sku`,
              [input.reserve.sku, input.reserve.quantity, ts(now)],
            );
            if (!r.rows.length) {
              const inv = await tx.query('select sell_limit, reserved, sold from inventory where sku = $1', [input.reserve.sku]);
              const row = inv.rows[0];
              const available = row ? Math.max(0, num(row.sell_limit) - num(row.reserved) - num(row.sold)) : 0;
              throw new StoreError(available === 0 ? 'sold_out' : 'qty_unavailable', { available });
            }
          }
          const values = {
            ...o, status: 'created', fulfilment: 'unfulfilled', paidSen: 0, refundedSen: 0,
            stockState: input.reserve ? 'reserved' : 'none', createdAt: now, updatedAt: now,
          };
          const cols = [];
          const params = [];
          const marks = [];
          for (const [key, value] of Object.entries(values)) {
            const spec = ORDER_COLUMNS[key];
            if (!spec) throw new Error(`unknown order field ${key}`);
            cols.push(spec[0]);
            params.push(toDb(value, spec[1]));
            marks.push(`$${params.length}${cast(spec[1])}`);
          }
          const ins = await tx.query(`insert into orders (${cols.join(', ')}) values (${marks.join(', ')}) returning id`, params);
          const orderId = num(ins.rows[0].id);
          for (const item of input.items) {
            await tx.query(
              `insert into order_items (order_id, line_no, sku, name, unit_price_sen, quantity, line_total_sen)
               values ($1, $2, $3, $4, $5, $6, $7)`,
              [orderId, item.lineNo, item.sku, item.name, item.unitPriceSen, item.quantity, item.lineTotalSen],
            );
          }
          await insertPayment(tx, { id: orderId, orderNo: o.orderNo }, input.payment, now);
          await insertOrderEvent(tx, orderId, now, { actor: 'buyer', action: 'created', toStatus: 'created', detail: input.eventDetail ?? null });
          return { view: await loadViewTx(tx, orderId), replayed: false };
        });
      } catch (err) {
        if (isUnique(err, 'idempotency_key')) {
          const again = await lookup();
          if (again) return again;
        }
        if (isUnique(err, 'order_no') || isUnique(err, 'public_id') || isUnique(err, 'provider_ref')) {
          throw new StoreError('order_no_collision');
        }
        throw err;
      }
    },

    getOrderById: (id) => loadView(db, id),

    async getOrderByPublicId(publicId) {
      const id = await idBy('public_id', publicId);
      return id == null ? null : loadView(db, id);
    },
    async getOrderByNo(orderNo) {
      const id = await idBy('order_no', orderNo);
      return id == null ? null : loadView(db, id);
    },
    async getOrderByIdempotencyKey(key) {
      const id = await idBy('idempotency_key', key);
      return id == null ? null : loadView(db, id);
    },

    async getPaymentByRef(ref) {
      const r = await db.query('select * from payments where provider_ref = $1', [ref]);
      if (!r.rows.length) return null;
      const payment = fromRow(r.rows[0], PAYMENT_COLUMNS);
      return { view: await loadView(db, payment.orderId), payment };
    },

    async transition(orderId, decideFn, now, { actionKey = null } = {}) {
      try {
        return await db.transaction(async (tx) => {
          const locked = await tx.query('select id from orders where id = $1 for update', [orderId]);
          if (!locked.rows.length) return { applied: false, reason: 'not_found' };
          const current = await loadViewTx(tx, orderId);
          if (actionKey) {
            const dup = await tx.query('select 1 from order_events where action_key = $1', [actionKey]);
            if (dup.rows.length) return { applied: false, duplicateAction: true, reason: 'duplicate_action', view: current };
          }
          const sku = current.items[0]?.sku;
          let stock = null;
          if (sku) {
            const s = await tx.query('select sell_limit, reserved, sold from inventory where sku = $1 for update', [sku]);
            if (s.rows.length) stock = { sellLimit: num(s.rows[0].sell_limit), reserved: num(s.rows[0].reserved), sold: num(s.rows[0].sold) };
          }
          const decision = decideFn({ order: current, payments: current.payments, stock });
          if (!decision.ok) return { applied: false, reason: decision.reason, outcome: decision.outcome, view: current };
          const { createdPayment, emailIds } = await applyPlan(tx, current, decision.plan, now);
          return {
            applied: true, outcome: decision.outcome, plan: decision.plan, view: await loadViewTx(tx, orderId),
            createdPayment, emailIds,
          };
        });
      } catch (err) {
        if (err instanceof Abort) {
          return { applied: false, reason: err.reason, outcome: `ignored:${err.reason}`, view: await loadView(db, orderId) };
        }
        if (isUnique(err, 'action_key')) {
          return { applied: false, duplicateAction: true, reason: 'duplicate_action', view: await loadView(db, orderId) };
        }
        throw err;
      }
    },

    async recordPaymentEvent(e) {
      const r = await db.query(
        `insert into payment_events (payment_id, order_id, source, event_key, signature_ok, reported_status, mapped_state,
           amount_sen, outcome, payload, raw_body, received_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12::timestamptz)
         on conflict (event_key) do nothing returning id`,
        [e.paymentId ?? null, e.orderId ?? null, e.source, e.eventKey, e.signatureOk ?? null, e.reportedStatus ?? null,
          e.mappedState ?? null, e.amountSen ?? null, e.outcome ?? null, e.payload == null ? null : JSON.stringify(e.payload),
          e.rawBody ?? null, ts(e.receivedAt)],
      );
      return r.rows.length ? { inserted: true, id: num(r.rows[0].id) } : { inserted: false, id: null };
    },

    async setPaymentEventOutcome(id, outcome) {
      await db.query('update payment_events set outcome = $2 where id = $1', [id, outcome]);
    },

    async touchPaymentCheck(paymentId, now, minIntervalMs) {
      const r = await db.query(
        `update payments set last_checked_at = $2::timestamptz, check_count = check_count + 1
         where id = $1 and (last_checked_at is null or last_checked_at <= $3::timestamptz) returning id`,
        [paymentId, ts(now), ts(now - minIntervalMs)],
      );
      return r.rows.length === 1;
    },

    /** A status query failed: clear the check time so the reconcile job takes this payment first. */
    async releasePaymentCheck(paymentId) {
      await db.query('update payments set last_checked_at = null where id = $1', [paymentId]);
    },

    async paymentsToReconcile(now, limit) {
      const r = await db.query(
        `select id, order_id from payments
         where provider = 'leanx' and created_at >= $1::timestamptz
           and ((status = any($2::text[]) and (last_checked_at is null or last_checked_at <= $3::timestamptz))
             or (status = 'expired' and (last_checked_at is null or last_checked_at <= $4::timestamptz)))
         order by last_checked_at nulls first, created_at
         limit $5`,
        [ts(now - RECONCILE.lookbackMs), RECONCILE.openStatuses, ts(now - RECONCILE.openIntervalMs),
          ts(now - RECONCILE.expiredIntervalMs), limit],
      );
      return r.rows.map((row) => ({ orderId: num(row.order_id), paymentId: num(row.id) }));
    },

    async ordersToExpire(now, limit) {
      const r = await db.query(
        `select id from orders where status in ('created','pending_payment','failed') and expires_at <= $1::timestamptz
         order by expires_at limit $2`, [ts(now), limit],
      );
      return r.rows.map((row) => num(row.id));
    },

    queueEmail: (row, now) => queueEmailRow(db, row, now),

    async claimEmails({ ids = null, now, limit }) {
      const r = await db.query(
        `update outbox set status = 'sending', updated_at = $1::timestamptz
         where id in (
           select id from outbox
           where ((status = 'queued' and next_attempt_at <= $1::timestamptz)
               or (status = 'sending' and updated_at <= $2::timestamptz))
             and ($3::bigint[] is null or id = any($3::bigint[]))
           order by next_attempt_at, id
           limit $4
           for update skip locked)
         returning *`,
        [ts(now), ts(now - SENDING_STALE_MS), ids, limit],
      );
      return r.rows.map((row) => ({
        id: num(row.id), kind: row.kind, orderId: num(row.order_id), locale: row.locale, toRole: row.to_role,
        dedupeKey: row.dedupe_key, status: row.status, attempts: num(row.attempts), payload: row.payload ?? null,
        createdAt: msOf(row.created_at),
      })).sort((a, b) => a.id - b.id);
    },

    async finishEmail(id, result, now) {
      if (result.sent) {
        await db.query(`update outbox set status = 'sent', sent_at = $2::timestamptz, updated_at = $2::timestamptz,
                        attempts = attempts + 1, provider_message_id = $3, last_error = null where id = $1`,
        [id, ts(now), result.providerMessageId ?? null]);
      } else if (result.cancelled) {
        await db.query(`update outbox set status = 'cancelled', last_error = $2, updated_at = $3::timestamptz where id = $1`,
          [id, result.cancelled, ts(now)]);
      } else if (result.release) {
        await db.query(`update outbox set status = 'queued', updated_at = $2::timestamptz where id = $1`, [id, ts(now)]);
      } else {
        const r = await db.query('select attempts from outbox where id = $1', [id]);
        const attempts = num(r.rows[0]?.attempts ?? 0) + 1;
        const final = !result.retryable || attempts >= EMAIL_MAX_ATTEMPTS;
        await db.query(
          `update outbox set attempts = $2, last_error = $3, status = $4, next_attempt_at = $5::timestamptz, updated_at = $6::timestamptz
           where id = $1`,
          [id, attempts, String(result.code ?? 'error').slice(0, 80), final ? 'failed' : 'queued',
            ts(final ? now : nextEmailAttemptAt(attempts, now)), ts(now)],
        );
      }
    },

    async hit(bucket, windowStart) {
      const r = await db.query(
        `insert into rate_limits (bucket, window_start, count) values ($1, $2::timestamptz, 1)
         on conflict (bucket, window_start) do update set count = rate_limits.count + 1 returning count`,
        [bucket, ts(windowStart)],
      );
      return num(r.rows[0].count);
    },

    async peek(bucket, windowStart) {
      const r = await db.query('select count from rate_limits where bucket = $1 and window_start = $2::timestamptz', [bucket, ts(windowStart)]);
      return num(r.rows[0]?.count ?? 0);
    },

    async unhit(bucket, windowStart) {
      const r = await db.query(
        `update rate_limits set count = greatest(count - 1, 0)
         where bucket = $1 and window_start = $2::timestamptz returning count`,
        [bucket, ts(windowStart)],
      );
      return num(r.rows[0]?.count ?? 0);
    },

    async listOrders(filter, cursor, limit = 50) {
      const offset = decodeCursor(cursor);
      const params = [];
      const where = [];
      let order = 'o.created_at desc, o.id desc';
      const refundNeeded = `exists (select 1 from payments p where p.order_id = o.id and p.status = 'duplicate')`;
      const emailFailed = `exists (select 1 from outbox m where m.order_id = o.id and m.status = 'failed')`;
      switch (filter.view) {
        case 'needs_action':
          where.push(`((o.status = 'pending_payment' and o.provider = 'manual') or o.status = 'needs_review' or ${refundNeeded} or ${emailFailed})`);
          order = 'o.created_at, o.id';
          break;
        case 'to_ship':
          where.push(`o.status = 'paid' and o.fulfilment = 'unfulfilled'`);
          order = 'o.paid_at, o.id';
          break;
        case 'shipped':
          where.push(`o.fulfilment = 'shipped'`);
          order = 'o.shipped_at desc, o.id desc';
          break;
        default:
          break;
      }
      if (filter.status) {
        params.push(filter.status);
        where.push(`o.status = $${params.length}`);
      }
      const q = (filter.q ?? '').trim();
      if (q) {
        const orderNo = normalizeOrderNo(q.replace(/-[1-5]$/, ''));
        const digits = q.replace(/\D/g, '').replace(/^(60|0)/, '');
        params.push(orderNo ?? '', q.toLowerCase(), digits.length >= 9 ? `+60${digits}` : '');
        const n = params.length;
        where.push(`(o.order_no = $${n - 2} or o.email_norm = $${n - 1} or o.phone_e164 = $${n}
          or exists (select 1 from payments p where p.order_id = o.id and lower(p.provider_ref) = $${n - 1}))`);
      }
      params.push(limit + 1, offset);
      const r = await db.query(
        `select o.*, ${refundNeeded} as refund_needed, ${emailFailed} as email_failed,
           (select coalesce(sum(i.quantity), 0)::int from order_items i where i.order_id = o.id) as quantity,
           (select coalesce(array_agg(n.number order by n.number), '{}') from pioneer_numbers n
              where n.order_id = o.id and n.retired_at is null) as pioneer
         from orders o ${where.length ? `where ${where.join(' and ')}` : ''}
         order by ${order} limit $${params.length - 1} offset $${params.length}`,
        params,
      );
      const rows = r.rows.slice(0, limit).map((row) => {
        const o = fromRow(row, ORDER_COLUMNS);
        return {
          orderNo: o.orderNo, status: o.status, fulfilment: o.fulfilment, reviewReason: o.reviewReason, provider: o.provider,
          environment: o.environment, totalSen: o.totalSen, paidSen: o.paidSen, refundedSen: o.refundedSen,
          quantity: num(row.quantity), deliveryZone: o.deliveryZone, customerName: o.customerName,
          createdAt: o.createdAt, paidAt: o.paidAt, expiresAt: o.expiresAt, shippedAt: o.shippedAt,
          pioneerNumbers: (row.pioneer ?? []).map(Number), refundNeeded: Boolean(row.refund_needed), emailFailed: Boolean(row.email_failed),
        };
      });
      return { rows, next: r.rows.length > limit ? encodeCursor(offset + limit) : null };
    },

    async getOrderDetail(orderNo) {
      const id = await idBy('order_no', orderNo);
      if (id == null) return null;
      const [view, events, paymentEvents, emails] = await Promise.all([
        loadView(db, id),
        db.query('select * from order_events where order_id = $1 order by at, id', [id]),
        db.query(`select id, payment_id, source, event_key, signature_ok, reported_status, mapped_state, amount_sen, outcome,
                    payload, received_at from payment_events where order_id = $1 order by received_at, id`, [id]),
        db.query('select id, kind, to_role, status, attempts, last_error, created_at, sent_at from outbox where order_id = $1 order by id', [id]),
      ]);
      return {
        view,
        events: events.rows.map((e) => ({
          id: num(e.id), orderId: num(e.order_id), at: msOf(e.at), actor: e.actor, action: e.action,
          fromStatus: e.from_status, toStatus: e.to_status, detail: e.detail ?? null, actionKey: e.action_key ?? null,
        })),
        paymentEvents: paymentEvents.rows.map((e) => ({
          id: num(e.id), paymentId: num(e.payment_id), orderId: id, source: e.source, eventKey: e.event_key,
          signatureOk: e.signature_ok, reportedStatus: e.reported_status, mappedState: e.mapped_state,
          amountSen: num(e.amount_sen), outcome: e.outcome, payload: e.payload ?? null, receivedAt: msOf(e.received_at),
        })),
        emails: emails.rows.map((m) => ({
          id: num(m.id), kind: m.kind, toRole: m.to_role, status: m.status, attempts: num(m.attempts),
          lastError: m.last_error, createdAt: msOf(m.created_at), sentAt: msOf(m.sent_at),
        })),
      };
    },

    async updateStore(patch, actor, now, { actionKey = null } = {}) {
      const sku = patch.sku ?? 'byki-obd';
      try {
        return await db.transaction(async (tx) => {
          if (actionKey) {
            const dup = await tx.query('select 1 from store_events where action_key = $1', [actionKey]);
            if (dup.rows.length) return { duplicate: true };
          }
          await tx.query('insert into inventory (sku) values ($1) on conflict do nothing', [sku]);
          await tx.query('insert into store_settings default values on conflict do nothing');
          const inv = (await tx.query('select sell_limit, reserved, sold from inventory where sku = $1 for update', [sku])).rows[0];
          const st = (await tx.query('select paused, paused_reason from store_settings where id = true for update')).rows[0];
          const before = { sellLimit: num(inv.sell_limit), paused: Boolean(st.paused), pausedReason: st.paused_reason ?? null };
          const after = { ...before };
          if (patch.sellLimit !== undefined) {
            if (patch.sellLimit < num(inv.reserved) + num(inv.sold)) {
              throw new StoreError('not_allowed', { reserved: num(inv.reserved), sold: num(inv.sold) });
            }
            await tx.query('update inventory set sell_limit = $2, updated_at = $3::timestamptz, updated_by = $4 where sku = $1',
              [sku, patch.sellLimit, ts(now), actor]);
            after.sellLimit = patch.sellLimit;
          }
          if (patch.paused !== undefined) {
            after.paused = Boolean(patch.paused);
            after.pausedReason = patch.paused ? (patch.pausedReason ?? null) : null;
            await tx.query('update store_settings set paused = $1, paused_reason = $2, updated_at = $3::timestamptz, updated_by = $4 where id = true',
              [after.paused, after.pausedReason, ts(now), actor]);
          }
          await tx.query(
            'insert into store_events (at, actor, action, detail, action_key) values ($1::timestamptz, $2, $3, $4::jsonb, $5)',
            [ts(now), actor, 'store_updated', JSON.stringify({ sku, before, after }), actionKey],
          );
          return { duplicate: false, before, after };
        });
      } catch (err) {
        if (isUnique(err, 'action_key')) return { duplicate: true };
        throw err;
      }
    },

    async storeEvents(limit = 20) {
      const r = await db.query('select * from store_events order by at desc, id desc limit $1', [limit]);
      return r.rows.map((e) => ({ id: num(e.id), at: msOf(e.at), actor: e.actor, action: e.action, detail: e.detail ?? null }));
    },

    async applyRetention(now) {
      return db.transaction(async (tx) => {
        const erased = await tx.query(
          `update orders set customer_name = null, email = null, email_norm = null, phone_e164 = null, address_line1 = null,
             address_line2 = null, postcode = null, city = null, state_code = null, ip_hash = null,
             personal_data_erased_at = $1::timestamptz, updated_at = $1::timestamptz
           where personal_data_erased_at is null
             and ((status = any($2::text[]) and created_at < $3::timestamptz)
               or (not (status = any($2::text[])) and created_at < $4::timestamptz))
           returning id`,
          [ts(now), UNPAID_FINAL, ts(now - RETENTION.unpaidMs), ts(now - RETENTION.paidMs)],
        );
        const ids = erased.rows.map((r) => num(r.id));
        if (ids.length) {
          await tx.query('update payments set payment_url = null where order_id = any($1::bigint[])', [ids]);
          await tx.query(`update outbox set status = 'cancelled', last_error = 'erased', updated_at = $2::timestamptz
                          where order_id = any($1::bigint[]) and status = 'queued'`, [ids, ts(now)]);
        }
        const raw = await tx.query(`update payment_events set raw_body = null
                                    where raw_body is not null and received_at < $1::timestamptz`, [ts(now - RETENTION.rawBodyMs)]);
        const rate = await tx.query('delete from rate_limits where window_start < $1::timestamptz', [ts(now - RETENTION.rateLimitMs)]);
        return { erased: ids.length, rawCleared: raw.rowCount ?? 0, rateRows: rate.rowCount ?? 0 };
      });
    },

    async recordCronRun(name, run) {
      await db.query(
        `insert into cron_runs (name, started_at, finished_at, ok, detail) values ($1, $2::timestamptz, $3::timestamptz, $4, $5::jsonb)
         on conflict (name) do update set
           started_at = coalesce(excluded.started_at, cron_runs.started_at),
           finished_at = coalesce(excluded.finished_at, cron_runs.finished_at),
           ok = coalesce(excluded.ok, cron_runs.ok),
           detail = coalesce(excluded.detail, cron_runs.detail)`,
        [name, ts(run.startedAt ?? null), ts(run.finishedAt ?? null), run.ok ?? null, run.detail == null ? null : JSON.stringify(run.detail)],
      );
    },

    async getCronRuns() {
      const r = await db.query('select * from cron_runs order by name');
      return r.rows.map((row) => ({
        name: row.name, startedAt: msOf(row.started_at), finishedAt: msOf(row.finished_at), ok: row.ok, detail: row.detail ?? null,
      }));
    },

    async outboxSummary(now) {
      const r = await db.query(
        `select count(*) filter (where status in ('queued','sending'))::int as queued,
                count(*) filter (where status = 'failed')::int as failed,
                min(created_at) filter (where status in ('queued','sending')) as oldest
         from outbox`,
      );
      const row = r.rows[0];
      return { queued: num(row.queued), failed: num(row.failed), oldestQueuedMs: row.oldest ? now - msOf(row.oldest) : null };
    },

    async digestCounts(now) {
      const r = await db.query(
        `select
           (select count(*)::int from orders where paid_at >= $1::timestamptz and status in ('paid','refunded')) as paid_last_24h,
           (select count(*)::int from orders where status = 'paid' and fulfilment = 'unfulfilled') as to_ship,
           (select count(*)::int from orders where status = 'pending_payment' and provider = 'manual') as transfers,
           (select count(*)::int from orders where status = 'needs_review') as needs_review,
           (select count(*)::int from payments where status = 'duplicate') as refunds_needed`,
        [ts(now - 86_400_000)],
      );
      const row = r.rows[0];
      return {
        paidLast24h: num(row.paid_last_24h), toShip: num(row.to_ship), transfersToCheck: num(row.transfers),
        needsReview: num(row.needs_review), refundsNeeded: num(row.refunds_needed),
      };
    },

    async exportRows(filter) {
      const params = [];
      const where = [];
      if (filter.unshippedPaid) where.push(`status = 'paid' and fulfilment = 'unfulfilled'`);
      if (filter.status) {
        params.push(filter.status);
        where.push(`status = $${params.length}`);
      }
      if (filter.from != null) {
        params.push(ts(filter.from));
        where.push(`created_at >= $${params.length}::timestamptz`);
      }
      if (filter.to != null) {
        params.push(ts(filter.to));
        where.push(`created_at < $${params.length}::timestamptz`);
      }
      const r = await db.query(
        `select id from orders ${where.length ? `where ${where.join(' and ')}` : ''} order by coalesce(paid_at, created_at), id limit 5000`,
        params,
      );
      const out = [];
      for (const row of r.rows) {
        const v = await loadView(db, num(row.id));
        out.push({ ...v, paidPayment: v.payments.find((p) => p.status === 'paid' || p.status === 'refunded') ?? null });
      }
      return out;
    },
  };
  return store;
}

export { SCHEMA_VERSION };
