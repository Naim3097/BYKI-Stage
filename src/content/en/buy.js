// The purchase section's words while ordering is open (English): Home #get, /adapter#order, /community#order, the
// next-action bar on /adapter, and the order pages. Owner: PAY (R3; the owner's items 5 and 7). Shared words: no meta.
// Plain data only. {name} is filled at run time: {price} and {fee} are amounts such as RM89 and RM7.30, worked out from
// src/site.config.js (adapter.price, adapter.delivery) by the developer's src/lib/order.js. No amount is written here.
export default {
  label: 'BYKI OBD',
  primary: 'Buy BYKI OBD',
  included: 'See what is included',
  bar: 'Buy · {price}',
  demo: 'Try the demo', // the bar's second pill, only while the owner's Demo switch is on (src/lib/demo.js)
  delivery: {
    peninsular: 'Delivery in Peninsular Malaysia: {fee}.',
    east: 'Delivery to Sabah, Sarawak and Labuan: {fee}.',
  },
  total: 'You see the total, with delivery, before you pay.',
  pay: 'Pay online by FPX online banking or e-wallet. Your receipt is sent by email.',
};
