// Words for /how-it-works: how a reading travels from the engine computer to plain words, "The diagram"
// (Bahasa Malaysia). Owner: the how-it-works page builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8). Sources as in the English file: 03b §6.6 gives the H1,
// the lead, the path labels and the caption in Malay; the kept lines are the old site's Malay
// (git show 772ca36:src/content/ms.js); every other line is a new translation, marked [NR].
// R1+ (plan 4.5): cut with the English; the current terms (penyesuai, aplikasi) stay until the R2 switch.
export default {
  meta: {
    title: 'Cara BYKI OBD membaca kod kerosakan kereta anda | BYKI', // [NR]
    description: 'Cara BYKI OBD membawa data dari port OBD2 kereta anda ke aplikasi BYKI, apa yang disemak, maksud keputusan dan apa yang BYKI tidak dapat baca.', // [NR]
    ogAlt: 'BYKI. Cara BYKI membaca kereta anda. Gelombang isyarat hijau di atas latar hitam.', // [NR]
    ogLine: 'Cara BYKI membaca kereta anda', // [NR] request assets-002
    ogLit: 'membaca kereta anda', // [NR] request assets-002
    updated: '2026-12-31',
  },

  head: {
    title: 'Cara BYKI membaca kereta anda', // [NR] 03b
    lead: 'Komputer enjin kereta anda menyimpan kod kerosakan apabila sesuatu berada di luar julat. BYKI membaca kod dan bacaan itu melalui port OBD2.', // [NR] R1+ cut of 03b
  },

  nav: [
    { id: 'path', label: 'Laluan' }, // [NR]
    { id: 'port', label: 'Penyesuai' }, // [NR]
    { id: 'check', label: 'Semakan' }, // [NR]
    { id: 'results', label: 'Keputusan' }, // [NR]
    { id: 'data', label: 'Data anda' }, // [NR]
    { id: 'limits', label: 'Batasan' }, // [NR]
  ],

  path: {
    title: 'Dari komputer enjin kepada bahasa yang mudah', // [NR]
    steps: [
      { title: 'Komputer enjin', text: 'Menyimpan kod kerosakan.' }, // [NR] text, R1+
      { title: 'Port OBD2', text: 'Di bawah papan pemuka.' }, // [NR] text, R1+
      { title: 'BYKI OBD', text: 'Meminta kod dan bacaan daripada kereta.' }, // [NR] text, R1+
      { title: 'Bluetooth LE', text: 'Bluetooth Low Energy, ke telefon anda.' }, // [NR] text, R1+
      { title: 'Aplikasi BYKI', text: 'Membandingkan bacaan dengan julat normalnya.' }, // [NR] text, R1+
      { title: 'Keputusan dalam bahasa mudah', text: 'Satu perkataan bagi setiap sistem.' }, // [NR] 03b title; [NR] text, R1+
    ],
    caption: 'Dipermudahkan.', // 03b
  },

  port: {
    title: 'Apa yang dilakukan oleh penyesuai', // [NR]
    text: 'BYKI OBD mendapat kuasa daripada pin 16 dan meminta kod serta bacaan daripada kereta. Pin 4 dan 5 ialah bumi.', // [NR] R1+
    drawing: 'Port OBD2, dengan pin 4, 5 dan 16 ditonjolkan', // [NR] R1+
    caption: 'Port OBD2: 16 pin dalam dua baris',
    more: 'Lebih lanjut tentang port OBD2', // [NR]
  },

  link: {
    title: 'Dari penyesuai ke telefon anda', // [NR]
    text: 'Jawapan sampai ke aplikasi BYKI melalui Bluetooth LE, iaitu sambungan tanpa wayar jarak dekat.', // [NR] R1+
    works: 'Boleh digunakan pada {fact:app.platforms}.', // [NR] R1+, as Home's requirement line (ruling C37)
  },

  screens: {
    note: '{fact:app.screens}',
    checking: 'Imej reka bentuk aplikasi BYKI: sedang memeriksa kereta', // [NR] R1+, C23 prefix
    results: 'Imej reka bentuk aplikasi BYKI: keputusan, tiada kod kerosakan ditemui', // [NR] R1+
    resultsOpen: 'Imej reka bentuk aplikasi BYKI: keputusan, dengan bacaan dibuka', // [NR] R1+
  },

  check: {
    title: 'Apa yang dilakukan oleh aplikasi dengan jawapan itu', // [NR]
    text: 'Satu semakan mengambil masa {fact:check.time}.', // [NR] R1+
    calls: [
      'Membaca kod kerosakan yang disimpan oleh enjin', // [NR] R1+
      'Membandingkan setiap bacaan dengan julat normalnya', // [NR] R1+
      'Menerangkan kod biasa dalam bahasa yang mudah', // [NR] R1+
    ],
    reads: 'Apa yang BYKI baca', // [NR]
    covers: 'Empat sistem, {fact:check.count} kesemuanya.', // [NR] R1+
    rows: [
      { title: 'Enjin', desc: 'Kod kerosakan dan lampu check engine' },
      { title: 'Penyejukan', desc: 'Suhu penyejuk' }, // [NR] R1+
      { title: 'Bateri', desc: 'Voltan pengecasan' }, // [NR] R1+
      { title: 'Bahan api', desc: 'Campuran bahan api' }, // [NR] R1+
    ],
  },

  results: {
    title: 'Maksud keputusan', // [NR]
    states: [
      { word: 'Biasa', text: 'Dalam julat normalnya.' }, // [NR] R1+
      { word: 'Perlu diperiksa', text: 'Di luar julat, atau ada kod kerosakan tersimpan.' }, // [NR] R1+
      { word: 'Tidak diperiksa', text: '{fact:check.notChecked}' },
    ],
    ruler: {
      label: 'Penyejuk',
      figure: '88',
      unit: '°C',
      state: 'Biasa',
      caption: '88\u00A0°C, biasa. Julat normal {fact:live.coolant}.', // [NR] R1+
    },
    limit: '{fact:codes.limit}',
    why: {
      title: 'Mengapa keputusan boleh menunjukkan Tidak diperiksa', // [NR]
      rows: [
        { k: 'Enjin mati', v: '{fact:check.engineOff}' },
        { k: 'Enjin sejuk', v: 'Semakan penyejukan memerlukan enjin yang sudah panas.' },
      ],
    },
  },

  data: {
    title: 'Apa yang kekal dalam telefon anda', // [NR]
    lead: '{fact:app.storage}.',
    rows: [
      { k: 'Perkongsian', v: '{fact:ask.send}' },
      { k: 'Pemadaman', v: '{fact:app.delete}.' },
    ],
    link: 'Dasar privasi',
  },

  limits: {
    title: 'Apa yang BYKI tidak boleh lakukan', // [NR]
    lead: 'BYKI membaca sistem enjin dan emisi sahaja.', // [NR] R1+, scope.reads in a sentence
    words: ['ABS', 'Beg udara', 'Immobiliser', 'Kotak gear', 'Badan kereta'], // [NR] from scope.notRead
    notRead: '{fact:scope.notRead}',
    more: [
      '{fact:cars.no}',
      'BYKI tidak melakukan pengekodan, pengaturcaraan atau set semula servis.', // [NR]
    ],
  },

  end: {
    title: 'Lihat sendiri semakan penuh', // [NR]
    text: 'Enam langkah dengan data contoh.', // [NR] R1+
    obd2: 'Tentang OBD2', // [NR]
  },
};
