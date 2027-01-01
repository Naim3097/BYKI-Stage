// Words for the guide route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8); ogLine and ogLit: request assets-002.
// Page words: 03b §6.7, keeping the old guide (772ca36 src/content/ms.js:509-645) and adapter.care (411-420), with
// the Malay lines of launch fixes §7, §14, §15 and §16 and 03b §5 row 22. Lines without a Malay source are [NR];
// [new], [Q7] and [C5] as in the English file.
// iOS (ruling C37, R1 wave 1, 31 December 2026): as in the English file, in the current terms (plan §5).
// R1 wave 2 (31 December 2026, rulings C47 and C55): as in the English file (the store line's Community link,
// start.stores). The App Store link's words follow Apple's Malay badge (docs/revamp/build/badges.md §4).
export default {
  meta: {
    title: 'Panduan pengguna BYKI: pasang dan guna BYKI OBD | BYKI', // [NR]
    description: 'Pasang BYKI OBD, sambungkan dalam app BYKI, semak kereta anda, baca keputusan dan atasi masalah sambungan, langkah demi langkah.', // [NR]
    ogAlt: 'BYKI. Panduan pengguna BYKI.',
    ogLine: 'Panduan pengguna BYKI', // [NR] request assets-002
    ogLit: 'Panduan pengguna', // [NR] request assets-002
    updated: '2026-12-31',
  },

  head: {
    h: 'Panduan pengguna BYKI',
    lead: 'Cara setup BYKI OBD dan guna setiap feature dalam app BYKI.', // R3: the second sentence is gone, as the English
  },

  start: {
    nav: 'Mula di sini',
    h: 'Mula di sini',
    method: 'Plug in. Scan. Understand.', // English until N-1 ("Pasang. Semak. Faham.") is approved (03b §3)
    methodLang: 'en',
    steps: [
      {
        title: 'Pasang BYKI OBD',
        text: 'Port OBD2 terletak di bawah dashboard di bahagian pemandu: [lihat cara mencarinya](/compatibility#port). Adapter hanya muat pada satu arah.', // [NR] [Q7] [new] the port link
      },
      {
        title: 'Buka app BYKI dan tambah kereta anda',
        text: 'Masukkan jenama, model dan tahun sekali sahaja. BYKI menggunakan jenama untuk memaparkan maksud yang betul untuk kod kerosakan khusus pengeluar.',
      },
      {
        title: 'Tekan Semak kereta saya',
        text: 'Semakan mengambil masa {fact:check.time}.', // [NR]
      },
    ],
    // Once a store link is set: the links that are set, as text, in the badges' own Malay words (badges.md §4, §8).
    stores: {
      appStore: 'Muat turun pada App Store', // [NR] Apple's Malay badge artwork
      playStore: 'Dapatkan di Google Play', // [NR] Google's Malay badge words
    },
    soon: 'App BYKI akan tersedia di Google Play. Sertai [Komuniti BYKI](/community) untuk tahu lebih awal.', // [NR] C55's store line, with its action, as in support.js; Google Play only (item 11)
    iphone: 'Guna iPhone? App iPhone sedang diuji sebelum dilancarkan di App Store: [sertai sebagai penguji](/iphone).', // [NR] the tester line (item 11), as the English
    sampleGate: '{fact:app.sample}',
    sample: 'Belum ada adapter? Buka app dan pilih Kereta contoh.', // [NR] 03b §6.7
    link: 'Semak keserasian kereta anda',
  },

  connect: {
    nav: 'Menyambung',
    h: 'Sambung ke adapter',
    text: 'Hidupkan ignition, buka app BYKI dan tekan Sambung. Telefon anda menyenaraikan adapter yang ditemui. Pilih {fact:adapter.bluetoothName}. Apabila kereta telah menjawab, skrin utama memaparkan Bersambung dalam warna hijau.',
    facts: [
      { k: 'Nama adapter', v: 'BYKI OBD dipaparkan sebagai {fact:adapter.bluetoothName} dalam app BYKI' }, // launch fixes §7
      { k: 'Sambungan pertama', v: 'Benarkan BYKI mencari adapter apabila telefon anda memintanya' }, // [NR] C37's neutral permission line (contracts.md 14.3); Malay editor, R1: "memintanya", as on /app
      { k: 'Sambungan seterusnya', v: 'BYKI mengingati adapter anda. Tekan Sambung dan ia bersambung semula' },
      { k: 'PIN', v: 'Tidak diperlukan untuk {fact:adapter.bluetoothName}. Jika telefon anda meminta PIN, lihat [Penyelesaian masalah](/guide#trouble-pin) di bawah' }, // launch fixes §7
    ],
  },

  check: {
    nav: 'Menyemak kereta',
    h: 'Semak kereta anda',
    text: 'Semak kereta saya membaca kod kerosakan yang tersimpan dalam kereta anda, kemudian memerhati enjin. Semakan mengambil masa {fact:check.time}. Biarkan enjin idle sehingga semakan selesai.', // [NR]
    facts: [
      { k: 'Enjin hidup', v: 'Semakan penuh: kod kerosakan, penyejukan, bateri dan bahan api' },
      { k: 'Enjin mati', v: 'Kod kerosakan sahaja. Semakan lain memerlukan enjin hidup' },
      { k: 'Enjin sejuk', v: 'Semakan penyejukan memerlukan enjin yang sudah panas. BYKI memberitahu jika enjin masih sejuk' },
      { k: 'Masa terbaik', v: 'Selepas memandu, dengan kereta diparkir dan enjin idle' },
    ],
  },

  results: {
    nav: 'Faham keputusan',
    h: 'Faham keputusan',
    text: 'Keputusan menyenaraikan empat sistem: Enjin, Penyejukan, Bateri dan Bahan api. Sistem yang memerlukan perhatian dipindahkan ke atas dan dibuka. Tekan mana-mana sistem untuk melihat bacaan di sebalik keputusan itu dan julat normalnya.',
    facts: [
      { k: 'Biasa', v: 'Bacaan berada dalam julat normalnya' },
      { k: 'Perlu diperiksa', v: 'Sesuatu bacaan berada di luar julat normalnya, atau terdapat kod kerosakan tersimpan' },
      { k: 'Tidak diperiksa', v: 'BYKI tidak dapat memeriksa sistem ini. Sebabnya dipaparkan' },
    ],
    codesH: 'Kod kerosakan',
    codesText: 'Tekan sesuatu kod kerosakan untuk membukanya. BYKI menunjukkan maksud kod itu, tanda-tanda yang mungkin anda perasan, punca biasa dan berapa segera perlu bertindak. {fact:codes.limit}', // [NR] launch fixes §13
    codeFacts: [
      { k: 'Disahkan', v: 'Kereta sudah mengesan kerosakan ini cukup kerap untuk mengesahkannya. Lampu check engine biasanya menyala' },
      { k: 'Belum pasti', v: 'Dikesan sekali. Jika tidak berulang, kereta akan membuangnya' },
      { k: 'Kekal', v: 'Kekal sehingga kereta lulus ujiannya sendiri selepas pembaikan' },
    ],
    link: 'Cara membaca kod kerosakan',
  },

  clear: {
    nav: 'Padam kod kerosakan',
    h: 'Padam kod kerosakan',
    text: 'Memadam kod akan membuang kod kerosakan yang tersimpan dan memadamkan lampu check engine, tetapi tidak membaiki kerosakan. Jika kerosakan masih ada, kod dan lampu itu akan muncul semula.',
    steps: [
      { title: 'Letakkan kereta, matikan enjin dan biarkan ignition ON', text: 'BYKI memadam kod kerosakan hanya apabila enjin dimatikan.' }, // launch fixes §16
      { title: 'Buka keputusan semakan dan tekan Padam kod', text: 'BYKI meminta pengesahan anda terlebih dahulu.' },
      { title: 'Pandu seperti biasa', text: 'Kereta mengulangi ujian kendirinya dalam beberapa hari berikutnya.' },
    ],
    note: 'Memadam kod juga menetapkan semula ujian kendiri emisi. Ujian itu mengambil masa beberapa hari pemanduan biasa untuk selesai semula, jadi elakkan memadam kod sejurus sebelum pemeriksaan kenderaan.', // launch fixes §14
  },

  live: {
    nav: 'Guna Data Langsung',
    h: 'Guna Data Langsung',
    text: 'Data Langsung memaparkan bacaan enjin semasa enjin hidup. Setiap bacaan dilukis pada skala dengan julat normalnya ditanda hijau.',
    facts: [
      { k: 'Bahagian atas', v: 'Mana-mana bacaan yang berada di luar julat normalnya' },
      { k: 'Tekan bacaan', v: 'Memaparkan dua minit terakhir, julat normalnya, dan maksud nilai tinggi dan rendah' },
      { k: 'Semua bacaan', v: 'Menyenaraikan setiap bacaan yang dilaporkan kereta anda, mengikut kumpulan' },
      { k: 'Jeda', v: 'Menghentikan paparan seketika supaya anda boleh membaca nilainya' },
    ],
    link: 'Maksud setiap bacaan',
  },

  drive: {
    nav: 'Guna Mod Pandu',
    h: 'Guna Mod Pandu',
    texts: [
      'Mod Pandu ialah paparan ringkas untuk kegunaan semasa memandu, dengan satu nombor besar, tiga bacaan dan gaya pemanduan anda: Eko, Biasa atau Kuasa. Di bawahnya dipaparkan jarak, masa dan peratus pemanduan Eko untuk perjalanan semasa.',
      'Mod Pandu menerangkan cara anda memandu, bukan semakan kereta, jadi gunakan Semak kereta saya untuk memeriksa sistem penyejukan dan bateri. Lekapkan telefon anda sebelum bertolak, dan tumpukan perhatian pada jalan raya.', // launch fixes §15
    ],
  },

  ask: {
    nav: 'Tanya mekanik',
    h: 'Tanya mekanik',
    text: 'Tanya mekanik membuka WhatsApp dengan soalan dan semakan anda sedia untuk dihantar.', // [NR] [C5] [new]
    steps: [
      { title: 'Taip soalan anda', text: 'Terangkan apa yang anda lihat, dengar atau rasa.' },
      { title: 'Lampirkan semakan anda', text: 'Mekanik dapat melihat kod kerosakan dan bacaan yang sama.' },
      { title: 'Tekan Hantar dalam WhatsApp', text: '{fact:ask.send}' },
    ],
    details: '{fact:ask.details}',
  },

  service: {
    nav: 'Servis dan Sejarah',
    h: 'Peringatan servis dan Sejarah',
    text: 'Dalam Servis, masukkan tarikh dan bacaan odometer servis terakhir anda. BYKI kemudian memaparkan baki jarak dan masa sehingga servis seterusnya.',
    facts: [
      { k: 'Selang', v: '{fact:service.interval}' },
      { k: 'Sejarah', v: 'Setiap semakan yang selesai disimpan dan boleh dibuka semula' }, // [NR]
      { k: 'Salin', v: 'Semakan boleh disalin sebagai teks dan ditampal ke dalam mesej atau nota' },
    ],
  },

  trouble: {
    nav: 'Penyelesaian masalah',
    h: 'Penyelesaian masalah',
    items: [
      {
        id: 'not-found',
        q: '{fact:adapter.bluetoothName} tidak muncul dalam senarai',
        a: 'Tanggalkan adapter, pasang semula, tunggu lima saat dan cari sekali lagi dalam app BYKI, bukan dalam tetapan Bluetooth telefon anda. Pastikan Bluetooth dihidupkan dan BYKI dibenarkan mencari adapter.', // [NR] [Q7] C37: the permission without a platform's name
      },
      {
        id: 'pin',
        q: 'Telefon saya meminta PIN, atau memaparkan adapter dengan nama lain', // [NR] [new]
        a: 'Anda tidak perlu menggandingkan adapter dalam tetapan Bluetooth telefon anda. Tetapan itu memaparkan mod lain adapter, yang tidak digunakan app BYKI ({fact:adapter.classic}). Jika anda telah menggandingkannya di situ, nyahgandingkannya. Kemudian buka app BYKI, tekan Sambung dan pilih {fact:adapter.bluetoothName}.', // [NR]
      },
      {
        id: 'no-response',
        q: 'BYKI bersambung, tetapi kereta tidak menjawab',
        a: 'Hidupkan ignition. Kebanyakan kereta hanya menjawab apabila ignition dihidupkan atau enjin hidup. Jika kereta masih tidak menjawab, ia mungkin tidak menyokong OBD2.',
        link: 'Semak keserasian',
      },
      {
        id: 'drops',
        q: 'Sambungan terputus semasa memandu',
        a: 'Tolak adapter sepenuhnya ke dalam port dan pastikan telefon berada di dalam kereta. Tutup app lain yang menggunakan adapter, kerana adapter hanya berfungsi dengan satu app pada satu masa.',
      },
      {
        id: 'not-checked',
        q: 'Sesetengah sistem memaparkan Tidak diperiksa',
        a: 'Dengan enjin mati, BYKI hanya boleh membaca kod kerosakan. Hidupkan enjin dan semak semula. Sesuatu sistem juga memaparkan Tidak diperiksa jika kereta anda tidak melaporkan bacaan yang diperlukan semakan itu.',
      },
      {
        id: 'code-returns',
        q: 'Kod kerosakan muncul semula selepas dipadam',
        a: 'Memadam kod tidak membaiki kerosakan. Jika kerosakan masih ada, kereta akan menyimpan kod itu semula. Minta mekanik mencari puncanya.',
      },
      {
        id: 'permanent',
        q: 'Kod kerosakan tidak boleh dipadam',
        a: 'Itu kod kekal. Kereta membuangnya sendiri selepas pembaikan, apabila ujiannya sendiri lulus. Ini biasanya mengambil masa beberapa hari pemanduan biasa.',
      },
      {
        id: 'light-no-code',
        q: 'Lampu check engine menyala tetapi BYKI tidak menemui kod kerosakan',
        a: 'Semak semula dengan enjin hidup. Jika lampu terus menyala dan tiada kod ditemui, kerosakan itu mungkin berada dalam sistem yang tidak diliputi OBD2. Scanner bengkel boleh membaca sistem itu.',
      },
    ],
    link: 'Bantuan lanjut di halaman Support',
  },

  care: {
    nav: 'Menjaga adapter', // [NR] 03b §6.7
    h: 'Menjaga adapter', // [NR] 03b §6.7
    items: [
      'Pasang dan tanggalkan adapter hanya semasa kereta diparkir.',
      'Port OBD2 ada kuasa walaupun enjin dimatikan, jadi adapter menggunakan sedikit kuasa bateri semasa kereta diparkir. Jika kereta akan diparkir lebih daripada beberapa hari, cabut adapter.', // [NR] 03b §5 row 22
      'Pastikan adapter kekal kering. Adapter ini dibuat untuk kegunaan di dalam kabin.',
      'Cabut adapter sebelum bengkel memasang scanner mereka sendiri.',
    ],
  },

  safety: {
    nav: 'Keselamatan',
    h: 'Keselamatan',
    items: [
      'Jangan gunakan telefon semasa memandu. Lekapkan telefon, atau minta penumpang menggunakannya.',
      'Hidupkan enjin hanya di tempat yang ada pengudaraan baik, jangan sekali-kali di dalam garaj tertutup.',
      'Jika lampu amaran merah muncul pada dashboard, berhenti dengan selamat dahulu, kemudian semak.',
      'BYKI memberi maklumat, bukan pengganti pemeriksaan mekanik.',
    ],
  },
};
