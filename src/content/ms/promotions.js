// Words for the promotions route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: Titles 03 §6.2 (/promotions/launch, ruling C8); descriptions new (03 has none; 07 §11.1 needs one).
// The text of each offer is content/legal/ms/promotion_<offer>.md (03b §7.6; ruling C30), unpublished.
export default {
  meta: {
    title: 'Terma tawaran pelancaran | BYKI', // [NR]
    description: 'Terma tawaran pelancaran BYKI OBD: harga pelancaran dan tempohnya, had kuantiti serta akses awal untuk Komuniti BYKI.', // [NR] [new] C8: from the page's sections
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    updated: '2026-12-30',
  },
  // The head of each offer's terms, by the offer in the address.
  offers: {
    launch: {
      h: 'Terma tawaran pelancaran', // [NR]
      lead: 'Terma harga pelancaran BYKI OBD, dan akses awal untuk Komuniti BYKI.', // [NR] [new] ruling C30
    },
  },
};
