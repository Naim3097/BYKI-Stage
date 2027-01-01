// Words for the order's page at /order/<order number> (English). Owner: PAY (R3; the owner's items 5 and 7).
// Shape: 07 §6.2. Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// One block for every answer the payment service gives (server/src/orders.js status(), server/src/app.js): pending
// (with the payment page again), paid, failed, expired, no such order, and no answer at all. A paid amount that is not
// the order's total ('review') is shown to the buyer as pending, by the service itself. Source: the developer's
// order page (origin/main 531d404, src/content/en.js `orderStatus`), in our words.
export default {
  meta: {
    title: 'Your order | BYKI',
    description: 'The status of your BYKI OBD order: whether your payment went through, and what to do next if something looks wrong.',
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    updated: '2027-01-01',
  },
  title: 'Your order',
  checking: {
    heading: 'Checking your payment',
    text: 'This takes a few seconds. Keep this page open.',
  },
  paid: {
    heading: 'Payment received',
    text: 'Thank you. Your receipt is on its way to your email, and we will send your adapter to the address you gave.',
  },
  pending: {
    heading: 'Payment not confirmed yet',
    text: 'We have not received confirmation from your bank. If you have paid, you do not need to pay again. We will email your receipt when the payment is confirmed.',
  },
  failed: {
    heading: 'Payment not completed',
    text: 'The payment was cancelled or was not approved, so your order was not placed. If money has left your account, contact us with your order number.',
  },
  expired: {
    heading: 'This order has expired',
    text: 'The payment was not completed within three hours, so this order was closed. If money has left your account, contact us with your order number.',
  },
  missing: {
    heading: 'Order not found',
    text: 'This order number is not in our records. Check the link you followed, or contact us with your order number.',
  },
  offline: {
    heading: 'We could not check your order',
    text: 'Check your internet connection, then press Check again.',
  },
  ref: 'Order number',
  line: 'BYKI OBD adapter × {qty}',
  delivery: 'Delivery',
  total: 'Total',
  actions: {
    resume: 'Continue to payment',
    check: 'Check again',
    again: 'Order again',
    home: 'Back to the home page',
    support: 'Contact support',
  },
  whatsapp: 'Ask about this order on WhatsApp',
  whatsappText: 'Hi BYKI, a question about order {ref}.',
};
