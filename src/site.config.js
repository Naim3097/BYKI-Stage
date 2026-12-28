// What the website says about BYKI as a company and how to reach it.
//
// A value left empty hides the thing that needs it: no number, no order button;
// no price, no price line. Nothing on the site is a placeholder a visitor can see.
// Fill these in before the site goes live. The words themselves are in src/content.

export const site = {
  company: 'BYKI Auto Tech Sdn Bhd',
  // The site's address once it is live, without a slash at the end, e.g. 'https://byki.my'.
  // Search engines are told this is where each page lives. Empty: the address the page is opened at.
  url: '',
  // Company registration number (SSM), shown in the footer and on the company page.
  registration: '',
  // Registered or business address, one line.
  address: '',
  // Where visitors write to.
  email: '',
  // WhatsApp number for orders and support: digits only with the country code, e.g. '60123456789'.
  whatsapp: '',
  // The app's page on Google Play, once it is published.
  playStore: '',

  // BYKI OBD, the adapter.
  adapter: {
    // Price in ringgit, e.g. 49. Empty: the site shows no price.
    price: '',
    // Facts for the specification sheet. A fact left empty is not shown.
    facts: {
      size: '', // e.g. '48 × 32 × 25 mm'
      weight: '', // e.g. '18 g'
      temperature: '', // e.g. '-20 to 70 °C'
      certification: '', // e.g. 'SIRIM'
      box: { en: '', ms: '' }, // e.g. { en: 'BYKI OBD adapter, quick start card', ms: 'Penyesuai BYKI OBD, kad panduan ringkas' }
    },
  },

  // The day the privacy page was last changed (year-month-day).
  privacyUpdated: '2026-12-28',
};

/** A WhatsApp chat with BYKI, opened with a first message. Empty when no number is set. */
export const whatsappLink = (text) =>
  (site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}` : '');

/** The pages in the main menu, in order. Their names are in src/content, under site.nav. */
export const nav = ['app', 'adapter', 'compatibility', 'guide', 'obd2', 'support'];
