// Step 4 of npm run build (07 §4.1, §4.6, §4.7): after `vite build` and `vite build --ssr`, writes
//   - every route in both languages to <BUILD_DIR>/<path>/index.html (Home: index.html and ms/index.html),
//     each with its own head (src/seo/head.js), the entry script and CSS, then the route's own CSS and
//     modulepreloads, then JSON-LD (07 §4.3 order);
//   - 404.html: both languages, noindex, the entry CSS, no app script; only /recover.js, with the page list
//     as <script type="application/json" id="known-paths">;
//   - sitemap.xml (indexed, published pages, with en, ms and x-default alternates and lastmod) and
//     robots.txt (production: allow all but /api/ and the beta tester review; anywhere else: disallow all);
// then deletes <BUILD_DIR>-server/. Folders come from tools/vite/env.mjs buildDirs(): BUILD_DIR, else dist.
//
// It refuses to run when the environment differs from the one the bundles were built with, and on a
// production build with the commerce hint open while src/data/media.js marks the device picture as
// provisional (the go-live gate of ruling C15; 06 §9.4).
// Node built-ins only: Vercel runs this without tools/node_modules.
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { buildDirs, buildEnv, loadSite } from './vite/env.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The SSR bundle imports react and react-dom by name. In dist-server/ Node finds them in the repository's
 * node_modules; a BUILD_DIR scratch folder outside the repository has none above it, so a package that
 * fails to resolve there is looked up again from the repository root. Relative paths and URLs never are.
 */
function resolvePackagesFrom(root) {
  const parentURL = pathToFileURL(path.join(root, 'package.json')).href;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        if (err?.code !== 'ERR_MODULE_NOT_FOUND' || /^(\.|\/|[a-z][a-z0-9+.-]*:)/i.test(specifier)) throw err;
        return nextResolve(specifier, { ...context, parentURL });
      }
    },
  });
}

