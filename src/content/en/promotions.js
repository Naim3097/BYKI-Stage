// Words for the promotions route (English). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: Titles 03 §6.2 (/promotions/launch, ruling C8); descriptions new (03 has none; 07 §11.1 needs one).
// The text of each offer is content/legal/en/promotion_<offer>.md (03b §7.6; ruling C30), unpublished.
export default {
  meta: {
    title: 'Launch offer terms | BYKI',
    description: 'The terms of the BYKI OBD launch offer: the launch price and when it applies, quantity limits, and early access for the BYKI Community.', // [new] C8: from the page's sections
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    updated: '2026-12-30',
  },
  // The head of each offer's terms, by the offer in the address. An offer without words here shows the
  // route's name (site.pages.promotions) and no lead.
  offers: {
    launch: {
      h: 'Launch offer terms',
      lead: 'The terms of the BYKI OBD launch price, and of early access for the BYKI Community.', // [new] ruling C30
    },
  },
};
