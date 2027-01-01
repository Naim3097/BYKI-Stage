// The route table as plain data (03 §1.1, 07 §3.1): every page once. No Vite features and no imports, so
// plain Node can read it too (tools/check_content.mjs, tools/og.mjs). src/routes.js adds the behaviour
// (publish filtering, parameter values, matching, preloading); pages import from src/routes.js, never
// from here. Owned by the foundation: changes come through a request file (docs/revamp/build/requests/).
//
// Fields:
//   id           stable name; the page root gets the class p-<id> (07 §7.1)
//   path         the English path; ':name' marks one parameter (its values come from params())
//   page         a file in src/pages/ (each page is its own chunk)
//   words        words modules in src/content/<lang>/; the FIRST is the route's own and holds `meta`
//                (title, description, ogAlt, updated, chapters). 'site' is always added.
//   stage        the page surface under the header: 'black' (the stage) or 'paper'
//   personality  02 §12.2, for reference
//   indexed      search engines may index it (and it gets canonical and hreflang)
//   inSitemap    listed in sitemap.xml
//   og           the share card: /og/<lang>/<og>.jpg (06 §8.3)
//   jsonld       structured data blocks (07 §4.4): organization, website, breadcrumbs, product
//   parent       for breadcrumbs
//   scope        an extra page class shared by several routes (p-legal, p-checkout)
//   publishFlag  a key in content/legal/registry.js; unpublished pages are removed on production
//   legal        the legal page key, for Legal.jsx
//   commerce     the page shows commerce state (buy module, checkout)
//   chrome       'minimal' gives the checkout header and footer (03 §2.9)
//   quietAction  the header action stays an outline on every view: it never takes hdr--lit (M5), because the
//                page's green belongs to its own closing primary (/demo, 02 §9.19; request demo-002)
//   fonts        extra fonts to preload ('inter' on /demo, once the demo builder adds the file)
//   paramSource  where a ':name' path gets its values: 'offers' (published promotion terms in the
//                registry) or 'partners' (src/data/partners.js entries with permission). src/routes.js
//                turns it into params().
//   paramPattern a value any address may carry besides the listed ones (the order reference of /order/:ref,
//                lower case as the router writes every path); those values are not prerendered

/** A legal page: Markdown in content/legal/{en,ms}/<id>.md, flags in content/legal/registry.js. */
export const legalRoute = (id) => ({
  id, path: `/${id}`, page: 'Legal', legal: id, publishFlag: id, words: [id, 'legal'], scope: 'legal',
  stage: 'paper', personality: 'paper', indexed: true, inSitemap: true, og: 'legal', jsonld: ['breadcrumbs'],
  parent: 'home',
});

