// Words for the order's page at /ms/order/<order number> (Malay). Owner: PAY (R3; the owner's items 5 and 7).
// Shape: 07 §6.2. Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// [NR] marks lines for the native reviewer (03b §8); the developer's Malay (origin/main 531d404, src/content/ms.js
// `orderStatus`) is kept where it fits and marked [NR] like the rest.
export default {
  meta: {
    title: 'Pesanan anda | BYKI', // [NR] the developer's
    description: 'Status pesanan BYKI OBD anda: sama ada bayaran anda berjaya, dan apa yang perlu dibuat seterusnya jika ada yang tidak kena.', // [NR]
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    updated: '2027-01-01',
  },
  title: 'Pesanan anda', // [NR] the developer's
  checking: {
    heading: 'Menyemak bayaran anda', // [NR] the developer's
    text: 'Ini mengambil masa beberapa saat. Sila biarkan halaman ini terbuka.', // [NR] the developer's
  },
  paid: {
    heading: 'Bayaran diterima', // [NR] the developer's
    text: 'Terima kasih. Resit anda sedang dihantar ke e-mel anda, dan kami akan menghantar penyesuai anda ke alamat yang anda berikan.', // [NR]
  },
  pending: {
    heading: 'Bayaran belum disahkan', // [NR] the developer's
    text: 'Kami belum menerima pengesahan daripada bank anda. Jika anda sudah membayar, anda tidak perlu membayar lagi. Kami akan menghantar resit melalui e-mel apabila bayaran disahkan.', // [NR] the developer's
  },
  failed: {
    heading: 'Bayaran tidak selesai', // [NR] the developer's
    text: 'Bayaran dibatalkan atau tidak diluluskan, jadi pesanan anda tidak dibuat. Jika wang telah ditolak daripada akaun anda, hubungi kami dengan nombor pesanan anda.', // [NR] the developer's
  },
  expired: {
    heading: 'Pesanan ini telah tamat tempoh', // [NR]
    text: 'Bayaran tidak diselesaikan dalam masa tiga jam, jadi pesanan ini ditutup. Jika wang telah ditolak daripada akaun anda, hubungi kami dengan nombor pesanan anda.', // [NR]
  },
  missing: {
    heading: 'Pesanan tidak ditemui', // [NR] the developer's
    text: 'Nombor pesanan ini tiada dalam rekod kami. Semak pautan yang anda ikuti, atau hubungi kami dengan nombor pesanan anda.', // [NR]
  },
  offline: {
    heading: 'Pesanan anda tidak dapat disemak', // [NR]
    text: 'Semak sambungan internet anda, kemudian tekan Semak lagi.', // [NR]
  },
  ref: 'Nombor pesanan', // [NR] the developer's
  line: 'Penyesuai BYKI OBD × {qty}', // [NR] the developer's
  delivery: 'Penghantaran', // [NR] the developer's
  total: 'Jumlah', // [NR] the developer's
  actions: {
    resume: 'Teruskan ke pembayaran', // [NR] the developer's
    check: 'Semak lagi', // [NR] the developer's
    again: 'Pesan semula', // [NR] the developer's
    home: 'Kembali ke halaman utama', // [NR]
    support: 'Hubungi sokongan', // [NR] the developer's
  },
  whatsapp: 'Tanya tentang pesanan ini melalui WhatsApp', // [NR]
  whatsappText: 'Hai BYKI, saya ada soalan tentang pesanan {ref}.', // [NR]
};
