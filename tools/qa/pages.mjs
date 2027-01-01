// QA: the list of pages every other check tests (07 §13.2), from the build folder and its sitemap.xml.
//
// Each page: { url, lang, path, twin, file, routeId, stage, inSitemap, noindex, canonical, title, h1Count,
// placeholder, chrome, hasMenu, reveal, draft }. `placeholder` is true while the page still renders the
// skeleton's <Placeholder> (its builder has not written it yet), so failures there can be told apart.
// `draft` is true when the page shows the draft bar (an unpublished page on a non-production build).
// The 404 is tested at two made-up paths, one per language, and must answer 404.
//
// Fails on: no sitemap.xml or no 404.html; a sitemap URL with no page; an indexable page missing from the
// sitemap; on a production build, a sitemap URL whose page says noindex; a page without its twin in the
// other language (03 §2.7); <html lang> not matching the path; a route in src/route-table.js with no page
// (unpublished legal pages are allowed to be missing on production).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain, standalone } from './lib/context.mjs';
import { tags, urlOfFile, langOfUrl, englishPath, twinOf, filesUnder } from './lib/html.mjs';
import { normalizeUrlPath } from './lib/options.mjs';

/** Paths that exist on no site, used to load the 404 page. */
export const LOST_URLS = { en: '/qa-no-such-page', ms: '/ms/qa-no-such-page' };

function describePage(html, url, file) {
  const htmlTag = tags(html, 'html')[0]?.attrs ?? {};
  const metas = tags(html, 'meta').map((t) => t.attrs);
  const links = tags(html, 'link').map((t) => t.attrs);
  const site = /<div class="site ([^"]*)"/.exec(html)?.[1]?.split(/\s+/) ?? [];
  return {
    url,
    lang: langOfUrl(url),
    htmlLang: htmlTag.lang ?? null,
    path: englishPath(url),
    twin: twinOf(url),
    file,
    routeId: site.find((c) => c.startsWith('p-'))?.slice(2) ?? null,
    stage: site.includes('stage') ? 'black' : site.includes('paper') ? 'paper' : null,
    noindex: /noindex/i.test(metas.find((m) => m.name === 'robots')?.content ?? ''),
    canonical: links.some((l) => l.rel === 'canonical'),
    title: /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? '',
    h1Count: (html.match(/<h1\b/gi) || []).length,
    placeholder: /class="ph__file"/.test(html),
    chrome: /class="hdr__nav"/.test(html) ? 'full' : 'minimal',
    hasMenu: /class="hdr__menu"/.test(html),
    reveal: (html.match(/\sdata-reveal\b/g) || []).length,
    draft: /\bid="testbar-draft"/.test(html), // the draft bar, not the test-mode bar (Layout.jsx)
  };
}

async function routeTable(root) {
  try {
    return await import(pathToFileURL(path.join(root, 'src', 'route-table.js')).href);
  } catch {
    return null;
  }
}

/** The owner's Demo switch (src/site.config.js demo, read by src/lib/demo.js): off removes /demo from the build (src/routes.js). */
async function demoSwitch(root) {
  try {
    return (await import(pathToFileURL(path.join(root, 'src', 'lib', 'demo.js')).href)).demoOn();
  } catch {
    return true;
  }
}

async function legalRegistry(root) {
  try {
    return (await import(pathToFileURL(path.join(root, 'content', 'legal', 'registry.js')).href)).legal ?? {};
  } catch {
    return {};
  }
}

