// Words for /how-it-works: how a reading travels from the engine computer to plain words, "The diagram"
// (Bahasa Malaysia). Owner: the how-it-works page builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8). Sources as in the English file: 03b §6.6 gives the H1,
// the lead, the path labels and the caption in Malay; the kept lines are the old site's Malay
// (git show 772ca36:src/content/ms.js); every other line is a new translation, marked [NR].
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
    lead: 'Komputer enjin kereta anda memantau sensornya dan menyimpan kod kerosakan apabila sesuatu berada di luar julat. BYKI membaca kod dan bacaan itu melalui port OBD2 dan menerangkannya dalam bahasa yang mudah.', // [NR] 03b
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
      { title: 'Komputer enjin', text: 'Memantau sensor dan menyimpan kod kerosakan.' }, // [NR] text
      { title: 'Port OBD2', text: 'Port standard di bawah papan pemuka.' }, // [NR] text
      { title: 'BYKI OBD', text: 'Penyesuai. Ia meminta kod dan bacaan daripada kereta.' }, // [NR] text
      { title: 'Bluetooth LE', text: 'Bluetooth Low Energy membawa jawapan ke telefon anda.' }, // [NR] text
      { title: 'Aplikasi BYKI', text: 'Membandingkan setiap bacaan dengan julat normalnya.' }, // [NR] text
      { title: 'Keputusan dalam bahasa mudah', text: 'Satu perkataan bagi setiap sistem, dan maksudnya.' }, // [NR] 03b title; [NR] text
    ],
    caption: 'Dipermudahkan.', // 03b
  },

  port: {
    title: 'Apa yang dilakukan oleh penyesuai', // [NR]
    text: 'BYKI OBD mendapat kuasa daripada pin 16 pada port OBD2, meminta kod kerosakan dan bacaan daripada kereta menggunakan OBD2, dan menghantar jawapannya kepada aplikasi melalui Bluetooth LE.', // [NR]
    pins: 'Pin 4 dan 5 ialah bumi, dan pin 16 ialah kuasa bateri. Ketiga-tiga pin ini disambungkan pada setiap port OBD2, dan pin 16 mempunyai kuasa walaupun suis pencucuh dimatikan.', // [NR] from obd2.socket.after; "setiap port OBD2", as the English
    drawing: 'Port OBD2 dilihat dari hadapan, dengan pin 4, 5 dan 16 ditonjolkan', // [NR]
    caption: 'Port OBD2: 16 pin dalam dua baris',
    more: 'Lebih lanjut tentang port OBD2', // [NR]
  },

  link: {
    title: 'Dari penyesuai ke telefon anda', // [NR]
    text: 'Penyesuai menghantar jawapan kereta kepada aplikasi BYKI melalui Bluetooth LE, iaitu sambungan tanpa wayar jarak dekat. Aplikasi ini boleh digunakan pada {fact:app.platforms}.', // [NR] R1 wave 1 (ruling C37)
  },

  check: {
    title: 'Apa yang dilakukan oleh aplikasi dengan jawapan itu', // [NR]
    text: 'Aplikasi membaca kod kerosakan disahkan, belum pasti dan kekal yang disimpan oleh kereta anda. Kemudian, selama {fact:check.time}, ia membandingkan setiap bacaan dengan julat normalnya. Setiap kod kerosakan diterangkan daripada pustaka aplikasi itu sendiri.', // [NR]
    reads: 'Apa yang BYKI baca', // [NR]
    covers: 'Semakan meliputi empat sistem, dengan {fact:check.count} kesemuanya.', // [NR]
    rows: [
      { title: 'Enjin', desc: 'Kod kerosakan dan lampu check engine' },
      { title: 'Penyejukan', desc: 'Suhu penyejuk dan pemanasan enjin' },
      { title: 'Bateri', desc: 'Voltan pengecasan semasa enjin hidup' },
      { title: 'Bahan api', desc: 'Campuran dan kawalan bahan api' },
    ],
    spec: [
      { k: 'Pustaka kod', v: '{fact:codes.library}' },
      { k: 'Bahasa', v: '{fact:app.languages}', note: '{fact:app.bmCodes}' },
    ],
  },

  results: {
    title: 'Maksud keputusan', // [NR]
    lead: 'Setiap satu daripada empat sistem mendapat satu keputusan, dipaparkan sebagai satu titik dan satu perkataan.', // [NR]
    states: [
      { word: 'Biasa', text: 'Bacaan berada dalam julat normalnya. Tiada tindakan diperlukan.' }, // [NR] text, from the old lines
      { word: 'Perlu diperiksa', text: 'Sesuatu bacaan berada di luar julat normalnya, atau terdapat kod kerosakan tersimpan. Ia dipindahkan ke bahagian atas senarai.' }, // [NR] text, from the old lines
      { word: 'Tidak diperiksa', text: '{fact:check.notChecked}' },
    ],
    ruler: {
      label: 'Penyejuk',
      figure: '88',
      unit: '°C',
      state: 'Biasa',
      caption: 'Penyejuk 88\u00A0°C, biasa. Julat normal {fact:live.coolant}. Data contoh, dipaparkan seperti dalam aplikasi.', // [NR]
    },
    limit: '{fact:codes.limit}',
    why: {
      title: 'Mengapa keputusan boleh menunjukkan Tidak diperiksa', // [NR]
      text: 'Setiap kereta melaporkan set bacaannya sendiri. Apa-apa yang tidak dilaporkan oleh kereta anda dipaparkan sebagai Tidak diperiksa.', // [NR]
      rows: [
        { k: 'Enjin hidup', v: 'Semakan penuh: kod kerosakan, penyejukan, bateri dan bahan api.' },
        { k: 'Enjin mati', v: '{fact:check.engineOff} Semakan lain memerlukan enjin hidup.' },
        { k: 'Enjin sejuk', v: 'Semakan penyejukan memerlukan enjin yang sudah panas. BYKI memberitahu jika enjin masih sejuk.' },
        { k: 'Masa terbaik untuk menyemak', v: 'Selepas memandu, dengan kereta diletakkan dan enjin melahu.' }, // [NR] label
      ],
    },
  },

  data: {
    title: 'Apa yang kekal dalam telefon anda', // [NR]
    lead: '{fact:app.storage}.',
    rows: [
      { k: 'Perkongsian', v: 'Hanya apa yang anda pilih untuk dihantar melalui WhatsApp. {fact:ask.send}' },
      { k: 'Pemadaman', v: '{fact:app.delete}.' },
    ],
    link: 'Dasar privasi',
  },

  limits: {
    title: 'Apa yang BYKI tidak boleh lakukan', // [NR]
    lead: 'BYKI membaca sistem enjin dan emisi, iaitu tujuan asal OBD2 dicipta. Ia tidak membaca bahagian lain kereta.', // [NR]
    words: ['ABS', 'Beg udara', 'Immobiliser', 'Kotak gear', 'Badan kereta'], // [NR] from scope.notRead
    notRead: '{fact:scope.notRead}',
    more: [
      '{fact:cars.no}',
      'BYKI tidak melakukan pengekodan, pengaturcaraan atau set semula servis.', // [NR]
      'BYKI memberikan keputusan bagi setiap sistem, bukan satu skor bagi seluruh kereta. Ia tidak menganggar harga pembaikan.', // [NR]
    ],
  },

  end: {
    title: 'Lihat sendiri semakan penuh', // [NR]
    text: 'Demo menunjukkan satu semakan dengan data contoh, satu langkah pada satu masa.', // [NR]
    obd2: 'Tentang OBD2', // [NR]
  },
};
