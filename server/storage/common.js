// Rules shared by both stores, so the file store and Postgres behave the same.

import { MINUTE, HOUR, DAY } from '../lib/time.js';

export const SCHEMA_VERSION = '001';

/** Emails: retried at 1, 5, 15 and 60 minutes, then every 6 hours, up to 10 attempts (§11.1). */
export const EMAIL_MAX_ATTEMPTS = 10;
const EMAIL_BACKOFF_MINUTES = [1, 5, 15, 60];
export function nextEmailAttemptAt(attemptsSoFar, now) {
  const minutes = EMAIL_BACKOFF_MINUTES[attemptsSoFar - 1] ?? 360;
  return now + minutes * MINUTE;
}
/** A row left in 'sending' (a function that died mid-send) is claimable again after this. */
export const SENDING_STALE_MS = 10 * MINUTE;

/** Retention (§7.4). */
export const RETENTION = {
  unpaidMs: 90 * DAY,
  paidMs: 7 * 365 * DAY,
  rawBodyMs: 180 * DAY,
  rateLimitMs: DAY,
};
export const UNPAID_FINAL = ['expired', 'cancelled', 'failed'];

/**
 * Reconcile (§9.9): LeanX payments from the last 48 hours. Open attempts are checked when
 * not checked in 2 minutes. Attempts of expired orders are checked every 30 minutes, so a
 * late bank approval is still found when no callback comes (U13; an addition to §9.9).
 */
export const RECONCILE = {
  lookbackMs: 48 * HOUR,
  openStatuses: ['initiated', 'pending', 'error', 'failed'],
  openIntervalMs: 2 * MINUTE,
  expiredIntervalMs: 30 * MINUTE,
};

/** Orders that count towards the launch cap per email or phone (C6). */
export const CAP_STATUSES = ['created', 'pending_payment', 'failed', 'paid', 'needs_review'];

export const PERSONAL_FIELDS = [
  'customerName', 'email', 'emailNorm', 'phoneE164', 'addressLine1', 'addressLine2', 'postcode', 'city', 'stateCode', 'ipHash',
];

/** Admin list views (§11.5). */
export const VIEWS = ['needs_action', 'to_ship', 'shipped', 'all'];

/** Encodes an offset as the opaque cursor of the admin list. */
export function encodeCursor(offset) {
  return Buffer.from(JSON.stringify({ o: offset })).toString('base64url');
}
export function decodeCursor(cursor) {
  if (!cursor) return 0;
  try {
    const { o } = JSON.parse(Buffer.from(String(cursor), 'base64url').toString('utf8'));
    return Number.isInteger(o) && o >= 0 && o < 1_000_000 ? o : 0;
  } catch {
    return 0;
  }
}
