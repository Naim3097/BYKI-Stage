// GET /api/admin/export.csv?from=&to=&status= (05 §9.9, §11.4).
// from and to are Malaysia dates (YYYY-MM-DD); `to` is inclusive. Without filters, every
// order. The answer is a CSV download that is never cached.

import { HttpError } from '../lib/errors.js';
import { DAY, dateKeyMY } from '../lib/time.js';
import { STATUSES } from '../commerce/state-machine.js';
import { ordersCsv } from '../commerce/csv.js';

function dayStart(value, field) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new HttpError(400, 'invalid', { fields: { [field]: 'format' } });
  const ms = Date.parse(`${value}T00:00:00+08:00`);
  if (!Number.isFinite(ms)) throw new HttpError(400, 'invalid', { fields: { [field]: 'format' } });
  return ms;
}

export async function exportCsv(ctx, url) {
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  const status = url.searchParams.get('status');
  const filter = {};
  if (from) filter.from = dayStart(from, 'from');
  if (to) filter.to = dayStart(to, 'to') + DAY;
  if (status) {
    if (status === 'to_ship') filter.unshippedPaid = true;
    else if (STATUSES.includes(status)) filter.status = status;
    else throw new HttpError(400, 'invalid', { fields: { status: 'unknown' } });
  }
  const rows = await ctx.store().exportRows(filter);
  const csv = ordersCsv(rows);
  ctx.log.info({ msg: 'admin_export', rows: rows.length });
  return new Response(csv, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="byki-orders-${dateKeyMY(ctx.now)}.csv"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex',
      'referrer-policy': 'no-referrer',
    },
  });
}
