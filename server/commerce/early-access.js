// Early access for the BYKI Community (ruling C30, amending C29): members order from
// sale.earlyAccessAt with one shared code, everyone from sale.opensAt.
//
// - The code is the owner's. It lives only in EARLY_ACCESS_CODE, which env.js keeps as a Secret
//   in its normal form (upper case, no spaces or hyphens). It never goes into a response, a log
//   line, a URL or the database. There is no access_codes table (C30 supersedes 05 §7.1).
// - Early access is on when the config sets earlyAccessAt and the code is valid
//   (earlyAccessOn in store-state.js). A missing or invalid code turns it off and never closes
//   the store: everyone can still buy from opensAt.
// - A presented code is normalised the same way, then both are compared as SHA-256 digests with
//   crypto.timingSafeEqual, so the time taken depends neither on where they differ nor on their
//   lengths. It matches only at a length the order field accepts as typed (6 to 64 characters,
//   validate.js), so a code accepted by POST /api/early-access is never refused by POST /api/orders.
// - POST /api/early-access counts wrong tries per hashed address. Each try takes its slot before
//   the comparison (reserve in ratelimit.js), so requests sent together cannot all be compared;
//   an address over the limit gets 429 before anything is compared. A right try gives its slot
//   back, so right tries are never counted: carrier NAT puts many phones behind one address.
//   POST /api/orders needs no count of its own here: its per-address order limit is taken,
//   atomically, before the code is compared (orders.js).

import { HttpError } from '../lib/errors.js';
import { isoMY } from '../lib/time.js';
import { normalizeAccessCode } from '../lib/text.js';
import { secretMatches } from './tokens.js';
import { storefront, earlyAccessOn } from './store-state.js';
import { reserve, LIMITS } from './ratelimit.js';
import { ACCESS_CODE_LENGTH } from './validate.js';

export { earlyAccessOn };

const BODY_KEYS = ['code'];

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * True when `presented` is the early access code, ignoring case, spaces and hyphens, and is as
 * long as the order field allows. The digests are always compared, so a length out of bounds does
 * not answer sooner than a wrong code.
 */
export function earlyAccessCodeMatches(env, presented) {
  if (!env?.earlyAccessCode || typeof presented !== 'string') return false;
  const same = secretMatches(env.earlyAccessCode, normalizeAccessCode(presented));
  return same && presented.length >= ACCESS_CODE_LENGTH.min && presented.length <= ACCESS_CODE_LENGTH.max;
}

/** The admin health block (05 §9.9): whether early access is on, its window, and the code's state, never its value. */
export function earlyAccessHealth(env, config) {
  const at = config?.sale?.earlyAccessAt ?? null;
  let code = 'missing';
  if (env.earlyAccessCode) code = 'set';
  else if (env.problems.some((p) => p.name === 'EARLY_ACCESS_CODE')) code = 'invalid';
  return {
    on: earlyAccessOn(env, config),
    from: isoMY(at),
    until: at == null ? null : isoMY(config.sale.opensAt),
    code,
  };
}

/**
 * POST /api/early-access after the HTTP checks (method, type, size, Origin).
 *   200 { ok: true, until }               the right code, in early_access
 *   403 { error: 'early_access_code' }    a wrong or missing code, or one that is not a string (counted)
 *   409 { error: 'closed', state }        any other state, open included
 *   429 rate_limited                      this address is over the wrong-try limit, counting tries in
 *                                         flight; nothing is compared. Retry-After is 1 when the refusal
 *                                         came only from tries in flight, else the window's end
 *   400 invalid                           a body that is not an object, or one with keys other than code
 * @param {Object} ctx
 * @param {{ body: unknown, ipKey: string }} req  ipKey: the hashed client address (orders.js hashedIp)
 * @returns {Promise<{ status: number, body: Object }>}
 */
export async function unlockEarlyAccess(ctx, { body, ipKey }) {
  if (!isPlainObject(body)) throw new HttpError(400, 'invalid', { fields: { body: 'required' } });
  const unknown = Object.keys(body).filter((k) => !BODY_KEYS.includes(k));
  if (unknown.length) throw new HttpError(400, 'invalid', { fields: Object.fromEntries(unknown.map((k) => [k, 'unknown_key'])) });

  const sf = await storefront(ctx);
  if (sf.state !== 'early_access') throw new HttpError(409, 'closed', { state: sf.state });

  // The slot is taken before the comparison; 429 here means nothing was compared.
  const release = await reserve(ctx.store(), `early-access:fail:${ipKey}`, LIMITS.earlyAccessFailIp10m, ctx.now);
  if (!earlyAccessCodeMatches(ctx.env, body.code)) {
    await release.keep(); // the slot stays taken: a wrong try counts
    ctx.log.info({ msg: 'early_access', outcome: 'refused' });
    throw new HttpError(403, 'early_access_code');
  }
  await release(); // a right try is never counted
  ctx.log.info({ msg: 'early_access', outcome: 'accepted' });
  return { status: 200, body: { ok: true, until: isoMY(ctx.config.sale.opensAt) } };
}
