// Legal pages: publish flags, versions and dates (07 §6.4). The text is Markdown in content/legal/en/<key>.md
// and content/legal/ms/<key>.md (tools/vite/legal.mjs compiles it). Owner: the legal builder. A page is
// published only on the owner's written approval of its text.
//
// Plain Node ESM with no imports: the site (src/routes.js), the prerender, tools/check_content.mjs and the
// server (server/app.js, 05 §2.1 rule 4) all read it.
//
// Fields per key:
//   published  true: the page is on production, in the sitemap and in the footer. false: it exists only on
//              previews and local builds, with a draft bar, and nothing links to it from emails.
//   version    the text's version, '0.1' and up; null while there is no text
//   approval   'pending' until the owner approves the text in writing, then 'approved' (ruling C2)
//   effective  the date the version takes effect, 'YYYY-MM-DD'; null until the owner sets it
//   changes    [{ version, date, summary: { en, ms } }], newest first, for the page's #changes section
//              (Legal.jsx renders it; the version line shows "Updated <date of the newest entry>" until the
//              page is approved and dated, then "In force from <effective>")
//
// The server's checks read `published` and `version`: production stays closed while Terms, Shipping,
// Returns, Warranty or Privacy is unpublished (05 §2.1; 07 §4.5). Promotion terms use keys such as
// promotion_launch, which give /promotions/launch (src/routes.js offerKey).
//
// Rulings C2 and C17: the warranty is the one page that ships (every warranty mention links to /warranty).
// Its version 0.1 holds only existing or decided words, and its approval is pending: no cover terms,
// exclusions, durations or remedies are invented, and no example value from 07 §6.4 is copied. Every
// other page starts unpublished until its text is approved.
//
// The drafts (version 0.1, 30 December 2026) are for the owner's lawyer. Malay text needs a native speaker.
// To publish a page: the lawyer approves both languages, the owner sets approval 'approved', the effective
// date and a new change entry (for example version '1.0'), then published: true. Publish terms, shipping,
// returns and privacy together: they link to each other. promotion_launch stays unpublished: with one price
// (the owner, 31 December 2026) there is no launch window, and, since terms 1.1, no early access
// (docs/revamp/build/price-rm89.md). Before approval, check:
//   - all pages: the company's registration number, address, email and phone are set (src/site.config.js),
//     because the texts send people to /support#contact;
//   - terms: "up to 3 adapters" per order still matches maxQtyPerOrder in server/config/commerce.js;
//   - terms section 10: no early access (the owner, 31 December 2026: "No such thing as early access now.");
//   - privacy: the providers named (LeanX, Vercel, Neon in Singapore), the email provider and courier, the
//     retention (90 days unpaid, 7 years paid: server/storage/common.js), what the checkout keeps in the
//     browser, and the app section against the Play Data safety form and the app that ships (location);
//   - returns: the owner's answers on change-of-mind returns and a compatibility refund (Q16);
//   - shipping: zones (Labuan), fees, dispatch days and courier (Q13);
//   - accessibility (ruling C9): published only once a support contact is set; its known limits re-checked.
//
// Version 1.0 of warranty, privacy, terms, shipping and returns: the owner's approval, Thursday 31 December 2026.
// At about 13:10 MYT, told that the store and the 7:00 early access could not open until these five policies
// were approved in writing, the owner answered "Brother, just make it accessable.": open on Friday without
// waiting for the lawyer. Under the rule above (a page is published on the owner's written approval of its
// text; ruling C2), that is the owner's approval of the five, in both languages, for the launch: the 30 December
// drafts with the platform, price and payment lines of docs/revamp/build/legal-platform-lines.md, the privacy
// notice's lines on the device type and the count by email address, the terms' line on replacing a leaked
// early access code, and returns section 3 with no change-of-mind returns (the owner's answer at about 13:20:
// "No change-of-mind").
// The lawyer reviews the five later; any change the lawyer asks for becomes a new version with its own
// effective date and change entry. Effective 1 January 2027. accessibility and promotion_launch stay unpublished.
// Version 1.1 of terms and privacy: the owner's decision, Thursday 31 December 2026 at about 21:25 MYT. Shown terms
// section 10's early access lines (7 am to 9 am on Friday 1 January) and asked to approve date-free wording, the
// owner answered "No such thing as early access now." So terms 1.1 drops early access (the code line in section 5
// and the early access block in section 10), and privacy 1.1 drops the early access code from the BYKI Community
// Group line. Both in force from 1 January 2027, as 1.0 was. Nothing else changed.
export const legal = {
  warranty: {
    published: true, version: '1.0', approval: 'approved', effective: '2027-01-01',
    changes: [
      { version: '1.0', date: '2027-01-01', summary: { en: 'First version in force.', ms: 'Versi pertama yang berkuat kuasa.' } },
      { version: '0.1', date: '2026-12-30', summary: { en: 'First version: our promise and how to claim.', ms: 'Versi pertama: janji kami dan cara membuat tuntutan.' } },
    ],
  },
  privacy: {
    published: true, version: '1.1', approval: 'approved', effective: '2027-01-01',
    changes: [
      { version: '1.1', date: '2027-01-01', summary: { en: 'The BYKI Community Group: no early access code.', ms: 'Kumpulan Komuniti BYKI: tiada kod akses awal.' } },
      { version: '1.0', date: '2027-01-01', summary: { en: 'First version in force.', ms: 'Versi pertama yang berkuat kuasa.' } },
      { version: '0.1', date: '2026-12-30', summary: { en: 'Draft for review, covering orders, payment, emails and the BYKI Community Group.', ms: 'Draf untuk semakan, merangkumi pesanan, pembayaran, e-mel dan Kumpulan Komuniti BYKI.' } },
    ],
  },
  terms: {
    published: true, version: '1.1', approval: 'approved', effective: '2027-01-01',
    changes: [
      { version: '1.1', date: '2027-01-01', summary: { en: 'No early access: removed from sections 5 and 10.', ms: 'Tiada akses awal: dibuang daripada bahagian 5 dan 10.' } },
      { version: '1.0', date: '2027-01-01', summary: { en: 'First version in force.', ms: 'Versi pertama yang berkuat kuasa.' } },
      { version: '0.1', date: '2026-12-30', summary: { en: 'Draft for review.', ms: 'Draf untuk semakan.' } },
    ],
  },
  shipping: {
    published: true, version: '1.0', approval: 'approved', effective: '2027-01-01',
    changes: [
      { version: '1.0', date: '2027-01-01', summary: { en: 'First version in force.', ms: 'Versi pertama yang berkuat kuasa.' } },
      { version: '0.1', date: '2026-12-30', summary: { en: 'Draft for review.', ms: 'Draf untuk semakan.' } },
    ],
  },
  returns: {
    published: true, version: '1.0', approval: 'approved', effective: '2027-01-01',
    changes: [
      { version: '1.0', date: '2027-01-01', summary: { en: 'First version in force.', ms: 'Versi pertama yang berkuat kuasa.' } },
      { version: '0.1', date: '2026-12-30', summary: { en: 'Draft for review.', ms: 'Draf untuk semakan.' } },
    ],
  },
  accessibility: {
    published: false, version: '0.1', approval: 'pending', effective: null,
    changes: [
      { version: '0.1', date: '2026-12-30', summary: { en: 'Draft for review.', ms: 'Draf untuk semakan.' } },
    ],
  },
  // [NR] Every line of content/legal/ms/promotion_launch.md is a Malay draft for the native speaker (03b §8); the
  // Markdown cannot carry the mark itself. Section 3, "Akses awal untuk Komuniti BYKI" {#early}, is ruling C30's
  // early access section (who qualifies, what they get, 7 to 9 am on 1 January 2027, the code may change or early
  // access be withdrawn), in both languages, for the lawyer. Integration, 30 December 2026: checked, not published.
  promotion_launch: {
    published: false, version: '0.1', approval: 'pending', effective: null,
    changes: [
      { version: '0.1', date: '2026-12-30', summary: { en: 'Draft for review, with early access for the BYKI Community.', ms: 'Draf untuk semakan, dengan akses awal untuk Komuniti BYKI.' } },
    ],
  },
};
