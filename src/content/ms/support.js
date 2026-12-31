// Words for the support route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8); ogLine and ogLit: request assets-002.
// Page words: 03b §6.9 and the key screen direction/final/support.html, keeping the old Malay support content
// (772ca36 src/content/ms.js:841-915) with the Malay lines of launch fixes §3, §5, §7 and §17 and 03b §5 rows 21
// to 24. Lines without a Malay source are [NR]; [new], [C5] and [open] as in the English file.
// iOS (ruling C37, R1 wave 1, 31 December 2026): as in the English file. The new lines keep the current terms
// (penyesuai, aplikasi) until the R2 term switch (plan §5) and are [NR].
// R1 wave 2 (31 December 2026, rulings C47 and C55): as in the English file (contact.status, setup.app.items[0]
// .stores). The App Store link's words follow Apple's Malay badge (docs/revamp/build/badges.md §4).
export default {
  meta: {
    title: 'Sokongan BYKI: bantuan dan hubungi kami | BYKI', // [NR]
    description: 'Jawapan sebelum membeli, bantuan memasang BYKI OBD, masalah sambungan, tuntutan waranti dan cara menghubungi BYKI Auto Tech Sdn Bhd.', // [NR]
    ogAlt: 'BYKI. Sokongan BYKI.',
    ogLine: 'Sokongan BYKI', // [NR] request assets-002
    ogLit: 'Sokongan', // [NR] request assets-002
    updated: '2026-12-31',
  },

  head: {
    h: 'Sokongan BYKI',
    lead: 'Jawapan untuk sebelum membeli, selepas membeli dan apabila berlaku masalah. Untuk arahan langkah demi langkah, lihat [panduan pengguna](/guide).', // [NR] 03b §6.9
    tasks: 'Topik bantuan', // [NR] the key screen
  },

  tasks: {
    buying: 'Sebelum membeli', // [NR] 03b §6.9
    orders: 'Pesanan dan penghantaran', // [NR] 03b §6.9
    setup: 'Persediaan', // [NR] the key screen
    connection: 'Masalah sambungan', // [NR] the key screen
    results: 'Membaca keputusan', // [NR] the key screen
    warranty: 'Waranti',
    contact: 'Hubungi kami',
  },

  buying: {
    h: 'Sebelum membeli', // [NR]
    paths: {
      compatibility: 'Semak keserasian',
      demo: 'Cuba demo', // [NR] [new]
    },
    items: [
      {
        id: 'works',
        q: 'Adakah BYKI berfungsi dengan kereta saya?',
        a: 'BYKI berfungsi dengan kereta petrol yang menyokong OBD2. Kereta diesel, hibrid plug-in dan kereta elektrik tidak disokong, dan kami belum menguji hibrid lain. Anda boleh menyemak kereta anda dalam tiga langkah.', // launch fixes §3
        link: 'Semak keserasian',
      },
      {
        id: 'phones',
        q: 'Telefon manakah yang boleh menggunakan aplikasi BYKI?',
        a: 'Aplikasi BYKI boleh digunakan pada {fact:app.platforms}. Android: {fact:app.android}.', // [NR] C37: the requirement block's first two lines
        ios: 'iPhone: {fact:app.ios}.', // C37: the block's iPhone line, on its own line, hidden while app.ios is empty (as in the English file)
      },
      {
        id: 'iphone', // the #iphone anchor stays
        q: 'Adakah aplikasi untuk iPhone?', // [NR] the key screen
        a: '{fact:app.iphone} [Halaman aplikasi BYKI](/app) menyenaraikan keperluan telefon anda.', // [NR] C37: answered from the facts (the first sentence is the fact's; contracts.md 14.3)
      },
      {
        id: 'free',
        q: 'Adakah aplikasi BYKI percuma?',
        a: 'Ya. {fact:app.open}', // [NR] [C5]
      },
      {
        id: 'why-adapter',
        q: 'Mengapa membeli BYKI OBD jika aplikasinya percuma?', // [NR] the key screen
        a: 'Aplikasi ini membaca kereta anda melalui penyesuai OBD2, dan BYKI OBD ialah penyesuai yang kami jual untuknya. Anda menyambung kepadanya dalam aplikasi BYKI, tanpa PIN, dan ia disertakan [waranti seumur hidup](/warranty).', // [NR] [C5] [new]
        help: 'Anda boleh mendapatkan bantuan daripada kami dalam Bahasa Malaysia atau Bahasa Inggeris.', // [NR]
      },
      {
        id: 'other-adapter',
        q: 'Bolehkah saya menggunakan aplikasi BYKI dengan penyesuai lain?',
        a: 'Ya. Tiada apa-apa dalam aplikasi yang dikunci kepada BYKI OBD. BYKI OBD ialah penyesuai yang kami sokong dan lindungi dengan [waranti](/warranty). Penyesuai lain mungkin boleh bersambung, tetapi kami tidak dapat memastikan sejauh mana ia berfungsi.', // [NR] [C5]
      },
      {
        id: 'other-apps',
        q: 'Bolehkah saya menggunakan BYKI OBD dengan aplikasi lain?',
        a: 'BYKI OBD adalah {fact:adapter.commandSet}, jadi banyak aplikasi OBD2 boleh bersambung kepadanya. Kami hanya memberikan sokongan untuk penggunaan bersama aplikasi BYKI.', // [NR] [C5]
      },
      {
        id: 'car-warranty',
        q: 'Adakah BYKI menjejaskan waranti kereta saya?', // [NR] the key screen
        a: 'BYKI OBD dipasang pada port OBD2 standard, dan aplikasi BYKI hanya membaca data melainkan anda memilih untuk memadam kod kerosakan. Terma waranti kereta anda ditetapkan oleh pengeluar atau pengedar kereta, jadi jika anda tidak pasti, tanya mereka sebelum menggunakan mana-mana penyesuai OBD2.', // [NR] 03b §6.9
      },
      {
        id: 'damage',
        q: 'Bolehkah BYKI merosakkan kereta saya?',
        a: 'Aplikasi BYKI hanya membaca data daripada kereta. Satu-satunya perubahan yang boleh dibuatnya ialah memadam kod kerosakan, dan hanya apabila anda memilih untuk berbuat demikian.', // launch fixes §17
      },
      {
        id: 'abs',
        q: 'Bolehkah BYKI membaca kerosakan ABS dan beg udara?',
        a: 'Tidak. BYKI membaca komputer enjin dan emisi, iaitu sistem yang diliputi oleh OBD2. {fact:scope.notRead}', // [NR]
      },
      {
        id: 'mechanic',
        q: 'Adakah BYKI menggantikan mekanik?',
        a: 'Tidak. BYKI menunjukkan apa yang dilaporkan oleh kereta anda dan menerangkannya. Mekanik masih diperlukan untuk mencari punca dan membaikinya.',
      },
      {
        id: 'certified',
        q: 'Adakah BYKI OBD diperakui?', // [NR] [new]
        a: '{fact:adapter.certification}',
      },
    ],
    order: {
      id: 'order',
      q: 'Bagaimana cara memesan BYKI OBD?',
      a: 'Pesanan akan dibuka dalam masa terdekat. Sebelum itu, sertai [Komuniti BYKI](/community) di WhatsApp untuk kemas kini lebih cepat dan keluaran awal.', // [NR] [new] ruling C29
      before: 'Pesanan dibuka pada {date}, pukul {time}\u00A0MYT. Sebelum itu, sertai [Komuniti BYKI](/community) di WhatsApp untuk kemas kini lebih cepat dan keluaran awal.', // [NR] [new] before_open, as /ms/community writes the time
    },
    price: {
      id: 'price',
      q: 'Berapakah harga BYKI OBD?',
      a: 'Harga BYKI OBD ialah {price}.',
      launch: 'Harga BYKI OBD ialah {price}, iaitu harga pelancaran, sehingga {until}. Selepas itu, harganya {next}.', // [NR] [new]
      when: '{date}, {time}\u00A0MYT', // [NR] [new] as 03b §2.5 writes it
    },
  },

  orders: {
    h: 'Pesanan dan penghantaran', // [NR]
    items: {
      how: {
        q: 'Bagaimana cara memesan?', // [NR]
        a: 'Pesan di [halaman BYKI OBD](/adapter#order). Pilih kuantiti, masukkan butiran penghantaran, kemudian bayar.', // [NR] 03b §6.9, without the gateway's name
      },
      methods: {
        q: 'Apakah kaedah pembayaran yang boleh saya gunakan?', // [NR]
        a: 'Anda boleh membayar melalui {methods}. {fact:payment.credentials}', // [NR] [new]
      },
      delivery: {
        q: 'Berapakah kos penghantaran, dan berapa lama masa yang diambil?', // [NR]
        a: 'Kos penghantaran ialah {west} ke Semenanjung Malaysia dan {east} ke Sabah, Sarawak dan Labuan. Selepas pesanan anda dihantar keluar, ia biasanya tiba dalam {westDays} hari bekerja di Semenanjung Malaysia dan {eastDays} di Sabah, Sarawak dan Labuan.', // [NR] [new]
      },
      receipt: {
        q: 'Adakah saya akan menerima resit?', // [NR]
        a: 'Ya. Kami menghantar resit melalui e-mel sebaik sahaja pembayaran anda disahkan. Simpan resit itu kerana ia bukti untuk tuntutan waranti.', // [NR] 03b §6.9
      },
      failed: {
        q: 'Pembayaran saya gagal, atau saya tidak pasti sama ada ia berjaya.', // [NR]
        a: 'Buka pautan dalam e-mel pesanan anda untuk melihat status pesanan. Jika wang telah ditolak daripada akaun anda, jangan bayar sekali lagi: [hubungi kami](/support#contact) dengan nombor pesanan anda.', // [NR] 03b §6.9
      },
      cancel: {
        q: 'Bolehkah saya membatalkan pesanan saya?', // [NR]
        a: 'Ya, sebelum pesanan dihantar keluar, dengan bayaran balik penuh.', // [NR] 03b §6.9
        link: 'Pemulangan dan bayaran balik',
      },
      workshop: {
        q: 'Bolehkah bengkel membuat pesanan di sini?', // [NR]
        a: 'Laman web ini menjual kepada pemandu, sehingga {max} unit bagi setiap pesanan. Bengkel, sila [hubungi kami](/support#contact).', // [NR] 03b §6.9
      },
    },
    methods: {
      FPX: 'perbankan dalam talian FPX', // [NR] [new]
      bank_transfer: 'pindahan bank', // [NR] [new]
      duitnow: 'DuitNow',
    },
    or: ' atau ',
    days: '{from} hingga {to}',
  },

  setup: {
    h: 'Persediaan', // [NR]
    paths: {
      start: 'Mula menggunakan',
      connect: 'Menyambung ke penyesuai',
    },
    app: {
      h: 'Aplikasi BYKI',
      items: [
        {
          id: 'download',
          q: 'Di manakah saya boleh memuat turun aplikasi ini?',
          a: 'Aplikasi BYKI akan tersedia di Google Play dan App Store. Sertai [Komuniti BYKI](/community) untuk tahu lebih awal.', // [NR] C55's store line, with its action (C37: both stores)
          // Once a store link is set: the links that are set, as text, in the badges' own Malay words (badges.md §4, §8).
          stores: {
            appStore: 'Muat turun pada App Store', // [NR] Apple's Malay badge artwork
            playStore: 'Dapatkan di Google Play', // [NR] Google's Malay badge words
          },
        },
        {
          id: 'account',
          q: 'Adakah saya memerlukan akaun atau sambungan internet?',
          a: '{fact:app.account}. {fact:app.offline}. Anda hanya memerlukan internet untuk menghantar soalan melalui WhatsApp.', // [C5]
        },
        {
          id: 'languages',
          q: 'Bahasa apakah yang disokong oleh aplikasi ini?',
          a: '{fact:app.languages}. Anda boleh menukar bahasa dalam Tetapan.',
        },
        {
          id: 'storage',
          q: 'Di manakah keputusan semakan saya disimpan?',
          a: '{fact:app.storage}. {fact:app.delete}.',
        },
      ],
    },
    adapter: {
      h: 'Penyesuai BYKI OBD',
      items: [
        {
          id: 'plugged-in',
          q: 'Bolehkah penyesuai dibiarkan terpasang?',
          a: 'Port OBD2 mempunyai kuasa walaupun enjin dimatikan, jadi penyesuai menggunakan sedikit kuasa bateri semasa kereta diparkir. Jika kereta akan diparkir lebih daripada beberapa hari, cabut penyesuai.', // [NR] 03b §5 row 22
        },
        {
          id: 'two-phones',
          q: 'Bolehkah dua telefon menggunakan penyesuai pada masa yang sama?',
          a: 'Tidak. Penyesuai bersambung dengan satu telefon pada satu masa. Putuskan sambungan telefon pertama sebelum menyambungkan telefon lain.',
        },
      ],
    },
  },

  connection: {
    h: 'Masalah sambungan', // [NR]
    paths: {
      'not-found': '{fact:adapter.bluetoothName} tidak muncul dalam senarai',
      pin: 'Telefon saya meminta PIN', // [NR] [new]
      'no-response': 'BYKI bersambung, tetapi kereta tidak menjawab',
      drops: 'Sambungan terputus semasa memandu',
    },
    items: [
      {
        id: 'not-found',
        q: 'Telefon saya tidak menemui penyesuai. Apa yang perlu dilakukan?',
        a: 'Tanggalkan penyesuai, pasang semula, tunggu lima saat dan cari sekali lagi dalam aplikasi BYKI, bukan dalam tetapan Bluetooth telefon anda. Penyesuai dipaparkan di situ sebagai {fact:adapter.bluetoothName}.', // launch fixes §7
        link: 'Penyelesaian masalah',
      },
    ],
  },

  results: {
    h: 'Membaca keputusan', // [NR]
    paths: {
      results: 'Memahami keputusan',
      'not-checked': 'Sesetengah sistem memaparkan Tidak diperiksa',
      'code-returns': 'Kod kerosakan muncul semula selepas dipadam',
      'light-no-code': 'Lampu check engine menyala tetapi BYKI tidak menemui kod kerosakan',
      codes: 'Taip kod anda sendiri', // [NR] the key screen
    },
    items: [
      {
        id: 'clearing',
        q: 'Adakah memadam kod kerosakan akan membaiki kereta saya?',
        a: 'Tidak. Memadam kod membuang kod itu dan memadamkan lampu check engine. Jika kerosakan masih ada, kedua-duanya akan muncul semula.',
      },
    ],
  },

  warranty: {
    h: 'Waranti seumur hidup untuk BYKI OBD',
    lead: 'BYKI OBD disertakan waranti seumur hidup. [Halaman waranti](/warranty) menerangkan janji kami dan cara membuat tuntutan.', // [NR] 03b §6.9; request legal-002
    returns: 'Pemulangan dan bayaran balik',
  },

  contact: {
    h: 'Hubungi kami',
    lead: 'Untuk bantuan berkaitan aplikasi, penyesuai atau pesanan anda.', // [NR] 03b §6.9
    email: 'E-mel', // [NR] [new]
    phone: 'Telefon', // [NR] [new]
    hours: 'Waktu sokongan', // [NR] [new]
    emailValue: '{fact:company.email}',
    phoneValue: '{fact:company.phone}',
    hoursValue: '{fact:company.hours}',
    status: {
      heading: 'Butiran hubungan sokongan belum diterbitkan.', // [NR] [new] C55's panel, in the current terms (plan §5)
      action: 'Sertai Komuniti BYKI', // [NR] C55, as commerce.js buy.closed.primary
    },
  },
};
