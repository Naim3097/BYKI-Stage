// Words for the compatibility route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8); ogLine and ogLit: request assets-002.
// Page words: 03b §6.3 and the key screen direction/final/compatibility.html, keeping the old site's Malay
// (772ca36 ms.js:428-507) where it is unchanged. [new], [C10] and [every car] as in the English file.
export default {
  meta: {
    title: 'BYKI OBD serasi dengan kereta saya? | BYKI', // [NR]
    // The platforms only through app.platforms (ruling C37, R1 wave 1).
    description: 'Masukkan jenama, model, tahun dan bahan api kereta anda untuk melihat sama ada BYKI OBD serasi. Untuk kereta petrol OBD2 serta {fact:app.platforms}.', // [NR]
    ogAlt: 'BYKI. Kereta saya serasi dengan BYKI? Kereta gelap dengan garis cahaya hijau menegak.', // [NR]
    ogLine: 'Kereta saya serasi dengan BYKI?',
    ogLit: 'serasi',
    updated: '2026-12-31',
  },

  head: {
    title: 'Kereta saya serasi dengan BYKI?',
    lead: 'BYKI berfungsi dengan kereta petrol yang ada port OBD2. Beritahu kami tentang kereta anda untuk melihat apa yang kami tahu tentangnya.', // [NR]
  },

  form: {
    title: 'Kereta anda', // [NR] [new]
    q1: 'Kereta apa yang anda pandu?', // [NR]
    q2: 'Kereta anda tahun berapa?', // [NR]
    q3: 'Kereta anda guna bahan api apa?', // [NR]
    make: 'Jenama', // [NR]
    model: 'Model',
    year: 'Tahun', // [NR]
    choose: 'Pilih', // [NR]
    otherMake: 'Jenama lain', // [NR]
    makeNote: 'BYKI membaca sistem OBD2 standard, bukan sistem khas untuk satu jenama. Jadi, jenama tidak mengubah jawapan. Bahan api dan tahun kereta anda yang menentukannya.', // [NR] item 9
    otherModel: 'Model lain', // [NR]
    unknownYear: 'Saya tidak tahu', // [NR]
    origin: 'Di mana kereta ini mula-mula dijual?', // [NR]
    origins: {
      new: 'Dibeli baharu di Malaysia', // [NR]
      recond: 'Diimport terpakai (recond)', // [NR]
      unsure: 'Tidak pasti', // [NR]
    },
    fuels: {
      petrol: 'Petrol',
      diesel: 'Diesel',
      hybrid: 'Hibrid petrol (bukan plug-in)', // [NR]
      phev: 'Hibrid plug-in', // [NR]
      ev: 'Elektrik', // [NR]
    },
    vehicles: '{fact:cars.other}',
    submit: 'Tunjukkan keputusan', // [NR]
    // R3 (the owner's item 4, 1 January 2027): the form's note is gone, as the English.
    noscript: 'Penyemak ini memerlukan JavaScript. Anda masih boleh menyemak port dan tahun kereta di bawah.', // [NR] [new]
    errors: {
      heading: 'Semak butiran ini', // [NR] [new]
      fuel: 'Pilih bahan api kereta anda.', // [NR]
      year: 'Pilih tahun kereta anda, atau Saya tidak tahu.', // [NR]
      load: 'Penyemak tidak dapat dimuatkan. Semak sambungan internet anda, kemudian cuba lagi.', // [NR] [new]
    },
  },

  verdict: {
    carOrder: 'make model year',
    words: {
      tested: 'Telah diuji', // [NR]
      expected: 'Dijangka berfungsi', // [NR]
      untested: 'Belum diuji', // [NR]
      no: 'Tidak disokong', // [NR]
    },
    why: {
      tested: 'Kami telah menguji BYKI pada {car} pada {date}. BYKI bersambung dan membaca kod kerosakan.', // [NR]
      expected: 'Kereta petrol dari tahun {year} biasanya ada port OBD2 yang boleh dibaca BYKI. Kami belum menguji model ini, jadi pastikan kereta anda ada port 16 pin sebelum membeli.', // [NR] [C10]
      hybrid: 'Kami belum menguji BYKI pada hibrid petrol, jadi kami belum pasti sama ada ia berfungsi dengan kereta anda.', // [NR]
      model: 'Model ini mungkin menggunakan protokol OBD2 lama yang belum kami uji bersama BYKI OBD.', // [NR] [new]
      older: 'Banyak kereta dari tahun {year} menggunakan protokol OBD2 lama yang belum kami uji bersama BYKI OBD.', // [NR] [C10]
      unknown: 'Tanpa tahun, kami tidak tahu protokol OBD2 yang digunakan kereta anda. Tahun kereta tertera pada geran kereta anda.', // [NR]
      recond: 'Kereta dari tahun {year} yang diimport secara terpakai mungkin berfungsi secara berbeza daripada kereta yang dijual baharu di Malaysia. Kami belum mengujinya.', // [NR] [C10]
      diesel: 'BYKI hanya untuk kereta petrol. Kereta diesel tidak disokong.', // [NR]
      phev: 'BYKI tidak menyokong hibrid plug-in.', // [NR]
      ev: 'BYKI tidak menyokong kereta elektrik. Kereta ini tiada komputer enjin untuk dibaca BYKI.', // [NR]
    },
    testedNote: 'Kereta model yang sama boleh berbeza, contohnya selepas enjin atau komputer ditukar.', // [NR]
    askFirst: 'Tanya kami sebelum membeli.', // [NR]
    noNext: 'BYKI OBD bukan untuk kereta ini. Bengkel dengan scanner yang sesuai boleh memeriksanya.', // [NR]
    phone: 'App BYKI boleh digunakan pada {fact:app.platforms}. Lihat keperluan telefon di bawah.', // [NR] R1 wave 1 (ruling C37)
    links: {
      port: 'Cara mencari port OBD2', // [NR]
      ask: 'Tidak pasti? Tanya kami', // [NR]
      change: 'Ubah jawapan anda', // [NR]
    },
    // R3 (the owner's item 4): no small print under the verdict and no caption under the drawing, as the English.
    proof: {
      title: 'Port OBD2 dengan pin 4, 5 dan 16 ditandakan', // [NR] the drawing's accessible name (not shown)
    },
    order: {
      soon: 'Pesanan akan dibuka dalam masa terdekat.', // [NR] [new] 03b §2.2 rule 10 (request community-003)
      when: 'Pesanan dibuka pada {date}, pukul {time}\u00A0MYT.', // [NR] as checkout.js buy.opening.when and /community
      early: 'Ahli Komuniti BYKI boleh membuat pesanan mulai {date}, pukul {time}\u00A0MYT, dengan kod yang dikongsi dalam kumpulan.', // [NR] C30, as checkout.js buy.opening.early
      now: 'Ahli boleh membuat pesanan sekarang dengan kod yang dikongsi dalam kumpulan.', // [NR] C30
      everyone: 'Semua orang boleh membuat pesanan mulai {date}, pukul {time}\u00A0MYT.', // [NR] C30, as checkout.js early.text
      paused: 'Pesanan dihentikan buat sementara.', // [NR] [new]
      soldOut: 'BYKI OBD habis dijual buat masa ini.', // [NR] [new]
      reserved: 'Semua unit sedang dalam proses pembelian.', // [NR] [new]
      join: 'Sertai Komuniti BYKI', // [NR] C29
      code: 'Buat pesanan dengan kod anda', // [NR] C30
      refund: 'Jika BYKI OBD tidak berfungsi dengan kereta anda, anda boleh memulangkannya dalam tempoh {fact:refund.window} selepas diterima untuk bayaran balik penuh. [Pemulangan dan bayaran balik](/returns)', // [NR]
    },
  },

  port: {
    title: 'Pastikan kereta anda ada port OBD2',
    lead: 'Lihat di bawah dashboard di bahagian pemandu, di atas pedal atau di sebalik penutup kecil. Port OBD2 ada 16 pin dalam dua baris dan bentuknya sama pada setiap kereta OBD2.', // [NR] [every car]
    text: 'Jika kereta anda ada palam bulat atau palam yang lebih kecil, ia tidak menyokong OBD2.',
    alt: 'Port OBD2 di bawah dashboard di bahagian pemandu, berhampiran batang stereng dan di atas pedal', // [NR]
    // R3 (the owner's item 4, his own example): no caption, as the English.
  },

  reads: {
    title: 'Apa yang BYKI boleh baca daripada kereta anda',
    allLabel: 'Pada kereta petrol OBD2', // [NR]
    all: [
      'Kod kerosakan daripada komputer enjin dan emisi',
      'Sama ada lampu check engine menyala',
      'Memadam kod kerosakan itu, dengan enjin mati',
    ],
    someLabel: 'Bergantung pada kereta anda',
    some: [
      'Bacaan langsung. Setiap kereta melaporkan set yang berbeza',
      'Nombor pengenalan kenderaan (VIN)',
    ],
    note: 'Apa-apa yang tidak dilaporkan kereta anda dipaparkan dalam BYKI sebagai Tidak diperiksa.',
  },

  phone: {
    title: 'Keperluan telefon',
    // The requirement block of ruling C37 (R1 wave 1), then the other rows, as in the English file. The label
    // is the table form of contracts.md §14.3, the same as on /adapter, /app and the partner page (Malay editor,
    // R1); the Malay app.platforms now starts with "iPhone".
    rows: [
      { k: 'Berfungsi dengan', v: '{fact:app.platforms}' }, // [NR] R1 wave 1; Malay editor, R1: one label for "Works with" in every table
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Bluetooth', v: 'Bluetooth Low Energy (Bluetooth LE)', note: '{fact:app.bluetooth}' },
      { k: 'Kebenaran', v: 'Kebenaran untuk mencari adapter', note: 'Android menamakannya Peranti berdekatan. Pada versi Android yang lebih lama, Android juga meminta kebenaran Lokasi untuk mencari peranti Bluetooth. BYKI tidak membaca lokasi anda.' }, // [NR] R1 wave 1, the neutral permission row
      { k: 'Internet', v: '{fact:app.offline}' },
    ],
  },

  year: {
    title: 'Semak tahun kereta anda',
    lead: 'OBD2 diwajibkan pada tahun yang berbeza di pasaran yang berbeza. Kereta yang lebih baharu lebih berkemungkinan menyokongnya.',
    market: 'Pasaran',
    since: 'OBD2 diwajibkan sejak',
    rows: [
      { market: 'Amerika Syarikat', since: '1996' },
      { market: 'Eropah, kereta petrol', since: '2001' },
      { market: 'Malaysia', since: 'Berbeza mengikut model' },
    ],
    text: 'Sesetengah kereta ada port OBD2 tetapi hanya menggunakan protokol pengeluarnya sendiri. Ini lebih biasa pada model lama yang lebih kecil. Jika BYKI bersambung ke adapter tetapi kereta tidak menjawab, app akan memberitahu anda.',
  },

  help: {
    title: 'Tidak pasti tentang kereta anda?',
    text: 'Hantarkan jenama, model dan tahun kereta anda dan kami akan menyemaknya untuk anda.',
    whatsapp: 'Tanya melalui WhatsApp',
    message: 'Hai BYKI, boleh guna BYKI untuk kereta saya?',
    messageCar: 'Hai BYKI, boleh guna BYKI untuk kereta saya? Kereta saya {car}, {fuel}.', // [NR]
    support: 'Pergi ke Support',
    obd2: 'Tentang OBD2',
  },
};
