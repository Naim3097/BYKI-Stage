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
  // The launch offer (the owner, 1 January 2027, Order page items 1 and 4), in the same words wherever someone is
  // about to buy: the Order page and the purchase sections (src/commerce/LaunchOffer.jsx). The title carries
  // {fact:launch.orders}, so an empty fact hides the block. The perks are the owner's three, in his order.
  offer: {
    title: 'Launch offer for the first {fact:launch.orders} orders',
    perks: ['Lifetime warranty', '1-to-1 replacement', 'A refund if BYKI is not compatible with your car'],
    terms: '[Warranty terms](/warranty)',
    row: 'Launch offer: lifetime warranty',
    included: 'Included',
  },
};
