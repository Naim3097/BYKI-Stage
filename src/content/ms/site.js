// Words on every page: header, menu, footer, bars, shared actions (Bahasa Malaysia). Owner: the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Source: 03b §6.0 and 03 §2 (navigation labels). Labels per route id are pages.<id>.
// Malay rewritten under 13-malay-voice.md (R3, the owner's item 1, 1 January 2027): the term switch (App, Adapter,
// Support stay English, as the owner asked) and the voice rules of §2.2. Every changed line is [NR].
export default {
  pages: {
    home: 'Laman utama',
    'how-it-works': 'Cara berfungsi', // [NR]
    demo: 'Demo',
    app: 'App', // [NR] the owner's brief: "App" stays English (13-malay-voice §3 line 3)
    iphone: 'BYKI untuk iPhone', // [NR] the tester programme (/iphone), as the English
    adapter: 'Adapter', // [NR] the owner's brief: never "penyesuai" (§3 line 2)
    compatibility: 'Keserasian',
    guide: 'Panduan',
    obd2: 'OBD2',
    support: 'Support', // [NR] the owner's brief: "Sokongan" reads as "backing" (§3 line 1)
    about: 'Tentang BYKI', // [NR]
    community: 'Komuniti BYKI', // [NR] ruling C29, word for word: the footer link and the breadcrumb
    privacy: 'Dasar privasi',
    warranty: 'Waranti',
    accessibility: 'Kebolehcapaian',
    terms: 'Terma jualan',
    shipping: 'Penghantaran',
    returns: 'Pemulangan dan bayaran balik',
    promotions: 'Terma promosi',
    checkout: 'Pembayaran',
    'checkout-status': 'Status pesanan',
    partner: 'Bengkel rakan kongsi', // [NR]
    lost: 'Halaman tidak ditemui',
  },
  chrome: {
    skip: 'Langkau ke kandungan',
    home: 'Laman utama BYKI',
    nav: 'Utama',
    menu: 'Menu',
    close: 'Tutup',
    sheet: 'Menu',
    onThisPage: 'Di halaman ini', // [NR]
    languages: 'Bahasa',
    // [new] (ruling C21; request design-system-000): read by the shared components
    chapters: 'Bab', // [NR] the chapter row's and the chapter sheet's accessible name
    chapter: 'Bab: {name}. Lihat semua bab', // [NR] the phone header's chapter button
    error: 'Ralat:', // [NR] the hidden prefix of a field error
    optional: '(pilihan)', // [NR] after an optional field's label
  },
  actions: {
    compatibility: 'Semak keserasian',
    demo: 'Cuba demo',
    buy: 'Beli BYKI OBD', // [NR]
    buyShort: 'Beli',
    waitlist: 'Sertai senarai menunggu', // [NR]
    back: 'Kembali ke BYKI\u00A0OBD', // [NR] a no-break space keeps the product name together
  },
  footer: {
    product: 'Produk',
    help: 'Bantuan',
    company: 'Syarikat',
    legal: 'Undang-undang',
    contact: 'Hubungi kami',
    claim: 'Tuntutan waranti',
    orderStatus: 'Status pesanan',
    cookies: 'Tetapan kuki', // [NR]
    // [new] (ruling C54; plan 3.5): the brand column
    tagline: 'Kereta anda ada suara', // the brand tagline, the same on both languages (lang="ms")
    stores: { appStore: 'Muat turun pada App Store', playStore: 'Google Play', playBadge: 'Dapatkan di Google Play' }, // [NR] the words on Apple's Malay badge, its alt (badges.md §4); "App Store" and "Google Play" stay in English
    follow: 'Ikuti BYKI', // [NR] the social row's name
    name: '{fact:company.name}',
    registration: '({fact:company.registration})',
    address: '{fact:company.address}',
    email: '{fact:company.email}',
    phone: '{fact:company.phone}',
  },
  bars: {
    test: 'Mod ujian. Bayaran hanya simulasi dan tiada pesanan dihantar.', // [NR] no "adalah" (§3 line 47)
    draft: 'Draf, belum berkuat kuasa.', // [NR]
  },
  media: {
    sample: 'Data contoh', // [NR]
  },
  commerce: {
    buy: 'Beli',
    order: 'pesanan',
    orderNumber: 'nombor pesanan',
    launchPrice: 'harga pelancaran', // [NR]
    soldOut: 'Habis dijual',
    paused: 'Pesanan ditutup sementara', // [NR] paused, not postponed (§3 line 4); one name for this state site-wide
  },
};
