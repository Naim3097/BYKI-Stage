// QA: links (07 §13.2; ruling C7) on every page of the build in both languages, plus the 404 page.
//
// Static, from the built HTML (no network):
// - every internal link reaches something: a page (cleanUrls, case-exact as on Vercel), a file, or a
//   vercel.json redirect whose destination exists; /api links are left to the live checks;
// - no internal link ends in "/" or has capitals (they would cost a redirect or a 404);
// - a link stays in its page's language, unless it is a language switch (it has hreflang or lang);
// - a fragment's target exists on the target page. A fragment that is not there is tried in the browser,
//   because a page may answer an old fragment with an alias after hydration (src/App.jsx).
// External links are listed in links.json and never requested (nothing outward).
// In the browser:
// - the menu, opened at 390 px on Home in both languages: every link in it reaches a page;
// - ruling C7: every kept anchor of 03 §1.4 and §3.2 (config.mjs KEPT_ANCHORS) still resolves in both
//   languages, as a section id or a router alias, and config.mjs ALIASES land where 03 says.
import fs from 'node:fs';
import path from 'node:path';
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, resolveFragment, pool } from './lib/browser.mjs';
import { anchorsOf, idsOf, fileForPath, langOfUrl } from './lib/html.mjs';
import { KEPT_ANCHORS, ALIASES } from './config.mjs';

const SKIP_SCHEMES = /^(mailto|tel|sms|whatsapp|intent|geo):/i;

