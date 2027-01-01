// Words for /partner/<slug> (Bahasa Malaysia), "The paper": one template for every partner workshop that has
// given written permission (03 §1.2; ruling 20). Owner: the about-partner builder. Shape: 07 §6.2 and
// docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time (the
// workshop's name from src/data/partners.js). An empty fact or a missing {name} hides the whole line.
// Lines marked [NR] need a native Malay speaker (03b §8). [new] marks a line no document gives word for word
// (ruling C21). Never here: an offer, a lead form, or the workshop named in Ask a mechanic (03 §4.4; D13).
// Meta: written per ruling C8; the page shares the home card (route og 'home').
// iOS (ruling C37, R1 wave 1, 31 December 2026): as in the English file, in the current terms (plan §5).
export default {
  meta: {
    title: 'Bengkel rakan kongsi | BYKI', // [NR]
    description: 'Halaman bengkel rakan kongsi BYKI: apa itu BYKI, cara mendapatkan app BYKI dan cara memasang BYKI OBD pada kereta anda.', // [NR] [new] ruling C8
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    updated: '2026-12-31',
  },

  crumbs: 'Laluan navigasi', // [NR] [new]
  lead: '{name} ialah bengkel rakan kongsi BYKI.', // [NR] [new] R3: the page's own description is gone, as the English

  what: {
    title: 'Apa itu BYKI', // [NR] [new]
    text: '{fact:company.role} Bersama, kedua-duanya membantu pemandu membaca dan memahami kod kerosakan serta data enjin kereta mereka.', // [NR] [new]
    rows: [
      { k: 'Kereta anda', v: '{fact:adapter.cars}' }, // [NR]
      { k: 'Berfungsi dengan', v: '{fact:app.platforms}' }, // [NR] C37: the table form of contracts.md 14.3, as /compatibility#phone; Malay editor, R1: one label for "Works with" in every table
      { k: 'Android', v: '{fact:app.android}' }, // C37
      { k: 'iPhone', v: '{fact:app.ios}' }, // C37: hidden while app.ios is empty
      { k: 'App BYKI', v: '{fact:app.price}' },
      { k: 'Bahasa', v: '{fact:app.languages}' },
    ],
  },

  start: {
    title: 'Cara bermula', // [NR] [new]
    steps: [
      { title: 'Pasang BYKI OBD', text: 'Langkah demi langkah dalam [panduan](/guide#start).' }, // [NR] [new]
      { title: 'Pasang app BYKI', text: 'Daripada Google Play. Di iPhone, [sertai sebagai penguji](/iphone) semasa app iPhone sedang diuji.' }, // [NR] [new] plan §4.6; the iPhone tester state (item 11)
      { title: 'Sambung', text: 'Dalam app BYKI, pilih {fact:adapter.bluetoothName}. Langkah demi langkah dalam [panduan](/guide#connect).' }, // [NR] [new]
      { title: 'Semak kereta anda', text: 'Semakan mengambil masa {fact:check.time}.' }, // [NR] [new]
    ],
    play: 'App BYKI di Google Play', // [NR] [new]
    app: 'Tentang app BYKI', // [NR] [new]
  },

  more: {
    compatibility: 'BYKI OBD sesuai untuk kereta anda?', // [NR] [new]
    warranty: 'Waranti BYKI OBD', // [NR] [new]
    workshops: 'Cara BYKI bekerjasama dengan bengkel', // [NR] [new]
  },
};
