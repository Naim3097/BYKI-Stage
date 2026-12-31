// Words for the accessibility route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8). The text is content/legal/ms/accessibility.md (ruling C9), unpublished.
export default {
  meta: {
    title: 'Kenyataan kebolehcapaian | BYKI', // [NR]
    description: 'Usaha laman web BYKI untuk memenuhi WCAG 2.2 AA, perkara yang belum berfungsi dengan baik dan cara melaporkan masalah.', // [NR]
    ogAlt: 'BYKI. Dasar dan terma BYKI.', // [NR]
    updated: '2026-12-30',
  },
  // The head: H1 and lead.
  head: {
    // \u00AD is a soft hyphen: at 320 px the word is wider than the line, and the H1 breaks as "keboleh-" /
    // "capaian" instead of cutting the last letter off (base.css overflow-wrap). Invisible otherwise.
    h: 'Kenyataan keboleh\u00ADcapaian', // [NR]
    lead: 'Sasaran kami, perkara yang belum berfungsi dengan baik dan cara memberitahu kami tentang masalah.', // [NR] [new]
  },
};
