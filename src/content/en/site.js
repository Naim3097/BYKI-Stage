// Words on every page: header, menu, footer, bars, shared actions (English). Owner: the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Source: 03b §6.0 and 03 §2 (navigation labels). Labels per route id are pages.<id>.
export default {
  pages: {
    home: 'Home',
    'how-it-works': 'How it works',
    demo: 'Demo',
    app: 'App',
    iphone: 'BYKI for iPhone', // the owner, 1 January 2027, item 11: the tester programme (/iphone); the footer link and the breadcrumb
    adapter: 'Adapter',
    compatibility: 'Compatibility',
    guide: 'Guide',
    obd2: 'OBD2',
    support: 'Support',
    about: 'About',
    community: 'BYKI Community', // ruling C29, word for word: the footer link and the breadcrumb
    privacy: 'Privacy',
    warranty: 'Warranty',
    accessibility: 'Accessibility',
    terms: 'Terms of sale',
    shipping: 'Shipping and delivery',
    returns: 'Returns and refunds',
    promotions: 'Promotion terms',
    checkout: 'Checkout',
    'checkout-status': 'Order status',
    partner: 'Partner workshop',
    lost: 'Page not found',
  },
  chrome: {
    skip: 'Skip to content',
    home: 'BYKI home',
    nav: 'Main',
    menu: 'Menu',
    close: 'Close',
    sheet: 'Menu',
    onThisPage: 'On this page',
    languages: 'Language',
    // [new] (ruling C21; request design-system-000): read by the shared components
    chapters: 'Chapters', // the chapter row's and the chapter sheet's accessible name
    chapter: 'Chapter: {name}. Show all chapters', // the phone header's chapter button
    error: 'Error:', // the hidden prefix of a field error
    optional: '(optional)', // after an optional field's label
  },
  actions: {
    compatibility: 'Check compatibility',
    demo: 'Try the demo',
    buy: 'Buy BYKI OBD',
    buyShort: 'Buy',
    waitlist: 'Join the waitlist',
    back: 'Back to BYKI\u00A0OBD', // a no-break space keeps the product name together when it wraps
  },
  footer: {
    product: 'Product',
    help: 'Help',
    company: 'Company',
    legal: 'Legal',
    contact: 'Contact',
    claim: 'Warranty claim',
    orderStatus: 'Order status',
    cookies: 'Cookie settings',
    // [new] (ruling C54; plan 3.5): the brand column
    tagline: 'Kereta anda ada suara', // the tagline below the logo, in Malay on both languages (lang="ms"); never translated
    stores: { appStore: 'Download on the App Store', playStore: 'Google Play', playBadge: 'Get it on Google Play' }, // StoreLinks: the App Store badge's own words (its alt) and the Google Play link (badges.md §4)
    follow: 'Follow BYKI', // SocialLinks: the social row's name
    name: '{fact:company.name}',
    registration: '({fact:company.registration})',
    address: '{fact:company.address}',
    email: '{fact:company.email}',
    phone: '{fact:company.phone}',
  },
  bars: {
    test: 'Test mode. Payments are simulated and no orders are shipped.',
    draft: 'Draft, not in force.',
  },
  media: {
    sample: 'Sample data',
  },
  commerce: {
    buy: 'Buy',
    order: 'order',
    orderNumber: 'order number',
    launchPrice: 'launch price',
    soldOut: 'Sold out',
    paused: 'Ordering is paused',
  },
};
