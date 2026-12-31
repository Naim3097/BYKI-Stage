// GET and POST /api/admin/store: the pause switch and the sell limit (05 §9.9, §11.5).

import { HttpError, StoreError } from '../lib/errors.js';
import { normalizeText, hasForbiddenChars } from '../lib/text.js';
import { isoMY } from '../lib/time.js';
import { storefront } from '../commerce/store-state.js';

const MAX_SELL_LIMIT = 100_000;

export async function getStore(ctx) {
  const store = ctx.store();
  const [stock, settings, sf, events] = await Promise.all([
    store.getStock('byki-obd'),
    store.getSettings(),
    storefront(ctx, { all: true }),
    store.storeEvents(10),
  ]);
  return {
    state: sf.state,
    environment: ctx.env.paymentEnv,
    paused: settings.paused,
    pausedReason: settings.pausedReason,
    stock: { ...stock, available: Math.max(0, stock.sellLimit - stock.reserved - stock.sold) },
    recentChanges: events.map((e) => ({ at: isoMY(e.at), actor: e.actor, before: e.detail?.before ?? null, after: e.detail?.after ?? null })),
  };
}

export async function postStore(ctx, body, auth) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  if (!b) throw new HttpError(400, 'invalid', { fields: { body: 'required' } });
  const fields = {};
  const patch = {};
  for (const key of Object.keys(b)) if (!['paused', 'pausedReason', 'sellLimit'].includes(key)) fields[key] = 'unknown_key';
  if (b.paused !== undefined) {
    if (typeof b.paused !== 'boolean') fields.paused = 'format';
    else patch.paused = b.paused;
  }
  if (b.pausedReason !== undefined && b.pausedReason !== null) {
    const reason = typeof b.pausedReason === 'string' ? normalizeText(b.pausedReason) : null;
    if (reason === null || reason.length > 200 || hasForbiddenChars(reason)) fields.pausedReason = 'format';
    else patch.pausedReason = reason || null;
  }
  if (b.sellLimit !== undefined) {
    if (!Number.isInteger(b.sellLimit) || b.sellLimit < 0 || b.sellLimit > MAX_SELL_LIMIT) fields.sellLimit = 'format';
    else patch.sellLimit = b.sellLimit;
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'invalid', { fields });
  if (patch.paused === undefined && patch.sellLimit === undefined) throw new HttpError(400, 'invalid', { fields: { body: 'no_change' } });
  try {
    const r = await ctx.store().updateStore(patch, auth.actor, ctx.now, { actionKey: auth.actionKey });
    if (r?.duplicate) return { ok: true, duplicate: true, ...(await getStore(ctx)) };
    ctx.log.info({ msg: 'admin_store', actor: auth.actor, paused: patch.paused, sellLimit: patch.sellLimit });
  } catch (err) {
    if (err instanceof StoreError && err.code === 'not_allowed') {
      throw new HttpError(409, 'not_allowed', { reason: 'below_reserved_and_sold', reserved: err.detail.reserved, sold: err.detail.sold });
    }
    throw err;
  }
  return { ok: true, ...(await getStore(ctx)) };
}
