// /ms/iphone: BYKI untuk iPhone, program penguji (the owner, 1 January 2027, item 11). As the English file, in the
// site's Malay voice (slightly casual, premium, not baku; app and adapter stay English; one "anda" per sentence).
export default {
  meta: {
    title: 'BYKI untuk iPhone: sertai program penguji | BYKI', // [NR]
    description: 'App BYKI untuk iPhone hampir siap untuk App Store. Sertai program penguji untuk mencubanya lebih awal dan bantu kami menjadikannya lebih baik.', // [NR]
    ogAlt: 'BYKI. App BYKI percuma untuk kereta anda. Bykie, maskot BYKI, disinari cahaya hijau.', // [NR] the App page's card
    updated: '2027-01-01',
  },

  head: {
    title: 'BYKI untuk iPhone hampir tiba', // [NR]
    lead: 'Kami sedang memberi sentuhan akhir pada app BYKI untuk iPhone sebelum ia masuk ke App Store. Sertai penguji kami untuk mencubanya lebih awal dan bantu kami menjadikannya lebih baik.', // [NR]
  },

  form: {
    title: 'Sertai program penguji', // [NR]
    name: 'Nama penuh', // [NR] as the order form
    email: 'Alamat e-mel', // [NR]
    emailHint: 'Jemputan penguji anda dihantar ke sini', // [NR]
    phone: 'Nombor telefon', // [NR]
    phoneHint: 'Contohnya 012 345 6789', // [NR]
    submit: 'Sertai sebagai penguji', // [NR]
    sending: 'Menghantar…', // [NR]
    note: 'Kami guna maklumat ini untuk program penguji sahaja: untuk menghantar jemputan dan kemas kini tentang app iPhone kepada anda. Lihat [dasar privasi](/privacy) kami.', // [NR]
    noscript: 'Borang ini perlukan JavaScript. Hidupkannya dalam pelayar untuk menyertai.', // [NR]
  },

  errors: {
    heading: 'Semak maklumat ini', // [NR]
    name: 'Masukkan nama penuh anda.', // [NR] as the order form
    email: 'Masukkan alamat e-mel seperti nama@contoh.com.', // [NR]
    phone: 'Masukkan nombor telefon Malaysia, contohnya 012 345 6789.', // [NR] as the order form
    send: {
      heading: 'Maklumat anda tidak disimpan', // [NR]
      text: 'Maaf, ada masalah. Sila cuba lagi sebentar nanti.', // [NR]
    },
    help: 'Masih tidak berjaya?', // [NR]
    whatsapp: 'Mesej kami di WhatsApp', // [NR]
    whatsappText: 'Hai BYKI, saya ingin menyertai program penguji iPhone.', // [NR]
  },

  done: {
    added: {
      title: 'Anda sudah tersenarai', // [NR]
      text: 'Terima kasih, {name}. Kami akan e-mel jemputan penguji anda ke {email} sebaik sahaja ia sedia.', // [NR]
    },
    duplicate: {
      title: 'Anda memang sudah tersenarai', // [NR]
      text: 'Maklumat anda sudah ada dengan kami, jadi tiada apa lagi yang perlu dibuat. Kami akan e-mel jemputan penguji anda sebaik sahaja ia sedia.', // [NR]
    },
  },

  next: {
    title: 'Apa seterusnya', // [NR]
    steps: [
      { title: 'Kami e-mel jemputan anda', text: 'Bila jemputan sedia, kami hantar ke alamat e-mel yang anda berikan.' }, // [NR]
      { title: 'Anda cuba app iPhone', text: 'Guna app BYKI di iPhone anda sebelum ia masuk ke App Store.' }, // [NR]
      { title: 'Anda kongsi pendapat', text: 'Maklum balas anda membantu kami memantapkan app ini untuk semua.' }, // [NR]
    ],
  },

  android: {
    title: 'Guna telefon Android?', // [NR]
    text: 'Tidak perlu mendaftar: app BYKI boleh digunakan pada {fact:app.platforms}. [Lihat cara mendapatkannya](/app).', // [NR]
  },
};
