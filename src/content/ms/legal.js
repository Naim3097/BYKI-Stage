// Words shared by the legal pages (version line, change log, empty states) (Bahasa Malaysia). Owner: the legal builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// The text of each page is Markdown in content/legal/ms/<key>.md; each page's head and meta are in <page>.js.
export default {
  // The legal share card (request assets-002; tools/og.mjs reads meta.ogLine). No ogLit.
  meta: { ogLine: 'Dasar dan terma BYKI' }, // [NR]

  // The line under the lead (03b §7.0). Legal.jsx fills the tokens from content/legal/registry.js.
  version: 'Versi {version}', // [new]
  inForce: 'Berkuat kuasa mulai {date}', // [NR] [new]
  updated: 'Dikemas kini {date}', // [NR] [new]

  // #changes on every legal page (03 §1.2, §1.4).
  changes: {
    h: 'Perubahan', // 03b §7.5 row 13
    lead: 'Apabila kami mengubah halaman ini, kami mengemas kini versi dan tarikh di bahagian atas dan menyenaraikan perubahan itu di sini.', // [NR] [new]
    entry: 'Versi {version}, {date}', // [new]
    none: 'Belum ada perubahan.', // [NR] [new]
  },

  loading: 'Memuatkan teks halaman ini.', // [NR] [new]
  missing: 'Belum ada teks di halaman ini.', // [NR] [new]

  months: ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'],
};
