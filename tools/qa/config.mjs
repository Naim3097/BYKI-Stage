// What the QA checks hold the site to, in one place, with the document each value comes from.
// Change a value here only when its source document changes.

/** shots.mjs and overflow.mjs (07 §13.2). */
export const WIDTHS = [320, 360, 390, 412, 768, 1024, 1280, 1440, 1920];
/** Reduced-motion and forced-colours screenshots (07 §13.2). */
export const STATE_SHOT_WIDTHS = [390, 1280];
/** One primary action per view, checked at these widths (03 §2.3 "Test"). */
export const PRIMARY_WIDTHS = [390, 1440];
/** console.mjs, axe.mjs, keyboard.mjs, motion.mjs (07 §13.2: 390 and 1280 px). */
export const CHECK_WIDTHS = [390, 1280];
/** The language link's accessible name (ruling C12: 390 and 1440 px). */
export const LABEL_WIDTHS = [390, 1440];

/** axe-core tags (07 §13.2). */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/**
 * axe best-practice rules that brief §5.7 makes part of "done" (one H1, headings in order, unique landmarks),
 * so they fail like WCAG rules. Other best-practice findings are warnings.
 */
export const AXE_REQUIRED_BEST_PRACTICE = ['page-has-heading-one', 'heading-order', 'landmark-unique', 'landmark-one-main', 'landmark-no-duplicate-banner', 'landmark-no-duplicate-contentinfo', 'landmark-no-duplicate-main'];

/**
 * Standalone controls that must offer at least 44 x 44 px (brief §5.7; 03 §2.4; 02 §9.15: pills 48 px,
 * small pills 44 px, standalone links a 44 px target). `rowOnly` checks the height only (a 44 px row).
 * `below` limits a rule to widths under that many pixels (03 §2.8: footer links are 44 px rows on phones).
 */
export const TARGETS = [
  { selector: 'button:not([disabled]), [role="button"], input[type="submit"], input[type="button"]', name: 'button' },
  { selector: 'a.btn, .btn', name: 'pill' },
  { selector: 'a.link--standalone', name: 'standalone link' },
  { selector: '.hdr__lang, .hdr__menu, .hdr__logo', name: 'header control' },
  { selector: '.sheet__link, .sheet__small', name: 'menu item', rowOnly: true },
  { selector: '.ftr__link', name: 'footer link', rowOnly: true, below: 1024 },
];
export const TARGET_MIN = 44;

/** keyboard.mjs: focus indicator contrast against the surface (WCAG 1.4.11 non-text contrast). */
export const FOCUS_CONTRAST_MIN = 3;

/** motion.mjs (07 §10.4; 02 §10.2). */
export const MOTION = {
  maxMs: 1200,
  /** Ignore anything of one frame or less: the reduced-motion safety net turns transitions into 1 ms ones (02 §10.2). */
  ignoreMs: 16,
  /** Only these properties may animate (07 §10.4). */
  properties: ['transform', 'opacity', 'translate', 'rotate', 'scale'],
  /**
   * Elements whose animation may loop or overlap: the Live Data loop only (07 §10.3, 00 §9). The demo ships with
   * Live Data off (04 D12), so nothing is exempt. If it is turned on, put its element's selector here.
   */
  exempt: [],
  sampleEveryMs: 40,
  loadSampleMs: 2000,
  scrollPauseMs: 700,
};

/** weight.mjs (07 §13.2, §14): the first view at 390 x 844, DPR 3. */
export const WEIGHT = { width: 390, height: 844, dpr: 3, maxBytes: 350000 };

/** inp.mjs (07 §13.2, §14). */
export const INP = { cpuThrottle: 4, maxMs: 200 };

/** lighthouse.mjs (07 §13.2; ruling C14 for FCP). */
export const LIGHTHOUSE = {
  lcpMs: 2500,
  fcpMs: 1000,
  cls: 0.05,
  tbtMs: 200,
  accessibility: 100,
  bestPractices: 95,
  seo: 100,
};

/**
 * Kept anchors (ruling C7: every id 03 §1.4 and §3.2 keeps still resolves, as a section id or a router alias).
 * English paths; the Malay twins are checked too (ids are English in both languages, 03 §1.4).
 */
export const KEPT_ANCHORS = {
  '/adapter': ['order', 'specifications', 'fitting', 'warranty', 'care'],
  '/app': ['check', 'results', 'codes', 'live', 'drive', 'ask', 'service', 'language', 'privacy', 'specifications', 'history', 'tests'],
  '/compatibility': ['port', 'engine', 'year', 'phone', 'reads'],
  '/guide': ['start', 'connect', 'check', 'results', 'clear', 'live', 'drive', 'ask', 'service', 'trouble', 'safety'],
  '/obd2': ['what', 'socket', 'codes', 'light', 'services', 'readings', 'tests', 'words'],
  '/support': ['buying', 'app', 'adapter', 'car', 'warranty', 'contact'],
  '/about': ['why', 'details'],
  '/privacy': ['short', 'website', 'ordering', 'app', 'rights', 'contact'],
};

