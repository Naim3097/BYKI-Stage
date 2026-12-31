// A transfer order expired (05 §11.3). Online orders that expire send nothing.
import { renderEmail } from '../layout.js';
import { when, customerFooter, testNote } from './common.js';

export function en(d) {
  return renderEmail({
    lang: 'en',
    subject: `Order ${d.orderNo} has expired`,
    heading: 'This order has expired',
    blocks: [
      ...testNote(d, 'en'),
      { p: `We did not receive a transfer by ${when(d.expiresAt, 'en')}, so we closed the order. You owe nothing.` },
      { p: 'If you did transfer, reply to this email and we will match your payment.' },
    ],
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  return renderEmail({
    lang: 'ms',
    subject: `Pesanan ${d.orderNo} telah tamat tempoh`,
    heading: 'Pesanan ini telah tamat tempoh',
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Kami tidak menerima pindahan sebelum ${when(d.expiresAt, 'ms')}, jadi kami telah menutup pesanan ini. Anda tidak perlu membayar apa-apa.` },
      { p: 'Jika anda telah membuat pindahan, balas e-mel ini dan kami akan memadankan pembayaran anda.' },
    ],
    footer: customerFooter(d, 'ms'),
  });
}
