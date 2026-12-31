// An admin recorded a refund (05 §11.3; 03b §6.2, "Refund": amount, method, date, bank timing).
import { renderEmail } from '../layout.js';
import { rm, date, customerFooter, testNote } from './common.js';

export function en(d) {
  return renderEmail({
    lang: 'en',
    subject: `Refund for BYKI order ${d.orderNo}`,
    heading: 'Refund recorded',
    blocks: [
      ...testNote(d, 'en'),
      { p: `We refunded ${rm(d.refund.amountSen)} for order ${d.orderNo} on ${date(d.refund.at, 'en')}, to the account you paid from. Your bank may take a few working days to show it.` },
    ],
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  return renderEmail({
    lang: 'ms',
    subject: `Bayaran balik untuk pesanan BYKI ${d.orderNo}`,
    heading: 'Bayaran balik direkodkan',
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Kami telah membuat bayaran balik sebanyak ${rm(d.refund.amountSen)} untuk pesanan ${d.orderNo} pada ${date(d.refund.at, 'ms')}, ke akaun yang anda gunakan untuk membayar. Bank anda mungkin mengambil masa beberapa hari bekerja untuk memaparkannya.` },
    ],
    footer: customerFooter(d, 'ms'),
  });
}