/**
 * Client aliases (03 §3.2; ruling C7 for /support#orders): loading the old address must land on the target.
 * `to` is the English target; a list accepts any of them (#tests goes to /obd2 while gated, back to /app after Q8).
 */
export const ALIASES = [
  { from: '/adapter#care', to: ['/guide#care'] },
  { from: '/app#history', to: ['/app#service'] },
  { from: '/app#tests', to: ['/obd2#tests', '/app#tests'] },
  { from: '/support#orders', to: ['/support#buying', '/support#orders'] },
];

/**
 * Redirect cases beyond vercel.json's own list (03 §3.1, §3.3, §3.6; 07 §5.3). `expect` is the status;
 * `location` the target (path, query and fragment, on this site); `final` the status the target answers.
 * `browser` cases are opened in Chrome as well, because a fragment or recover.js only works there.
 */
export const REDIRECT_CASES = [
  { path: '/ms/', expect: 308, location: '/ms', why: '03 §3.1 no trailing slash' },
  { path: '/adapter/', expect: 308, location: '/adapter', why: '03 §3.1 no trailing slash' },
  { path: '/index.html', expect: 308, location: '/', why: '03 §3.1; 07 §5.3 item 2' },
  { path: '/start?utm_source=box', expect: 307, location: '/guide?utm_source=box#start', headers: { 'accept-language': 'en-US,en;q=0.9' }, why: '07 §5.3 item 5: /start keeps its query' },
  { path: '/partner/qa-unknown-workshop', expect: 404, why: '03 §3.3 unknown partner slugs answer 404' },
  { path: '/api/analyze', expect: 410, json: true, why: '03 §3.3 retired V10 API answers JSON 410' },
  { path: '/api/dtc/lookup', expect: 410, json: true, why: '03 §3.3 retired V10 API answers JSON 410' },
  { path: '/api/engine/meta', expect: 410, json: true, why: '03 §3.3 retired V10 API answers JSON 410' },
  { path: '/api/qa-no-such-route', expect: 404, json: true, why: '07 §5.3 item 10: the API answers its own JSON 404' },
  { path: '/qa-no-such-page', expect: 404, html404: true, why: '07 §4.6 the 404 page with status 404' },
  { path: '/ms/qa-no-such-page', expect: 404, html404: true, why: '07 §4.6 the 404 page with status 404' },
  { path: '/Adapter', expect: 404, html404: true, why: '07 §4.6 Vercel is case-sensitive; recover.js fixes it in the browser' },
  { path: '/ms//evil.example', sameSite: true, why: '03 §3.6 open redirect: must stay on the site' },
  { path: '//evil.example', sameSite: true, why: '03 §3.1 repeated slashes never leave the site' },
];

/** Browser cases: where a visitor ends up (path, query and fragment) and what the page shows. */
export const BROWSER_CASES = [
  { path: '/Adapter?qa=1#order', final: '/adapter?qa=1#order', why: '07 §4.6 recover.js replaces a wrong-case path, keeping query and fragment' },
  { path: '/ms/Adapter', final: '/ms/adapter', why: '07 §4.6 recover.js on a Malay path' },
  { path: '//adapter', final: '/adapter', why: '03 §3.1 repeated slashes collapse' },
  { path: '/ms//adapter', final: '/ms/adapter', why: '03 §3.1 repeated slashes collapse' },
  { path: '/ms//evil.example', sameSite: true, why: '03 §3.6 open redirect: stays on the site' },
  { path: '/ms/qa-no-such-page', lost: 'ms', why: '07 §4.6 the Malay 404 shows Malay first, lang="ms" and the Malay title' },
  { path: '/qa-no-such-page', lost: 'en', why: '07 §4.6 the English 404' },
  { path: '/start', locale: 'ms-MY', final: '/ms/guide#start', target: true, why: '03 §3.4 /start sends a Malay browser to Malay' },
  { path: '/start', locale: 'en-US', final: '/guide#start', target: true, why: '03 §3.4 /start' },
];

/** headers.mjs: the sample paths per kind of path (07 §5.2, §5.3 item 7). */
export const HEADER_PATHS = {
  page: ['/', '/ms', '/adapter', '/ms/adapter', '/guide', '/promotions/launch'],
  checkout: ['/checkout', '/checkout/status', '/ms/checkout', '/ms/checkout/status', '/order/BYKI-QA00000-0123456789AB', '/ms/order/BYKI-QA00000-0123456789AB'],
  admin: ['/admin', '/admin/admin.js'],
  api: ['/api/store', '/api/qa-no-such-route'],
  asset: ['/assets/qa-sample.js'],
  file: ['/recover.js', '/favicon.svg', '/sitemap.xml', '/robots.txt'],
  lost: ['/qa-no-such-page', '/ms/qa-no-such-page'],
};
