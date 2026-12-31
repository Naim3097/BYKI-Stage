// Words for the shipping route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8). The text is content/legal/ms/shipping.md (a draft, unpublished).
export default {
  meta: {
    title: 'Penghantaran | BYKI',
    description: 'Ke mana BYKI menghantar, berapa lama penghantaran, kosnya dan cara mengikuti pesanan BYKI OBD anda.', // [NR]
    ogAlt: 'BYKI. Dasar dan terma BYKI.', // [NR]
    updated: '2026-12-30',
  },
  // The head: H1 (03b §7.2) and lead.
  head: {
    h: 'Penghantaran',
    lead: 'Ke mana kami menghantar, kos penghantaran, tempohnya dan cara mengikuti pesanan anda.', // [NR] [new]
  },
};
