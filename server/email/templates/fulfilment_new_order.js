// To FULFILMENT_EMAIL when an order is paid (05 §11.3). English only.
import { renderEmail } from '../layout.js';
import { rm, zoneLabel, stateName } from './common.js';
import { formatStampMY } from '../../lib/time.js';

export function en(d) {
  const qty = d.items.reduce((n, i) => n + i.quantity, 0);
  const prefix = d.environment === 'test' ? '[TEST] ' : '';
  if (d.noDelivery) {
    return renderEmail({
      lang: 'en',
      subject: `${prefix}Live payment check ${d.orderNo} was paid: nothing to pack`,
      heading: 'Live payment check paid',
      blocks: [
        { p: `Order ${d.orderNo} is the live payment check (${rm(d.paidSen)}). Nothing is shipped. Refund it in the payment provider’s portal, then record the refund in the admin page.` },
        { links: [['Open in the admin page', d.adminUrl]] },
      ],
    });
  }
  const a = d.address;
  return renderEmail({
    lang: 'en',
    subject: `${prefix}Pack ${d.orderNo}: ${qty} × BYKI OBD, ${zoneLabel(d.zone, 'en')}`,
    heading: `Pack order ${d.orderNo}`,
    blocks: [
      {
        rows: [
          ['Quantity', `${qty} × BYKI OBD`],
          ['Pemandu Perintis card', d.pioneerNumbers.length ? d.pioneerNumbers.map((n) => `#${String(n).padStart(3, '0')}`).join(', ') : ''],
          ['Paid', d.paidAt ? `${formatStampMY(d.paidAt)} (Malaysia time)` : ''],
          ['Total', rm(d.totalSen)],
        ],
      },
      { h: 'Deliver to' },
      { rows: [['Name', a?.name], ['Phone', a?.phone], ['Address', a?.line1], ['', a?.line2], ['Postcode and city', a ? `${a.postcode} ${a.city}` : ''], ['State', a ? stateName(a.state, 'en') : '']] },
      { links: [['Open in the admin page', d.adminUrl]] },
    ],
  });
}
