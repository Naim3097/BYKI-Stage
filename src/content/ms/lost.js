// The 404 and unknown client paths (Bahasa Malaysia). Owner: the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Source: 03b §6.12. Rendered by src/components/Lost.jsx and, in both languages, by 404.html.
export default {
  meta: {
    title: 'Halaman tidak ditemui | BYKI',
    description: 'Pautan itu mungkin lama, atau halaman itu mungkin telah dipindahkan. Dari sini anda boleh ke laman utama BYKI, panduan pengguna atau sokongan.', // [NR]
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    updated: '2026-12-29',
  },
  heading: 'Halaman itu tiada di sini', // [NR]
  text: 'Pautan itu mungkin lama, atau halaman itu mungkin telah dipindahkan.', // [NR]
  links: [
    {
      label: 'Pergi ke laman utama',
      to: '/',
    },
    {
      label: 'Semak keserasian',
      to: '/compatibility',
    },
    {
      label: 'Cuba demo',
      to: '/demo',
    },
    {
      label: 'Baca panduan pengguna',
      to: '/guide',
    },
    {
      label: 'Sokongan',
      to: '/support',
    },
  ],
};
