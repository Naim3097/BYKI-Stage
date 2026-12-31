// Shared pieces of the email templates.
//
// English follows 05-commerce-architecture.md §11.3 and 03b-content-and-voice.md §6.2.
// Malay uses the 03b glossary (pesanan, penyesuai, waranti seumur hidup, resit, bayaran
// balik). ALL MALAY TEXT IS A DRAFT that needs a native reviewer before go-live
// (03b §8; docs/revamp/05b-backend-notes.md). No dashes as punctuation: the repo's
// content check bans them, and server/test/outbox.test.js applies the same check here.

import { rm } from '../../lib/money.js';
import { formatDateMY, formatTimeMY, isoMY } from '../../lib/time.js';
import { STATES } from '../../commerce/shipping.js';

export { rm };

/** "Sunday 3 January 2027" or "Ahad 3 Januari 2027". */
export function date(ms, lang) {
  return formatDateMY(ms, lang);
}

/** "11:59 pm" or "11:59 malam" (Malay day periods: draft, needs review). */
export function time(ms, lang) {
  if (lang !== 'ms') return formatTimeMY(ms, 'en');
  const iso = isoMY(ms);
  const h = Number(iso.slice(11, 13));
  const m = iso.slice(14, 16);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  let period = 'malam';
  if (h === 0) period = 'tengah malam';
  else if (h < 12) period = 'pagi';
  else if (h < 14) period = 'tengah hari';
  else if (h < 19) period = 'petang';
  return `${h12}:${m} ${period}`;
}

/** "11:59 pm on Sunday 3 January 2027" or "11:59 malam pada Ahad 3 Januari 2027". */
export function when(ms, lang) {
  return lang === 'ms' ? `${time(ms, lang)} pada ${date(ms, lang)}` : `${time(ms, lang)} on ${date(ms, lang)}`;
}

export function zoneLabel(zone, lang) {
  if (zone === 'east') return lang === 'ms' ? 'Sabah, Sarawak dan Labuan' : 'Sabah, Sarawak and Labuan';
  return lang === 'ms' ? 'Semenanjung Malaysia' : 'Peninsular Malaysia';
}

export function stateName(code, lang) {
  return STATES[code]?.[lang === 'ms' ? 'ms' : 'en'] ?? '';
}

export function methodLabel(d, lang) {
  if (d.provider === 'manual') return lang === 'ms' ? 'Pindahan bank' : 'Bank transfer';
  return lang === 'ms' ? 'Perbankan dalam talian FPX' : 'FPX online banking';
}

export function rangeText([min, max], lang) {
  if (min === max) return lang === 'ms' ? `${min}` : `${min}`;
  return lang === 'ms' ? `${min} hingga ${max}` : `${min} to ${max}`;
}

/** The seller block: "BYKI Auto Tech Sdn Bhd (SSM), address." Empty parts are left out. */
export function sellerLine(seller) {
  const name = seller.registration ? `${seller.company} (${seller.registration})` : seller.company;
  const parts = [name, seller.address].filter(Boolean).join(', ');
  const contact = [seller.email, seller.phone].filter(Boolean).join(', ');
  return contact ? `${parts}. ${contact}.` : `${parts}.`;
}

/** The footer every customer email ends with (§11.3). */
export function customerFooter(d, lang) {
  const support = d.supportEmail;
  const first = lang === 'ms'
    ? `Ini ialah e-mel perkhidmatan tentang pesanan anda ${d.orderNo}. Ada soalan? Balas e-mel ini${support ? ` atau hubungi ${support}` : ''}.`
    : `This is a service email about your order ${d.orderNo}. Questions? Reply to this email${support ? ` or contact ${support}` : ''}.`;
  return [first, sellerLine(d.seller)];
}

export function orderButton(d, lang) {
  return d.statusUrl ? { label: lang === 'ms' ? 'Lihat pesanan anda' : 'See your order', href: d.statusUrl } : null;
}

export function testNote(d, lang) {
  if (d.environment !== 'test') return [];
  return [{ strong: lang === 'ms' ? 'Kedai ujian. Tiada bayaran sebenar diambil di sini.' : 'Test store. No real payments are taken here.' }];
}

export function addressLines(d, lang) {
  if (!d.address) return [];
  const a = d.address;
  return [a.name, a.line1, a.line2, `${a.postcode} ${a.city}`, stateName(a.state, lang)].filter(Boolean);
}

/** Lines of the order: items, delivery, total. */
export function orderRows(d, lang) {
  const rows = d.items.map((i) => [`${i.name} × ${i.quantity}`, rm(i.lineTotalSen)]);
  if (d.items.length === 1 && d.items[0].quantity > 1) {
    rows.push([lang === 'ms' ? 'Harga seunit' : 'Unit price', rm(d.items[0].unitPriceSen)]);
  }
  if (!d.noDelivery) rows.push([lang === 'ms' ? `Penghantaran ke ${zoneLabel(d.zone, lang)}` : `Delivery to ${zoneLabel(d.zone, lang)}`, rm(d.deliverySen)]);
  rows.push([lang === 'ms' ? 'Jumlah' : 'Total', rm(d.totalSen)]);
  return rows;
}
