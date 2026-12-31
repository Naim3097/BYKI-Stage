// Home words (Malay). Owner: the Home page builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; a line whose fact is empty
// arrives as null and is hidden (ruling 16).
// Source: 03b §6.1 ("The reveal"), with rulings 14 and 15, C5, C10, C16, C19 to C21; the old site's Malay
// lines (772ca36 src/content/ms.js) where 03 §5 keeps them.
// Lines marked [NR] are new or changed Malay and need a native Malay speaker (03b §8). [new] marks an
// interface string no document supplies (ruling C21).
// Ruling C37 (iOS is ready, 31 December 2026): phones are named only through {fact:app.platforms} and
// {fact:app.android}; the title names no platform. The hero's iPhone limit and the ledger's iPhone row are
// gone. R1 keeps the current terms (aplikasi, penyesuai) until the R2 term switch (plan §5, ruling C56).
export default {
  meta: {
    title: 'BYKI OBD | Scanner kereta OBD2 dan aplikasi percuma', // [NR]
    description: 'Pasang BYKI OBD pada port OBD2 kereta anda. Aplikasi BYKI percuma membaca kod kerosakan enjin dan menerangkannya dalam bahasa mudah. Untuk kereta petrol.', // [NR]
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    ogLine: 'Kereta anda ada suara.',
    ogLit: 'ada suara.',
    updated: '2026-12-31',
  },

  // 1. Hero. The promise is the same Malay line on both versions (ruling 14). No limit line follows the
  // requirement line (C37).
  hero: {
    title: 'Kereta anda ada suara.',
    lit: 'ada suara.',
    lead: 'Apabila lampu check engine menyala, BYKI membaca kod kerosakan yang disimpan oleh kereta anda dan menerangkannya dalam Bahasa Malaysia atau Bahasa Inggeris yang mudah. Semakan mengambil masa kira-kira satu minit, dengan penyesuai BYKI OBD dan aplikasi BYKI yang percuma.', // [NR]
    req: '{fact:adapter.cars}\u00A0· Boleh digunakan pada {fact:app.platforms}\u00A0· {fact:app.languages}', // [NR] a no-break space keeps each dot at the end of its line
  },

  // 2. The light is on (#why).
  light: {
    label: 'Lampu check engine',
    figure: 'Menyala', // [NR]
    title: 'Lampu check engine menyala. Apa maksudnya?', // [NR]
    text: 'Ini bermakna komputer enjin telah menyimpan kod kerosakan. Jika lampu menyala tetap, kereta biasanya selamat dipandu, tetapi baca kod itu dalam masa terdekat. Jika lampu berkelip, kurangkan kelajuan dan periksakan kereta dengan segera.', // [NR] R1 meaning fix (plan §5): "soon" is "dalam masa terdekat" (03b §2.2 rule 10), as on /obd2
    link: 'Maksud lampu check engine',
  },

  // The method line stays English on both versions until N-1 is approved (03b §3); the page marks it lang="en".
  method: 'Plug in. Scan. Understand.',
  methodLit: 'Understand.',

  // 3. Chapter 1 (#plug-in). Ruling C5: no "no battery"; the power line is the old site's.
  plug: {
    title: 'Pasang BYKI OBD pada kereta anda', // [NR]
    text: 'Port OBD2 terletak di bawah papan pemuka, di sebelah pemandu. BYKI OBD hanya muat satu arah dan mendapat kuasa daripada kereta. Hidupkan suis pencucuh dan sambung melalui aplikasi BYKI. Tiada PIN untuk dimasukkan.', // [NR]
    port: 'Port OBD2 dengan pin 4, 5 dan 16 ditandakan',
    caption: 'Port OBD2: 16 pin dalam dua baris',
    link: 'Cara mencari port OBD2',
  },

  // 4. Chapter 2 (#scan).
  check: {
    title: 'Semak kereta anda dalam kira-kira satu minit',
    text: 'Hidupkan enjin dan tekan Semak kereta saya. BYKI membaca kod kerosakan yang tersimpan, kemudian memeriksa sistem penyejukan, bateri dan campuran bahan api. Setiap sistem mendapat keputusannya sendiri.',
    link: 'Cara semakan berfungsi',
  },

  // 5. Chapter 3 (#understand).
  codes: {
    title: 'Kod kerosakan diterangkan dalam bahasa mudah',
    lead: 'Bagi setiap kod kerosakan yang disimpan oleh kereta anda, BYKI menunjukkan:',
    facts: [
      { title: 'Maksud', desc: '{fact:codes.makes}' },
      { title: 'Tanda-tanda', desc: 'Apa yang mungkin anda perasan semasa memandu' },
      { title: 'Punca biasa', desc: 'Apa yang biasanya menyebabkan kod ini' },
      { title: 'Langkah anda', desc: 'Berapa segera kereta perlu diperiksa' },
    ],
    limit: '{fact:codes.limit}',
    demo: 'Lihat semakan penuh dalam demo', // [NR]
    read: 'Cara membaca kod kerosakan',
  },

  // 6. Ask a mechanic: the band. Ruling 15 and C16: the Malay line, in the same element as the English one.
  ask: {
    line: 'Anda dan mekanik anda bermula dengan maklumat yang sama.', // [NR]
    title: 'Bawa maklumat yang sama kepada mekanik anda', // [NR]
    text: 'Tanya mekanik dalam aplikasi BYKI menulis mesej WhatsApp dengan semakan anda dilampirkan, jika anda mahu. {fact:ask.send}', // [NR]
    link: 'Lagi tentang Tanya mekanik',
  },

  // 7. What you get.
  get: {
    title: 'BYKI OBD dan aplikasi BYKI percuma',
    rows: [
      { title: 'BYKI OBD', desc: 'Penyesuai OBD2 Bluetooth untuk kereta petrol. {fact:adapter.power}' }, // [NR]
      { title: 'Aplikasi BYKI', desc: '{fact:app.price}' },
      { title: 'Waranti', desc: '{fact:adapter.warranty}. [Baca terma waranti](/warranty).' }, // [NR]
      { title: 'Bahasa', desc: '{fact:app.languages}, dalam aplikasi dan di laman web ini.' }, // [NR]
    ],
  },

  // What BYKI reads (#limits).
  limits: {
    title: 'Apa yang dibaca oleh BYKI dan apa yang tidak',
    yesTitle: 'BYKI membaca',
    yes: [
      'Sistem enjin dan emisi bagi kereta petrol OBD2', // [NR]
      'Kod kerosakan disahkan, belum pasti dan kekal',
      'Bacaan langsung yang dilaporkan oleh kereta anda',
    ],
    noTitle: 'BYKI tidak membaca',
    no: [
      '{fact:scope.notRead}',
      'Pengekodan, pengaturcaraan dan set semula servis',
      'Kereta diesel, hibrid plug-in dan kereta elektrik sepenuhnya', // [NR]
    ],
  },

  // 8. Will it work (#fits), with the quick check (03b §6.3; rulings C10 and C20).
  fit: {
    title: 'Adakah BYKI berfungsi dengan kereta saya?', // [NR]
    // The phone sentences follow C37's requirement block; the iPhone line ({fact:app.ios}) is never inside it.
    text: 'BYKI berfungsi dengan kereta petrol yang mempunyai port OBD2. {fact:cars.no} {fact:cars.hybrid} Aplikasi BYKI boleh digunakan pada {fact:app.platforms}. Di Android, aplikasi ini memerlukan {fact:app.android}.', // [NR] Malay editor, R1: "On Android, it needs", as the English
    guide: 'Baca panduan penuh', // the old site's home.start.link (772ca36 src/content/ms.js), kept by 03 §5.2
    form: {
      make: 'Jenama', // [NR]
      year: 'Tahun', // [NR]
      fuel: 'Bahan api', // [NR]
      choose: 'Pilih', // [NR] [new]
      makes: ['Perodua', 'Proton'],
      otherMake: 'Jenama lain', // [NR]
      unknownYear: 'Saya tidak tahu', // [NR]
      fuels: {
        petrol: 'Petrol', // [NR]
        diesel: 'Diesel', // [NR]
        hybrid: 'Hibrid petrol (bukan plug-in)', // [NR]
        phev: 'Hibrid plug-in', // [NR]
        ev: 'Elektrik', // [NR]
      },
      note: 'Pilihan anda di sini tidak disimpan atau dihantar.', // [NR]
    },
    verdict: {
      notSupported: 'Tidak disokong', // [NR]
      notTested: 'Belum diuji', // [NR]
      diesel: 'BYKI adalah untuk kereta petrol sahaja. Ia tidak menyokong kereta diesel.', // [NR]
      phev: 'BYKI tidak menyokong hibrid plug-in.', // [NR]
      ev: 'BYKI tidak menyokong kereta elektrik. Kereta ini tiada komputer enjin untuk dibaca oleh BYKI.', // [NR]
      hybrid: 'Kami belum menguji BYKI pada hibrid petrol, jadi kami tidak dapat memastikan sama ada ia berfungsi dengan kereta anda.', // [NR]
      unknown: 'Tanpa tahun, kami tidak dapat mengetahui protokol OBD2 yang digunakan oleh kereta anda. Tahun kereta tertera pada geran kereta anda.', // [NR]
      next: 'BYKI OBD bukan untuk kereta ini. Bengkel dengan alat imbas yang sesuai boleh memeriksanya.', // [NR]
    },
  },
};
