// Words for /app: the BYKI app, "The tour" (Bahasa Malaysia). Owner: the app page builder. Shape: 07 §6.2 and
// docs/revamp/build/contracts.md §8. Plain data only. {fact:id} is filled at build time from src/content/facts.js;
// an empty fact makes its whole line null, and the page leaves that line or row out (03b §4.1 rule 2; ruling C10).
//
// Sources: 03b §6.5, the old site 772ca36 src/content/ms.js:199-356 (kept wording), 03 §6.2 (ruling C8),
// request assets-002, 06 §3.6 and ruling C23. Lines marked [NR] are new or changed and need a native Malay
// speaker (03b §8); lines without it are the old site's Malay, unchanged. See the English file for the rulings
// that keep lines out (C5, gates 7 and 8) and for ruling C37 (iOS is ready, R1 wave 1). R1 keeps the current
// terms (aplikasi, penyesuai; plan §5).
export default {
  // Ruling C37 (wave 1): both phones, as the English. See the English file for the single-store case.
  meta: {
    title: 'Aplikasi BYKI untuk iPhone dan Android: kod kerosakan | BYKI', // [NR]
    description: 'Aplikasi BYKI percuma berfungsi dengan penyesuai BYKI OBD untuk menyemak kereta anda dan menerangkan kod kerosakan. Untuk iPhone dan telefon Android.', // [NR]
    ogAlt: 'BYKI. Aplikasi BYKI untuk iPhone dan Android. Bykie, maskot BYKI, disinari cahaya hijau.', // [NR]
    ogLine: 'Aplikasi BYKI untuk iPhone dan Android', // [NR]
    ogLit: 'untuk iPhone dan Android', // [NR]
    updated: '2026-12-31',
  },

  head: {
    title: 'Aplikasi BYKI', // [NR] plan §4.3: the H1 names no platform
    lead: 'Aplikasi BYKI berfungsi bersama penyesuai BYKI OBD untuk membaca kod kerosakan dan data enjin kereta anda. Ia menerangkan apa yang ditemuinya dalam bahasa yang mudah difahami, dalam {fact:app.languages}. {fact:app.price}', // [NR]
    req: 'Boleh digunakan pada {fact:app.platforms}. Anda memerlukan [penyesuai BYKI OBD](/adapter).', // [NR] R1 wave 1 (C37)
    play: 'Dapatkan di Google Play',
    soon: 'Aplikasi BYKI akan tersedia di Google Play dan App Store.', // [NR] R1 wave 1: ruling C55's store line
    updates: 'Sertai [Komuniti BYKI](/community) untuk tahu lebih awal.', // [NR] R1 wave 1: ruling C55
    guide: 'Baca panduan pengguna',
  },

  sample: {
    gate: '{fact:app.sample}',
    title: 'Cuba aplikasi tanpa penyesuai', // [NR] 03b §6.5 row 2
    text: 'Belum ada penyesuai? Aplikasi ini mempunyai kereta contoh dengan data contoh, supaya anda boleh melihat setiap skrin terlebih dahulu.', // [NR] 03b §6.5 row 2
  },

  screens: {
    caption: '{fact:app.screens}',
    checking: 'Imej reka bentuk aplikasi BYKI: sedang memeriksa kereta, 28 saat lagi', // [NR]
    results: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan, tiada kod kerosakan ditemui, dengan bacaan penyejukan, bateri dan bahan api', // [NR]
    resultsOpen: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan, dengan bacaan penyejukan dan bateri dibuka', // [NR]
    service: 'Imej reka bentuk aplikasi BYKI: skrin Servis, memaparkan baki jarak ke servis seterusnya', // [NR]
    other: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan dalam Bahasa Inggeris', // [NR]
  },

  check: {
    title: 'Semak kereta saya',
    lead: 'Semakan penuh kod kerosakan, penyejukan, bateri dan bahan api.',
    text: 'Tekan Semak kereta saya. BYKI terlebih dahulu membaca kod kerosakan yang tersimpan dalam kereta anda, kemudian memantau enjin. Anda dapat melihat setiap sistem semasa ia diperiksa.', // [NR]
    facts: [
      { k: 'Masa', v: 'Semakan mengambil masa {fact:check.time}.' }, // [NR]
      { k: 'Membaca', v: 'Kod kerosakan dan status lampu check engine' }, // [NR]
      { k: 'Memeriksa', v: 'Penyejukan, bateri dan bahan api: {fact:check.count} kesemuanya' }, // [NR]
      { k: 'Enjin mati', v: '{fact:check.engineOff}' },
    ],
  },
  results: {
    title: 'Keputusan Semakan',
    lead: 'Keputusan bagi enjin, penyejukan, bateri dan bahan api.',
    text: 'Skrin keputusan menyenaraikan setiap sistem bersama statusnya. Tekan sesuatu sistem untuk melihat bacaan di sebalik keputusan itu dan julat normal bagi bacaan tersebut.',
    facts: [
      { k: 'Biasa', v: 'Ditunjukkan dengan titik hijau. Tiada tindakan diperlukan.' },
      { k: 'Perlu diperiksa', v: 'Dipindahkan ke bahagian atas senarai dan dibuka untuk anda' },
      { k: 'Tidak diperiksa', v: '{fact:check.notChecked}' },
    ],
  },
  codes: {
    title: 'Kod kerosakan',
    lead: 'Maksud, tanda-tanda dan punca kod kerosakan.',
    text: 'Tekan sesuatu kod kerosakan untuk melihat maksudnya, tanda-tanda yang mungkin anda perasan, punca biasa dan berapa segera anda perlu bertindak.', // [NR]
    facts: [
      { k: 'Disahkan', v: 'Kereta telah mengesan kerosakan ini cukup kerap untuk memastikannya' },
      { k: 'Belum pasti', v: 'Dikesan sekali. Ia mungkin menjadi kod disahkan.' },
      { k: 'Kekal', v: 'Kekal sehingga kereta lulus ujiannya sendiri.', note: 'Pengimbas tidak boleh memadamnya.' },
      { k: 'Padam kod', v: '{fact:codes.clear}' },
    ],
    limit: '{fact:codes.limit}',
    link: 'Cara membaca kod kerosakan',
  },
  live: {
    title: 'Data Langsung',
    lead: 'Bacaan enjin dibandingkan dengan julat normalnya.', // [NR]
    text: 'Ciri ini membantu anda menjawab soalan biasa: adakah suhu enjin betul, adakah bateri sedang dicas, adakah campuran bahan api betul. Tekan sesuatu bacaan untuk melihat graf dua minit terakhir.', // [NR] the old line began "Data Langsung" (the H2 above): the check warns on Langsung beside bacaan
    facts: [
      { k: 'Bahagian atas', v: 'Mana-mana bacaan yang berada di luar julat normalnya' },
      { k: 'Butiran bacaan', v: 'Apa bacaan itu, julat normalnya, dan maksud nilai tinggi atau rendah' },
      { k: 'Semua bacaan', v: '{fact:live.readings}' },
    ],
  },
  drive: {
    title: 'Mod Pandu',
    lead: 'Paparan untuk kegunaan semasa memandu.', // [NR]
    text: 'Mod Pandu memaparkan kelajuan, beban enjin dan suhu penyejuk dalam tulisan besar. Ia juga menunjukkan gaya pemanduan anda sebagai Eko, Biasa atau Kuasa.',
    facts: [
      { k: 'Perjalanan', v: 'Jarak, masa dan peratus pemanduan Eko' },
      { k: 'Skrin', v: 'Boleh kekal hidup semasa anda memandu' },
    ],
    note: 'Lekapkan telefon anda dan tumpukan perhatian pada jalan raya.',
  },
  ask: {
    title: 'Tanya mekanik',
    lead: 'Hantar keputusan anda kepada mekanik melalui WhatsApp.',
    text: 'Taip soalan anda dan lampirkan semakan anda. BYKI membuka WhatsApp dengan mesej yang sudah siap.', // [NR]
    facts: [
      { k: 'Apa yang dihantar', v: 'Soalan anda, nama anda, dan keputusan semakan jika anda melampirkannya' },
      { k: 'Sebelum menghantar', v: 'Anda boleh membaca keseluruhan mesej' },
      { k: 'Penghantaran', v: '{fact:ask.send}' },
      { k: 'Kos', v: '{fact:ask.free}' }, // [NR]
      { k: 'Butiran anda', v: '{fact:ask.details}' }, // [NR]
    ],
  },
  service: {
    title: 'Servis dan Sejarah',
    lead: 'Peringatan servis dan sejarah semakan.',
    text: 'Masukkan tarikh dan bacaan odometer servis terakhir anda, dan BYKI mengira baki jarak dan masa ke servis seterusnya. Setiap semakan yang selesai disimpan supaya anda boleh membukanya semula kemudian.',
    facts: [
      { k: 'Selang servis', v: '{fact:service.interval}' },
      { k: 'Sejarah', v: 'Setiap semakan bersama kod kerosakan, bacaan dan tarikhnya' },
    ],
  },
  language: {
    title: 'Bahasa',
    lead: 'Tersedia dalam {fact:app.languages}.', // [NR]
    text: 'Anda boleh menukar bahasa dalam Tetapan pada bila-bila masa.',
    facts: [
      { k: 'Kod kerosakan', v: '{fact:app.bmCodes}' },
    ],
  },
  privacy: {
    title: 'Privasi',
    lead: '{fact:app.storage}.',
    facts: [
      { k: 'Akaun', v: '{fact:app.account}' },
      { k: 'Perkongsian', v: 'Hanya apa yang anda pilih untuk dihantar melalui WhatsApp' },
      { k: 'Pemadaman', v: '{fact:app.delete}' },
    ],
    link: 'Dasar privasi',
  },

  spec: {
    title: 'Spesifikasi aplikasi BYKI',
    lead: 'Bacaan yang tersedia bergantung pada apa yang dilaporkan oleh kereta anda. Apa-apa yang tidak dilaporkan oleh kereta anda dipaparkan sebagai Tidak diperiksa.',
    rows: [
      // C37's requirement block as rows, labelled as on /compatibility: the iPhone row hides while app.ios is
      // empty (owner input 9).
      { k: 'Berfungsi dengan', v: '{fact:app.platforms}' }, // [NR] R1 wave 1
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Bahasa', v: '{fact:app.languages}' },
      { k: 'Sambungan', v: 'Bluetooth Low Energy', note: 'Kali pertama anda menyambung, benarkan BYKI mencari penyesuai apabila telefon memintanya.' }, // [NR] R1 wave 1: C37's neutral permission line; Malay editor, R1: one "anda" per sentence (13-malay-voice §2.2 rule 1)
      { k: 'Penyesuai', v: '[BYKI OBD](/adapter)' },
      { k: 'Kod kerosakan', v: '{fact:codes.types}', note: 'Status lampu check engine · Padam kod' },
      { k: 'Pustaka kod', v: '{fact:codes.library}' },
      { k: 'Bacaan', v: '{fact:live.readings}' },
      { k: 'Semakan enjin', v: 'Penyejukan, bateri dan bahan api: {fact:check.count} kesemuanya' }, // [NR]
      { k: 'Unit', v: 'km/j, °C, km, V' },
      { k: 'Akaun', v: '{fact:app.account}' },
      { k: 'Internet', v: '{fact:app.offline}' },
      { k: 'Harga', v: '{fact:app.price}' },
    ],
  },

  scope: {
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

  band: {
    line: 'Aplikasi BYKI kini ada di Google Play.', // [NR]
    text: '{fact:app.price}',
  },
};
