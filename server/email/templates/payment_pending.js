// LeanX reports the payment pending for more than 10 minutes, sent once (05 §11.3).
// §11.3's last sentence (what happens to money taken if the bank never confirms) waits
// for the FPX reversal rules (Q9), so it is left out rather than promised.
import { renderEmail } from '../layout.js';
import { customerFooter, orderButton, testNote } from './common.js';

export function en(d) {
  return renderEmail({
    lang: 'en',
    subject: `Order ${d.orderNo}: waiting for your bank`,
    heading: 'Waiting for your bank',
    blocks: [
      ...testNote(d, 'en'),
      { p: 'Your bank has not confirmed your payment yet. If money has left your account, do not pay again.' },
      { p: 'We will email you as soon as your bank confirms.' },
    ],
    button: orderButton(d, 'en'),
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  return renderEmail({
    lang: 'ms',
    subject: `Pesanan ${d.orderNo}: menunggu pengesahan bank`,
    heading: 'Menunggu pengesahan bank',
    blocks: [
      ...testNote(d, 'ms'),
      { p: 'Bank anda belum mengesahkan pembayaran anda. Jika wang telah ditolak daripada akaun anda, jangan bayar sekali lagi.' },
      { p: 'Kami akan menghantar e-mel sebaik sahaja bank anda mengesahkannya.' },
    ],
    button: orderButton(d, 'ms'),
    footer: customerFooter(d, 'ms'),
  });
}
