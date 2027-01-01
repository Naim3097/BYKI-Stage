// Every page of the site, once (03 §1.1, 07 §3.1). Both languages get every route: English at the
// root, Malay under /ms with the same English slugs. Owned by the foundation: changes come through a
// request file (docs/revamp/build/requests/).
//
// The table itself is plain data in src/route-table.js (its fields are described there), so the Node
// checks can read it. This module adds what needs Vite or the build: publish filtering, parameter
// values, matching and preloading.
//
// Readers: src/App.jsx, the router's preload, the header, menu and footer, src/seo (head, JSON-LD),
// the prerender, the sitemap, the budget check and the link and redirect tests.
import { normalizePath } from './router/path.js';
import { splitPath, pathIn, langIds } from './i18n/index.js';
import { load } from './lib/modules.js';
import { loadWords } from './content/index.js';
import { isProduction, deployment } from './lib/env.js';
import { table, notFoundEntry } from './route-table.js';
import { demoOn } from './lib/demo.js';

// Each page is its own chunk.
const pages = import.meta.glob('./pages/*.jsx');

// Files other builders own. Read tolerantly: missing means nothing is published and no partner is
// listed, which is the closed, safe default.
const registryModule = Object.values(import.meta.glob('../content/legal/registry.js', { eager: true }))[0];
const partnersModule = Object.values(import.meta.glob('./data/partners.js', { eager: true }))[0];

/** Legal publish flags, versions and dates (content/legal/registry.js), or {} before it exists. */
export const legal = registryModule?.legal ?? {};

/** True when the owner has approved and published this legal page. */
export const isPublished = (key) => Boolean(key && legal[key]?.published);

// Promotion terms in the registry: keys such as 'promotion_launch' or 'promotions/launch'.
const OFFER_KEY = /^promotions?[/_-]([a-z0-9-]+)$/;
const offerEntries = () => Object.keys(legal).map((k) => [k, OFFER_KEY.exec(k)?.[1]]).filter(([, offer]) => offer);

/** The registry key of an offer ('launch' gives 'promotion_launch' or whichever form the registry uses). */
export const offerKey = (offer) => offerEntries().find(([, o]) => o === offer)?.[0];

/** Offers whose terms are published: the footer lists only these. */
export const publishedOffers = () => offerEntries().filter(([k]) => isPublished(k)).map(([, o]) => o);

/** Offers that get a page in this build: published ones on production, all of them elsewhere. */
function offers() {
  return offerEntries().filter(([k]) => !isProduction || isPublished(k)).map(([, o]) => o);
}

/** Partner workshops with written permission (src/data/partners.js). None until approved (ruling 20). */
function partnerSlugs() {
  const list = Array.isArray(partnersModule?.partners) ? partnersModule.partners : [];
  return list.filter((p) => p && p.permission && typeof p.slug === 'string').map((p) => p.slug);
}

/**
 * The order's page (/order/:ref): one prerendered shell, /order/status, which vercel.json serves for every order
 * reference; the page reads the reference from the address (src/pages/OrderStatus.jsx, route-table.js paramPattern).
 */
const orderShells = () => ['status'];

// Where each ':name' path gets its values (route-table.js paramSource).
const paramSources = { offers, partners: partnerSlugs, orders: orderShells };

const all = table.map((r) => (r.paramSource ? { ...r, params: paramSources[r.paramSource] } : r));

// Unpublished legal pages exist on previews and in development (with a draft bar), never on production.
export const routes = all
  .filter((r) => !(isProduction && r.publishFlag && !isPublished(r.publishFlag)))
  .filter((r) => r.id !== 'demo' || demoOn()) // the owner's Demo switch (src/site.config.js demo; src/lib/demo.js)
  .map((r) => {
    const m = /^(.*)\/:([a-z]+)$/.exec(r.path);
    return m ? { ...r, base: m[1], param: m[2] } : r;
  });

/** The 404 and unknown client paths. Its component is src/components/Lost.jsx. */
export const notFound = notFoundEntry;

const byId = new Map([...routes, notFound].map((r) => [r.id, r]));

/** A route by id, or undefined (for example an unpublished legal page on production). */
export const routeById = (id) => byId.get(id);

/** Header, menu and footer order (03 §2.1, §2.5, §2.8). Labels are site words (pages.<id>). */
export const navigation = {
  header: ['how-it-works', 'demo', 'app', 'adapter', 'support'],
  menu: ['how-it-works', 'demo', 'app', 'adapter', 'compatibility', 'guide', 'support'],
  menuMore: ['obd2', 'about'],
  footer: {
    product: ['how-it-works', 'demo', 'app', 'iphone', 'adapter', 'compatibility'], // iphone: the tester programme (owner, 1 January 2027, item 11)
    help: ['guide', 'obd2', 'support'],
    company: ['about', 'accessibility'],
    legal: ['terms', 'shipping', 'returns', 'warranty', 'privacy'],
  },
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function paramAllowed(route, value) {
  if (!SLUG.test(value)) return false;
  if ((route.params?.() ?? []).includes(value)) return true;
  if (route.paramPattern?.test(value)) return true; // an order reference, never prerendered (route-table.js)
  // Local development only: any slug renders the template, so builders can see it before a real
  // partner or offer exists. Builds (even local ones) accept only the listed values.
  return Boolean(import.meta.env?.DEV) && deployment === 'development';
}

/** The route for a path: { lang, path (English), route, params }. Unknown paths give notFound. */
export function match(pathname) {
  const { lang, path } = splitPath(normalizePath(pathname));
  for (const route of routes) {
    if (!route.param) {
      if (route.path === path) return { lang, path, route, params: {} };
      continue;
    }
    if (path.startsWith(`${route.base}/`)) {
      const value = path.slice(route.base.length + 1);
      if (!value.includes('/') && paramAllowed(route, value)) return { lang, path, route, params: { [route.param]: value } };
    }
  }
  return { lang, path, route: notFound, params: {} };
}

/** Loads a page's code, its words and the site words, in parallel, before it is shown. */
export function preload(pathname) {
  const { lang, route } = match(pathname);
  const jobs = ['site', ...route.words].map((id) => loadWords(id, lang));
  if (route.page) {
    const file = pages[`./pages/${route.page}.jsx`];
    if (!file) return Promise.reject(new Error(`No page file src/pages/${route.page}.jsx for route ${route.id}`));
    jobs.push(load(`page:${route.page}`, file));
  }
  return Promise.all(jobs);
}

/** Every concrete English path of a route ('/partner/:slug' gives one per listed slug). */
export function pathsOf(route) {
  if (!route.param) return [route.path];
  return (route.params?.() ?? []).map((v) => `${route.base}/${v}`);
}

/** Every page in both languages: [{ route, lang, path, url }]. The prerender and sitemap read it. */
export function allPages() {
  const out = [];
  for (const route of routes) {
    for (const path of pathsOf(route)) {
      for (const lang of langIds) out.push({ route, lang, path, url: pathIn(lang, path) });
    }
  }
  return out;
}

/** The known paths, for public/recover.js and the link checks. */
export const knownPaths = () => allPages().map((p) => p.url);