const isInside = (dir, root) => {
  const rel = path.relative(root, dir);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Every JS and CSS file a manifest entry needs, following static imports only (dynamic imports load
 * later, on use). Returns { js: Set, css: Set } of file names relative to the build folder.
 */
export function chunkFiles(manifest, key, out = { js: new Set(), css: new Set() }) {
  const m = manifest[key];
  if (!m || out.js.has(m.file)) return out;
  out.js.add(m.file);
  for (const c of m.css ?? []) out.css.add(c);
  for (const k of m.imports ?? []) chunkFiles(manifest, k, out);
  return out;
}

/** Manifest keys a page needs before it shows: its page chunk and its words (site first). */
export function routeKeys(route, lang) {
  const keys = [];
  if (route.page) keys.push(`src/pages/${route.page}.jsx`);
  for (const id of ['site', ...route.words]) keys.push(`src/content/${lang}/${id}.js`);
  return keys;
}

/** The route's own CSS and JS: what its keys need beyond the entry. */
export function routeAssets(manifest, keys) {
  const entry = chunkFiles(manifest, 'index.html');
  const css = [];
  const js = [];
  for (const key of keys) {
    if (!manifest[key]) throw new Error(`The client manifest has no entry for ${key}: is the file missing, or was it left out of the build?`);
    const f = chunkFiles(manifest, key);
    for (const c of f.css) if (!entry.css.has(c) && !css.includes(c)) css.push(c);
    for (const j of f.js) if (!entry.js.has(j) && !js.includes(j)) js.push(j);
  }
  return { css, js, entryCss: [...entry.css] };
}

/** <link> tags for a route's own CSS (first) and modulepreloads, crossorigin like Vite's own tags. */
export function assetTags({ css, js }) {
  return [
    ...css.map((c) => `<link rel="stylesheet" crossorigin href="/${esc(c)}">`),
    ...js.map((j) => `<link rel="modulepreload" crossorigin href="/${esc(j)}">`),
  ].join('\n');
}

/** Fills the Vite template. Function replacements, so a "$" in a page is never read as a pattern. */
export function fillTemplate(template, { lang, headHtml, tailHtml, appHtml }) {
  if (!template.includes('<!--app-html-->') || !template.includes('<!--app-head-->')) {
    throw new Error('The built index.html has no <!--app-head--> or <!--app-html--> marker. Run vite build again: the prerender may already have replaced it.');
  }
  return template
    .replace(/<html lang="[^"]*">/, () => `<html lang="${esc(lang)}">`)
    .replace('<!--app-head-->', () => headHtml)
    .replace('</head>', () => (tailHtml ? `${tailHtml}\n</head>` : '</head>'))
    .replace('<!--app-html-->', () => appHtml);
}

/** The file a page is written to: '/' is index.html, '/ms/adapter' is ms/adapter/index.html (07 §5.3 item 1). */
export function fileFor(url) {
  return url === '/' ? 'index.html' : `${url.replace(/^\/+/, '')}/index.html`;
}

/** 404.html: the template without the app's module script and modulepreloads, plus /recover.js. */
export function notFoundPage(template, { lang, headHtml, appHtml, knownPaths }) {
  const withoutApp = template
    .replace(/<script type="module"[^>]*><\/script>\s*/g, '')
    .replace(/<link rel="modulepreload"[^>]*>\s*/g, '');
  // JSON inside <script>: "<" is written as \u003c, so no "</script>" can end it early.
  const json = JSON.stringify(knownPaths).replace(/</g, '\\u003c');
  const body = `${appHtml}`;
  const filled = fillTemplate(withoutApp, { lang, headHtml, tailHtml: '', appHtml: body });
  return filled.replace('</body>', () => `<script type="application/json" id="known-paths">${json}</script>\n<script src="/recover.js" defer></script>\n</body>`);
}

/** sitemap.xml: one <url> per indexed, published page and language, with alternates and lastmod (07 §4.7). */
export function sitemapXml(entries, origin) {
  const urls = entries.map((e) => [
    '  <url>',
    `    <loc>${esc(origin + e.url)}</loc>`,
    ...(e.updated ? [`    <lastmod>${esc(e.updated)}</lastmod>`] : []),
    ...e.alternates.map((a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(origin + a.url)}"/>`),
    '  </url>',
  ].join('\n'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * robots.txt: production allows everything but /api/ and the invite-only beta tester review (as the back-end
 * developer's robots.txt did, commit d6fdd95) and names the sitemap; anything else disallows all.
 */
export function robotsTxt({ deployment, origin }) {
  if (deployment !== 'production') return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /beta-review\nDisallow: /ms/beta-review\n\nSitemap: ${origin}/sitemap.xml\n`;
}

/** Content hashes of the share cards in the build, { 'en/home': 'a1b2c3d4e5' }, for og:image?v= (06 §8.5). */
export function ogVersions(ogDir) {
  const out = {};
  for (const lang of ['en', 'ms']) {
    const dir = path.join(ogDir, lang);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jpg'))) {
      out[`${lang}/${f.slice(0, -4)}`] = createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 10);
    }
  }
  return out;
}

/** The go-live gate (ruling C15): production, commerce hint open and a provisional device picture. */
export function goLiveProblem({ deployment, commerce }, device) {
  if (deployment === 'production' && commerce === 'open' && device?.provisional) {
    return 'The commerce hint is open on a production build, but src/data/media.js marks the device picture as provisional (ruling C15, 06 §9.4). Replace the render with photos of the retail unit and set provisional to false, or keep COMMERCE_MODE closed.';
  }
  return null;
}

function write(dir, rel, text) {
  const file = path.join(dir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

export async function prerender({ root = ROOT, env: processEnv = process.env, keepServer = false, log = console } = {}) {
  const dirs = buildDirs(root, processEnv);
  const manifestFile = path.join(dirs.client, '.vite', 'manifest.json');
  const serverEntry = path.join(dirs.server, 'entry-server.js');
  if (!fs.existsSync(manifestFile)) throw new Error(`No client manifest at ${manifestFile}. Run vite build first.`);
  if (!fs.existsSync(serverEntry)) throw new Error(`No SSR bundle at ${serverEntry}. Run vite build --ssr src/entry-server.jsx first.`);

  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const template = fs.readFileSync(path.join(dirs.client, 'index.html'), 'utf8');
  if (!isInside(dirs.server, root)) resolvePackagesFrom(root);
  const server = await import(pathToFileURL(serverEntry).href);

  const site = await loadSite(root);
  const env = buildEnv({ site, env: processEnv });
  // The order form opens on the payment service's address and a price (src/commerce/ordering.js); the commerce hint
  // above belongs to the earlier store and stays closed.
  const pay = env.payUrl || site.pay; // VITE_PAY_URL for one local run (tools/vite/env.mjs), else site.config.js
  const ordering = pay && site.adapter?.price ? `ordering open on ${pay}` : 'ordering closed';
  env.organizationLogo = fs.existsSync(path.join(root, 'public', 'brand', 'byki-logo-512.png'));
  env.ogVersions = ogVersions(path.join(dirs.client, 'og'));
  if (env.warning) log.warn(`[byki] ${env.warning}`);
  if (server.deployment !== env.deployment || server.commerceHint !== env.commerce) {
    throw new Error(`The SSR bundle was built for deployment "${server.deployment}" and commerce "${server.commerceHint}", but this environment gives "${env.deployment}" and "${env.commerce}". Build and prerender in one run (npm run build).`);
  }
  const gate = goLiveProblem(env, server.device);
  if (gate) throw new Error(gate);

  const written = [];
  const sitemap = [];
  for (const p of server.allPages()) {
    const result = await server.render(p.url, env);
    if (result.status !== 200) throw new Error(`${p.url} rendered as "not found" (status ${result.status}). Check src/routes.js and the route's params().`);
    const assets = routeAssets(manifest, routeKeys(p.route, p.lang));
    const html = fillTemplate(template, {
      lang: result.head.lang,
      headHtml: server.headToHtml(result.head),
      tailHtml: [assetTags(assets), server.headEndToHtml(result.head)].filter(Boolean).join('\n'),
      appHtml: result.html,
    });
    write(dirs.client, fileFor(p.url), html);
    written.push(p.url);

    const published = !p.route.publishFlag || server.isPublished(p.route.publishFlag);
    if (p.route.indexed && p.route.inSitemap && published) {
      const meta = server.readWords(p.route.words[0], p.lang)?.meta ?? {};
      const other = p.lang === 'en' ? 'ms' : 'en';
      const urlIn = (lang) => (lang === 'en' ? p.path : (p.path === '/' ? '/ms' : `/ms${p.path}`));
      sitemap.push({
        url: p.url,
        updated: meta.updated,
        alternates: [
          { hreflang: p.lang, url: p.url },
          { hreflang: other, url: urlIn(other) },
          { hreflang: 'x-default', url: urlIn('en') },
        ].sort((a, b) => ['en', 'ms', 'x-default'].indexOf(a.hreflang) - ['en', 'ms', 'x-default'].indexOf(b.hreflang)),
      });
    }
  }

  const lost = await server.render404(env);
  write(dirs.client, '404.html', notFoundPage(template, {
    lang: lost.head.lang,
    headHtml: server.headToHtml(lost.head),
    appHtml: lost.html,
    knownPaths: server.knownPaths(),
  }));
  write(dirs.client, 'sitemap.xml', sitemapXml(sitemap, env.origin));
  write(dirs.client, 'robots.txt', robotsTxt(env));
  if (!keepServer) fs.rmSync(dirs.server, { recursive: true, force: true });

  log.log(`Prerendered ${written.length} pages into ${path.relative(root, dirs.client) || dirs.client} (${env.deployment}, ${ordering}, old store ${env.commerce}), plus 404.html, sitemap.xml (${sitemap.length} urls) and robots.txt (${env.deployment === 'production' ? 'allow' : 'disallow all'}).`);
  return { written, sitemap: sitemap.length, dirs, env };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  prerender({ keepServer: process.argv.includes('--keep-server') }).catch((err) => {
    console.error(`prerender: ${err.message}`);
    process.exit(1);
  });
}
