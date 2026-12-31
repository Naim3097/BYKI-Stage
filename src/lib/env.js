// Build-time values (07 §4.5; ruling C13), defined by tools/vite/env.mjs. Safe to import anywhere: outside
// Vite (node --test) the fallbacks apply. Never a price, never a secret.
/* global __BYKI_ENV__, __COMMERCE_HINT__, __BUILD_YEAR__, __SITE_ENV__ */

/**
 * 'production', 'preview' or 'development' (local builds and the dev server), from VERCEL_ENV. Outside
 * production every page is noindex, robots.txt disallows everything and unpublished legal pages stay,
 * with a draft bar (07 §4.5).
 */
export const deployment = typeof __BYKI_ENV__ !== 'undefined' ? __BYKI_ENV__ : 'development';

export const isProduction = deployment === 'production';

/**
 * 'open' or 'closed'. Decides the header action's label, the menu's last item and Product JSON-LD.
 * Where the real state matters (the buy module, checkout), the page asks /api/store.
 */
export const commerceHint = typeof __COMMERCE_HINT__ !== 'undefined' && __COMMERCE_HINT__ === 'open' ? 'open' : 'closed';

/** The footer year, from the build clock, so the prerender and hydration agree. */
export const buildYear = typeof __BUILD_YEAR__ !== 'undefined' ? __BUILD_YEAR__ : new Date().getFullYear();

/**
 * The test bar's switch (ruling C13): SITE_ENV, else VERCEL_ENV, else 'production'. Local, QA and budget
 * builds therefore run as production, with no bar; the commerce run on port 5190 sets SITE_ENV=preview.
 * It decides the bar only; noindex and draft bars follow `deployment`.
 */
export const siteEnv = typeof __SITE_ENV__ !== 'undefined' && ['preview', 'development'].includes(__SITE_ENV__) ? __SITE_ENV__ : 'production';

/** True on previews and development builds: Layout shows the test bar, with its height reserved (C13). */
export const testBar = siteEnv !== 'production';
