// Words for the checkout-status route (English), "The counter". Owner: the commerce UI builder; meta by the foundation.
// Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8); [new] marks a line no document gives word for word (ruling C21).
// Sources: 05 §4.3 (headings, texts and actions for every order state; ruling C11: 05's English wins over 03b for status),
// 03b §6.2 (the contact line on every state), ruling C11 (the states the key screen does not draw). Sentences that need an
// owner setting (dispatch days, the support email, the Play link) are left out until it is set (05 §4.3).
// Meta source: Title 03 §6.2; description new.
export default {
  meta: {
    title: 'Order status | BYKI',
    description: 'The status of a BYKI OBD order: whether the payment went through, what happens next and who to contact if something looks wrong.',
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    updated: '2026-12-29',
  },
  title: 'Order status',
  loading: 'Getting the latest status of your order.', // [new]
  // Only without JavaScript, under the line above (as the buy module's line, 03 §1.3).
  noscript: 'This page needs JavaScript to show your order. Turn it on in your browser, or [contact support](/support#contact) with your order number.', // [new]
  order: 'Order',
  // The product's name in this page's language, by the SKU the status answer gives, for an order placed in the other
  // language (request commerce-ui-005). Until the answer carries the SKU, the name stored with the order shows.
  products: {
    'byki-obd': 'BYKI OBD adapter',
  },
  created: {
    heading: 'Starting your payment',
    text: 'We are opening the payment page. If nothing happens, press Try again. You have not been charged.',
  },
  pending: {
    heading: 'Confirming your payment',
    text: 'We are checking with your bank. This usually takes less than a minute. Keep this page open.',
  },
  slow: {
    heading: 'Your bank has not confirmed yet',
    text: 'If money has left your account, do not pay again. We will email you at {email} as soon as your bank confirms. You can close this page.',
    resume: 'Return to the payment page',
  },
  transfer: {
    heading: 'Order placed. Transfer {total} to complete it',
    text: 'Transfer exactly {total} by {time}\u00A0MYT on {date}. Put {reference} in the payment reference so we can match it.',
    // 05 §4.3 without "within 1 working day": no message promises a time the owner has not set (09 F8.4).
    after: 'We email you once the money arrives and we have matched it. If it has not arrived by then, we close the order and you owe nothing.',
    test: 'This is a test order, so no bank account is shown. Do not send money.', // [new] 05 §8.2
    details: 'Transfer details', // [new]
    accountName: 'Account name',
    bank: 'Bank',
    accountNo: 'Account number',
    duitnow: 'DuitNow ID',
    reference: 'Reference',
    amount: 'Amount',
    copy: 'Copy',
    copyLabel: 'Copy the {what}', // [new] each Copy button's name
    copied: 'Copied',
    cancel: 'Cancel this order',
    ask: 'Cancel order {orderNo}? You have not paid, so nothing is charged.',
    yes: 'Yes, cancel the order', // [new]
    no: 'Keep the order', // [new]
    busy: 'Cancelling the order', // [new]
  },
  paid: {
    heading: 'Payment received',
    text: 'Thank you. Your order number is {orderNo}. A receipt is on its way to {email}.',
    next: 'What happens next',
    dispatch: 'We pack your order within {days} working days and email you the tracking number.',
    range: '{min} to {max}', // {days} above when the server gives [min, max] (F5); as checkout.js delivery.range
    change: 'Wrong address or phone, or want to cancel? Contact us before we dispatch: {fact:company.email}.',
    wait: 'While you wait',
    port: 'Find your car’s OBD2 port',
    app: 'Install the BYKI app',
    play: '{fact:app.play}',
    partial: 'We refunded {amount} of this order on {date}.',
  },
  shipped: {
    heading: 'On its way',
    text: 'Sent on {date} with {courier}. Tracking number: {tracking}.',
    arrive: 'When it arrives',
    arriveText: 'Plug the adapter into the OBD2 port, switch the ignition on, and choose {fact:adapter.bluetoothName} in the BYKI app.',
    track: 'Track your parcel',
  },
  failed: {
    heading: 'The payment did not go through',
    text: 'Your bank did not complete the payment, so you have not been charged for this order. You can try again with the same bank or another one. If your bank shows a deduction, contact us with order number {orderNo}.',
  },
  expired: {
    heading: 'This order has expired',
    online: 'The payment was not completed in time, so we closed the order and returned the adapter to stock. If you did pay, you do not need to do anything: we will match your payment and contact you. Start a new order to see today’s price.',
    transfer: 'We did not receive a transfer by {time}\u00A0MYT on {date}, so we closed the order. If you did transfer, reply to our email or contact us with {orderNo}, and we will match it.',
  },
  cancelled: {
    heading: 'This order is cancelled',
    text: 'Order {orderNo} was cancelled on {date}. You were not charged.',
  },
  refunded: {
    heading: 'Refunded',
    text: 'We refunded {amount} on {date} to the account you paid from. Your bank may take a few working days to show it.',
  },
  review: {
    heading: 'We are checking your payment',
    text: 'We received a payment for {orderNo} that needs a check by our team, for example because it arrived after the order closed. You do not need to do anything.',
  },
  bad: {
    heading: 'We cannot find this order',
    text: 'Open the full link from your email. If you still cannot see your order, contact us with your order number.',
    support: 'Contact support',
  },
  // A status this page does not know yet (a newer server): the order's details stay, with the way to ask about it.
  unknown: 'We cannot show the status of this order here. Contact us with order number {orderNo} and we will check it.', // [new]
  offline: {
    heading: 'We could not reach BYKI', // [new]
    text: 'Check your connection, then press Check again.', // [new]
  },
  actions: {
    retry: 'Try again',
    retryBusy: 'Opening the payment page', // [new]
    again: 'Start a new order',
    check: 'Check again',
  },
  stopped: 'This page has stopped checking by itself. Press Check again for the latest status.', // [new]
  actionFailed: 'That did not work. Try again in a minute.', // [new]
  tooMany: 'Too many attempts. Wait a few minutes and try again.', // [new]
  rows: {
    line: '{name} × {qty}',
    delivery: 'Delivery to {zone}',
    deliveryPlain: 'Delivery',
    total: 'Total',
  },
  // The delivery zone's name in the summary rows (as checkout.js delivery.zones).
  zones: {
    west: 'Peninsular Malaysia',
    east: 'Sabah, Sarawak and Labuan',
  },
  questions: 'Questions about this order? Email {fact:company.email} with your order number.',
  whatsapp: 'Message us on WhatsApp',
  whatsappText: 'Hi BYKI, a question about order {orderNo}.',
};
