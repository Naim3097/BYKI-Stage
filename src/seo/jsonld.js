// Structured data (07 §4.4), prerendered only: imported by src/seo/head.js, which only the server build
// and the dev SSR import. Never an Offer (ruling 9; 05 C8): no price is baked into HTML.
import { site } from '../site.config.js';
import { pathIn } from '../i18n/index.js';

const CONTEXT = 'https://schema.org';

/** Organization: email, telephone and address only when set in src/site.config.js. */
export function organization({ origin, organizationLogo }) {
  const org = { '@context': CONTEXT, '@type': 'Organization', name: site.company, alternateName: 'BYKI', url: `${origin}/` };
  if (organizationLogo) org.logo = `${origin}/brand/byki-logo-512.png`;
  if (site.email) org.email = site.email;
  if (site.phone) org.telephone = site.phone;
  if (site.address) org.address = site.address;
  return org;
}

export function website({ origin, lang }) {
  return { '@context': CONTEXT, '@type': 'WebSite', name: 'BYKI', url: `${origin}${pathIn(lang, '/')}`, inLanguage: lang };
}

/** BreadcrumbList from the route's parent chain, in the page's language. `labels` are site words pages.<id>. */
export function breadcrumbs({ origin, lang, route, path, labels, routeById }) {
  const chain = [];
  for (let r = route; r; r = r.parent ? routeById(r.parent) : null) chain.unshift(r);
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: chain.map((r, i) => {
      const own = i === chain.length - 1 ? path : r.path;
      const href = pathIn(lang, own);
      return { '@type': 'ListItem', position: i + 1, name: r.id === 'home' ? 'BYKI' : (labels[r.id] ?? r.id), item: `${origin}${href}` };
    }),
  };
}

/** Product for /adapter, only when the build's commerce hint is open. No Offer, no price, no image yet. */
export function product({ origin, lang, description }) {
  return {
    '@context': CONTEXT,
    '@type': 'Product',
    name: 'BYKI OBD',
    description,
    brand: { '@type': 'Brand', name: 'BYKI' },
    url: `${origin}${pathIn(lang, '/adapter')}`,
  };
}
