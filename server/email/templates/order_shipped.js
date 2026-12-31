// The order was shipped (05 §11.3; 03b §6.2, "Dispatch"): courier, tracking number and
// link, delivery estimate, the quick start (the method line, in English on both versions
// until "Pasang. Semak. Faham." is approved, 03b N-1, then the three steps of /guide#start,
// as in src/content/en.js:520-529 and src/content/ms.js:519-528), and the warranty link.
import { renderEmail } from '../layout.js';
import { date, customerFooter, orderButton, testNote, rangeText } from './common.js';
import { facts } from '../../../src/content/facts.js';

// The adapter's Bluetooth name, from the facts (ruling C3; request commerce-ui-002), never typed here.
const BLUETOOTH = facts['adapter.bluetoothName'];

const METHOD_LINE = 'Plug in. Scan. Understand.';

const STEPS = {
  en: [
    ['Plug in BYKI OBD', 'The OBD2 port is under the dashboard on the driver’s side. The adapter only fits one way, and its Power light turns on.'],
    ['Open the BYKI app and add your car', 'Enter the make, model and year once. BYKI uses the make to show the correct meaning of manufacturer fault codes.'],
    ['Tap Check my car', 'Do this with the engine running. The result is ready in about one minute.'],
  ],
  ms: [
    ['Pasang BYKI OBD', 'Port OBD2 terletak di bawah papan pemuka di bahagian pemandu. Penyesuai hanya muat pada satu arah, dan lampu Power akan menyala.'],
    ['Buka aplikasi BYKI dan tambah kereta anda', 'Masukkan jenama, model dan tahun sekali sahaja. BYKI menggunakan jenama untuk memaparkan maksud yang betul bagi kod kerosakan khusus pengeluar.'],
    ['Tekan Semak kereta saya', 'Lakukan dengan enjin hidup. Keputusan siap dalam kira-kira satu minit.'],
  ],
};

function button(d, lang) {
  if (d.shipment.trackingUrl) return { label: lang === 'ms' ? 'Jejak bungkusan anda' : 'Track your parcel', href: d.shipment.trackingUrl };
  return orderButton(d, lang);
}

export function en(d) {
  const s = d.shipment;
  return renderEmail({
    lang: 'en',
    subject: 'Your BYKI OBD has shipped',
    heading: 'Your BYKI OBD is on its way',
    blocks: [
      ...testNote(d, 'en'),
      { p: `Your BYKI OBD adapter for order ${d.orderNo} was sent on ${date(s.shippedAt, 'en')} with ${s.courier}. Tracking number: ${s.trackingNo}.` },
      ...(d.zoneDays ? [{ p: `It usually arrives within ${rangeText(d.zoneDays, 'en')} working days.` }] : []),
      { p: `When it arrives: plug it into the OBD2 port, switch the ignition on, and choose ${BLUETOOTH.en} in the BYKI app.` },
      { h: METHOD_LINE },
      { ol: STEPS.en },
      { links: [['Read the user guide', d.links.guide]] },
      { p: `Lifetime warranty on the adapter. Read the warranty terms: ${d.links.warranty}` },
    ],
    button: button(d, 'en'),
    footer: customerFooter(d, 'en'),
  });
}

export function ms(d) {
  const s = d.shipment;
  return renderEmail({
    lang: 'ms',
    subject: 'BYKI OBD anda telah dihantar',
    heading: 'BYKI OBD anda dalam perjalanan',
    blocks: [
      ...testNote(d, 'ms'),
      { p: `Penyesuai BYKI OBD untuk pesanan ${d.orderNo} telah dihantar pada ${date(s.shippedAt, 'ms')} melalui ${s.courier}. Nombor penjejakan: ${s.trackingNo}.` },
      ...(d.zoneDays ? [{ p: `Ia biasanya tiba dalam tempoh ${rangeText(d.zoneDays, 'ms')} hari bekerja.` }] : []),
      { p: `Apabila ia tiba: pasang pada port OBD2, hidupkan suis pencucuh, dan pilih ${BLUETOOTH.ms} dalam aplikasi BYKI.` },
      { h: METHOD_LINE },
      { ol: STEPS.ms },
      { links: [['Baca panduan pengguna', d.links.guide]] },
      { p: `Waranti seumur hidup untuk penyesuai. Baca terma waranti: ${d.links.warranty}` },
    ],
    button: button(d, 'ms'),
    footer: customerFooter(d, 'ms'),
  });
}
