// Words for the privacy route (English). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8). The text is content/legal/en/privacy.md (a draft, unpublished).
export default {
  meta: {
    title: 'Privacy policy: BYKI website and app | BYKI',
    description: 'What the BYKI website and the BYKI app collect, what stays on your phone, what is shared when you order or ask a mechanic, and your rights.',
    ogAlt: 'BYKI. BYKI policies and terms.',
    updated: '2026-12-31', // the page pair changed today: privacy.md line 68 (both languages) and the Malay description
  },
  // The head: H1 and lead (en.js:970-971; "Last updated" moves to the version line).
  head: {
    h: 'Privacy policy',
    lead: 'This policy explains what personal data {fact:company.name} collects on this website, when you place an order and in the BYKI app, and how it is used.',
  },
};
