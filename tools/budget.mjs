// The byte budgets (07 §14), the last step of npm run build. For every prerendered page in BUILD_DIR (or
// dist/) it measures what the first load needs, straight from the HTML:
//   - JS, gzip level 6 (Vite's figure): the entry script and every modulepreload;
//   - CSS, gzip: every stylesheet the page links (reported per route, ruling C14);
//   - preloaded fonts, bytes; and Inter on any route but /demo fails (ruling C6);
//   - the LCP image: the preloaded candidate a 412 px wide phone at DPR 3 picks;
//   - on /demo, the demo's own code and CSS.
// Limits and per-route exceptions: tools/budget.config.mjs. Node built-ins only.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { ROOT, walk, read, isMain } from './lib/files.mjs';
import { buildDirs } from './vite/env.mjs';
import * as defaultConfig from './budget.config.mjs';

const attrsOf = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
};
const linkTags = (html) => [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrsOf(m[0].slice(5)));
const scriptTags = (html) => [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => attrsOf(m[1]));

/** The page's URL from its file: index.html is '/', ms/adapter/index.html is '/ms/adapter'. */
export const urlOf = (relFile) => (relFile === 'index.html' ? '/' : `/${relFile.replace(/\/index\.html$/, '').replace(/\.html$/, '')}`);

/** The route id from the page root class "site p-<id>". */
export const routeOf = (html) => /class="site p-([a-z0-9-]+)/.exec(html)?.[1] ?? null;

/** The width a `sizes` list gives for a viewport width (px and vw; anything else counts as 100vw). */
export function slotWidth(sizes, viewport) {
  for (const part of String(sizes || '100vw').split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\(.*\))\s+(.+)$/.exec(part);
    const cond = m ? m[1] : null;
    const value = m ? m[2] : part;
    if (cond && !mediaMatches(cond, viewport)) continue;
    const px = /^(\d+(?:\.\d+)?)px$/.exec(value);
    if (px) return Number(px[1]);
    const vw = /^(\d+(?:\.\d+)?)vw$/.exec(value);
    if (vw) return (viewport * Number(vw[1])) / 100;
    return viewport;
  }
  return viewport;
}

/** min-width and max-width media conditions joined by "and", for a viewport width. */
export function mediaMatches(media, viewport) {
  if (!media) return true;
  return String(media).split(/\band\b/).every((c) => {
    const min = /min-width:\s*(\d+(?:\.\d+)?)px/.exec(c);
    const max = /max-width:\s*(\d+(?:\.\d+)?)px/.exec(c);
    if (min) return viewport >= Number(min[1]);
    if (max) return viewport <= Number(max[1]);
    return true;
  });
}

/** The candidate of a srcset a phone picks: the smallest at least slot × dpr wide, else the largest. */
export function pickCandidate(srcset, slot, dpr) {
  const list = String(srcset).split(',').map((s) => s.trim().split(/\s+/)).filter(([u, w]) => u && /^\d+w$/.test(w ?? ''))
    .map(([u, w]) => ({ url: u, w: parseInt(w, 10) })).sort((a, b) => a.w - b.w);
  if (!list.length) return null;
  return list.find((c) => c.w >= slot * dpr) ?? list[list.length - 1];
}

/** Files reachable from a manifest key through static imports (and dynamic ones, when asked). */
function reachable(manifest, key, dynamic, out = new Set()) {
  const m = manifest[key];
  if (!m || out.has(key)) return out;
  out.add(key);
  for (const k of m.imports ?? []) reachable(manifest, k, dynamic, out);
  if (dynamic) for (const k of m.dynamicImports ?? []) reachable(manifest, k, dynamic, out);
  return out;
}

