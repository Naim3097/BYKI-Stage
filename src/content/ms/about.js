// Words for /about (Bahasa Malaysia), "The values". Owner: the about-partner builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// An empty fact makes its whole line null, and the page leaves that line out (03b §4.1 rule 2; ruling 16).
// Lines marked [NR] need a native Malay speaker (03b §8). [new] marks a line no document gives word for word
// (ruling C21).
// Sources: as the English file: 03b §6.10, launch fixes §9 and §10, the old site's Malay
// (git show 772ca36:src/content/ms.js:915-961), 03 §1.4, 03 §6.2 (ruling C8) and request assets-002.
// Kept out as in the English file (ruling C5, Q4, and the reworded "skor kesihatan" line).
// iOS (ruling C37, R1 wave 1, 31 December 2026): as in the English file, in the current terms (plan §5).
export default {
  meta: {
    title: 'Tentang BYKI Auto Tech Sdn Bhd | BYKI', // [NR]
    description: 'BYKI Auto Tech Sdn Bhd menjual penyesuai BYKI OBD dan membina aplikasi BYKI percuma, supaya pemandu tahu apa yang disimpan kereta sebelum ke bengkel.', // [NR]
    ogAlt: 'BYKI. Kami menjual penyesuai BYKI OBD dan membangunkan aplikasi BYKI. Anak panah kaca hijau.', // [NR]
    ogLine: 'Kami menjual penyesuai BYKI OBD dan membangunkan aplikasi BYKI.', // [NR] request assets-002, word for word
    updated: '2026-12-31',
  },

  // 1. The opening. The promise is the same on both versions (decision 8; ruling 14).
  hero: {
    title: 'Tentang BYKI', // [NR]
    promise: 'Kereta anda ada suara.',
    lit: 'ada suara.',
    lead: '{fact:company.country} {fact:company.role} Bersama-sama, kedua-duanya membolehkan pemandu membaca dan memahami kod kerosakan serta data enjin kereta mereka.', // [NR] [new] wording around the facts
  },

  // 2. #why (launch fixes §10).
  why: {
    title: 'Mengapa kami membina BYKI', // [NR]
    text: [
      'Kereta moden mengesan banyak kerosakan lebih awal dan menyimpan kod kerosakan bagi setiap satunya. Kebanyakan pemandu hanya mengetahui tentang sesuatu kerosakan apabila mereka ke bengkel.', // [NR]
      'BYKI membolehkan pemandu membaca maklumat itu sendiri sebelum ke bengkel, dan menerangkannya dalam bahasa yang mudah difahami. Pemandu dan mekanik kemudian boleh bermula daripada maklumat yang sama apabila berbincang tentang pembaikan.', // [NR]
    ],
  },

  // 3. #values (03b §6.10 row 3).
  values: {
    title: 'Cara kami bekerja', // [NR] [new]
    items: [
      { word: 'Telus', text: 'Kami menyampaikan apa yang dilaporkan oleh kereta, dalam bahasa yang mudah difahami. {fact:check.notChecked}' }, // [NR]
      { word: 'Mudah', text: 'Satu palam, satu semakan, satu jawapan. Aplikasi BYKI: {fact:app.price}' }, // [NR] ruling C5
      { word: 'Pantas', text: 'Semakan mengambil masa {fact:check.time}, dan apa-apa yang perlu diperiksa dipaparkan dahulu.' }, // [NR]
      { word: 'Dipercayai', text: 'Angka yang jujur, tanpa gembar-gembur. Kami hanya menyiarkan apa yang boleh kami buktikan.' }, // [NR] Q4 holds back the warranty clause
    ],
  },

  // 4. #workshops (03b §6.10 row 4).
  workshops: {
    title: 'Cara kami bekerjasama dengan bengkel', // [NR]
    text: [
      'Kami bekerjasama dengan bengkel rakan kongsi. Pembaikan, harga pembaikan dan waranti pembaikan adalah antara anda dengan bengkel. [Waranti BYKI OBD](/warranty) diberikan oleh kami.', // [NR] [new] first sentence (ruling C5)
      '{fact:ask.details} BYKI juga tidak menyerahkannya sebagai prospek jualan.', // [NR] [new] wording around the fact
    ],
    start: 'Cara bermula dengan BYKI OBD', // [NR] [new]
  },

  // 5. What BYKI does not do (03b §6.10 row 5). The iPhone line is gone, as in the English file (ruling C37).
  limits: {
    title: 'Apa yang BYKI tidak lakukan', // [NR]
    items: [
      '{fact:scope.notRead}',
      '{fact:codes.limit}',
      'BYKI tidak memberikan skor keseluruhan untuk kereta anda.', // [NR] [new] reworded
      'BYKI tidak menganggar harga pembaikan.', // [NR]
    ],
    more: 'Cara BYKI membaca kereta anda', // [NR] the /how-it-works title, as its link
  },

  // 6. Our products (old about.products).
  products: {
    title: 'Produk kami', // [NR]
    rows: {
      adapter: { title: 'BYKI OBD', desc: '{fact:adapter.type}' },
      app: { title: 'Aplikasi BYKI', desc: 'Untuk {fact:app.platforms}, dalam {fact:app.languages}.' }, // [NR] C37
      guide: { title: 'Panduan pengguna', desc: 'Cara menyediakan dan menggunakan BYKI' }, // [NR]
      obd2: { title: 'Tentang OBD2', desc: 'Port, kod kerosakan dan data langsung diterangkan' }, // [NR]
    },
  },

  // 7. #details (old about.details, plus phone and support hours). Hidden while empty (D7; ruling 16).
  details: {
    title: 'Butiran syarikat', // [NR]
    rows: {
      company: { k: 'Syarikat', v: '{fact:company.name}' },
      registration: { k: 'No. pendaftaran', v: '{fact:company.registration}' }, // [NR]
      address: { k: 'Alamat', v: '{fact:company.address}' },
      email: { k: 'E-mel', v: '{fact:company.email}' },
      phone: { k: 'Telefon', v: '{fact:company.phone}' },
      hours: { k: 'Waktu sokongan', v: '{fact:company.hours}' }, // [NR] [new]
      country: { k: 'Negara pendaftaran', v: 'Malaysia' }, // [NR] [new]
    },
  },
};