export async function run(ctx, result) {
  if (!ctx.buildDir || !fs.existsSync(ctx.buildDir)) {
    result.skip('links', 'no build folder to read (--build-dir)');
    result.skippedAll = true;
    return;
  }
  const site = new URL(ctx.base);
  const redirects = new Map((ctx.vercel.redirects ?? []).filter((r) => !/[:(*]/.test(r.source)).map((r) => [r.source, r.destination]));
  const htmlCache = new Map();
  const htmlOf = (file) => {
    if (!htmlCache.has(file)) htmlCache.set(file, fs.readFileSync(path.join(ctx.buildDir, file), 'utf8'));
    return htmlCache.get(file);
  };
  /** Where an internal path ends: { file, via } or null. */
  const resolvePath = (p) => {
    const file = fileForPath(ctx.buildDir, p);
    if (file) return { file, path: p };
    if (redirects.has(p)) {
      const dest = redirects.get(p);
      const destPath = dest.split('#')[0].split('?')[0];
      const f = fileForPath(ctx.buildDir, destPath);
      return f ? { file: f, path: destPath, via: p, hash: dest.includes('#') ? dest.slice(dest.indexOf('#')) : '' } : null;
    }
    return null;
  };

  const sources = [
    ...ctx.pageList.pages.map((p) => ({ url: p.url, file: p.file, lang: p.lang })),
    ...(fileForPath(ctx.buildDir, '/404.html') ? [{ url: '/404', file: '404.html', lang: null }] : []),
  ];
  const external = new Map();
  const toBrowser = new Map(); // "path#hash" -> [where it was linked from]
  let checked = 0;

  for (const s of sources) {
    const html = htmlOf(s.file);
    const ownIds = idsOf(html);
    for (const a of anchorsOf(html)) {
      const href = a.href.trim();
      if (!href || SKIP_SCHEMES.test(href)) continue;
      checked += 1;
      if (/^javascript:/i.test(href)) { result.fail(s.url, `link "${a.text}" uses a javascript: URL`); continue; }
      let u;
      try { u = new URL(href, new URL(s.url === '/404' ? '/qa-no-such-page' : s.url, site)); } catch { result.fail(s.url, `link "${a.text}" has an invalid href "${href}"`); continue; }
      if (u.origin !== site.origin) {
        if (/^https?:$/.test(u.protocol)) (external.get(u.href) ?? external.set(u.href, []).get(u.href)).push(s.url);
        continue;
      }
      const page = s.url === '/404' ? null : s.url;
      const where = `${s.url}: link "${a.text}" (${href})`;
      if (href.startsWith('#')) {
        const id = decodeURIComponent(href.slice(1));
        if (id && !ownIds.has(id)) {
          const key = `${s.url === '/404' ? '/' : s.url}#${id}`;
          (toBrowser.get(key) ?? toBrowser.set(key, []).get(key)).push(where);
        }
        continue;
      }
      if (u.pathname.startsWith('/api')) continue;
      if (u.pathname.length > 1 && u.pathname.endsWith('/')) result.fail(page ?? s.url, `${where} ends in "/" (a 308 on every click)`);
      if (/[A-Z]/.test(u.pathname)) result.fail(page ?? s.url, `${where} has capitals (Vercel paths are case-sensitive)`);
      const target = resolvePath(u.pathname.replace(/\/+$/, '') || '/');
      if (!target) { result.fail(page ?? s.url, `${where} goes nowhere: no page, file or redirect for ${u.pathname}`); continue; }
      if (s.lang && !a.hreflang && !a.lang && target.file.endsWith('.html') && !target.file.startsWith('404')) {
        const tl = langOfUrl(target.path);
        if (tl !== s.lang) result.fail(page, `${where} leads to the ${tl === 'ms' ? 'Malay' : 'English'} page ${target.path} from an ${s.lang === 'ms' ? 'Malay' : 'English'} page (no hreflang or lang, so not a language switch)`);
      }
      const hash = u.hash || target.hash || '';
      if (hash.length > 1 && target.file.endsWith('.html')) {
        const id = decodeURIComponent(hash.slice(1));
        if (!idsOf(htmlOf(target.file)).has(id)) {
          const key = `${target.path}#${id}`;
          (toBrowser.get(key) ?? toBrowser.set(key, []).get(key)).push(where);
        }
      }
    }
  }

  // Browser: fragments not in the HTML (aliases), kept anchors (C7), and the configured aliases.
  const kept = [];
  for (const [en, ids] of Object.entries(KEPT_ANCHORS)) {
    for (const p of [en, en === '/' ? '/ms' : `/ms${en}`]) {
      const info = ctx.pageInfo(p);
      if (!info) { result.fail(p, `ruling C7: the page ${p} does not exist, so its kept anchors cannot resolve`); continue; }
      const ids0 = idsOf(htmlOf(info.file));
      for (const id of ids) {
        if (ids0.has(id)) { kept.push({ url: `${p}#${id}`, how: 'id' }); continue; }
        const key = `${p}#${id}`;
        (toBrowser.get(key) ?? toBrowser.set(key, []).get(key)).push(`ruling C7 kept anchor ${key}`);
      }
    }
  }
  const aliasJobs = ALIASES.flatMap((al) => [al, { from: al.from.replace(/^\//, '/ms/'), to: al.to.map((t) => `/ms${t}`) }]);
  const jobs = [...[...toBrowser.entries()].map(([key, from]) => ({ kind: 'fragment', key, from })), ...aliasJobs.map((al) => ({ kind: 'alias', al }))];
  // resolveFragment reads the address once the page is quiet; when its 5 s wait ran out, a failure says so.
  const busy = (r) => (r.quiet === false ? `; read when the ${(r.waited / 1000).toFixed(1)} s wait for a quiet page ran out` : '');
  const browser = await pool(jobs, ctx.opts.concurrency, async (job) => {
    if (job.kind === 'fragment') {
      const r = await resolveFragment(ctx, job.key);
      const page = job.key.split('#')[0];
      if (r.error) result.fail(page, `${job.key} could not load: ${r.error}`);
      else if (!r.exists) result.fail(page, `${job.key} does not resolve (no id, no alias; lands on ${r.final}${busy(r)}); linked from ${job.from.slice(0, 3).join('; ')}${job.from.length > 3 ? ` and ${job.from.length - 3} more` : ''}`, { from: job.from, ...r });
      else kept.push({ url: job.key, how: r.final === job.key ? 'id after hydration' : `alias to ${r.final}` });
      return { key: job.key, ...r };
    }
    const r = await resolveFragment(ctx, job.al.from);
    const page = job.al.from.split('#')[0];
    if (r.error) result.fail(page, `alias ${job.al.from} could not load: ${r.error}`);
    else if (!job.al.to.includes(r.final) || !r.exists) result.fail(page, `alias ${job.al.from} lands on ${r.final}${r.exists ? '' : ' (target missing)'}, expected ${job.al.to.join(' or ')} (03 §3.2; ruling C7${busy(r)})`, r);
    return { alias: job.al.from, ...r };
  });

  // Browser: the menu's links on Home, both languages.
  const menu = [];
  for (const start of ['/', '/ms'].filter((u) => ctx.pageInfo(u))) {
    const o = await openPage(ctx, start, { width: 390, waitUntil: 'load' });
    try {
      if (o.navError) continue;
      await settle(o.page);
      const btn = o.page.locator('button.hdr__menu').filter({ visible: true }).first();
      if (!(await btn.count())) { result.skip(`${start}: menu links`, 'no menu button at 390 px'); continue; }
      await btn.click();
      await o.page.waitForTimeout(300);
      const hrefs = await o.page.locator('#menu a[href]').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim().slice(0, 40), hreflang: a.getAttribute('hreflang'), lang: a.getAttribute('lang') })));
      for (const h of hrefs) {
        const u = new URL(h.href, new URL(start, site));
        if (u.origin !== site.origin) continue;
        const t = resolvePath(u.pathname.replace(/\/+$/, '') || '/');
        if (!t) result.fail(start, `menu link "${h.text}" (${h.href}) goes nowhere`);
        else if (!h.hreflang && !h.lang && langOfUrl(t.path) !== langOfUrl(start)) result.fail(start, `menu link "${h.text}" (${h.href}) leaves the page's language`);
      }
      menu.push({ start, links: hrefs.length });
    } finally {
      await o.close();
    }
  }

  result.data = { checked, external: [...external.entries()].map(([url, from]) => ({ url, from: [...new Set(from)] })), browser, kept, menu };
  result.summary = `${checked} links on ${sources.length} pages; ${toBrowser.size} fragments tried in the browser; ${aliasJobs.length} aliases; ${external.size} external links listed, not requested`;
}

if (isMain(import.meta.url)) standalone('links', run);
