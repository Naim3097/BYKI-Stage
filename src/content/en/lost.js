// The 404 and unknown client paths (English). Owner: the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Source: 03b §6.12. Rendered by src/components/Lost.jsx and, in both languages, by 404.html.
export default {
  meta: {
    title: 'Page not found | BYKI',
    description: 'The link may be old, or the page may have moved. From here you can go to the BYKI home page, the user guide or support.',
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    updated: '2026-12-29',
  },
  heading: 'That page isn’t here',
  text: 'The link may be old, or the page may have moved.',
  links: [
    {
      label: 'Go to the home page',
      to: '/',
    },
    {
      label: 'Check compatibility',
      to: '/compatibility',
    },
    {
      label: 'Try the demo',
      to: '/demo',
    },
    {
      label: 'Read the user guide',
      to: '/guide',
    },
    {
      label: 'Support',
      to: '/support',
    },
  ],
};
