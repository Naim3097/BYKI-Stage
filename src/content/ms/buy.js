// The purchase section's words while ordering is open (Malay): Home #get, /adapter#order, /community#order, the
// next-action bar on /adapter, and the order pages. Owner: PAY (R3; the owner's items 5 and 7). Shared words: no meta.
// Plain data only. {name} is filled at run time: {price} and {fee} are amounts such as RM89 and RM7.30.
// [NR] marks lines for the native reviewer (03b §8).
export default {
  label: 'BYKI OBD',
  primary: 'Beli BYKI OBD', // [NR] as commerce.js buy.locked.label
  included: 'Lihat kandungan kotak', // [NR]
  bar: 'Beli · {price}', // [NR]
  demo: 'Cuba demo', // as checkout.js stateActions.secondary; only while the owner's Demo switch is on
  delivery: {
    peninsular: 'Penghantaran di Semenanjung Malaysia: {fee}.', // [NR]
    east: 'Penghantaran ke Sabah, Sarawak dan Labuan: {fee}.', // [NR]
  },
  total: 'Anda melihat jumlah, termasuk penghantaran, sebelum membayar.', // [NR]
  pay: 'Bayar dalam talian melalui perbankan dalam talian FPX atau e-dompet. Resit anda dihantar melalui e-mel.', // [NR]
  offer: {
    title: 'Tawaran pelancaran untuk {fact:launch.orders} pesanan pertama', // [NR] the launch offer (Order page items 1 and 4)
    perks: ['Waranti seumur hidup', 'Tukar ganti 1 untuk 1', 'Bayaran balik jika BYKI tidak serasi dengan kereta anda'], // [NR]
    terms: '[Terma waranti](/warranty)', // [NR] as adapter.js
    row: 'Tawaran pelancaran: waranti seumur hidup', // [NR]
    included: 'Termasuk', // [NR]
  },
};
