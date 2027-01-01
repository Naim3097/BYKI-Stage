// Owner settings: how to reach BYKI Auto Tech Sdn Bhd, and where the site lives (07 §6.1).
// Plain data, plain Node ESM: the pages, src/content/facts.js and the server (server/app.js) all read it.
//
// A value left empty hides everything that needs it: no number, no line, no link. Nothing on the site
// is a placeholder a visitor can see. Fill these in only with the owner's confirmed details.
// The price and the delivery fees are here (pay, adapter, at the end): src/lib/order.js reads them for the order form
// and for the payment service (server/src, server/README.md), which works every amount out again by itself.

export const site = {
  company: 'BYKI Auto Tech Sdn Bhd',
  // The site's origin once it is live, with no slash at the end, e.g. 'https://example.com'.
  // Canonical links, share images and the sitemap use it. SITE_URL in the environment does the same;
  // if both are set they must match. Empty: the build warns and uses the local preview address.
  url: '',
  // Company registration number (SSM). Footer, About, Terms, receipts. Required before any sale.
  registration: '',
  // Registered or business address, one line. Required before any sale.
  address: '',
  // Where visitors write to. Footer, Support, legal pages, emails.
  email: '',
  // Telephone for customers, written the way it should be shown. Footer, Support, legal pages.
  phone: '',
  // WhatsApp number for support: digits only with the country code. Contact only, never ordering.
  whatsapp: '60163336301', // the owner, 1 January 2027: 016-333 6301
  // The app's page on Google Play, once it is published (no sales before that, D21).
  playStore: '',
  // The app's page on the App Store (https://apps.apple.com/...), once it is published (ruling C37; D21 covers
  // both stores, plan §2.8). Empty hides the App Store badge and every App Store link.
  appStore: '',
  // BYKI's social accounts, in the order the footer shows them (rulings C37, C54): { id, name, url } each,
  // id one of facebook, instagram, threads, tiktok, youtube (each has its glyph in src/components/StoreLinks.jsx), name the
  // network's own name, url its https address. Add each url's host, with and without www., to externalHosts
  // below. An empty url shows the glyph without a link (the owner, 31 December 2026: "Have them ready, we will
  // provide actual link later"). An empty list: no social row.
  // The owner, 1 January 2027: Facebook, Instagram and Threads (no TikTok or YouTube account yet).
  social: [
    { id: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/share/1cb94BNeVR/?mibextid=wwXIfr' },
    { id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/byki_malaysia/' },
    { id: 'threads', name: 'Threads', url: 'https://www.threads.com/@byki_malaysia' },
  ],
  // The purchase section (rulings C38, C39). No price before the store opens (the owner, 31 December 2026).
  // showPriceBeforeOpen may turn true only with the owner's written confirmation of both prices,
  // promotion_launch published after the lawyer's approval, and SALES_APPROVED=yes.
  sale: { showPriceBeforeOpen: false },
  // Analytics: 'off' (launch), 'cookieless' or 'ga4' (07 §12). Anything but 'off' needs the owner's
  // decision, a privacy page update and, for 'ga4', the consent banner.
  analytics: { mode: 'off' },
  // The Demo page (/demo, /ms/demo). false: hidden, as the owner asked on 1 January 2027 ("until I explicitly
  // instruct you to make it available"): no page, no sitemap entry, and no link or button to it anywhere.
  // The owner turns it on with true; nothing else needs to change (src/lib/demo.js reads it).
  demo: false,
  // The payment service's address, without a slash at the end (see server/README.md). Empty: the order form is not
  // shown. VITE_PAY_URL sets it for one run, e.g. to try the form against a service on this computer
  // (tools/vite/env.mjs passes it to the browser; a production build refuses anything but https).
  pay: import.meta.env?.VITE_PAY_URL || 'https://pay.bykiofficial.com',
  // BYKI OBD, the adapter (the payment service's own fields and values, origin/main 531d404).
  adapter: {
    // Price in ringgit. Empty: the site shows no price, and the order form is not shown.
    price: 89,
    // Delivery in ringgit for one order, whatever the quantity. 'east' is Sabah, Sarawak and Labuan.
    delivery: { peninsular: 7.3, east: 15.3 },
  },
};

/**
 * The launch offer's order counter on /order (src/commerce/OrderCounter.jsx; the owner, 1 January 2027). Off until the
 * payment service answers GET /launch with { orders } (integrations/launch-counter/README.md); while off, nothing is
 * asked and nothing shows. limit is the offer's size and must match launch.orders in src/content/facts.js (tested).
 * Kept out of `site`: code that passes `site` around as a value stops the build from dropping the switched-off parts
 * (the store badges) from every page's entry chunk.
 */
export const launch = { counter: false, limit: 1000 };

/** A WhatsApp chat with BYKI, opened with a first message. Empty when no number is set. */
export const whatsappLink = (text) =>
  (site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}` : '');

/** Hosts that words files may link to (07 §6.2 rule 2): Google Play, the App Store (ruling C37) and WhatsApp (chats, and the BYKI Community Group's invite, ruling C29; request community-001). Social hosts join once their accounts are set. */
// threads.com: the beta tester review's "Share to Threads" (src/lib/review.js threadsIntentUrl; owner item 8).
export const externalHosts = ['play.google.com', 'apps.apple.com', 'wa.me', 'api.whatsapp.com', 'chat.whatsapp.com', 'threads.com', 'www.threads.com', 'facebook.com', 'www.facebook.com', 'instagram.com', 'www.instagram.com'];
