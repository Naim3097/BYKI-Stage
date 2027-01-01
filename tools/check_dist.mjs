// Step 5 of npm run build (07 §4.10): checks every HTML file the prerender wrote to BUILD_DIR (or dist/).
// Page structure: <html lang> matches the path's language; one <h1> and a <title>; a canonical or a
//   robots noindex, never both.
// Scripts and styles: no inline <script> except application/ld+json and application/json; no style=,
//   on*= or javascript:; the first stylesheet is the entry CSS.
// Preloads and links: at most one image preload (two with art direction); one font preload (two on
//   /demo); every internal href resolves to a file in the build or a redirect source in vercel.json.
// Content: no {fact: token; no RM and a digit outside JSON-LD, and none at all while the hint is closed;
//   no "offers" in any state (ruling 9 is stricter than 07's "while closed"); no placeholder in square
//   brackets in visible text or text attributes (ruling C10, gate 11).
// Across the build: no navigator.bluetooth in any file; 404.html is noindex and loads only /recover.js;
//   admin/index.html (when it exists) is noindex with no inline script; no value of a secret-looking
//   environment variable (SECRET, KEY, TOKEN, PASSWORD, DATABASE_URL, AUTH; 8 characters or more) in any
//   file; robots.txt and sitemap.xml exist and robots.txt matches the deployment; a production build does not
//   point at a local origin (07 §4.2 falls back to localhost with only a warning).
// Warnings: a share image the pages name that is not in the build yet (npm run og writes them).
// Node built-ins only.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, walk, read, isMain, report } from './lib/files.mjs';
import { buildDirs, deploymentOf, commerceHintOf } from './vite/env.mjs';
import { sourceToRegExp } from './vite/preview.mjs';
import { site } from '../src/site.config.js';

/**
 * Ordering on the developer's payment service (R3, PAY; the owner's items 5 and 7): while src/site.config.js sets the
 * service and a price, the pages show the price and the delivery fees from it, so those amounts (in sen) may appear;
 * any other amount is still a problem. Null while ordering is not open: then no amount may appear at all.
 */
export function configAmounts(config = site) {
  const sen = (r) => Math.round(Number(r) * 100);
  const price = sen(config.adapter?.price);
  if (!config.pay || !(price > 0)) return null;
  return new Set([price, ...Object.values(config.adapter.delivery ?? {}).map(sen)].filter((v) => v > 0));
}

const TEXT_FILE = /\.(?:html|js|mjs|css|json|txt|xml|svg|webmanifest|map)$/i;
const SECRET_NAME = /SECRET|KEY|TOKEN|PASSWORD|DATABASE_URL|AUTH/i;

const attrsOf = (inner) => {
  const out = {};
  for (const m of inner.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
};
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))].map((m) => ({ attrs: attrsOf(m[1]), index: m.index, raw: m[0] }));
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, '\u00A0').replace(/&amp;/g, '&');

/** The page's URL from its file: index.html is '/', ms/adapter/index.html is '/ms/adapter'. */
export const urlOf = (relFile) => (relFile === 'index.html' ? '/' : `/${relFile.replace(/\/?index\.html$/, '').replace(/\.html$/, '')}`);
const langOfUrl = (url) => (url === '/ms' || url.startsWith('/ms/') ? 'ms' : 'en');

