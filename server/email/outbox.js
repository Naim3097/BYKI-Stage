// The outbox (05-commerce-architecture.md §11.1). Emails are never sent inside a payment
// transaction: the transaction writes outbox rows, and after the commit the same request
// tries to send them (3 seconds each). The reconcile job sends what is still due, retrying
// at 1, 5, 15 and 60 minutes, then every 6 hours, up to 10 attempts. With no email
// provider configured, rows simply stay queued.

import { EmailError } from '../lib/errors.js';
import { describeError } from '../lib/log.js';
import { renderOutboxRow } from './render.js';
import { EMAIL_MAX_ATTEMPTS } from '../storage/common.js';

async function sendRow(ctx, provider, row) {
  const store = ctx.store();
  let rendered;
  try {
    rendered = await renderOutboxRow(ctx, row);
  } catch (err) {
    ctx.log.error({ msg: 'email_render_failed', kind: row.kind, err: describeError(err) });
    await store.finishEmail(row.id, { code: 'render_error', retryable: true }, ctx.now);
    return;
  }
  if (rendered.cancel) {
    await store.finishEmail(row.id, { cancelled: rendered.cancel }, ctx.now);
    return;
  }
  try {
    const sent = await provider.send(rendered.message, { timeoutMs: 3000 });
    await store.finishEmail(row.id, { sent: true, providerMessageId: sent.id ?? null }, ctx.now);
  } catch (err) {
    const retryable = err instanceof EmailError ? err.retryable : true;
    const code = err instanceof EmailError ? err.code : 'error';
    if (!(err instanceof EmailError)) ctx.log.error({ msg: 'email_send_failed', kind: row.kind, err: describeError(err) });
    else ctx.log.warn({ msg: 'email_send_failed', kind: row.kind, code });
    await store.finishEmail(row.id, { code, retryable }, ctx.now);
    const final = !retryable || row.attempts + 1 >= EMAIL_MAX_ATTEMPTS;
    if (final && row.kind !== 'alert') {
      const view = row.orderId ? await store.getOrderById(row.orderId).catch(() => null) : null;
      await queueAlert(ctx, 'email_failed', { kind: row.kind, orderNo: view?.orderNo ?? null, attempts: row.attempts + 1 }, `alert:email_failed:${row.id}`);
    }
  }
}

/** Sends the given outbox rows now, if a provider is configured. */
export async function flushEmails(ctx, ids) {
  if (!ids?.length) return;
  const provider = ctx.emailProvider();
  if (!provider) return;
  try {
    const rows = await ctx.store().claimEmails({ ids, now: ctx.now, limit: ids.length });
    for (const row of rows) await sendRow(ctx, provider, row);
  } catch (err) {
    // The rows stay queued (or reclaimable) and the reconcile job sends them.
    ctx.log.error({ msg: 'email_flush_failed', err: describeError(err) });
  }
}

/** Sends due rows (reconcile and daily jobs). */
export async function sendDueEmails(ctx, limit = 20) {
  const provider = ctx.emailProvider();
  if (!provider) return { sent: 0, skipped: 'no_provider' };
  const rows = await ctx.store().claimEmails({ now: ctx.now, limit });
  for (const row of rows) await sendRow(ctx, provider, row);
  return { attempted: rows.length };
}

/** Queues an alert to OWNER_EMAIL (no personal data) and tries to send it at once. */
export async function queueAlert(ctx, reason, detail, dedupeKey) {
  try {
    const r = await ctx.store().queueEmail({
      kind: 'alert', orderId: null, locale: 'en', toRole: 'owner', dedupeKey,
      payload: { reason, at: ctx.now, ...detail },
    }, ctx.now);
    if (r.inserted) await flushEmails(ctx, [r.id]);
  } catch (err) {
    ctx.log.error({ msg: 'alert_queue_failed', reason, err: describeError(err) });
  }
}