/** The page list and the problems found while making it. */
export async function listPages(ctx) {
  const problems = [];
  const warnings = [];
  const dir = ctx.buildDir;
  const pages = [];
  let sitemap = [];
  let production = false;

  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    if (ctx.local) throw new Error(`No build in ${dir}. Build one (BUILD_DIR=<dir> npm run build) or pass --build.`);
    // A preview deployment without a local copy of its build: the sitemap is all there is.
    const res = await fetch(`${ctx.base}/sitemap.xml`, { headers: ctx.bypass ? { [ctx.bypass.name]: ctx.bypass.value } : {} });
    const xml = res.ok ? await res.text() : '';
    sitemap = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => normalizeUrlPath(new URL(m[1]).pathname));
    for (const url of sitemap) pages.push({ url, lang: langOfUrl(url), path: englishPath(url), twin: twinOf(url), file: null, inSitemap: true, placeholder: false });
    warnings.push(`No local build in ${dir}: the page list comes from ${ctx.base}/sitemap.xml only, so noindexed pages (checkout, promotions, partners) are not tested.`);
    return { pages, lost: lostViews(ctx), sitemap, production: null, problems, warnings };
  }

  const robots = fs.existsSync(path.join(dir, 'robots.txt')) ? fs.readFileSync(path.join(dir, 'robots.txt'), 'utf8') : '';
  production = /^\s*Allow:\s*\/\s*$/mi.test(robots) && !/^\s*Disallow:\s*\/\s*$/mi.test(robots);

  const files = filesUnder(dir, (rel) => rel.endsWith('.html') && rel !== '404.html' && !rel.startsWith('admin/') && !rel.startsWith('assets/'));
  for (const rel of files) {
    const url = urlOfFile(rel);
    const html = fs.readFileSync(path.join(dir, rel), 'utf8');
    pages.push(describePage(html, url, rel));
  }

  const sitemapFile = path.join(dir, 'sitemap.xml');
  if (!fs.existsSync(sitemapFile)) {
    problems.push({ page: null, message: 'sitemap.xml is missing from the build' });
  } else {
    const xml = fs.readFileSync(sitemapFile, 'utf8');
    sitemap = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
      try { return normalizeUrlPath(new URL(m[1].trim()).pathname); } catch { return null; }
    }).filter(Boolean);
  }
  const inSitemap = new Set(sitemap);
  const byUrl = new Map(pages.map((p) => [p.url, p]));
  for (const p of pages) p.inSitemap = inSitemap.has(p.url);

  for (const url of sitemap) if (!byUrl.has(url)) problems.push({ page: url, message: 'listed in sitemap.xml but the build has no page for it' });
  for (const p of pages) {
    if (!p.noindex && !p.inSitemap) problems.push({ page: p.url, message: 'indexable (no noindex) but missing from sitemap.xml' });
    if (production && p.noindex && p.inSitemap) problems.push({ page: p.url, message: 'in sitemap.xml but the page says noindex (production build)' });
    if (!byUrl.has(p.twin)) problems.push({ page: p.url, message: `no twin in the other language (${p.twin}); 03 §2.7: every page exists in both languages or neither` });
    if (p.htmlLang !== p.lang) problems.push({ page: p.url, message: `<html lang="${p.htmlLang ?? ''}"> on a ${p.lang === 'ms' ? 'Malay' : 'English'} path` });
  }

  // Every route of the route table has its page (parameter routes render only listed values, so they are skipped).
  const rt = await routeTable(ctx.root);
  const legal = await legalRegistry(ctx.root);
  const demo = await demoSwitch(ctx.root);
  if (rt?.table) {
    for (const r of rt.table) {
      if (r.path.includes(':')) continue;
      if (production && r.publishFlag && !legal[r.publishFlag]?.published) continue;
      if (r.id === 'demo' && !demo) continue; // the Demo switch is off: src/routes.js leaves the page out
      for (const url of [r.path, r.path === '/' ? '/ms' : `/ms${r.path}`]) {
        if (!byUrl.has(url)) problems.push({ page: url, message: `route "${r.id}" has no page in the build` });
      }
    }
  } else {
    warnings.push({ page: null, message: 'src/route-table.js could not be read, so routes were not compared with the build' });
  }

  if (!fs.existsSync(path.join(dir, '404.html'))) problems.push({ page: null, message: '404.html is missing from the build' });
  if (!pages.length) problems.push({ page: null, message: 'the build has no pages' });

  return { pages, lost: lostViews(ctx), sitemap, production, problems, warnings };
}

function lostViews(ctx) {
  const file = ctx.buildDir && fs.existsSync(path.join(ctx.buildDir, '404.html')) ? '404.html' : null;
  return ['en', 'ms'].map((lang) => ({
    url: LOST_URLS[lang], lang, path: null, twin: LOST_URLS[lang === 'en' ? 'ms' : 'en'], file, routeId: 'lost',
    lost: true, expectStatus: 404, placeholder: false, chrome: 'lost', hasMenu: false,
  }));
}

export async function run(ctx, result) {
  const list = ctx.pageList ?? await listPages(ctx);
  for (const p of list.problems) result.fail(p.page, p.message);
  for (const w of list.warnings) result.warn(typeof w === 'string' ? null : w.page, typeof w === 'string' ? w : w.message);
  const all = list.pages;
  const placeholders = all.filter((p) => p.placeholder);
  result.data = {
    buildDir: ctx.buildDir,
    production: list.production,
    sitemap: list.sitemap,
    pages: all,
    lost: list.lost,
    placeholders: placeholders.map((p) => p.url),
  };
  if (placeholders.length) result.note(`Placeholder pages (their builders have not written them yet): ${placeholders.map((p) => p.url).join(', ')}`);
  const en = all.filter((p) => p.lang === 'en').length;
  result.summary = `${all.length} pages (${en} English, ${all.length - en} Malay), ${placeholders.length} still placeholders, ${list.sitemap.length} in sitemap.xml; ${list.production ? 'production' : 'non-production'} build`;
}

if (isMain(import.meta.url)) standalone('pages', run);
