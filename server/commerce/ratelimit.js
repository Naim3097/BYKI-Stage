// Fixed-window rate limits kept in the store, so they hold across serverless instances
// (05-commerce-architecture.md §9.10). Buckets are keyed by an HMAC of the IP, never the IP.

import { HttpError } from '../lib/errors.js';
import { MINUTE, HOUR, DAY } from '../lib/time.js';

// Integration, 30 December 2026 (contracts §13.3, 05b): ordersIp10m was 5 and earlyAccessFailIp10m 10. Raised
// because carrier NAT puts many phones behind one address at the 7 am and 9 am rush; the daily order cap (the one
// that bounds how much stock one address can hold) is unchanged. To go back, set the two numbers to 5 and 10.
export const LIMITS = {
  ordersIp10m: { max: 10, windowMs: 10 * MINUTE },
  ordersIpDay: { max: 20, windowMs: DAY },
  ordersEmailHour: { max: 3, windowMs: HOUR },
  // Phase 4c, 30 December 2026 (contracts §13.3, 05b): was 60. Vercel serves IPv4 only, so every phone behind one
  // carrier address shares this count, and a new status page reads every 3 s in its first minute (20 reads): 240 lets
  // 12 new status pages behind one address poll at once. A read needs the public id and the order token, so this
  // limit guards the load, not against guessing. To go back, set it to 60.
  statusIpMinute: { max: 240, windowMs: MINUTE },
  orderActionsHour: { max: 10, windowMs: HOUR },
  callbackFailMinute: { max: 30, windowMs: MINUTE },
  callbackFailAllHour: { alertAt: 20, windowMs: HOUR },
  adminAuthFail: { max: 5, windowMs: 15 * MINUTE },
  // Ruling C30: wrong early access codes per address. Right codes are never counted, because
  // carrier NAT puts many phones behind one address. Codes are compared only from 7 to 9 am on the
  // opening day, so 30 a window is at most 360 guesses an address against a code of 8 or more
  // letters and digits (36^8, about 2.8 x 10^12).
  earlyAccessFailIp10m: { max: 30, windowMs: 10 * MINUTE },
};

export function windowStart(now, windowMs) {
  return Math.floor(now / windowMs) * windowMs;
}

function retryAfter(now, windowMs) {
  return Math.max(1, Math.ceil((windowStart(now, windowMs) + windowMs - now) / 1000));
}

/**
 * The 429 answer. scope, when given, goes in the body, so a page can tell which count refused: only the per-email
 * order limit sets one ('email'; contracts §13.4). Every other 429 has no scope.
 */
export function rateLimited(seconds, scope) {
  const extra = scope ? { retryAfterSeconds: seconds, scope } : { retryAfterSeconds: seconds };
  return new HttpError(429, 'rate_limited', extra, { 'retry-after': String(seconds) });
}

/** Counts one hit; throws 429 (with scope, when given) when the window's count goes over max. */
export async function consume(store, bucket, { max, windowMs }, now, scope) {
  const count = await store.hit(bucket, windowStart(now, windowMs));
  if (count > max) throw rateLimited(retryAfter(now, windowMs), scope);
  return count;
}

/** Throws 429 when the window already holds max or more hits; counts nothing. */
export async function ensureUnder(store, bucket, { max, windowMs }, now) {
  const count = await store.peek(bucket, windowStart(now, windowMs));
  if (count >= max) throw rateLimited(retryAfter(now, windowMs));
  return count;
}

/**
 * Takes one slot before an attempt that only some outcomes should count (ruling C30: wrong codes
 * count, right ones do not). The slot is taken first, in one atomic store write, so requests that
 * arrive together cannot all pass a check made before any of them was counted (a peek would let
 * them). Over max: the slot is given back and 429 is thrown, before the attempt is made.
 * Otherwise returns release(), to call when the attempt turns out not to count, with
 * release.keep(), to call when it does: keep() also counts the try in a second bucket of kept
 * tries only. Until one of them is called the slot is held, so more than max attempts in flight at
 * once from one bucket get 429 for a moment. That 429 says Retry-After: 1 when fewer than max tries
 * were kept (the refusal came from tries still in flight: handover-early-access, security-2
 * should-fix 1), else the end of the window.
 * release() and keep() never throw: a slot that could not be given back only makes this window one
 * stricter, and a kept try that was not recorded only makes a refusal say 1 second.
 * @returns {Promise<(() => Promise<void>) & { keep: () => Promise<void> }>}
 */
export async function reserve(store, bucket, { max, windowMs }, now) {
  const start = windowStart(now, windowMs);
  const keptBucket = `${bucket}:kept`;
  const count = await store.hit(bucket, start);
  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    await store.unhit(bucket, start).catch(() => {});
  };
  if (count > max) {
    await release();
    const kept = await store.peek(keptBucket, start).catch(() => max);
    throw rateLimited(kept < max ? 1 : retryAfter(now, windowMs));
  }
  release.keep = async () => {
    if (released) return;
    released = true; // the slot stays taken in the main bucket
    await store.hit(keptBucket, start).catch(() => {});
  };
  return release;
}
