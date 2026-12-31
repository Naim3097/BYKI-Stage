// The daily email at 08:00 Malaysia time (05 §11.3, §11.4). English only.
// The CSV of paid, unshipped orders is attached unless DIGEST_ATTACH_CSV=no.
import { renderEmail } from '../layout.js';

export function en(d) {
  const c = d.counts;
  const needAction = c.transfersToCheck + c.needsReview + c.refundsNeeded;
  const prefix = d.environment === 'test' ? '[TEST] ' : '';
  return renderEmail({
    lang: 'en',
    subject: `${prefix}BYKI orders ${d.dateLabel}: ${c.toShip} to ship, ${needAction} need action`,
    heading: `BYKI orders, ${d.dateLabel}`,
    blocks: [
      {
        rows: [
          ['Paid in the last 24 hours', String(c.paidLast24h)],
          ['Waiting to ship', String(c.toShip)],
          ['Transfers to check', String(c.transfersToCheck)],
          ['Need review', String(c.needsReview)],
          ['Refunds needed (duplicate payments)', String(c.refundsNeeded)],
        ],
      },
      {
        p: d.attachCsv
          ? 'The attached CSV lists every paid order that is not shipped yet. It holds names and addresses: keep it private and delete it when you are done.'
          : 'The list of orders to ship is in the admin page.',
      },
      { links: [['Open the admin page', d.adminUrl]] },
    ],
  });
}
