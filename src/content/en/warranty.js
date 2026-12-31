// Words for the warranty route (English). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8). The text is content/legal/en/warranty.md (version 0.1, ruling C2).
export default {
  meta: {
    title: 'BYKI OBD warranty and how to claim | BYKI',
    // Version 0.1 has no cover terms (C2), so the line promises none (a C8 amendment to 03 §6.2's line).
    description: 'Our lifetime warranty promise on the BYKI OBD adapter, and how to make a claim.',
    ogAlt: 'BYKI. BYKI policies and terms.',
    updated: '2026-12-30',
  },
  // The head: H1 and lead (03b §7.4). The promise itself is in the text, word for word.
  head: {
    h: 'BYKI OBD warranty', // [new]
    lead: 'The promise we make on BYKI OBD, and how to make a claim.', // [new]
  },
};
