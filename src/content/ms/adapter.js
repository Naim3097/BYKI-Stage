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
    // short: the phone header's name for a chapter whose label is too long for it (product.html).
    chapters: [
      { id: 'overview', label: 'Ringkasan' }, // [NR]
      { id: 'order', label: 'Beli' },
      { id: 'box', label: 'Apa yang anda dapat', short: 'Termasuk' }, // [NR]
      { id: 'reads', label: 'Apa yang dibaca', short: 'Bacaan' }, // [NR]
      { id: 'fitting', label: 'Keserasian' },
      { id: 'specifications', label: 'Spesifikasi' },
      { id: 'warranty', label: 'Waranti' },
      { id: 'questions', label: 'Soalan' },
    ],
  },

  hero: {
    title: '{fact:adapter.name}: {fact:adapter.type}',
    lead: 'BYKI OBD dipasang pada port OBD2 di bawah papan pemuka kereta petrol dan menyambungkan kereta itu ke aplikasi BYKI dalam telefon anda melalui Bluetooth. Ia mendapat kuasa daripada kereta.', // [NR] R1 wave 1 (C37): only "Android" goes, as in the English
    req: '{fact:adapter.cars}\u00A0· Boleh digunakan pada {fact:app.platforms}\u00A0· {fact:app.languages}', // [NR] R1 wave 1, as on Home
  },

  box: {
    title: 'BYKI OBD dan aplikasi BYKI percuma', // [NR]
    rows: [
      { title: 'Dalam kotak', desc: '{fact:adapter.box}' }, // [NR]
      { title: 'BYKI OBD', desc: 'Penyesuai OBD2 Bluetooth untuk kereta petrol. {fact:adapter.power}' }, // [NR]
      { title: 'Aplikasi BYKI', desc: '{fact:app.price}' },
      { title: 'Waranti', desc: '{fact:adapter.warranty}. [Baca terma waranti](/warranty).' }, // [NR]
      { title: 'Bahasa', desc: '{fact:app.languages}, dalam aplikasi dan di laman web ini.' }, // [NR]
    ],
  },

  reads: {
    title: 'Apa yang dibaca oleh BYKI dan apa yang tidak', // [NR]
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

  fitting: {
    title: 'Adakah BYKI OBD berfungsi dengan kereta saya?', // [NR]
    text: 'BYKI berfungsi dengan kereta petrol yang mempunyai port OBD2. Kereta diesel, hibrid plug-in dan kereta elektrik tidak disokong, dan kami belum menguji hibrid petrol. Aplikasi BYKI boleh digunakan pada {fact:app.platforms}. Di Android, aplikasi ini memerlukan {fact:app.android}.', // [NR] the last two sentences: R1 wave 1 (C37), as on Home; Malay editor, R1: "On Android, it needs", as the English
    port: 'Port OBD2 terletak di bawah papan pemuka, di sebelah pemandu. BYKI OBD hanya muat satu arah dan mendapat kuasa daripada kereta.', // [NR]
    portLink: 'Cara mencari port OBD2', // [NR]
    // The A4 picture (06 §3.3; generated/manifest.md §1). The caption is [new] (rulings C21 and C22).
    figure: {
      alt: 'BYKI OBD dipasang pada port OBD2 di bawah papan pemuka, di sebelah pemandu', // [NR]
      caption: 'Ilustrasi: dipasang pada kedudukan biasa. Kedudukan port berbeza-beza mengikut kereta.', // [NR] [new]
    },
  },

  why: {
    title: 'Kenapa beli BYKI OBD jika aplikasinya percuma?', // [NR]
    lead: 'Aplikasi BYKI percuma untuk semua, dan tiada apa-apa di dalamnya yang dikunci kepada BYKI OBD. Ini sebabnya kami juga menjual penyesuai:', // [NR]
    connects: {
      title: 'Bersambung dalam aplikasi', // [NR]
      desc: 'BYKI OBD bersambung melalui Bluetooth LE, iaitu cara aplikasi BYKI bersambung pada {fact:app.platforms}. Anda menyambung dalam aplikasi, tanpa PIN.', // [NR] R1 wave 1 (C37); Malay editor, R1: "iaitu" joins the two clauses
    },
    warranty: { title: 'Waranti seumur hidup', desc: 'BYKI OBD disertakan waranti seumur hidup. [Terma waranti](/warranty)' }, // [NR] [new]
    help: { title: 'Bantuan dalam bahasa anda', desc: 'Soalan anda dijawab oleh pasukan yang membangunkan aplikasi, dalam Bahasa Malaysia atau Bahasa Inggeris.' }, // [NR]
    certified: { title: 'Diperakui', desc: '{fact:adapter.certification}' }, // [NR]
  },

  spec: {
    title: 'Spesifikasi BYKI OBD', // [NR]
    lead: 'Data yang boleh dibaca oleh BYKI melalui penyesuai bergantung pada apa yang dilaporkan oleh kereta anda.', // [NR]
    rows: [
      { k: 'Penyambung', v: '{fact:adapter.connector}' }, // [NR]
      { k: 'Kuasa', v: '{fact:adapter.power}' },
      { k: 'Kereta', v: '{fact:adapter.cars}', note: '{fact:cars.no} {fact:cars.hybrid}' },
      { k: 'Voltan', v: '{fact:adapter.voltage}' },
      { k: 'Radio', v: '{fact:adapter.radio}', note: 'Aplikasi BYKI bersambung melalui Bluetooth LE.' }, // [NR]
      { k: 'Dalam aplikasi', v: '{fact:adapter.appName}', note: '{fact:adapter.pin}.' }, // [NR]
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
      { k: 'Waranti', v: '{fact:adapter.warranty}', note: '[Baca terma waranti](/warranty)' }, // [NR]
    ],
  },

  warranty: {
    title: 'Waranti seumur hidup untuk BYKI OBD', // [NR]
    text: 'BYKI OBD disertakan waranti seumur hidup. Halaman waranti menerangkan janji kami dan cara membuat tuntutan.', // [NR] request legal-002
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
    warranty: {
      q: 'Bagaimanakah cara membuat tuntutan waranti?', // [NR] request legal-002
      a: 'BYKI OBD disertakan waranti seumur hidup. [Halaman waranti](/warranty) menerangkan janji kami dan cara membuat tuntutan.', // [NR] request legal-002
    },
    carWarranty: {
      q: 'Adakah BYKI menjejaskan waranti kereta saya?', // [NR]
      a: 'BYKI OBD dipasang pada port OBD2 standard, dan aplikasi BYKI hanya membaca data melainkan anda memilih untuk memadam kod kerosakan. Terma waranti kereta anda ditetapkan oleh pengeluar atau pengedar kereta, jadi jika anda tidak pasti, tanya mereka sebelum menggunakan mana-mana penyesuai OBD2.', // [NR]
    },
    parked: {
      q: 'Bolehkah penyesuai dibiarkan terpasang?', // [NR]
      a: 'Port OBD2 mempunyai kuasa walaupun enjin dimatikan, jadi penyesuai menggunakan sedikit kuasa bateri semasa kereta diparkir. Jika kereta akan diparkir lebih daripada beberapa hari, cabut penyesuai.', // [NR]
    },
    install: 'Cara memasang BYKI OBD', // [NR]
  },
};
