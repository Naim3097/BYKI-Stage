// The head of every page (07 §4.3), built on the server only (prerender and dev SSR). Components tell the
// head one thing: a <Picture priority> registers its preload through HeadCollector (src/components/Picture.jsx).
// Everything else comes from the route entry (src/routes.js) and the page's meta words.
//
// buildHead() returns plain data; headToHtml() writes items 1 to 9 for the <!--app-head--> marker;
// headEndToHtml() writes item 11 (JSON-LD) just before </head>, after Vite's entry script and CSS (item 10).
import { languages, pathIn, otherLang } from '../i18n/index.js';
import { organization, website, breadcrumbs, product } from './jsonld.js';

// The header is stage black on every page (06 §3.1), so the browser's own bar matches it everywhere.
// 07 §4.3 item 7 says "from the route's stage"; every stage starts with the black header.
const THEME = '#070707';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (origin, href) => `${origin}${href}`;

/**
 * { lang, title, description, robots, canonical, alternates, og, themeColor, fonts, preloads, jsonld }
 * env: { origin, deployment, commerce, organizationLogo, fonts: { latin, inter? } }
 */
/** '?v=<hash>' for a share card the prerender found in the build (env.ogVersions), else ''. */
const ogVersion = (env, lang, card) => (env?.ogVersions?.[`${lang}/${card}`] ? `?v=${env.ogVersions[`${lang}/${card}`]}` : '');

export function buildHead({ route, lang, path, words, siteWords, env, preloads = [], routeById }) {
  const meta = words?.meta ?? {};
  const origin = env.origin;
  const url = pathIn(lang, path);
  const indexed = Boolean(route.indexed) && route.id !== 'lost';
  // A canonical or a robots noindex, never both (07 §4.3, §4.10): outside production every page is
  // noindex, so canonical and hreflang appear only on indexed routes of a production build.
  const indexable = indexed && env.deployment === 'production';
  const head = {
    lang: languages[lang].lang,
    title: meta.title ?? 'BYKI',
    description: meta.description ?? '',
    robots: indexable ? null : 'noindex',
    canonical: indexable ? abs(origin, url) : null,
    alternates: indexable
      ? [
        { hreflang: 'en', href: abs(origin, pathIn('en', path)) },
        { hreflang: 'ms', href: abs(origin, pathIn('ms', path)) },
        { hreflang: 'x-default', href: abs(origin, pathIn('en', path)) },
      ]
      : [],
    og: {
      type: 'website',
      siteName: 'BYKI',
      title: meta.title ?? 'BYKI',
      description: meta.description ?? '',
      url: abs(origin, url),
      // versioned with the card's content hash once it exists, so caches fetch changed art (06 §8.5)
      image: abs(origin, `/og/${lang}/${indexed ? route.og : 'home'}.jpg${ogVersion(env, lang, indexed ? route.og : 'home')}`),
      imageWidth: 1200,
      imageHeight: 630,
      imageAlt: meta.ogAlt ?? '',
      locale: languages[lang].og,
      localeAlternate: languages[otherLang(lang)].og,
    },
    themeColor: THEME,
    fonts: [env.fonts?.latin, ...(route.fonts ?? []).map((f) => env.fonts?.[f])].filter(Boolean),
    preloads,
    jsonld: [],
  };
  if (indexed) {
    const ld = route.jsonld ?? [];
    if (ld.includes('organization')) head.jsonld.push(organization(env));
    if (ld.includes('website')) head.jsonld.push(website({ origin, lang }));
    if (ld.includes('breadcrumbs')) {
      head.jsonld.push(breadcrumbs({ origin, lang, route, path, labels: siteWords?.pages ?? {}, routeById }));
    }
    if (ld.includes('product') && env.commerce === 'open') head.jsonld.push(product({ origin, lang, description: meta.description }));
  }
  return head;
}

function preloadTag(p) {
  const attrs = [
    'rel="preload"', 'as="image"',
    p.type && `type="${esc(p.type)}"`,
    p.href && `href="${esc(p.href)}"`,
    p.imagesrcset && `imagesrcset="${esc(p.imagesrcset)}"`,
    p.imagesizes && `imagesizes="${esc(p.imagesizes)}"`,
    p.media && `media="${esc(p.media)}"`,
    'fetchpriority="high"',
  ].filter(Boolean);
  return `<link ${attrs.join(' ')}>`;
}

/** Items 1 to 9 of 07 §4.3, in order, for the <!--app-head--> marker. */
export function headToHtml(head) {
  const o = head.og;
  const out = [
    `<title>${esc(head.title)}</title>`,
    `<meta name="description" content="${esc(head.description)}">`,
  ];
  if (head.robots) out.push(`<meta name="robots" content="${esc(head.robots)}">`);
  if (head.canonical) out.push(`<link rel="canonical" href="${esc(head.canonical)}">`);
  for (const a of head.alternates) out.push(`<link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}">`);
  out.push(
    `<meta property="og:type" content="${esc(o.type)}">`,
    `<meta property="og:site_name" content="${esc(o.siteName)}">`,
    `<meta property="og:title" content="${esc(o.title)}">`,
    `<meta property="og:description" content="${esc(o.description)}">`,
    `<meta property="og:url" content="${esc(o.url)}">`,
    `<meta property="og:image" content="${esc(o.image)}">`,
    `<meta property="og:image:width" content="${o.imageWidth}">`,
    `<meta property="og:image:height" content="${o.imageHeight}">`,
    `<meta property="og:image:alt" content="${esc(o.imageAlt)}">`,
    `<meta property="og:locale" content="${esc(o.locale)}">`,
    `<meta property="og:locale:alternate" content="${esc(o.localeAlternate)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="theme-color" content="${esc(head.themeColor)}">`,
  );
  for (const f of head.fonts) out.push(`<link rel="preload" href="${esc(f)}" as="font" type="font/woff2" crossorigin>`);
  for (const p of head.preloads) out.push(preloadTag(p));
  return out.join('\n');
}

/** Item 11: JSON-LD, with every "<" written as \u003c. Goes just before </head>. */
export function headEndToHtml(head) {
  return head.jsonld
    .map((block) => `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`)
    .join('\n');
}
