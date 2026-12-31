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
    alt: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan pada telefon, satu kod kerosakan ditemui, P0171 sistem terlalu kurus (lean), bank 1', // [NR] [new] the owner's head picture (31 December 2026), as Home's code card words
    lead: 'Untuk {fact:app.platforms}. Percuma, tiada apa-apa yang dikunci. Berfungsi dengan [penyesuai BYKI OBD](/adapter).', // [NR] R1+ plan §4.3's line, as the English
    soon: 'Akan tersedia di Google Play dan App Store.', // [NR] R1+: the H1 names the app (ruling C55's store line)
    updates: 'Sertai [Komuniti BYKI](/community) untuk tahu lebih awal.', // [NR] R1 wave 1: ruling C55
  },

  // StoreLinks' words (badges.md §4): Apple's Malay badge artwork, and "Google Play" in both languages (R1.1).
  stores: { appStore: 'Muat turun pada App Store', playStore: 'Google Play', playBadge: 'Dapatkan di Google Play' },

  sample: {
    gate: '{fact:app.sample}',
    title: 'Cuba aplikasi tanpa penyesuai', // [NR] 03b §6.5 row 2
    text: 'Kereta contoh membolehkan anda melihat setiap skrin dahulu.', // [NR] R1+ words, as the English
  },

  screens: {
    checking: 'Imej reka bentuk aplikasi BYKI: sedang memeriksa kereta, 28 saat lagi', // [NR]
    results: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan, tiada kod kerosakan ditemui, dengan bacaan penyejukan, bateri dan bahan api', // [NR]
    resultsOpen: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan, dengan bacaan penyejukan dan bateri dibuka', // [NR]
    service: 'Imej reka bentuk aplikasi BYKI: skrin Servis, memaparkan baki jarak ke servis seterusnya', // [NR]
    other: 'Imej reka bentuk aplikasi BYKI: skrin Keputusan Semakan dalam Bahasa Inggeris', // [NR]
  },

  // R1+ word cuts, as the English (plan §4.3).
  check: {
    title: 'Semak kereta saya',
    lead: 'Semakan penuh kod kerosakan, penyejukan, bateri dan bahan api.',
    facts: [
      { k: 'Masa', v: 'Semakan mengambil masa {fact:check.time}.' }, // [NR]
      { k: 'Enjin mati', v: '{fact:check.engineOff}' },
    ],
  },
  results: {
    title: 'Keputusan Semakan',
    facts: [
      { k: 'Biasa', v: 'Tiada tindakan diperlukan.' }, // [NR] R1+
      { k: 'Perlu diperiksa', v: 'Dipaparkan dahulu dan dibuka untuk anda' }, // [NR] R1+
      { k: 'Tidak diperiksa', v: '{fact:check.notChecked}' },
    ],
  },
  codes: {
    title: 'Kod kerosakan',
    lead: 'Maksud, tanda-tanda dan punca kod kerosakan.',
    facts: [
      { k: 'Padam kod', v: '{fact:codes.clear}' },
    ],
    limit: '{fact:codes.limit}',
    link: 'Cara membaca kod kerosakan',
  },
  live: {
    title: 'Data Langsung',
    lead: 'Bacaan enjin dibandingkan dengan julat normalnya.', // [NR]
    facts: [
      { k: 'Di bahagian atas', v: 'Mana-mana bacaan di luar julat normalnya' }, // [NR] R1+
      { k: 'Tekan bacaan', v: 'Graf dua minit terakhirnya' }, // [NR] R1+
    ],
  },
  drive: {
    title: 'Mod Pandu',
    lead: 'Kelajuan, beban enjin dan suhu penyejuk dalam tulisan besar.', // [NR] R1+
    facts: [
      { k: 'Gaya pemanduan', v: 'Eko, Biasa atau Kuasa' }, // [NR] R1+
    ],
    note: 'Lekapkan telefon anda dan tumpukan perhatian pada jalan raya.',
  },
  ask: {
    title: 'Tanya mekanik',
    lead: 'Hantar keputusan anda kepada mekanik melalui WhatsApp.',
    facts: [
      { k: 'Apa yang dihantar', v: 'Soalan anda, nama anda, dan keputusan semakan jika anda melampirkannya' },
      { k: 'Penghantaran', v: '{fact:ask.send}' },
      { k: 'Kos', v: '{fact:ask.free}' }, // [NR]
      { k: 'Butiran anda', v: '{fact:ask.details}' }, // [NR]
    ],
  },
  service: {
    title: 'Servis dan Sejarah',
    lead: 'Peringatan servis dan sejarah semakan.',
    facts: [
      { k: 'Selang servis', v: '{fact:service.interval}' },
    ],
  },
  language: {
    title: 'Bahasa',
    lead: 'Tersedia dalam {fact:app.languages}.', // [NR]
    facts: [
      { k: 'Kod kerosakan', v: '{fact:app.bmCodes}' },
    ],
  },
  privacy: {
    title: 'Privasi',
    lead: '{fact:app.storage}.',
    facts: [
      { k: 'Akaun', v: '{fact:app.account}' },
      { k: 'Pemadaman', v: '{fact:app.delete}' },
    ],
    link: 'Dasar privasi',
  },

  spec: {
    title: 'Spesifikasi aplikasi BYKI',
    rows: [
      // C37's requirement block as rows, labelled as on /compatibility: the iPhone row hides while app.ios is
      // empty (owner input 9).
      { k: 'Berfungsi dengan', v: '{fact:app.platforms}' }, // [NR] R1 wave 1
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Sambungan', v: 'Bluetooth Low Energy', note: 'Kali pertama anda menyambung, benarkan BYKI mencari penyesuai apabila telefon memintanya.' }, // [NR] R1 wave 1: C37's neutral permission line; Malay editor, R1: one "anda" per sentence (13-malay-voice §2.2 rule 1)
      { k: 'Kod kerosakan', v: '{fact:codes.types}', note: 'Status lampu check engine · Padam kod' },
      { k: 'Akaun', v: '{fact:app.account}' },
      { k: 'Internet', v: '{fact:app.offline}' },
    ],
  },

  scope: {
    title: 'Apa yang dibaca oleh BYKI', // [NR] R1+
    yesTitle: 'BYKI membaca',
    yes: [
      'Sistem enjin dan emisi bagi kereta petrol OBD2', // [NR]
    ],
    noTitle: 'BYKI tidak membaca',
    no: [
      '{fact:scope.notRead}',
      'Pengekodan, pengaturcaraan dan set semula servis',
    ],
  },

  band: {
    line: 'Dapatkan aplikasi BYKI.', // [NR] R1.1: it names no store, so it is true with either link
    text: '{fact:app.price}',
  },
};
