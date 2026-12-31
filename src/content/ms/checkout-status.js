// Words for the checkout-status route (Bahasa Malaysia), "The counter". Owner: the commerce UI builder; meta by the
// foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8); [new] marks a line no document gives word for word (ruling C21).
// Sources: 05 §4.3, 03b §6.2 (09 §8.4's Malay), the key screen direction/final/status.html (its data-ms lines), ruling C11.
// Meta source: Title 03 §6.2; description new.
export default {
  meta: {
    title: 'Status pesanan | BYKI',
    description: 'Status pesanan BYKI OBD: sama ada bayaran berjaya, apa yang berlaku seterusnya dan siapa yang perlu dihubungi jika ada yang tidak kena.', // [NR]
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    updated: '2026-12-29',
  },
  title: 'Status pesanan',
  loading: 'Mendapatkan status terkini pesanan anda.', // [NR] [new]
  noscript: 'Halaman ini memerlukan JavaScript untuk memaparkan pesanan anda. Hidupkan JavaScript dalam pelayar anda, atau [hubungi sokongan](/support#contact) dengan nombor pesanan anda.', // [NR] [new]
  order: 'Pesanan',
  products: {
    'byki-obd': 'Penyesuai BYKI OBD', // as server/config/commerce.js and media.js
  },
  created: {
    heading: 'Memulakan pembayaran anda', // [NR]
    text: 'Kami sedang membuka halaman pembayaran. Jika tiada apa-apa berlaku, tekan Cuba lagi. Anda tidak dikenakan bayaran.', // [NR]
  },
  pending: {
    heading: 'Mengesahkan pembayaran anda', // [NR]
    text: 'Kami sedang mengesahkan pembayaran anda dengan bank. Biasanya kurang daripada seminit. Biarkan halaman ini terbuka.',
  },
  slow: {
    heading: 'Bank anda belum mengesahkan pembayaran', // [NR]
    text: 'Jika wang telah ditolak daripada akaun anda, jangan bayar sekali lagi. Kami akan menghantar e-mel ke {email} sebaik sahaja bank anda mengesahkannya. Anda boleh menutup halaman ini.', // [NR]
    resume: 'Kembali ke halaman pembayaran', // [NR]
  },
  transfer: {
    heading: 'Pesanan dibuat. Pindahkan {total} untuk melengkapkannya', // [NR]
    text: 'Pindahkan tepat {total} sebelum {date}, pukul {time}\u00A0MYT. Masukkan {reference} sebagai rujukan pembayaran supaya kami dapat memadankannya.', // [NR]
    after: 'Kami akan menghantar e-mel sebaik sahaja wang diterima dan dipadankan. Jika wang belum diterima pada masa itu, kami menutup pesanan dan anda tidak berhutang apa-apa.', // [NR]
    test: 'Ini pesanan ujian, jadi tiada akaun bank dipaparkan. Jangan hantar wang.', // [NR] [new]
    details: 'Butiran pindahan', // [NR] [new]
    accountName: 'Nama akaun', // [NR]
    bank: 'Bank',
    accountNo: 'Nombor akaun', // [NR]
    duitnow: 'ID DuitNow', // [NR]
    reference: 'Rujukan', // [NR]
    amount: 'Amaun', // [NR]
    copy: 'Salin', // [NR]
    copyLabel: 'Salin {what}', // [NR] [new]
    copied: 'Disalin', // [NR]
    cancel: 'Batalkan pesanan ini', // [NR]
    ask: 'Batalkan pesanan {orderNo}? Anda belum membayar, jadi tiada bayaran dikenakan.', // [NR]
    yes: 'Ya, batalkan pesanan', // [NR] [new]
    no: 'Kekalkan pesanan', // [NR] [new]
    busy: 'Membatalkan pesanan', // [NR] [new]
  },
  paid: {
    heading: 'Bayaran diterima',
    text: 'Terima kasih. Nombor pesanan anda ialah {orderNo}. Resit sedang dihantar ke {email}.',
    next: 'Apa yang berlaku seterusnya',
    dispatch: 'Kami membungkus pesanan anda dalam masa {days} hari bekerja dan menghantar nombor penjejakan melalui e-mel.',
    range: '{min} hingga {max}', // {days} above when the server gives [min, max] (F5); as checkout.js delivery.range
    change: 'Alamat atau nombor telefon salah, atau mahu membatalkan? Hubungi kami sebelum kami menghantar keluar: {fact:company.email}.',
    wait: 'Sementara menunggu',
    port: 'Cari port OBD2 kereta anda',
    app: 'Pasang aplikasi BYKI',
    play: '{fact:app.play}',
    partial: 'Kami telah membayar balik {amount} daripada pesanan ini pada {date}.', // [NR]
  },
  shipped: {
    heading: 'Dalam perjalanan', // [NR]
    text: 'Dihantar pada {date} melalui {courier}. Nombor penjejakan: {tracking}.', // [NR]
    arrive: 'Apabila ia tiba', // [NR]
    arriveText: 'Pasang penyesuai pada port OBD2, hidupkan suis pencucuh, dan pilih {fact:adapter.bluetoothName} dalam aplikasi BYKI.', // [NR] as in the shipping email
    track: 'Jejak bungkusan anda', // [NR]
  },
  failed: {
    heading: 'Pembayaran tidak berjaya',
    text: 'Bank anda tidak melengkapkan pembayaran, jadi anda tidak dikenakan bayaran untuk pesanan ini. Anda boleh cuba lagi dengan bank yang sama atau bank lain. Jika bank anda menunjukkan potongan, hubungi kami dengan nombor pesanan {orderNo}.',
  },
  expired: {
    heading: 'Pesanan ini telah tamat tempoh',
    online: 'Pembayaran tidak selesai dalam masa yang ditetapkan, jadi kami menutup pesanan dan memulangkan penyesuai ke stok. Jika anda telah membayar, anda tidak perlu berbuat apa-apa: kami akan memadankan pembayaran anda dan menghubungi anda. Mulakan pesanan baharu untuk melihat harga hari ini.',
    transfer: 'Kami tidak menerima pindahan sebelum {date}, pukul {time}\u00A0MYT, jadi kami menutup pesanan. Jika anda telah membuat pindahan, balas e-mel kami atau hubungi kami dengan {orderNo}, dan kami akan memadankannya.', // [NR]
  },
  cancelled: {
    heading: 'Pesanan ini dibatalkan', // [NR]
    text: 'Pesanan {orderNo} dibatalkan pada {date}. Anda tidak dikenakan bayaran.', // [NR]
  },
  refunded: {
    heading: 'Dibayar balik', // [NR]
    text: 'Kami telah membayar balik {amount} pada {date} ke akaun yang anda gunakan untuk membayar. Bank anda mungkin mengambil masa beberapa hari bekerja untuk memaparkannya.', // [NR]
  },
  review: {
    heading: 'Kami sedang menyemak pembayaran anda',
    text: 'Kami menerima pembayaran untuk {orderNo} yang perlu disemak oleh pasukan kami, contohnya kerana ia tiba selepas pesanan ditutup. Anda tidak perlu berbuat apa-apa.',
  },
  bad: {
    heading: 'Kami tidak menemui pesanan ini', // [NR]
    text: 'Buka pautan penuh daripada e-mel anda. Jika anda masih tidak dapat melihat pesanan anda, hubungi kami dengan nombor pesanan anda.', // [NR]
    support: 'Hubungi sokongan', // [NR]
  },
  unknown: 'Kami tidak dapat memaparkan status pesanan ini di sini. Hubungi kami dengan nombor pesanan {orderNo} dan kami akan menyemaknya.', // [NR] [new]
  offline: {
    heading: 'Kami tidak dapat menghubungi BYKI', // [NR] [new]
    text: 'Semak sambungan anda, kemudian tekan Semak semula.', // [NR] [new]
  },
  actions: {
    retry: 'Cuba lagi',
    retryBusy: 'Membuka halaman pembayaran', // [NR] [new]
    again: 'Mulakan pesanan baharu',
    check: 'Semak semula', // [NR]
  },
  stopped: 'Halaman ini sudah berhenti menyemak dengan sendirinya. Tekan Semak semula untuk status terkini.', // [NR] [new]
  actionFailed: 'Tindakan itu tidak berjaya. Cuba lagi sebentar lagi.', // [NR] [new]
  tooMany: 'Terlalu banyak cubaan. Tunggu beberapa minit dan cuba lagi.', // [NR] [new]
  rows: {
    line: '{name} × {qty}',
    delivery: 'Penghantaran ke {zone}', // [NR]
    deliveryPlain: 'Penghantaran',
    total: 'Jumlah',
  },
  zones: {
    west: 'Semenanjung Malaysia',
    east: 'Sabah, Sarawak dan Labuan',
  },
  questions: 'Soalan tentang pesanan ini? E-mel {fact:company.email} dengan nombor pesanan anda.', // [NR]
  whatsapp: 'Hantar mesej kepada kami di WhatsApp', // [NR]
  whatsappText: 'Hai BYKI, saya ada soalan tentang pesanan {orderNo}.', // [NR]
};
