// A transfer order was placed: how to pay (05 §11.3, `order_received_transfer`).
import { renderEmail } from '../layout.js';
import { rm, when, customerFooter, orderButton, testNote } from './common.js';

function transferRows(t, lang) {
  if (t.test) return [];
  return [{
    rows: lang === 'ms'
      ? [['Nama akaun', t.accountName], ['Bank', t.bankName], ['Nombor akaun', t.accountNo], ['ID DuitNow', t.duitnowId],
        ['Rujukan', t.reference], ['Jumlah', rm(t.amountSen)]]
      : [['Account name', t.accountName], ['Bank', t.bankName], ['Account number', t.accountNo], ['DuitNow ID', t.duitnowId],
        ['Reference', t.reference], ['Amount', rm(t.amountSen)]],
  }];
}

export function en(d) {
  const t = d.transfer;
  return renderEmail({
    lang: 'en',
    subject: `Order ${d.orderNo}: please transfer ${rm(d.totalSen)}`,
    heading: `Transfer ${rm(d.totalSen)} to complete your order`,
    blocks: [
      ...testNote(d, 'en'),
      { p: `Thank you for your order. To complete it, transfer exactly ${rm(d.totalSen)} by ${when(t.payBy, 'en')}.` },
      ...(t.test ? [{ strong: 'TEST ACCOUNT. Do not transfer money to a test order.' }] : transferRows(t, 'en')),
      { p: `Put ${t.reference} in the payment reference so we can match it.` },
      { p: 'We email you when the money arrives. If it does not arrive by then, the order is cancelled and you owe nothing.' },
    ],
    button: orderButton(d, 'en'),
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  const t = d.transfer;
  return renderEmail({
    lang: 'ms',
    subject: `Pesanan ${d.orderNo}: sila pindahkan ${rm(d.totalSen)}`,
    heading: `Pindahkan ${rm(d.totalSen)} untuk melengkapkan pesanan anda`,
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Terima kasih atas pesanan anda. Untuk melengkapkannya, pindahkan tepat ${rm(d.totalSen)} sebelum ${when(t.payBy, 'ms')}.` },
      ...(t.test ? [{ strong: 'AKAUN UJIAN. Jangan pindahkan wang untuk pesanan ujian.' }] : transferRows(t, 'ms')),
      { p: `Masukkan ${t.reference} sebagai rujukan pembayaran supaya kami dapat memadankannya.` },
      { p: 'Kami akan menghantar e-mel apabila wang diterima. Jika wang tidak diterima pada masa itu, pesanan dibatalkan dan anda tidak perlu membayar apa-apa.' },
    ],
    button: orderButton(d, 'ms'),
    footer: customerFooter(d, 'ms'),
  });
}
