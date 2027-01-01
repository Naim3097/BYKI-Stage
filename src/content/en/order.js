// Words for the order form at /order (English). Owner: PAY (R3; the owner's items 5 and 7, 1 January 2027).
// Shape: 07 §6.2. Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// [new] marks a line no document gives word for word (ruling C21); in the Malay file [NR] marks lines for the native
// reviewer. Source: the developer's order form (origin/main 531d404, src/content/en.js `checkout`), whose fields, checks
// and answers the form follows (src/lib/order.js, server/src/app.js). The payment provider is not named on the page.
export default {
  meta: {
    title: 'Order BYKI OBD | BYKI',
    description: 'Order the BYKI OBD adapter online and pay by FPX online banking or e-wallet. Delivery across Malaysia, receipt by email.',
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    updated: '2027-01-01',
  },
  title: 'Order BYKI OBD',
  lead: 'Fill in your delivery details, then pay online. Your receipt is sent by email.',
  product: 'BYKI OBD adapter',
  qty: {
    label: 'Quantity',
    fewer: 'Fewer',
    more: 'More',
    max: 'Up to {max} per order',
  },
  details: {
    heading: 'Your details',
    name: 'Full name',
    nameHint: 'As it should appear on the parcel',
    email: 'Email',
    emailHint: 'Your receipt is sent here',
    phone: 'Mobile number',
    phoneHint: 'For the courier, for example 012 345 6789',
  },
  address: {
    heading: 'Delivery address',
    address1: 'Address',
    address2: 'Address, second line',
    postcode: 'Postcode',
    city: 'Town or city',
    state: 'State',
    choose: 'Choose your state',
  },
  payment: {
    heading: 'Payment',
    bank: 'Pay with',
    choose: 'Choose a bank or e-wallet',
    banks: 'Online banking (FPX)',
    wallets: 'E-wallets',
    loading: 'Loading the list of banks',
    failed: 'The list of banks could not be loaded.',
    retry: 'Try again',
  },
  summary: {
    heading: 'Your order',
    line: 'BYKI OBD adapter × {qty}',
    delivery: 'Delivery',
    deliveryTo: {
      peninsular: 'Delivery in Peninsular Malaysia',
      east: 'Delivery to Sabah, Sarawak and Labuan',
    },
    later: 'Choose your state',
    total: 'Total',
  },
  submit: 'Pay {total}',
  submitPlain: 'Continue to payment',
  sending: 'Opening the payment page',
  under: 'You approve the payment with your own bank or e-wallet, on our payment provider’s secure page. BYKI never sees your banking password.',
  agree: 'By paying, you agree to the [Terms of sale](/terms). We use your details to take payment and deliver your order: read the [Privacy notice](/privacy).',
  // The first field that is wrong, named as the developer's checks name it (src/lib/order.js parseOrder).
  errors: {
    heading: 'Check these details',
    name: 'Enter your full name.',
    email: 'Enter an email address like name@example.com.',
    phone: 'Enter a Malaysian phone number, for example 012 345 6789.',
    address1: 'Enter your delivery address.',
    address2: 'Make the second line of your address shorter.',
    postcode: 'Enter a 5-digit Malaysian postcode.',
    city: 'Enter your town or city.',
    state: 'Choose your state.',
    qty: 'Choose how many adapters to order.',
    bank: 'Choose a bank or e-wallet to pay with.',
  },
  // The payment service's answers (server/src/app.js). None of them has taken any money.
  server: {
    send: {
      heading: 'The payment page did not open',
      text: 'You have not been charged. Try again in a moment.',
    },
    busy: {
      heading: 'Too many attempts',
      text: 'Wait a few minutes, then try again. You have not been charged.',
    },
  },
  // Only while ordering is not open (no payment service or no price in src/site.config.js).
  closed: {
    heading: 'Ordering is not open',
    text: 'You cannot order BYKI OBD on this website right now. You have not been charged for anything.',
    back: 'See the adapter',
  },
  // The launch offer's order counter (the owner, 1 January 2027, Order page item 3), inside the offer panel
  // (src/commerce/OrderCounter.jsx). Shown only with a real count from the payment service. {count} and {left} are
  // whole numbers written as 1,000.
  counter: {
    ordered: '{count} of {fact:launch.orders} ordered',
    left: '{left} left',
    full: 'All {fact:launch.orders} launch offer orders are taken',
  },
};