/** What a visitor reads: the body without scripts, styles and tags. */
export function visibleText(html) {
  const body = html.replace(/<head\b[\s\S]*?<\/head>/i, ' ').replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  return decode(body.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
}

/** Problems in one page. ctx: { url, relFile, entryCss, deployment, commerce, exists(href), redirect(path) } */
export function checkPage(html, ctx) {
  const out = [];
  const at = ctx.relFile;
  const isLost = ctx.relFile === '404.html';
  const isAdmin = ctx.relFile.startsWith('admin/');

  const htmlTag = tags(html, 'html')[0];
  const lang = htmlTag?.attrs.lang;
  if (!isLost && !isAdmin && lang !== langOfUrl(ctx.url)) out.push(`${at}: <html lang="${lang ?? ''}"> on a ${langOfUrl(ctx.url) === 'ms' ? 'Malay' : 'English'} path`);
  const h1 = (html.match(/<h1\b/gi) || []).length;
  if (!isAdmin && h1 !== 1) out.push(`${at}: ${h1} <h1> elements (exactly one)`);
  const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim();
  if (!title) out.push(`${at}: no <title>`);

  const metas = tags(html, 'meta');
  const links = tags(html, 'link');
  const robots = metas.find((m) => m.attrs.name === 'robots')?.attrs.content ?? '';
  const noindex = /noindex/i.test(robots);
  const canonical = links.some((l) => l.attrs.rel === 'canonical');
  if (noindex && canonical) out.push(`${at}: both a canonical and robots noindex (07 §4.10: one or the other)`);
  if (!noindex && !canonical) out.push(`${at}: neither a canonical nor robots noindex`);
  if ((isLost || isAdmin) && !noindex) out.push(`${at}: must be noindex`);

  // Scripts and styles
  const scripts = tags(html, 'script');
  for (const s of scripts) {
    const type = (s.attrs.type ?? '').toLowerCase();
    if (!('src' in s.attrs) && type !== 'application/ld+json' && type !== 'application/json') out.push(`${at}: an inline <script> (the CSP allows only files)`);
    if (isAdmin && !('src' in s.attrs)) out.push(`${at}: admin pages have no inline script`);
  }
  for (const m of html.matchAll(/<[a-z][a-z0-9-]*\b[^>]*?\s(on[a-z]+)\s*=/gi)) out.push(`${at}: an inline event handler (${m[1]})`);
  if (/<[a-z][a-z0-9-]*\b[^>]*?\sstyle\s*=/i.test(html)) out.push(`${at}: a style attribute`);
  if (/javascript:/i.test(html.replace(/<script\b[^>]*type="application\/(?:ld\+)?json"[^>]*>[\s\S]*?<\/script>/gi, ''))) out.push(`${at}: a javascript: URL`);
  const sheets = links.filter((l) => l.attrs.rel === 'stylesheet');
  if (!isAdmin && ctx.entryCss && sheets[0]?.attrs.href !== ctx.entryCss) out.push(`${at}: the first stylesheet is ${sheets[0]?.attrs.href ?? 'missing'}, not the entry CSS ${ctx.entryCss}`);

  // Preloads
  const imagePreloads = links.filter((l) => l.attrs.rel === 'preload' && l.attrs.as === 'image');
  if (imagePreloads.length > 2 || (imagePreloads.length === 2 && !imagePreloads.every((l) => l.attrs.media))) out.push(`${at}: ${imagePreloads.length} image preloads (one, or two with art direction)`);
  const fontPreloads = links.filter((l) => l.attrs.rel === 'preload' && l.attrs.as === 'font');
  const demo = /\bp-demo\b/.test(html);
  const maxFonts = demo ? 2 : 1;
  if (!isAdmin && (fontPreloads.length < 1 || fontPreloads.length > maxFonts)) out.push(`${at}: ${fontPreloads.length} font preloads (${demo ? 'one or two on /demo' : 'exactly one'})`);

  // Links
  const hrefs = [...tags(html, 'a').map((t) => t.attrs.href), ...links.filter((l) => !['canonical', 'alternate'].includes(l.attrs.rel)).map((l) => l.attrs.href)].filter(Boolean);
  for (const raw of hrefs) {
    let href = decode(raw);
    if (ctx.origin && href.startsWith(ctx.origin)) href = href.slice(ctx.origin.length) || '/';
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const p = href.split(/[?#]/)[0] || '/';
    if (!ctx.exists(p) && !ctx.redirect(p)) out.push(`${at}: the link ${href} goes to no page or file in the build and no redirect in vercel.json`);
  }

  // Content
  if (html.includes('{fact:')) out.push(`${at}: a {fact: token was not filled`);
  const withoutJsonLd = html.replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');
  const other = (withoutJsonLd.match(/\bRM\s?\d[\d,]*(?:\.\d+)?/g) ?? [])
    .filter((a) => !ctx.amounts?.has(Math.round(Number(a.replace(/^RM\s?/, '').replace(/,/g, '')) * 100)));
  if (other.length) out.push(`${at}: RM and a digit outside JSON-LD (${other[0]}: only the price and delivery fees in src/site.config.js may show)`);
  else if (ctx.commerce === 'closed' && !ctx.amounts && /\bRM\s?\d/.test(html)) out.push(`${at}: RM and a digit while the commerce hint is closed`);
  if (/"offers"|"@type"\s*:\s*"Offer"/.test(html)) out.push(`${at}: an Offer in JSON-LD (ruling 9: none in any state until the owner answers 07 Q7)`);
  const text = visibleText(html);
  const bracket = /\[[^\]\n]{1,60}\]/.exec(text);
  if (bracket) out.push(`${at}: "${bracket[0]}" reaches the page (ruling C10: no bracket on the built site)`);
  for (const t of [...tags(html, '[a-z][a-z0-9-]*')]) {
    for (const name of ['alt', 'title', 'aria-label', 'placeholder']) {
      const v = t.attrs[name];
      if (v && /\[[^\]]{1,60}\]/.test(decode(v))) out.push(`${at}: ${name}="${decode(v)}" holds a bracket placeholder (ruling C10)`);
    }
  }
  const description = metas.find((m) => m.attrs.name === 'description')?.attrs.content ?? '';
  if (/\[[^\]]{1,60}\]/.test(decode(description))) out.push(`${at}: the meta description holds a bracket placeholder (ruling C10)`);

  // 404.html loads only /recover.js
  if (isLost) {
    const srcs = scripts.filter((s) => 'src' in s.attrs).map((s) => s.attrs.src);
    if (srcs.length !== 1 || srcs[0] !== '/recover.js') out.push(`${at}: loads ${srcs.join(', ') || 'no script'}; it may load only /recover.js (07 §4.6)`);
    if (links.some((l) => l.attrs.rel === 'modulepreload')) out.push(`${at}: preloads app modules; it loads no app script`);
    if (!html.includes('id="known-paths"')) out.push(`${at}: has no known-paths list for /recover.js`);
  }
  return out;
}

