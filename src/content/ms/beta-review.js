// Words for /ms/beta-review (Bahasa Malaysia), the beta tester review. Owner: R3 REVIEWS (owner item 8, 1 January
// 2027). Shape: 07 §6.2 and docs/revamp/build/contracts.md. Rendered by src/pages/BetaReview.jsx.
// Source: the back-end developer's page (origin/main d6fdd95, src/content/ms.js `review`), word for word, with the
// same changes as the English file (stars as {n}; "(pilihan)" from site.chrome.optional; no eyebrow; meta lengthened).
// Plain data only. {n} is filled at run time. Lines marked [NR] need a native Malay speaker (03b §8): only the
// new lines are marked, because his Malay is kept as he wrote it.
export default {
  meta: {
    title: 'Ulasan penguji beta | BYKI',
    description: 'Beritahu kami dengan jujur bagaimana BYKI berfungsi untuk anda, yang baik dan yang tidak. Halaman ini untuk penguji beta BYKI yang dijemput.', // [NR] [new] his first sentence, lengthened
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR] the home card, as on the other pages
    updated: '2027-01-01',
  },

  head: {
    h: 'Ulasan jujur anda',
    lead: 'Terima kasih kerana menguji BYKI di web dan aplikasi. Beritahu kami pendapat jujur anda, yang baik dan yang tidak. Ia mengambil masa kira-kira 2 minit.',
  },

  form: {
    rating: 'Penilaian keseluruhan',
    stars: '{n} daripada 5 bintang',
    platforms: 'Yang mana anda guna? Pilih semua yang berkenaan.',
    platform: { web: 'Web', android: 'Aplikasi Android', iphone: 'Aplikasi iPhone' },
    car: 'Kereta anda',
    carHint: 'Jenama, model dan tahun, contohnya Perodua Myvi 2019',
    liked: 'Apa yang berfungsi dengan baik?',
    improve: 'Apa yang tidak berfungsi atau mengelirukan?',
    name: 'Nama anda',
    media: 'Gambar atau video',
    mediaHint: 'Untuk dikongsi bersama ulasan anda di Threads: sehingga 20 fail, video sehingga 5 minit. Fail kekal di telefon anda.',
    mediaAdd: 'Tambah gambar atau video',
    mediaRemove: 'Buang',
    consent: 'BYKI boleh memetik ulasan saya secara terbuka, contohnya di laman web atau media sosial.',
    submit: 'Hantar ulasan',
    sending: 'Menghantar…',
    noscript: 'Menghantar ulasan memerlukan JavaScript. Hidupkannya dalam pelayar anda, kemudian buka semula pautan jemputan anda.', // [NR] [new]
  },

  errors: {
    rating: 'Pilih penilaian bintang.',
    platforms: 'Pilih sekurang-kurangnya satu: web, Android atau iPhone.',
    car: 'Nama kereta terlalu panjang.',
    liked: 'Jawapan itu terlalu panjang.',
    improve: 'Jawapan itu terlalu panjang.',
    name: 'Nama terlalu panjang.',
    text: 'Tulis jawapan untuk sekurang-kurangnya satu soalan.',
    code: 'Pautan jemputan ini tidak sah. Sila guna pautan yang kami hantar kepada anda.',
    send: 'Ulasan tidak dapat dihantar. Sila cuba lagi sebentar lagi.',
    media: {
      tooMany: 'Threads membenarkan sehingga 20 gambar atau video dalam satu post.',
      tooLong: 'Video melebihi 5 minit tidak boleh disiarkan di Threads.',
      wrongType: 'Hanya gambar dan video boleh dilampirkan.',
    },
  },

  noCode: {
    h: 'Pautan jemputan diperlukan',
    text: 'Halaman ini hanya untuk penguji beta BYKI. Sila buka pautan penuh yang kami hantar kepada anda.',
  },

  done: {
    h: 'Terima kasih, ulasan diterima',
    lead: 'Mahu kongsi di Threads? Ini kata-kata anda sendiri. Anda boleh ubah teks ini sebelum berkongsi.',
    field: 'Teks untuk Threads',
    tooLong: 'Terlalu panjang untuk satu post Threads.',
    share: 'Kongsi ke Threads',
    copy: 'Salin teks',
    copied: 'Disalin',
    hint: 'Threads akan terbuka dengan teks ini. Tekan Post di sana untuk menyiarkannya.',
    hintMedia: 'Menu kongsi telefon anda akan terbuka: pilih Threads. Jika teks tiada di sana, tampalkannya: ia sudah disalin.',
    noFiles: 'Pelayar ini tidak boleh menghantar gambar atau video ke Threads. Buka halaman ini di telefon anda, atau lampirkan sendiri di Threads.',
  },

  share: {
    heading: 'Ulasan saya untuk BYKI, pengimbas kereta OBD2:',
    improve: 'Boleh diperbaiki:',
  },
};
