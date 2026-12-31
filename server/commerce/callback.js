// POST /api/pay/leanx/callback?ref=&sig= (05-commerce-architecture.md §8.3, §9.8).
//
// A callback is only a reason to ask LeanX's status API now. It never marks anything
// paid on its own (§8.5). Answers:
//   200 {"ok":true}  once the event is recorded, including duplicates and no-ops
//   404              bad or missing sig (and LeanX not configured)
//   401              bad JWT
//   400              malformed JSON
//   500              only when the database write fails, so LeanX retries
// If the status query after a recorded callback fails, the answer is still 200; the
// reconcile job checks that payment on its next run.

import { HttpError } from '../lib/errors.js';
import { clientIp, readBody } from '../http.js';
import { ensureUnder, windowStart, LIMITS } from './ratelimit.js';
import { hashedIp, checkPayment } from './orders.js';
import { queueAlert } from '../email/outbox.js';

const MAX_BYTES = 16 * 1024;

async function countFailure(ctx, bucket) {
  const store = ctx.store();
  const now = ctx.now;
  try {
    await store.hit(bucket, windowStart(now, LIMITS.callbackFailMinute.windowMs));
    const hourStart = windowStart(now, LIMITS.callbackFailAllHour.windowMs);
    const all = await store.hit('callback-fail:all', hourStart);
    if (all === LIMITS.callbackFailAllHour.alertAt) {
      await queueAlert(ctx, 'bad_callbacks', { count: all }, `alert:bad_callbacks:${hourStart}`);
    }
  } catch {
    // Counting is best effort; the request is refused either way.
  }
}

export async function leanxCallback(ctx, request, url) {
  const { env } = ctx;
  const store = ctx.store();
  const now = ctx.now;
  const bucket = `callback-fail:${hashedIp(env, clientIp(request))}`;
  await ensureUnder(store, bucket, LIMITS.callbackFailMinute, now);

  const rawBody = await readBody(request, MAX_BYTES);
  const provider = ctx.provider('leanx');
  if (!provider) throw new HttpError(404, 'not_found');

  const v = provider.verifyCallback({ url, rawBody });
  if (!v.ok) {
    if (v.error === 'not_found' || v.error === 'unauthorized') await countFailure(ctx, bucket);
    if (v.error === 'unauthorized') {
      if (env.paymentEnv === 'test' && v.eventKey) {
        // Kept in the test environment only, to settle the sandbox questions (05 §14.4).
        await store.recordPaymentEvent({
          source: 'callback', eventKey: v.eventKey, signatureOk: false, outcome: `rejected:${v.reason ?? 'jwt'}`,
          rawBody, receivedAt: now,
        }).catch(() => {});
      }
      throw new HttpError(401, 'unauthorized');
    }
    if (v.error === 'bad_request') throw new HttpError(400, 'invalid', { fields: { body: 'json' } });
    throw new HttpError(404, 'not_found');
  }

  const found = await store.getPaymentByRef(v.providerRef);
  if (!found || found.view.provider !== 'leanx') throw new HttpError(404, 'not_found');
  const { view, payment } = found;
  ctx.orderNo = view.orderNo;

  // A database failure here throws, and the router answers 500, so LeanX retries.
  const rec = await store.recordPaymentEvent({
    paymentId: payment.id,
    orderId: view.id,
    source: 'callback',
    eventKey: v.eventKey,
    signatureOk: true,
    reportedStatus: v.claim.invoiceStatus,
    mappedState: null,
    amountSen: v.claim.amountSen,
    outcome: 'received',
    payload: { claim: v.claim },
    rawBody,
    receivedAt: now,
  });
  if (!rec.inserted) return { ok: true };

  const r = await checkPayment(ctx, view, payment, {
    source: 'callback', timeoutMs: 5000, afterVerifiedCallback: true, throttle: false, releaseOnFailure: true,
  });
  const outcome = r.checked
    ? (r.transition?.applied ? r.transition.outcome : `ignored:${r.transition?.reason ?? 'none'}`)
    : `status_query_failed:${r.error ?? 'none'}`;
  await store.setPaymentEventOutcome(rec.id, outcome).catch(() => {});
  return { ok: true };
}
