// What the website says about BYKI as a company and how to reach it.
//
// A value left empty hides the thing that needs it: no number, no order button;
// no price, no price line. Nothing on the site is a placeholder a visitor can see.
// Fill these in before the site goes live. The words themselves are in src/content.

export const site = {
  company: 'BYKI Auto Tech Sdn Bhd',
  // The site's address once it is live, without a slash at the end, e.g. 'https://byki.my'.
  // Search engines are told this is where each page lives. Empty: the address the page is opened at.
  url: 'https://www.bykiofficial.com',
  // Company registration number (SSM), shown in the footer and on the company page.
  registration: '',
  // Registered or business address, one line.
  address: '',
  // Where visitors write to.
  email: '',
  // WhatsApp number for questions and support: digits only with the country code, e.g. '60123456789'.
  whatsapp: '',
  // The app's page on Google Play, once it is published.
  playStore: '',
  // The payment service's address, without a slash at the end, e.g. 'https://pay.byki.my' (see server/README.md).
  // Empty: the order form is not shown, and the site says "Ordering opens soon."
  // VITE_PAY_URL sets it for one run, e.g. to try the form against a service on this computer.
  pay: import.meta.env?.VITE_PAY_URL || 'https://pay.bykiofficial.com',

  // BYKI OBD, the adapter.
  adapter: {
    // Price in ringgit, e.g. 49. Empty: the site shows no price, and the order form is not shown.
    price: 89,
    // Delivery in ringgit for one order, whatever the quantity. 'east' is Sabah, Sarawak and Labuan.
    delivery: { peninsular: 7.3, east: 15.3 },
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
  privacyUpdated: '2026-12-31',
};

/** A WhatsApp chat with BYKI, opened with a first message. Empty when no number is set. */
export const whatsappLink = (text) =>
  (site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}` : '');

/** The pages in the main menu, in order. Their names are in src/content, under site.nav. */
export const nav = ['app', 'adapter', 'compatibility', 'guide', 'obd2', 'support'];
