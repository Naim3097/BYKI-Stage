// The receipt (05 §11.3, `payment_received`; 03b §6.2, "Receipt and acknowledgement").
// Carries every 08 C2 item: order number and date, items, unit price, delivery fee, total,
// "Prices include all taxes.", payment method, delivery address, delivery estimate, the
// seller block, links to Terms, Returns and Warranty, and how to claim the warranty.
// Sentences that need an owner value not yet set (dispatch days) are left out.
import { renderEmail } from '../layout.js';
import { rm, date, customerFooter, orderButton, testNote, orderRows, addressLines, methodLabel, rangeText } from './common.js';

function pioneerLine(d, lang) {
  if (!d.pioneerNumbers.length) return [];
  const n = d.pioneerNumbers.map((x) => `#${String(x).padStart(3, '0')}`).join(', ');
  return [{
    p: lang === 'ms'
      ? `Nombor Pemandu Perintis anda ialah ${n}. Kad bernombor disertakan dalam bungkusan anda.`
      : `Your Pemandu Perintis number is ${n}. The numbered card comes in your parcel.`,
  }];
}

export function en(d) {
  const next = d.noDelivery ? [] : [{
    p: d.dispatchDays
      ? `What happens next: we pack your order within ${rangeText(d.dispatchDays, 'en')} working days and email you the tracking number.`
      : 'What happens next: we email you the tracking number when your order ships.',
  }];
  return renderEmail({
    lang: 'en',
    subject: `BYKI order ${d.orderNo}: payment received`,
    heading: 'Payment received',
    blocks: [
      ...testNote(d, 'en'),
      { p: `Thank you. We received your payment of ${rm(d.paidSen)} on ${date(d.paidAt, 'en')}.` },
      { h: 'Your order' },
      { rows: [['Order number', d.orderNo], ['Order date', date(d.createdAt, 'en')], ['Payment method', methodLabel(d, 'en')]] },
      { rows: orderRows(d, 'en') },
      { p: 'Prices include all taxes.' },
      ...(d.noDelivery ? [] : [
        { h: 'Delivery address' },
        { p: addressLines(d, 'en').join(', ') },
        ...(d.zoneDays ? [{ p: `Delivery usually takes ${rangeText(d.zoneDays, 'en')} working days after we dispatch.` }] : []),
      ]),
      ...pioneerLine(d, 'en'),
      ...next,
      { p: `Warranty: lifetime warranty on the adapter. To claim, reply to this email with your order number. Read the warranty terms: ${d.links.warranty}` },
      { p: 'To correct your address or phone, or to cancel before we dispatch, reply to this email.' },
      { strong: 'Keep this email. It is your receipt and your proof for warranty claims.' },
      { links: [['Terms of sale', d.links.terms], ['Returns and refunds', d.links.returns], ['Warranty', d.links.warranty], ['Privacy policy', d.links.privacy]] },
    ],
    button: orderButton(d, 'en'),
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  const next = d.noDelivery ? [] : [{
    p: d.dispatchDays
      ? `Seterusnya: kami membungkus pesanan anda dalam tempoh ${rangeText(d.dispatchDays, 'ms')} hari bekerja dan menghantar nombor penjejakan melalui e-mel.`
      : 'Seterusnya: kami akan menghantar nombor penjejakan melalui e-mel apabila pesanan anda dihantar.',
  }];
  return renderEmail({
    lang: 'ms',
    subject: `Pesanan BYKI ${d.orderNo}: bayaran diterima`,
    heading: 'Bayaran diterima',
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Terima kasih. Kami telah menerima bayaran anda sebanyak ${rm(d.paidSen)} pada ${date(d.paidAt, 'ms')}.` },
      { h: 'Pesanan anda' },
      { rows: [['Nombor pesanan', d.orderNo], ['Tarikh pesanan', date(d.createdAt, 'ms')], ['Kaedah pembayaran', methodLabel(d, 'ms')]] },
      { rows: orderRows(d, 'ms') },
      { p: 'Harga termasuk semua cukai.' },
      ...(d.noDelivery ? [] : [
        { h: 'Alamat penghantaran' },
        { p: addressLines(d, 'ms').join(', ') },
        ...(d.zoneDays ? [{ p: `Penghantaran biasanya mengambil masa ${rangeText(d.zoneDays, 'ms')} hari bekerja selepas kami menghantar pesanan anda.` }] : []),
      ]),
      ...pioneerLine(d, 'ms'),
      ...next,
      { p: `Waranti: waranti seumur hidup untuk penyesuai. Untuk membuat tuntutan, balas e-mel ini dengan nombor pesanan anda. Baca terma waranti: ${d.links.warranty}` },
      { p: 'Untuk membetulkan alamat atau nombor telefon, atau untuk membatalkan sebelum kami menghantar, balas e-mel ini.' },
      { strong: 'Simpan e-mel ini. Ia ialah resit anda dan bukti untuk tuntutan waranti.' },
      { links: [['Terma jualan', d.links.terms], ['Pemulangan dan bayaran balik', d.links.returns], ['Waranti', d.links.warranty], ['Dasar privasi', d.links.privacy]] },
    ],
    button: orderButton(d, 'ms'),
    footer: customerFooter(d, 'ms'),
  });
}
