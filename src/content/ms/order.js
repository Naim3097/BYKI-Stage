// Words for the order form at /ms/order (Malay). Owner: PAY (R3; the owner's items 5 and 7, 1 January 2027).
// Shape: 07 §6.2. Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// [NR] marks lines for the native reviewer (03b §8). Where the developer's Malay fits (origin/main 531d404,
// src/content/ms.js `checkout`) it is kept word for word and marked [NR] like the rest, since it has not been reviewed.
export default {
  meta: {
    title: 'Pesan BYKI OBD | BYKI', // [NR]
    description: 'Pesan adapter BYKI OBD dalam talian. Bayar melalui perbankan dalam talian (FPX) atau e-dompet. Penghantaran ke seluruh Malaysia.', // [NR] the developer's
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    updated: '2027-01-01',
  },
  title: 'Pesan BYKI OBD', // [NR] the developer's
  lead: 'Isi butiran penghantaran anda dan bayar dalam talian. Resit anda dihantar melalui e-mel.', // [NR] the developer's
  product: 'Adapter BYKI OBD', // [NR]
  qty: {
    label: 'Kuantiti', // [NR] the developer's
    fewer: 'Kurang', // [NR]
    more: 'Tambah', // [NR]
    max: 'Sehingga {max} unit setiap pesanan', // [NR]
  },
  details: {
    heading: 'Butiran anda', // [NR] the developer's
    name: 'Nama penuh', // [NR] the developer's
    nameHint: 'Seperti yang perlu tertera pada bungkusan', // [NR]
    email: 'E-mel', // [NR] the developer's
    emailHint: 'Resit anda dihantar ke alamat ini', // [NR] the developer's
    phone: 'Nombor telefon bimbit', // [NR]
    phoneHint: 'Untuk kurier, contohnya 012 345 6789', // [NR]
  },
  address: {
    heading: 'Alamat penghantaran', // [NR] the developer's
    address1: 'Alamat', // [NR] the developer's
    address2: 'Alamat, baris kedua', // [NR]
    postcode: 'Poskod', // [NR] the developer's
    city: 'Bandar atau pekan', // [NR] the developer's
    state: 'Negeri', // [NR] the developer's
    choose: 'Pilih negeri anda', // [NR]
  },
  payment: {
    heading: 'Pembayaran', // [NR] the developer's
    bank: 'Bayar dengan', // [NR] the developer's
    choose: 'Pilih bank atau e-dompet', // [NR] the developer's
    banks: 'Perbankan dalam talian (FPX)', // [NR] the developer's
    wallets: 'E-dompet', // [NR] the developer's
    loading: 'Memuatkan senarai bank', // [NR] the developer's
    failed: 'Senarai bank tidak dapat dimuatkan.', // [NR] the developer's
    retry: 'Cuba lagi', // [NR] the developer's
  },
  summary: {
    heading: 'Pesanan anda', // [NR] the developer's
    line: 'Adapter BYKI OBD × {qty}', // [NR] the developer's
    delivery: 'Penghantaran', // [NR] the developer's
    deliveryTo: {
      peninsular: 'Penghantaran di Semenanjung Malaysia', // [NR] the developer's
      east: 'Penghantaran ke Sabah, Sarawak dan Labuan', // [NR] the developer's
    },
    later: 'Pilih negeri anda', // [NR]
    total: 'Jumlah', // [NR] the developer's
  },
  submit: 'Bayar {total}', // [NR] the developer's
  submitPlain: 'Teruskan ke pembayaran', // [NR] the developer's
  sending: 'Membuka halaman pembayaran', // [NR] the developer's
  under: 'Anda meluluskan bayaran dengan bank atau e-dompet anda sendiri, di halaman selamat penyedia pembayaran kami. BYKI tidak pernah melihat kata laluan perbankan anda.', // [NR]
  agree: 'Dengan membayar, anda bersetuju dengan [Terma jualan](/terms). Kami menggunakan butiran anda untuk menerima bayaran dan menghantar pesanan anda: baca [Notis privasi](/privacy).', // [NR]
  errors: {
    heading: 'Semak butiran ini', // [NR]
    name: 'Masukkan nama penuh anda.', // [NR] the developer's
    email: 'Masukkan alamat e-mel yang sah.', // [NR] the developer's
    phone: 'Masukkan nombor telefon Malaysia, contohnya 012 345 6789.', // [NR] the developer's
    address1: 'Masukkan alamat penghantaran anda.', // [NR] the developer's
    address2: 'Baris kedua alamat terlalu panjang.', // [NR] the developer's
    postcode: 'Masukkan poskod 5 digit.', // [NR] the developer's
    city: 'Masukkan bandar atau pekan anda.', // [NR] the developer's
    state: 'Pilih negeri anda.', // [NR] the developer's
    qty: 'Pilih bilangan adapter yang hendak dipesan.', // [NR]
    bank: 'Pilih bank atau e-dompet untuk membayar.', // [NR] the developer's
  },
  server: {
    send: {
      heading: 'Halaman pembayaran tidak dibuka', // [NR]
      text: 'Anda tidak dicaj. Cuba lagi sebentar lagi.', // [NR]
    },
    busy: {
      heading: 'Terlalu banyak percubaan', // [NR] the developer's
      text: 'Tunggu beberapa minit, kemudian cuba lagi. Anda tidak dicaj.', // [NR]
    },
  },
  closed: {
    heading: 'Pesanan belum dibuka', // [NR]
    text: 'Anda tidak boleh memesan BYKI OBD di laman web ini buat masa ini. Anda tidak dicaj apa-apa.', // [NR]
    back: 'Lihat adapter', // [NR] the developer's
  },
  counter: {
    ordered: '{count} daripada {fact:launch.orders} sudah ditempah', // [NR] the order counter (Order page item 3)
    left: 'Tinggal {left} lagi', // [NR]
    full: 'Kesemua {fact:launch.orders} pesanan tawaran pelancaran sudah habis', // [NR]
  },
};
