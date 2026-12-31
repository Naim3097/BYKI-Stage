// Cancelled by the buyer or an admin, before payment (05 §11.3).
import { renderEmail } from '../layout.js';
import { date, customerFooter, testNote } from './common.js';

export function en(d) {
  return renderEmail({
    lang: 'en',
    subject: `Order ${d.orderNo} is cancelled`,
    heading: 'This order is cancelled',
    blocks: [
      ...testNote(d, 'en'),
      { p: `Order ${d.orderNo} was cancelled on ${date(d.cancelledAt, 'en')}. You were not charged.` },
    ],
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  return renderEmail({
    lang: 'ms',
    subject: `Pesanan ${d.orderNo} telah dibatalkan`,
    heading: 'Pesanan ini telah dibatalkan',
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Pesanan ${d.orderNo} telah dibatalkan pada ${date(d.cancelledAt, 'ms')}. Anda tidak dicaj.` },
    ],
    footer: customerFooter(d, 'ms'),
  });
}