export const table = [
  { id: 'home', path: '/', page: 'Home', words: ['home', 'commerce', 'buy'], stage: 'black', personality: 'reveal',
    indexed: true, inSitemap: true, og: 'home', jsonld: ['organization', 'website'], commerce: true },
  { id: 'how-it-works', path: '/how-it-works', page: 'HowItWorks', words: ['how-it-works'], stage: 'black',
    personality: 'diagram', indexed: true, inSitemap: true, og: 'how-it-works', jsonld: ['breadcrumbs'], parent: 'home' },
  { id: 'demo', path: '/demo', page: 'Demo', words: ['demo'], stage: 'black', personality: 'instrument',
    indexed: true, inSitemap: true, og: 'demo', jsonld: ['breadcrumbs'], parent: 'home', fonts: ['inter'], quietAction: true },
  { id: 'app', path: '/app', page: 'AppPage', words: ['app'], stage: 'black', personality: 'tour',
    indexed: true, inSitemap: true, og: 'app', jsonld: ['breadcrumbs'], parent: 'home' },
  // BYKI for iPhone, the tester programme (the owner, 1 January 2027, item 11): while the iPhone app is in testing,
  // iPhone users sign up here (api/ios-testers.js saves them in the owner's Google Sheet). Every iPhone line on the
  // site links here. It shares the App page's card.
  { id: 'iphone', path: '/iphone', page: 'Iphone', words: ['iphone'], stage: 'paper', personality: 'invitation',
    indexed: true, inSitemap: true, og: 'app', jsonld: ['breadcrumbs'], parent: 'app' },
  { id: 'adapter', path: '/adapter', page: 'Adapter', words: ['adapter', 'commerce', 'buy'], stage: 'black',
    personality: 'object', indexed: true, inSitemap: true, og: 'adapter', jsonld: ['breadcrumbs', 'product'],
    parent: 'home', commerce: true },
  { id: 'compatibility', path: '/compatibility', page: 'Compatibility', words: ['compatibility'], stage: 'paper',
    personality: 'checker', indexed: true, inSitemap: true, og: 'compatibility', jsonld: ['breadcrumbs'], parent: 'home' },
  { id: 'guide', path: '/guide', page: 'Guide', words: ['guide'], stage: 'paper', personality: 'paper',
    indexed: true, inSitemap: true, og: 'guide', jsonld: ['breadcrumbs'], parent: 'home' },
  { id: 'obd2', path: '/obd2', page: 'Obd2', words: ['obd2'], stage: 'paper', personality: 'reference',
    indexed: true, inSitemap: true, og: 'obd2', jsonld: ['breadcrumbs'], parent: 'home' },
  { id: 'support', path: '/support', page: 'Support', words: ['support'], stage: 'paper', personality: 'paper',
    indexed: true, inSitemap: true, og: 'support', jsonld: ['breadcrumbs'], parent: 'home' },
  { id: 'about', path: '/about', page: 'About', words: ['about'], stage: 'black', personality: 'values',
    indexed: true, inSitemap: true, og: 'about', jsonld: ['breadcrumbs'], parent: 'home' },
  // Ruling C29: the BYKI Community page, where every buy-intent action leads until the store opens. The
  // community builder's entry; it shares the home card until a community card is made.
  { id: 'community', path: '/community', page: 'Community', words: ['community', 'commerce', 'buy'], stage: 'paper',
    personality: 'invitation', indexed: true, inSitemap: true, og: 'home', jsonld: ['breadcrumbs'], parent: 'home',
    commerce: true },
  legalRoute('privacy'),
  legalRoute('warranty'),
  legalRoute('accessibility'),
  legalRoute('terms'),
  legalRoute('shipping'),
  legalRoute('returns'),
  { id: 'promotions', path: '/promotions/:offer', page: 'Legal', legal: 'promotion', words: ['promotions', 'legal'],
    scope: 'legal', stage: 'paper', personality: 'paper', indexed: false, inSitemap: false, og: 'home', paramSource: 'offers' },
  // The order form and the order's page on the payment service (server/src, origin/main 531d404; owner, 1 January
  // 2027, items 5 and 7). The service sends the buyer back to /order/<ref> (and /ms/order/<ref>): one prerendered
  // shell, /order/status, which vercel.json serves for every reference. The old /checkout pages redirect here.
  { id: 'checkout', path: '/order', page: 'Order', words: ['order', 'buy'], scope: 'checkout',
    stage: 'paper', personality: 'counter', indexed: false, inSitemap: false, og: 'home', commerce: true, chrome: 'minimal' },
  { id: 'checkout-status', path: '/order/:ref', page: 'OrderStatus', words: ['order-status', 'buy'],
    scope: 'checkout', stage: 'paper', personality: 'counter', indexed: false, inSitemap: false, og: 'home',
    commerce: true, chrome: 'minimal', paramSource: 'orders', paramPattern: /^byki-[0-9a-z]{6,12}-[0-9a-f]{12}$/ },
  { id: 'partner', path: '/partner/:slug', page: 'Partner', words: ['partner'], stage: 'paper', personality: 'paper',
    indexed: false, inSitemap: false, og: 'home', paramSource: 'partners' },
  // The beta tester review (the back-end developer's commit d6fdd95; owner, 1 January 2027, item 8): invited testers
  // open /beta-review?code=... from their invite link, and api/reviews.js saves the review. Never in a menu, the
  // footer or the sitemap; noindex, and robots.txt disallows it on production (tools/prerender.mjs).
  { id: 'beta-review', path: '/beta-review', page: 'BetaReview', words: ['beta-review'], stage: 'paper',
    personality: 'paper', indexed: false, inSitemap: false, og: 'home' },
];

/** The 404 and unknown client paths. Its component is src/components/Lost.jsx. */
export const notFoundEntry = {
  id: 'lost', path: null, page: null, words: ['lost'], stage: 'paper', personality: 'pause',
  indexed: false, inSitemap: false, og: 'home',
};

/** Shared words modules: loaded with a route, but not a route's own (they hold no `meta`). */
export const sharedWords = ['site', 'commerce', 'legal', 'buy'];