export function checkDist({ root = ROOT, env = process.env } = {}) {
  const dirs = buildDirs(root, env);
  const dist = dirs.client;
  const problems = [];
  const warnings = [];
  if (!fs.existsSync(path.join(dist, 'index.html'))) return { problems: [`No prerendered pages in ${dist}. Run npm run build.`], warnings, stats: { pages: 0 } };

  const deployment = deploymentOf(env);
  const commerce = commerceHintOf(env);
  const manifestFile = path.join(dist, '.vite', 'manifest.json');
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(read(manifestFile)) : {};
  // The entry CSS: the first stylesheet of the entry's static imports, as tools/prerender.mjs links it (with
  // request home-004 it sits on the entry chunk the entry imports, not on index.html itself).
  const firstCss = (key, seen = new Set()) => {
    const m = manifest[key];
    if (!m || seen.has(key)) return null;
    seen.add(key);
    return m.css?.[0] ?? (m.imports ?? []).map((k) => firstCss(k, seen)).find(Boolean) ?? null;
  };
  const entryCss = firstCss('index.html') ? `/${firstCss('index.html')}` : null;
  if (!entryCss) problems.push('the client manifest names no entry CSS (dist/.vite/manifest.json)');
  const vercel = JSON.parse(read(path.join(root, 'vercel.json')));
  const redirectRes = (vercel.redirects ?? []).map((r) => sourceToRegExp(r.source));
  const rewriteRes = (vercel.rewrites ?? []).map((r) => sourceToRegExp(r.source));
  const exists = (p) => {
    const clean = decodeURIComponent(p).replace(/^\/+/, '');
    if (!clean) return fs.existsSync(path.join(dist, 'index.html'));
    const f = path.join(dist, clean);
    return (fs.existsSync(f) && fs.statSync(f).isFile()) || fs.existsSync(path.join(f, 'index.html')) || fs.existsSync(`${f}.html`);
  };
  const redirect = (p) => redirectRes.some((re) => re.test(p)) || rewriteRes.some((re) => re.test(p));
  const originMatch = /<link rel="canonical" href="(https?:\/\/[^/"]+)/.exec(read(path.join(dist, 'index.html')));
  const ogOrigin = /<meta property="og:url" content="(https?:\/\/[^/"]+)/.exec(read(path.join(dist, 'index.html')));
  const origin = originMatch?.[1] ?? ogOrigin?.[1] ?? null;
  // 07 §4.2 falls back to http://localhost:5181 with a warning; a production build must not ship it
  if (deployment === 'production' && origin && /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::|$)/.test(origin)) {
    problems.push(`a production build points canonical links, share images and the sitemap at ${origin}: set SITE_URL or site.url in src/site.config.js (Vercel sets VERCEL_PROJECT_PRODUCTION_URL)`);
  }

  const files = walk(dist, () => true);
  const pages = files.filter((f) => f.endsWith('.html'));
  const ogMissing = new Set();
  for (const f of pages) {
    const relFile = path.relative(dist, f).split(path.sep).join('/');
    const html = read(f);
    problems.push(...checkPage(html, { url: urlOf(relFile), relFile, entryCss, deployment, commerce, exists, redirect, origin, amounts: configAmounts() }));
    const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
    if (og) {
      const p = og.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
      if (!exists(p)) ogMissing.add(p);
    }
  }
  if (ogMissing.size) warnings.push(`share images named by the pages but not in the build yet (npm run og writes them into public/og/): ${[...ogMissing].sort().join(', ')}`);

  // Across the build
  const secrets = Object.entries(env).filter(([k, v]) => SECRET_NAME.test(k) && typeof v === 'string' && v.length >= 8);
  for (const f of files.filter((x) => TEXT_FILE.test(x))) {
    const text = read(f);
    const relFile = path.relative(dist, f).split(path.sep).join('/');
    if (/navigator\s*\.\s*bluetooth/.test(text)) problems.push(`${relFile}: navigator.bluetooth (04 §3.1)`);
    for (const [k, v] of secrets) if (text.includes(v)) problems.push(`${relFile}: contains the value of the environment variable ${k}`);
  }
  const robots = path.join(dist, 'robots.txt');
  if (!fs.existsSync(robots)) problems.push('robots.txt is missing');
  else {
    const r = read(robots);
    if (deployment === 'production' && !(/Disallow: \/api\//.test(r) && /Sitemap: /.test(r))) problems.push('robots.txt on a production build must disallow /api/ and name the sitemap');
    if (deployment !== 'production' && !/^Disallow: \/$/m.test(r)) problems.push('robots.txt outside production must disallow everything');
  }
  if (!fs.existsSync(path.join(dist, 'sitemap.xml'))) problems.push('sitemap.xml is missing');
  if (!fs.existsSync(path.join(dist, '404.html'))) problems.push('404.html is missing');
  if (!fs.existsSync(path.join(dist, 'recover.js'))) problems.push('recover.js is missing (public/recover.js)');
  return { problems, warnings, stats: { pages: pages.length, dist } };
}

if (isMain(import.meta.url)) {
  const result = checkDist();
  process.exitCode = report('check_dist', { ...result, summary: `${result.stats.pages} HTML files in ${result.stats.dist ? path.relative(ROOT, result.stats.dist) || result.stats.dist : '?'}.` });
}
