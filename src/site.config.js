// Owner settings: how to reach BYKI Auto Tech Sdn Bhd, and where the site lives (07 §6.1).
// Plain data, plain Node ESM: the pages, src/content/facts.js and the server (server/app.js) all read it.
//
// A value left empty hides everything that needs it: no number, no line, no link. Nothing on the site
// is a placeholder a visitor can see. Fill these in only with the owner's confirmed details.
// Prices are not here: they live in server/config/commerce.js and reach pages from /api/store.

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
  whatsapp: '',
  // The app's page on Google Play, once it is published (no sales before that, D21).
  playStore: '',
  // The app's page on the App Store (https://apps.apple.com/...), once it is published (ruling C37; D21 covers
  // both stores, plan §2.8). Empty hides the App Store badge and every App Store link.
  appStore: '',
  // BYKI's social accounts, in the order the footer shows them (rulings C37, C54): { id, name, url } each,
  // id one of facebook, instagram, tiktok, youtube (each has its glyph in src/components/StoreLinks.jsx), name the
  // network's own name, url its https address. Add each url's host, with and without www., to externalHosts
  // below. An empty url shows the glyph without a link (the owner, 31 December 2026: "Have them ready, we will
  // provide actual link later"). An empty list: no social row.
  social: [
    { id: 'facebook', name: 'Facebook', url: '' },
    { id: 'instagram', name: 'Instagram', url: '' },
    { id: 'tiktok', name: 'TikTok', url: '' },
    { id: 'youtube', name: 'YouTube', url: '' },
  ],
  // The purchase section (rulings C38, C39). No price before the store opens (the owner, 31 December 2026).
  // showPriceBeforeOpen may turn true only with the owner's written confirmation of both prices,
  // promotion_launch published after the lawyer's approval, and SALES_APPROVED=yes.
  sale: { showPriceBeforeOpen: false },
  // Analytics: 'off' (launch), 'cookieless' or 'ga4' (07 §12). Anything but 'off' needs the owner's
  // decision, a privacy page update and, for 'ga4', the consent banner.
  analytics: { mode: 'off' },
};

/** A WhatsApp chat with BYKI, opened with a first message. Empty when no number is set. */
export const whatsappLink = (text) =>
  (site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}` : '');

/** Hosts that words files may link to (07 §6.2 rule 2): Google Play, the App Store (ruling C37) and WhatsApp (chats, and the BYKI Community Group's invite, ruling C29; request community-001). Social hosts join once their accounts are set. */
export const externalHosts = ['play.google.com', 'apps.apple.com', 'wa.me', 'api.whatsapp.com', 'chat.whatsapp.com'];
