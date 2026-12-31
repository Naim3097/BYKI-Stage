// Admin authentication (05-commerce-architecture.md §9.9, §11.5).
//
// - ADMIN_TOKEN unset: every admin route answers 404, as if it did not exist.
// - Authorization: Bearer <ADMIN_TOKEN>, compared as SHA-256 digests in constant time.
// - The site's Origin: required on writes; on reads, a foreign Origin is refused.
// - X-Admin-Actor: a short label (for example "Danisy") recorded on every action.
// - X-Action-Id: a UUID per write action, stored as the event key, so a double click
//   records once.
// - 5 failed sign-ins per connection in 15 minutes: 429 for the rest of the window,
//   and an alert to the owner.

import { HttpError } from '../lib/errors.js';
import { normalizeText } from '../lib/text.js';
import { clientIp } from '../http.js';
import { checkOrigin } from '../commerce/origin.js';
import { adminTokenMatches, isUuidV4 } from '../commerce/tokens.js';
import { ensureUnder, windowStart, LIMITS } from '../commerce/ratelimit.js';
import { hashedIp } from '../commerce/orders.js';
import { queueAlert } from '../email/outbox.js';

const ACTOR = /^[\p{L}\p{N} ._'-]{1,40}$/u;

/**
 * @returns {Promise<{ actor: string, actionKey: string|null }>}
 */
export async function requireAdmin(ctx, request, { write = false } = {}) {
  const { env } = ctx;
  if (!env.secrets.admin) throw new HttpError(404, 'not_found');
  checkOrigin(request, env, { required: write });

  const now = ctx.now;
  const bucket = `admin-auth:${hashedIp(env, clientIp(request))}`;
  let store = null;
  try {
    store = ctx.store();
    await ensureUnder(store, bucket, LIMITS.adminAuthFail, now);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    store = null; // storage down: the token check still applies; the health page shows the cause
  }

  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!m || !adminTokenMatches(env.secrets.admin, m[1])) {
    if (store) {
      const start = windowStart(now, LIMITS.adminAuthFail.windowMs);
      const count = await store.hit(bucket, start).catch(() => 0);
      if (count === LIMITS.adminAuthFail.max) await queueAlert(ctx, 'admin_lockout', {}, `alert:admin_lockout:${bucket}:${start}`);
    }
    throw new HttpError(401, 'unauthorized');
  }

  const label = normalizeText(request.headers.get('x-admin-actor') ?? '');
  if (!ACTOR.test(label)) throw new HttpError(400, 'invalid', { fields: { actor: 'required' } });

  let actionKey = null;
  if (write) {
    const id = request.headers.get('x-action-id');
    if (!isUuidV4(id)) throw new HttpError(400, 'invalid', { fields: { actionId: 'required' } });
    actionKey = `admin:${id.toLowerCase()}`;
  }
  return { actor: `admin:${label}`, actionKey };
}
