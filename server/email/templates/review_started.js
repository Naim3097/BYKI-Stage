// The order entered needs_review (05 §11.3). "{review time}" is an owner setting (Q13)
// that is not set, so the sentence promising a reply time is left out.
import { renderEmail } from '../layout.js';
import { customerFooter, orderButton, testNote } from './common.js';

export function en(d) {
  return renderEmail({
    lang: 'en',
    subject: `Order ${d.orderNo}: we are checking your payment`,
    heading: 'We are checking your payment',
    blocks: [
      ...testNote(d, 'en'),
      { p: `We received a payment for order ${d.orderNo} that our team needs to check, for example because it arrived after the order closed. You do not need to do anything.` },
    ],
    button: orderButton(d, 'en'),
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  return renderEmail({
    lang: 'ms',
    subject: `Pesanan ${d.orderNo}: kami sedang menyemak pembayaran anda`,
    heading: 'Kami sedang menyemak pembayaran anda',
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Kami telah menerima pembayaran untuk pesanan ${d.orderNo} yang perlu disemak oleh pasukan kami, contohnya kerana ia diterima selepas pesanan ditutup. Anda tidak perlu berbuat apa-apa.` },
    ],
    button: orderButton(d, 'ms'),
    footer: customerFooter(d, 'ms'),
  });
}
