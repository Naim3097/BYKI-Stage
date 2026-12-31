// POST /api/admin/run-checks: the payment checks, started from the admin page (plan build P0-B).
//
// The same steps as GET /api/cron/reconcile (server/cron/jobs.js reconcileSteps): ask LeanX about open payments,
// expire orders whose time has passed, retry due emails. It is the fallback while no 5-minute cron runs: staff
// press "Run the payment checks now" on Health, and the admin page runs it every 5 minutes while it is open.
// - An admin write: Bearer token, Origin and X-Action-Id, like the Store writes (server/admin/auth.js).
// - At most one run a minute for all staff together: 429 rate_limited while the last run is younger.
// - Each run is recorded as the cron run 'reconcile_admin', so Health lists it beside the scheduled jobs.

import { HttpError } from '../lib/errors.js';
import { describeError } from '../lib/log.js';
import { toMs } from '../lib/time.js';
import { reconcileSteps } from '../cron/jobs.js';

export const ADMIN_RUN = 'reconcile_admin';
const MIN_GAP_MS = 60_000;

export async function runChecks(ctx, auth) {
  const store = ctx.store();
  const last = (await store.getCronRuns()).find((r) => r.name === ADMIN_RUN);
  const lastStart = last ? toMs(last.startedAt) : null;
  if (Number.isFinite(lastStart) && ctx.now - lastStart < MIN_GAP_MS) {
    const seconds = Math.max(1, Math.ceil((lastStart + MIN_GAP_MS - ctx.now) / 1000));
    throw new HttpError(429, 'rate_limited', {}, { 'retry-after': String(seconds) });
  }

  const startedAt = ctx.now;
  await store.recordCronRun(ADMIN_RUN, { startedAt, finishedAt: null, ok: null, detail: null });
  try {
    const counts = await reconcileSteps(ctx);
    await store.recordCronRun(ADMIN_RUN, { startedAt, finishedAt: ctx.clock?.() ?? ctx.now, ok: true, detail: counts });
    ctx.log.info({ msg: 'admin_checks', actor: auth.actor, payments: counts.payments, expiry: counts.expiry });
    return { ok: true, ...counts };
  } catch (err) {
    ctx.log.error({ msg: 'admin_checks_failed', actor: auth.actor, err: describeError(err) });
    await store.recordCronRun(ADMIN_RUN, {
      startedAt, finishedAt: ctx.clock?.() ?? ctx.now, ok: false, detail: { error: err?.code ?? err?.name ?? 'error' },
    }).catch(() => {});
    throw err;
  }
}
