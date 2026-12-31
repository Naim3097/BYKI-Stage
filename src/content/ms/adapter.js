// Words for /adapter: BYKI OBD, the product and buy page, "The object study" (Bahasa Malaysia). Owner: the adapter page builder.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// An empty fact makes its whole line null, and the page leaves that line or row out (03b §4.1 rule 2; ruling C10).
// Lines marked [NR] need a native Malay speaker (03b §8). [new] marks a line no document gives word for word
// (ruling C21). Sources as in src/content/en/adapter.js: 03b §6.2, §6.9 and §5 row 22, the key screen
// direction/final/product.html, 03 §6.2 (ruling C8) and request assets-002.
// Ruling C37 (iOS is ready, R1 wave 1): phones only through {fact:app.platforms} and {fact:app.android}, the iPhone
// version only through {fact:app.ios} on its own row. R1 keeps the current terms (penyesuai, aplikasi; plan §5).
export default {
  meta: {
    title: 'BYKI OBD: scanner OBD2 Bluetooth untuk kereta petrol | BYKI', // [NR] says "for petrol cars", as the English (C8)
    description: 'BYKI OBD dipasang pada port OBD2 kereta anda, mendapat kuasa daripada kereta dan bersambung ke aplikasi BYKI percuma melalui Bluetooth.', // [NR]
    ogAlt: 'BYKI. BYKI OBD: penyesuai OBD2 Bluetooth. Anak panah hitam disinari cahaya hijau.', // [NR]
    ogLine: 'BYKI OBD: penyesuai OBD2 Bluetooth', // [NR]
    ogLit: 'penyesuai OBD2 Bluetooth', // [NR]
    updated: '2026-12-31',
    // short: the phone header's name for a chapter whose label is too long for it (product.html). In the page's
    // order, as the English (the visual pass of 31 December).
    chapters: [
      { id: 'overview', label: 'Ringkasan' }, // [NR]
      { id: 'fitting', label: 'Keserasian' },
      { id: 'reads', label: 'Apa yang dibaca', short: 'Bacaan' }, // [NR]
      { id: 'order', label: 'Beli' },
      { id: 'specifications', label: 'Spesifikasi' },
      { id: 'warranty', label: 'Waranti' },
      { id: 'questions', label: 'Soalan' },
    ],
  },

  hero: {
    title: '{fact:adapter.name}: {fact:adapter.type}',
    lead: 'Ia dipasang pada port OBD2 di bawah papan pemuka dan bersambung ke aplikasi BYKI melalui Bluetooth.', // [NR] R1+ word cut, as the English
    req: '{fact:adapter.cars}\u00A0· Boleh digunakan pada {fact:app.platforms}\u00A0· {fact:app.languages}', // [NR] R1 wave 1, as on Home
  },

  // R1+ (plan §4.2): #box is gone and #reads takes Home's ledger content, as the English.
  reads: {
    title: 'Apa yang dibaca oleh BYKI dan apa yang tidak', // [NR]
    lead: '{fact:scope.reads}.',
    yesTitle: 'BYKI membaca',
    yes: [
      '**Enjin:** kod kerosakan dan lampu check engine', // [NR] R1+, as how-it-works.js reads.rows
      '**Penyejukan:** suhu penyejuk dan pemanasan enjin', // [NR] R1+
      '**Bateri:** voltan pengecasan semasa enjin hidup', // [NR] R1+
      '**Bahan api:** campuran dan kawalan bahan api', // [NR] R1+
    ],
    noTitle: 'BYKI tidak membaca',
    no: [
      '{fact:scope.notRead}',
      'Pengekodan, pengaturcaraan dan set semula servis',
    ],
  },

  fitting: {
    title: 'Adakah BYKI OBD berfungsi dengan kereta saya?', // [NR]
    // R1+ word cuts, as the English.
    text: 'BYKI berfungsi dengan kereta petrol yang mempunyai port OBD2. Kereta diesel, hibrid plug-in dan kereta elektrik tidak disokong.', // [NR]
    port: 'Port ini terletak di bawah papan pemuka, di sebelah pemandu. BYKI OBD hanya muat satu arah dan mendapat kuasa daripada kereta.', // [NR] R1+
    portLink: 'Cara mencari port OBD2', // [NR]
    // The A4 picture (06 §3.3; generated/manifest.md §1). The caption is [new] (rulings C21 and C22).
    figure: {
      alt: 'BYKI OBD dipasang pada port OBD2 di bawah papan pemuka, di sebelah pemandu', // [NR]
      caption: 'Ilustrasi: kedudukan biasa. Kedudukan port berbeza-beza mengikut kereta.', // [NR] R1+ plan §4.2's caption
    },
  },

  why: {
    title: 'Kenapa beli BYKI OBD jika aplikasinya percuma?', // [NR]
    lead: 'Aplikasi ini percuma, dan tiada apa-apa di dalamnya yang dikunci kepada BYKI OBD. Kelebihan penyesuai ini:', // [NR] R1+ word cut
    connects: {
      title: 'Bersambung dalam aplikasi', // [NR]
      desc: 'Ia bersambung melalui Bluetooth LE dalam aplikasi, pada {fact:app.platforms}, tanpa PIN.', // [NR] R1+ word cut
    },
    warranty: { title: 'Waranti seumur hidup', desc: '[Terma waranti](/warranty)' }, // [NR] R1+: the promise is the title
    help: { title: 'Bantuan dalam bahasa anda', desc: 'Soalan anda dijawab oleh pasukan yang membangunkan aplikasi, dalam Bahasa Malaysia atau Bahasa Inggeris.' }, // [NR]
    certified: { title: 'Diperakui', desc: '{fact:adapter.certification}' }, // [NR]
  },

  spec: {
    title: 'Spesifikasi BYKI OBD', // [NR]
    rows: [
      { k: 'Penyambung', v: '{fact:adapter.connector}' }, // [NR]
      { k: 'Kereta', v: '{fact:adapter.cars}', note: '{fact:cars.hybrid}' }, // R1+ as the English
      { k: 'Voltan', v: '{fact:adapter.voltage}' },
      { k: 'Radio', v: '{fact:adapter.radio}' },
      // C37's requirement block as rows, labelled as on /compatibility: the iPhone row hides while app.ios is
      // empty (owner input 9).
      { k: 'Berfungsi dengan', v: '{fact:app.platforms}' }, // [NR] R1 wave 1
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Set arahan', v: '{fact:adapter.commandSet}' }, // [NR]
      { k: 'Protokol OBD2', v: '{fact:adapter.protocols}' }, // [NR]
      { k: 'Dimensi', v: '{fact:adapter.size}' }, // [NR]
      { k: 'Berat', v: '{fact:adapter.weight}' },
      { k: 'Suhu operasi', v: '{fact:adapter.temperature}' }, // [NR]
      { k: 'Kandungan kotak', v: '{fact:adapter.box}' }, // [NR]
      { k: 'Pensijilan', v: '{fact:adapter.certification}' }, // [NR]
    ],
  },

  warranty: {
    title: 'Waranti seumur hidup untuk BYKI OBD', // [NR]
    text: 'Halaman waranti menerangkan janji kami dan cara membuat tuntutan.', // [NR] request legal-002; R1+: the promise is the title
    terms: 'Terma waranti',
    claim: 'Buat tuntutan waranti', // [NR]
  },

  faq: {
    title: 'Soalan sebelum membeli', // [NR]
    car: {
      q: 'Adakah BYKI berfungsi dengan kereta saya?', // [NR]
      a: 'BYKI berfungsi dengan kereta petrol yang mempunyai port OBD2. Kereta diesel, hibrid plug-in dan kereta elektrik tidak disokong, dan kami belum menguji hibrid petrol.', // [NR]
    },
    phones: { q: 'Telefon manakah yang boleh menggunakan aplikasi BYKI?', a: 'Aplikasi BYKI boleh digunakan pada {fact:app.platforms}. Di Android, aplikasi ini memerlukan {fact:app.android}.' }, // [NR] [new] the answer: R1 wave 1 (C37); Malay editor, R1: as fitting.text
    // Answered from the facts (plan §4.2), as the English.
    iphone: {
      q: 'Adakah aplikasi untuk iPhone?', // [NR]
      a: '{fact:app.iphone}', // [NR] R1 wave 1: the fact's Malay
    },
    free: { q: 'Adakah aplikasi BYKI percuma?', a: 'Ya. {fact:app.open}' }, // [NR]
    // R1+: at most 6 questions, as the English (the warranty claim is #warranty's link).
    carWarranty: {
      q: 'Adakah BYKI menjejaskan waranti kereta saya?', // [NR]
      a: 'BYKI OBD dipasang pada port OBD2 standard, dan aplikasi hanya membaca data melainkan anda memilih untuk memadam kod kerosakan. Terma waranti kereta ditetapkan oleh pengeluar atau pengedar. Jika tidak pasti, tanya mereka dahulu.', // [NR] R1+: shorter, as the English
    },
    parked: {
      q: 'Bolehkah penyesuai dibiarkan terpasang?', // [NR]
      a: 'Port OBD2 mempunyai kuasa walaupun enjin dimatikan, jadi penyesuai menggunakan sedikit kuasa bateri semasa kereta diparkir. Jika kereta akan diparkir lebih daripada beberapa hari, cabut penyesuai.', // [NR]
    },
    install: 'Cara memasang BYKI OBD', // [NR]
  },
};
