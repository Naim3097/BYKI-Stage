// What the build reads from the environment (07 §4.5), in one place.
// Plain Node ESM: vite.config.js, the dev SSR plugin, the prerender and the tests all import it.
// Nothing here is a secret: the values end up in public HTML (origin) or as two words in the bundle.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadEnv } from 'vite';

const LOCAL_ORIGIN = 'http://localhost:5181';

/**
 * Loads .env files for this mode and copies keys that are not set yet into process.env, so server
 * code (the dev /api, the preview /api) sees them. Never through import.meta.env: only BYKI_PUBLIC_*
 * reaches the browser (envPrefix in vite.config.js).
 */
export function loadEnvironment(mode, root) {
  const env = loadEnv(mode, root, '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

/** An origin with no path, no query and no trailing slash, or '' when empty. Throws when malformed. */
export function cleanOrigin(value, name) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} is not a URL: "${raw}". Write it like https://example.com`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`${name} must start with https:// ("${raw}")`);
  if ((url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) {
    throw new Error(`${name} must be an origin only, with no path, query or fragment ("${raw}")`);
  }
  return url.origin;
}

/**
 * The site origin for canonical links, hreflang, og:url, og:image and the sitemap (07 §4.5):
 * SITE_URL; else site.url; else https:// + VERCEL_PROJECT_PRODUCTION_URL; else the local preview,
 * with a warning. Both SITE_URL and site.url set and different: the build stops.
 */
export function siteOrigin(site, env = process.env) {
  const fromEnv = cleanOrigin(env.SITE_URL, 'SITE_URL');
  const fromSite = cleanOrigin(site?.url, 'site.url in src/site.config.js');
  if (fromEnv && fromSite && fromEnv !== fromSite) {
    throw new Error(`SITE_URL (${fromEnv}) and site.url in src/site.config.js (${fromSite}) differ. Set one of them, or make them the same.`);
  }
  if (fromEnv || fromSite) return { origin: fromEnv || fromSite, warning: null };
  const vercel = String(env.VERCEL_PROJECT_PRODUCTION_URL ?? '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (vercel) return { origin: cleanOrigin(`https://${vercel}`, 'VERCEL_PROJECT_PRODUCTION_URL'), warning: null };
  return {
    origin: LOCAL_ORIGIN,
    warning: `No site origin is set (SITE_URL, site.url or VERCEL_PROJECT_PRODUCTION_URL). Canonical links and share images point at ${LOCAL_ORIGIN} in this build.`,
  };
}

/** 'production', 'preview' or 'development' (VERCEL_ENV unset, a local build or the dev server). */
export function deploymentOf(env = process.env) {
  const v = String(env.VERCEL_ENV ?? '').trim();
  return v === 'production' || v === 'preview' ? v : 'development';
}

/**
 * The commerce hint (07 §4.5): 'open' only when COMMERCE_MODE=open and either this is not production
 * or SALES_APPROVED=yes. Anything else is 'closed'. It decides labels only; never a price.
 */
export function commerceHintOf(env = process.env) {
  const open = String(env.COMMERCE_MODE ?? '').trim() === 'open';
  const approved = String(env.SALES_APPROVED ?? '').trim() === 'yes';
  return open && (deploymentOf(env) !== 'production' || approved) ? 'open' : 'closed';
}

/**
 * The test bar's switch (ruling C13): SITE_ENV, else VERCEL_ENV, else 'production'. Local, QA and budget
 * builds therefore run as production, with no bar; the commerce run on port 5190 sets SITE_ENV=preview.
 * It decides the bar only: noindex, robots and draft bars follow deploymentOf().
 */
export function siteEnvOf(env = process.env) {
  const pick = (v) => {
    const s = String(v ?? '').trim();
    return s === 'production' || s === 'preview' || s === 'development' ? s : '';
  };
  return pick(env.SITE_ENV) || pick(env.VERCEL_ENV) || 'production';
}

/**
 * The payment service's address for one run (server/README.md: VITE_PAY_URL=http://localhost:3001 npm run dev), as an
 * origin, or '' when unset: src/site.config.js then uses its own `pay`. Only BYKI_PUBLIC_* reaches the browser through
 * envPrefix, so the plugin defines import.meta.env.VITE_PAY_URL itself. A Vercel build (preview or production) takes
 * only an https address that is not this computer: the stand-in (server/src/dev.js) is never a deployed site's path.
 */
export function payUrlOf(env = process.env) {
  const origin = cleanOrigin(env.VITE_PAY_URL, 'VITE_PAY_URL');
  if (!origin || deploymentOf(env) === 'development') return origin;
  const { protocol, hostname } = new URL(origin);
  if (protocol !== 'https:' || /^(localhost|127\.|0\.0\.0\.0$|\[::1\]$)/.test(hostname) || hostname.endsWith('.localhost')) {
    throw new Error(`VITE_PAY_URL (${origin}) is for a build on this computer only. A Vercel build needs the payment service's https address, or no VITE_PAY_URL at all.`);
  }
  return origin;
}

/** Everything the build needs, from the site config and the environment. */
export function buildEnv({ site, env = process.env, now = new Date() } = {}) {
  const { origin, warning } = siteOrigin(site, env);
  return {
    origin,
    warning,
    deployment: deploymentOf(env),
    commerce: commerceHintOf(env),
    siteEnv: siteEnvOf(env),
    year: now.getFullYear(),
    payUrl: payUrlOf(env),
  };
}

/** The folders a build writes: BUILD_DIR (a scratch folder) for parallel builders, else dist/. */
export function buildDirs(root, env = process.env) {
  const repo = path.resolve(root);
  const raw = String(env.BUILD_DIR ?? '').trim();
  const client = raw ? path.resolve(repo, raw) : path.join(repo, 'dist');
  if (raw) {
    const parsed = path.parse(client);
    const rel = path.relative(client, repo);
    const inside = path.relative(repo, client);
    const isAncestorOrSame = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
    const protectedTop = ['src', 'public', 'server', 'api', 'content', 'docs', 'tools', 'node_modules', 'assets-src', '.git'];
    if (client === parsed.root || isAncestorOrSame) throw new Error(`BUILD_DIR "${raw}" would replace the repository or a folder above it. Use a scratch folder.`);
    if (!inside.startsWith('..') && !path.isAbsolute(inside) && protectedTop.includes(inside.split(path.sep)[0])) {
      throw new Error(`BUILD_DIR "${raw}" points inside ${inside.split(path.sep)[0]}/. Use a scratch folder.`);
    }
  }
  return { client, server: `${client}-server` };
}

/** Imports a module fresh (no cache), so a changed file is read again in the same process. */
export async function importFresh(file) {
  const stat = fs.statSync(file);
  return import(`${pathToFileURL(file).href}?v=${stat.mtimeMs}-${stat.size}`);
}

/** src/site.config.js, read fresh. */
export async function loadSite(root) {
  const mod = await importFresh(path.join(root, 'src', 'site.config.js'));
  return mod.site;
}

/**
 * The Vite plugin: loads .env files, defines __BYKI_ENV__, __COMMERCE_HINT__, __SITE_ENV__ and __BUILD_YEAR__, and
 * points builds and the preview at BUILD_DIR or dist/. vite.config.js stays a plain object, because
 * server/dev/vite.try.config.mjs spreads it.
 */
export function bykiEnv() {
  let warned = false;
  return {
    name: 'byki-env',
    async config(config, { command, mode, isSsrBuild, isPreview }) {
      const root = path.resolve(config.root ?? process.cwd());
      loadEnvironment(mode, root);
      const env = buildEnv({ site: await loadSite(root) });
      if (env.warning && command === 'build' && !warned) {
        warned = true;
        console.warn(`\n[byki] ${env.warning}\n`);
      }
      const out = {
        define: {
          __BYKI_ENV__: JSON.stringify(env.deployment),
          __COMMERCE_HINT__: JSON.stringify(env.commerce),
          __SITE_ENV__: JSON.stringify(env.siteEnv),
          __BUILD_YEAR__: JSON.stringify(env.year),
          // Only when set: without it the bundle keeps site.config.js's own `pay` (payUrlOf above).
          ...(env.payUrl ? { 'import.meta.env.VITE_PAY_URL': JSON.stringify(env.payUrl) } : {}),
        },
      };
      if (command === 'build' || isPreview) {
        const dirs = buildDirs(root);
        out.build = {};
        // A folder given on the command line (--outDir) wins; otherwise BUILD_DIR or dist.
        if (!config.build?.outDir) out.build.outDir = isSsrBuild ? dirs.server : dirs.client;
        if (command === 'build') {
          out.build.emptyOutDir = true;
          out.build.manifest = !isSsrBuild;
          out.build.copyPublicDir = !isSsrBuild;
        }
      }
      return out;
    },
  };
}
