// Scheduled jobs (05-commerce-architecture.md §9.9). Both are idempotent: Vercel does not
// retry a failed run and may, rarely, deliver one twice.
//
// GET /api/cron/reconcile  status checks, expiry, email retries. Every 5 minutes needs a
//                          Vercel plan that allows it (Pro); see docs/revamp/05b-backend-notes.md.
// GET /api/cron/daily      the reconcile steps, then the fulfilment digest, retention
//                          clean-up and the "set open but closed" alert. 00:00 UTC is
//                          08:00 Malaysia time.
// Both need Authorization: Bearer <CRON_SECRET>, which Vercel sends when CRON_SECRET is set.

import { HttpError } from '../lib/errors.js';
import { describeError } from '../lib/log.js';
import { dateKeyMY } from '../lib/time.js';
import { secretMatches } from '../commerce/tokens.js';
import { checkPayment, expireDue, BUDGET_MS } from '../commerce/orders.js';
import { storefront } from '../commerce/store-state.js';
import { flushEmails, sendDueEmails, queueAlert } from '../email/outbox.js';


export function requireCron(ctx, request) {
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!ctx.env.secrets.cron || !m || !secretMatches(ctx.env.secrets.cron, m[1])) throw new HttpError(401, 'unauthorized');
}

/** Status checks for LeanX payments, oldest check first (§9.9 reconcile step 1). */
async function reconcilePayments(ctx, started, limit = 50) {
  const store = ctx.store();
  const due = await store.paymentsToReconcile(ctx.now, limit);
  let checked = 0;
  let failed = 0;
  for (const { orderId, paymentId } of due) {
    if (Date.now() - started > BUDGET_MS) break;
    const view = await store.getOrderById(orderId);
    const payment = view?.payments.find((p) => p.id === paymentId);
    if (!view || !payment || !ctx.provider(view.provider)) continue;
    const r = await checkPayment(ctx, view, payment, { source: 'reconcile', timeoutMs: 5000, throttle: false });
    if (r.checked) checked += 1;
    else failed += 1;
  }
  return { due: due.length, checked, failed };
}

async function run(ctx, name, fn) {
  const store = ctx.store();
  const startedAt = ctx.now;
  await store.recordCronRun(name, { startedAt, finishedAt: null, ok: null, detail: null }).catch(() => {});
  try {
    const detail = await fn();
    await store.recordCronRun(name, { startedAt, finishedAt: ctx.clock?.() ?? ctx.now, ok: true, detail });
    return { ok: true, ...detail };
  } catch (err) {
    ctx.log.error({ msg: 'cron_failed', job: name, err: describeError(err) });
    await store.recordCronRun(name, { startedAt, finishedAt: ctx.clock?.() ?? ctx.now, ok: false, detail: { error: err?.code ?? err?.name ?? 'error' } }).catch(() => {});
    throw err;
  }
}

export async function reconcileSteps(ctx) {
  const started = Date.now();
  const payments = await reconcilePayments(ctx, started);
  const expiry = await expireDue(ctx, { started });
  const emails = await sendDueEmails(ctx, 20);
  return { payments, expiry, emails };
}

export function reconcile(ctx) {
  return run(ctx, 'reconcile', () => reconcileSteps(ctx));
}

export function daily(ctx) {
  return run(ctx, 'daily', async () => {
    const store = ctx.store();
    const steps = await reconcileSteps(ctx);
    const date = dateKeyMY(ctx.now);

    // 1. The fulfilment digest, skipped when nothing is waiting (§11.4).
    const counts = await store.digestCounts(ctx.now);
    const waiting = counts.toShip + counts.transfersToCheck + counts.needsReview + counts.refundsNeeded;
    let digest = 'nothing_waiting';
    if (waiting > 0) {
      const q = await store.queueEmail({
        kind: 'daily_digest', orderId: null, locale: 'en', toRole: 'owner', dedupeKey: `daily_digest:${date}`, payload: { date },
      }, ctx.now);
      if (q.inserted) await flushEmails(ctx, [q.id]);
      digest = q.inserted ? 'queued' : 'already_queued';
    }

    // 2. Retention clean-up (§7.4).
    const retention = await store.applyRetention(ctx.now);

    // 3. Set open, but a rule fails: tell the owner (§9.9).
    let alert = null;
    if (ctx.env.commerceMode === 'open') {
      const sf = await storefront(ctx, { all: true });
      const failing = sf.rules.filter((r) => !r.ok).map((r) => r.name);
      if (failing.length) {
        await queueAlert(ctx, 'rules_failing', { rules: failing }, `alert:rules_failing:${date}`);
        alert = failing;
      }
    }
    return { ...steps, digest, retention, alert };
  });
}