export function measure({ root = ROOT, env = process.env, config = defaultConfig } = {}) {
  const dirs = buildDirs(root, env);
  const dist = dirs.client;
  if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error(`No prerendered pages in ${dist}. Run npm run build.`);
  const manifestFile = path.join(dist, '.vite', 'manifest.json');
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(read(manifestFile)) : {};
  const sizes = new Map();
  const file = (href) => path.join(dist, href.replace(/^\//, '').split(/[?#]/)[0]);
  const gz = (href) => {
    const key = `gz:${href}`;
    if (!sizes.has(key)) sizes.set(key, fs.existsSync(file(href)) ? gzipSync(fs.readFileSync(file(href)), { level: 6 }).length : NaN);
    return sizes.get(key);
  };
  const bytes = (href) => (fs.existsSync(file(href)) ? fs.statSync(file(href)).size : NaN);

  const { limits, heavyRoutes, interRoutes, lcpPhone, exceptions } = config;
  const problems = [];
  for (const e of exceptions) {
    if (!e?.reason?.trim() || !(e.budget in limits) || !e.route || !Number.isFinite(e.limit)) problems.push(`tools/budget.config.mjs: an exception needs route, budget (one of ${Object.keys(limits).join(', ')}), limit and reason: ${JSON.stringify(e)}`);
  }
  const limitFor = (route, budget) => exceptions.find((e) => e.route === route && e.budget === budget && e.reason?.trim())?.limit ?? limits[budget];

  const entryKey = 'index.html';
  const entryGraph = reachable(manifest, entryKey, false);
  const entryCss = new Set([...entryGraph].flatMap((k) => manifest[k]?.css ?? []).map((c) => `/${c}`));

  const rows = [];
  const pages = walk(dist, (f) => f.endsWith('.html')).map((f) => path.relative(dist, f).split(path.sep).join('/'));
  for (const relFile of pages) {
    const html = read(path.join(dist, relFile));
    const route = routeOf(html) ?? (relFile === '404.html' ? 'lost' : relFile.startsWith('admin/') ? 'admin' : null);
    const url = urlOf(relFile);
    const links = linkTags(html);
    const js = [...new Set([
      ...scriptTags(html).filter((s) => s.type === 'module' && s.src).map((s) => s.src),
      ...links.filter((l) => l.rel === 'modulepreload' && l.href).map((l) => l.href),
    ])];
    const css = [...new Set(links.filter((l) => l.rel === 'stylesheet' && l.href).map((l) => l.href))];
    const fonts = links.filter((l) => l.rel === 'preload' && l.as === 'font' && l.href).map((l) => l.href);
    const row = { url, route, js: js.reduce((s, h) => s + gz(h), 0), css: css.reduce((s, h) => s + gz(h), 0), fonts: fonts.reduce((s, h) => s + bytes(h), 0), lcp: 0 };

    for (const h of [...js, ...css, ...fonts]) if (!fs.existsSync(file(h))) problems.push(`${url}: ${h} is linked but not in the build`);

    // Inter only on /demo (ruling C6)
    if (!interRoutes.includes(route)) {
      for (const h of fonts) if (/inter/i.test(path.basename(h))) problems.push(`${url}: preloads Inter (${h}); only /demo may (ruling C6)`);
      for (const h of css) {
        const text = fs.existsSync(file(h)) ? read(file(h)) : '';
        for (const m of text.matchAll(/@font-face\s*\{[^}]*\}/gi)) if (/url\([^)]*inter[^)]*\)/i.test(m[0])) problems.push(`${url}: ${h} declares Inter (@font-face); only /demo's CSS may (ruling C6)`);
      }
    }

    // The LCP image a 412 px phone at DPR 3 picks
    const imagePreloads = links.filter((l) => l.rel === 'preload' && l.as === 'image');
    const phone = imagePreloads.find((l) => l.media && mediaMatches(l.media, lcpPhone.width)) ?? imagePreloads.find((l) => !l.media);
    if (phone) {
      const pick = phone.imagesrcset ? pickCandidate(phone.imagesrcset, slotWidth(phone.imagesizes, lcpPhone.width), lcpPhone.dpr) : phone.href ? { url: phone.href } : null;
      if (pick) {
        row.lcp = bytes(pick.url);
        row.lcpFile = pick.url;
      }
    }

    const heavy = heavyRoutes.includes(route);
    const checks = [
      ['js', row.js, limitFor(route, heavy ? 'jsHeavy' : 'js'), 'JS (gzip)'],
      ['css', row.css, limitFor(route, 'css'), 'CSS (gzip)'],
      ['fonts', row.fonts, limitFor(route, route === 'demo' ? 'fontsDemo' : 'fonts'), 'preloaded fonts'],
      ['lcp', row.lcp, limitFor(route, 'lcp'), `the LCP image${row.lcpFile ? ` ${row.lcpFile}` : ''}`],
    ];

    if (route === 'demo') {
      const demoKey = 'src/pages/Demo.jsx';
      const others = new Set([...entryGraph]);
      for (const k of Object.keys(manifest)) if (k.startsWith('src/pages/') && k !== demoKey) for (const x of reachable(manifest, k, true)) others.add(x);
      const own = [...reachable(manifest, demoKey, true)].filter((k) => !others.has(k) || k === demoKey);
      row.demoChunk = own.reduce((s, k) => s + gz(`/${manifest[k].file}`), 0);
      row.demoCss = css.filter((h) => !entryCss.has(h)).reduce((s, h) => s + gz(h), 0);
      checks.push(['demoChunk', row.demoChunk, limitFor(route, 'demoChunk'), "the demo's own code (gzip)"]);
      checks.push(['demoCss', row.demoCss, limitFor(route, 'demoCss'), "the demo's own CSS (gzip)"]);
    }
    for (const [, value, limit, label] of checks) {
      if (Number.isNaN(value)) continue;
      if (value > limit) problems.push(`${url}: ${label} is ${value.toLocaleString('en-US')} B, over ${limit.toLocaleString('en-US')} B (07 §14; exceptions in tools/budget.config.mjs)`);
    }
    rows.push(row);
  }
  rows.sort((a, b) => a.url.localeCompare(b.url));
  return { rows, problems, dist };
}

const pad = (s, n, right = false) => (right ? String(s).padStart(n) : String(s).padEnd(n));
const kb = (n) => (n ? n.toLocaleString('en-US') : '0');

export function formatTable(rows) {
  const head = `${pad('page', 26)} ${pad('route', 16)} ${pad('JS gz', 8, true)} ${pad('CSS gz', 8, true)} ${pad('fonts', 8, true)} ${pad('LCP img', 8, true)}`;
  const lines = rows.map((r) => `${pad(r.url, 26)} ${pad(r.route ?? '?', 16)} ${pad(kb(r.js), 8, true)} ${pad(kb(r.css), 8, true)} ${pad(kb(r.fonts), 8, true)} ${pad(kb(r.lcp), 8, true)}${r.demoChunk !== undefined ? `   demo code ${kb(r.demoChunk)}, demo CSS ${kb(r.demoCss)}` : ''}`);
  return [head, ...lines].join('\n');
}

if (isMain(import.meta.url)) {
  try {
    const { rows, problems } = measure();
    console.log(formatTable(rows));
    for (const p of problems) console.error(`  problem  ${p}`);
    if (problems.length) {
      console.error(`budget: ${problems.length} over budget.`);
      process.exitCode = 1;
    } else {
      const max = (k) => Math.max(...rows.map((r) => r[k] || 0)).toLocaleString('en-US');
      console.log(`budget: passed. ${rows.length} pages; largest JS ${max('js')} B, CSS ${max('css')} B, fonts ${max('fonts')} B, LCP image ${max('lcp')} B.`);
    }
  } catch (err) {
    console.error(`budget: ${err.message}`);
    process.exitCode = 1;
  }
}
