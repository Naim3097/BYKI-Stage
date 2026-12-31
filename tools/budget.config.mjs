// Budgets for tools/budget.mjs (07 §14; rulings 7, C6 and C14). Decision 7's limits change only with the
// owner's agreement: a page that needs more asks for an exception below, with a reason, instead of
// changing a limit.
//
// R2 (B21): the owner allowed heavier R2 pages ("Yes, allow it", 31 December 2026, about 16:25): JS at most
// 80,000 B gzip per content page, CSS at most 18,000 B, /demo and checkout at most 120,000 B. The speed
// targets do not change (FCP <= 1.0 s, LCP <= 2.5 s, CLS <= 0.05, TBT <= 200 ms, INP passing) and are the
// real test. The production open build, measured with both store links set as test values, must stay at or
// under 79,900 B per content page: the release's combined check verifies that margin; this file holds the
// limit.

export const limits = {
  js: 80_000, //         JS per content page, gzip: the entry script and every modulepreload (B21, owner 31 Dec)
  jsHeavy: 120_000, //   JS on /demo, /checkout and /checkout/status (decision 7; B21 keeps it)
  demoChunk: 30_000, //  the demo's own code, gzip (04 §11)
  css: 18_000, //        CSS per page, gzip (00 §9; B21, owner 31 Dec)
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
