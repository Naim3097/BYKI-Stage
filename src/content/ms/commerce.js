// Commerce words every page with the purchase section loads first (Bahasa Malaysia): the section's product words, the
// locked control, the closed view, the loading line and the limits. Owner: BUY (refinement plan 9.1). Shape: 07 §6.2 and
// docs/revamp/build/contracts.md §6 and §14.5. Kept small on purpose, because Home and /adapter load it with the page
// (request home-001): the live states, the opening lines, the announcements, the early access form, the delivery and
// payment-method lines are in checkout.js, which the purchase section loads only once the commerce hint is open.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time. A string whose fact
// is empty becomes null and its line is hidden (contracts.md 14.4).
// Lines marked [NR] need a native Malay speaker (03b §8); [new] marks a line no document gives word for word (ruling C21).
// R1 keeps the current terms (penyesuai, aplikasi; plan section 5, C56).
export default {
  buy: {
    product: {
      heading: 'Dapatkan BYKI OBD', // [NR] audit 14 §3.9
      lead: 'Sebuah {fact:adapter.type}, dengan app BYKI yang percuma.', // [NR] [new] adapter.type starts in lower case in Malay
      box: 'Dalam kotak: {fact:adapter.box}.', // [NR] [new] as adapter.js "Dalam kotak"
      phones: 'Boleh digunakan pada {fact:app.platforms}.', // [NR] C37, contracts.md 14.3
      iphone: 'iPhone: {fact:app.ios}.', // [NR] C37's iPhone line (item 11), as the English
    },
    locked: {
      label: 'Beli BYKI OBD', // [NR]
    },
    closed: {
      soon: 'Pesanan akan dibuka dalam masa terdekat.', // [NR] 03b §2.2 rule 10 (request community-003); also /community's line
      primary: 'Sertai Komuniti BYKI', // [NR] C29
    },
    loading: {
      text: 'Menyemak sama ada pesanan sudah dibuka.', // [NR] [new]
      noscript: 'Membuat pesanan memerlukan JavaScript. Hidupkan JavaScript dalam browser anda, atau [hubungi kami](/support#contact).', // [NR] [new]
    },
    requirement: '{fact:adapter.cars}.', // C37
    scope: 'Membaca sistem enjin dan emisi sahaja.', // [NR]
  },
};
