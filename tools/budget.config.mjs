// Budgets for tools/budget.mjs (07 §14; rulings 7, C6 and C14). Decision 7's limits change only with the
// owner's agreement: a page that needs more asks for an exception below, with a reason, instead of
// changing a limit.

export const limits = {
  js: 75_000, //         JS per content page, gzip: the entry script and every modulepreload (decision 7)
  jsHeavy: 120_000, //   JS on /demo, /checkout and /checkout/status (decision 7)
  demoChunk: 30_000, //  the demo's own code, gzip (04 §11)
  css: 15_000, //        CSS per page, gzip (00 §9)
  demoCss: 8_000, //     the demo's own CSS, gzip (04 §11)
  fonts: 60_000, //      preloaded fonts per page, bytes (ruling 7)
  fontsDemo: 90_000, //  preloaded fonts on /demo, until the owner answers 04 Q10 (ruling 7)
  lcp: 150_000, //       the LCP image candidate a 412 px wide phone at DPR 3 picks, bytes (decision 7)
};

/** Routes (ids from src/route-table.js) that get the jsHeavy limit. */
export const heavyRoutes = ['demo', 'checkout', 'checkout-status'];

/** The only route that may request Inter (ruling C6: the demo phone). */
export const interRoutes = ['demo'];

/** The phone the LCP limit is measured for (07 §14). */
export const lcpPhone = { width: 412, dpr: 3 };

/**
 * Exceptions, one per route and budget:
 *   { route: 'adapter', budget: 'js', limit: 80_000, reason: 'why the page needs it', agreed: 'owner, 2027-01-05' }
 * `budget` is one of the keys of `limits`. An exception without a reason, or for an unknown budget, fails.
 */
export const exceptions = [];
