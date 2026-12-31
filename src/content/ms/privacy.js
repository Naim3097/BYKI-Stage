// Words for the privacy route (Bahasa Malaysia). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8). The text is content/legal/ms/privacy.md (a draft, unpublished).
export default {
  meta: {
    title: 'Dasar privasi: laman web dan aplikasi BYKI | BYKI', // [NR]
    description: 'Data yang dikumpul laman web dan aplikasi BYKI, apa yang kekal dalam telefon, apa yang dikongsi semasa membuat pesanan atau Tanya mekanik, dan hak anda.', // [NR] R1 meaning fix (plan §5; audit 13 §3 item 53): "or ask a mechanic" was missing; "Tanya mekanik" is the app's label and this page's section title
    ogAlt: 'BYKI. Dasar dan terma BYKI.', // [NR]
    updated: '2026-12-31',
  },
  // The head: H1 and lead (ms.js:969-970).
  head: {
    h: 'Dasar privasi',
    lead: 'Dasar ini menerangkan data peribadi yang dikumpul oleh {fact:company.name} di laman web ini, semasa anda membuat pesanan dan dalam aplikasi BYKI, serta cara ia digunakan.',
  },
};
