// QA: prerender, hydration and the client router (07 §13.2, from the prototype's tools/qa/hydration.mjs;
// 07 §3.2, §4.8, §4.9, §10.1).
//
// Every page, both languages:
// - with JavaScript: it hydrates (React's root appears within 6 s), logs no "hydration" line, and keeps the
//   prerendered title and <html lang>;
// - without JavaScript: the H1 is there and visible, <html lang> is right, [data-reveal] blocks are visible,
//   the Menu link falls back to #footer, and images in the first view load. The 404 is checked here too.
// Navigation (1280 px header links and 390 px menu): no reload, the new title, focus on the H1, the top of the
// page, and Back restores the scroll position. The language switch keeps the path, query and fragment.
// A fragment in the address puts its target in view below the header on load.
// Reduced motion shows every [data-reveal] block at once; with motion, a block in the first view has is-in and
// one below the fold gets it when scrolled into view, at 390 and 1280 px. Blocks with no box at a width
// (display none) are left out. Skipped while no page has [data-reveal] blocks.
import fs from 'node:fs';
import path from 'node:path';
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, evalWith, pool, newContext, mouseClick } from './lib/browser.mjs';
import { idsOf } from './lib/html.mjs';

const HYDRATION = /hydrat|did not match|Minified React error #(418|419|421|422|423|425)/i;

/** Runs in the page (JavaScript off or on): what the first render shows. */
export function firstRender(qa) {
  const h1s = Array.from(document.querySelectorAll('h1'));
  const h1 = h1s[0];
  const reveal = Array.from(document.querySelectorAll('[data-reveal]'));
  const imgs = Array.from(document.images).filter((i) => qa.inViewport(i.getBoundingClientRect()) && i.loading !== 'lazy');
  return {
    lang: document.documentElement.lang,
    title: document.title,
    h1Count: h1s.length,
    h1: h1 ? qa.excerpt(h1, 60) : null,
    h1Visible: Boolean(h1 && qa.rendered(h1) && h1.getBoundingClientRect().height > 0),
    // A block with no box at this width (display none by design) is skipped; opacity or visibility hiding is not.
    hiddenReveal: reveal.filter((e) => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; const cs = getComputedStyle(e); return Number(cs.opacity) < 0.99 || cs.visibility === 'hidden'; }).map((e) => qa.path(e)).slice(0, 5),
    reveal: reveal.length,
    menuFallback: Boolean(document.querySelector('a.hdr__menu[href="#footer"]')),
    hasNav: Boolean(document.querySelector('.hdr__nav')),
    footer: Boolean(document.getElementById('footer')),
    blocks: { en: document.querySelectorAll('main [lang="en"]').length, ms: document.querySelectorAll('main [lang="ms"]').length },
    brokenImages: imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.currentSrc || i.src).slice(0, 5),
  };
}

const marker = (page) => page.evaluate(() => window.__qaMarker === 1).catch(() => false);
const where = (page) => page.evaluate(() => ({ path: location.pathname, search: location.search, hash: location.hash, lang: document.documentElement.lang, title: document.title, y: Math.round(window.scrollY), focus: document.activeElement ? document.activeElement.tagName : null }));

async function makeTall(page) {
  await page.evaluate(() => {
    window.__qaMarker = 1;
    if (document.documentElement.scrollHeight < window.innerHeight + 1200) document.body.style.minHeight = `${window.innerHeight + 1600}px`;
  });
}

export async function run(ctx, result) {
  const views = ctx.views();
  const titleOf = (url) => ctx.pageInfo(url)?.title ?? null;
  const counts = { hydrated: 0, noJs: 0, nav: 0 };

  // 1. Every page with and without JavaScript.
  const pages = await pool(views, ctx.opts.concurrency, async (v) => {
    const row = { url: v.url };
    if (!v.lost) {
      const o = await openPage(ctx, v.url, { width: 390 });
      try {
        if (o.navError) { result.fail(v.url, `could not load: ${o.navError}`); return row; }
        const { hydrated } = await settle(o.page, { pause: 250 });
        row.hydrated = hydrated;
        if (!hydrated) result.fail(v.url, 'did not hydrate within 6 s');
        else counts.hydrated += 1;
        const lines = o.events.console.filter((m) => HYDRATION.test(m.text)).map((m) => m.text.slice(0, 200));
        for (const l of lines) result.fail(v.url, `hydration: ${l}`);
        const s = await where(o.page);
        if (s.lang !== v.lang) result.fail(v.url, `<html lang="${s.lang}"> after hydration`);
        if (titleOf(v.url) && s.title !== titleOf(v.url)) result.fail(v.url, `title after hydration is "${s.title}", prerendered "${titleOf(v.url)}"`);
      } finally {
        await o.close();
      }
    }
    const n = await openPage(ctx, v.url, { width: 390, javaScriptEnabled: false, waitUntil: 'load' });
    try {
      if (n.navError) { result.fail(v.url, `without JavaScript: could not load: ${n.navError}`); return row; }
      const f = await evalWith(n.page, firstRender);
      row.noJs = f;
      counts.noJs += 1;
      if (v.lost) {
        if (!f.blocks.en || !f.blocks.ms) result.fail(v.url, `without JavaScript: the 404 needs an English block (lang="en") and a Malay block (lang="ms"); found en ${f.blocks.en}, ms ${f.blocks.ms}`);
      } else if (f.lang !== v.lang) result.fail(v.url, `without JavaScript: <html lang="${f.lang}">`);
      if (f.h1Count !== 1 || !f.h1Visible) result.fail(v.url, `without JavaScript: ${f.h1Count} <h1>${f.h1Count && !f.h1Visible ? ', not visible' : ''}`);
      if (f.hiddenReveal.length) result.fail(v.url, `without JavaScript: [data-reveal] blocks are not visible: ${f.hiddenReveal.join(', ')}`);
      if (f.hasNav && (!f.menuFallback || !f.footer)) result.fail(v.url, 'without JavaScript: the Menu link does not fall back to #footer');
      if (f.brokenImages.length) result.fail(v.url, `without JavaScript: images in the first view did not load: ${f.brokenImages.join(', ')}`);
    } finally {
      await n.close();
    }
    return row;
  });

  // 2. Client navigation: header links at 1280 px.
  const starts = ['/', '/ms', '/adapter', '/ms/adapter'].filter((u) => ctx.pageInfo(u) && !ctx.pageInfo(u).lost);
  const nav = [];
  for (const start of starts) {
    const o = await openPage(ctx, start, { width: 1280 });
    try {
      if (o.navError) { result.fail(start, `navigation test: could not load: ${o.navError}`); continue; }
      await settle(o.page);
      await makeTall(o.page);
      await o.page.evaluate(() => window.scrollTo(0, 600));
      await o.page.waitForTimeout(200);
      const link = o.page.locator('.hdr__nav a').filter({ visible: true });
      const hrefs = await link.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      const i = hrefs.findIndex((h) => h && h !== start);
      if (i < 0) { result.skip(`${start}: header navigation`, 'no visible header link to another page'); continue; }
      const target = hrefs[i];
      await mouseClick(o.page, link.nth(i));
      await o.page.waitForURL((u) => u.pathname === target, { timeout: 8000 }).catch(() => {});
      await o.page.waitForTimeout(400);
      const after = await where(o.page);
      const kept = await marker(o.page);
      const row = { start, target, after, kept };
      if (after.path !== target) result.fail(start, `clicking the header link to ${target} ended on ${after.path}`);
      if (!kept) result.fail(start, `clicking the header link to ${target} reloaded the page (client navigation expected)`);
      if (titleOf(target) && after.title !== titleOf(target)) result.fail(start, `after navigating to ${target} the title is "${after.title}", expected "${titleOf(target)}"`);
      if (after.focus !== 'H1') result.fail(start, `after navigating to ${target} focus is on ${after.focus}, not the H1 (07 §3.2)`);
      if (after.y > 2) result.fail(start, `after navigating to ${target} the page is scrolled to ${after.y}, not the top`);
      await o.page.goBack();
      await o.page.waitForURL((u) => u.pathname === start, { timeout: 8000 }).catch(() => {});
      await o.page.waitForTimeout(400);
      const back = await where(o.page);
      row.back = back;
      if (back.path !== start) result.fail(start, `Back from ${target} ended on ${back.path}`);
      if (!(await marker(o.page))) result.fail(start, `Back from ${target} reloaded the page`);
      if (Math.abs(back.y - 600) > 3) result.fail(start, `Back from ${target} restored scroll ${back.y}, expected 600`);
      if (titleOf(start) && back.title !== titleOf(start)) result.fail(start, `Back from ${target}: title "${back.title}"`);
      nav.push(row);
      counts.nav += 1;
    } finally {
      await o.close();
    }
  }

  // 3. The phone menu navigates and closes (390 px).
  for (const start of starts.slice(0, 2)) {
    const o = await openPage(ctx, start, { width: 390 });
    try {
      if (o.navError) continue;
      await settle(o.page);
      await o.page.evaluate(() => { window.__qaMarker = 1; });
      const btn = o.page.locator('button.hdr__menu').filter({ visible: true }).first();
      if (!(await btn.count())) { result.skip(`${start}: phone menu`, 'no visible menu button at 390 px'); continue; }
      await mouseClick(o.page, btn);
      await o.page.waitForTimeout(350);
      const links = o.page.locator('#menu a.sheet__link').filter({ visible: true });
      const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      const i = hrefs.findIndex((h) => h && h !== start);
      if (i < 0) { result.fail(start, 'the open menu shows no link to another page'); continue; }
      await mouseClick(o.page, links.nth(i));
      await o.page.waitForURL((u) => u.pathname === hrefs[i], { timeout: 8000 }).catch(() => {});
      await o.page.waitForTimeout(400);
      const after = await where(o.page);
      const menuOpen = await o.page.evaluate(() => { const m = document.getElementById('menu'); return Boolean(m && !m.hidden && m.getClientRects().length); });
      if (after.path !== hrefs[i]) result.fail(start, `menu link to ${hrefs[i]} ended on ${after.path}`);
      if (!(await marker(o.page))) result.fail(start, `menu link to ${hrefs[i]} reloaded the page`);
      if (menuOpen) result.fail(start, `the menu stays open after navigating to ${hrefs[i]}`);
      if (after.focus !== 'H1') result.fail(start, `after the menu link to ${hrefs[i]} focus is on ${after.focus}, not the H1`);
      nav.push({ start, via: 'menu', target: hrefs[i], after, menuOpen });
    } finally {
      await o.close();
    }
  }

  // 4. The language switch keeps path, query and fragment (1280 and 390 px), both ways.
  const adapterHtml = ctx.buildDir && ctx.pageInfo('/adapter')?.file ? fs.readFileSync(path.join(ctx.buildDir, ctx.pageInfo('/adapter').file), 'utf8') : '';
  const sample = idsOf(adapterHtml).has('order') ? { path: '/adapter', hash: '#order' } : { path: '/', hash: '#main' };
  const switches = [];
  for (const w of [1280, 390]) {
    const from = `${sample.path}?qa=1${sample.hash}`;
    const o = await openPage(ctx, from, { width: w });
    try {
      if (o.navError) { result.fail(sample.path, `language switch: could not load ${from}: ${o.navError}`); continue; }
      await settle(o.page);
      await o.page.evaluate(() => { window.__qaMarker = 1; });
      const twinPath = sample.path === '/' ? '/ms' : `/ms${sample.path}`;
      for (const [expectPath, expectLang] of [[twinPath, 'ms'], [sample.path, 'en']]) {
        const link = o.page.locator('.hdr__lang').filter({ visible: true }).first();
        if (!(await link.count())) { result.fail(sample.path, `no visible language link at ${w} px`); break; }
        await mouseClick(o.page, link);
        await o.page.waitForURL((u) => u.pathname === expectPath, { timeout: 8000 }).catch(() => {});
        await o.page.waitForTimeout(400);
        const s = await where(o.page);
        switches.push({ width: w, expectPath, ...s });
        if (s.path !== expectPath) result.fail(sample.path, `language switch at ${w} px went to ${s.path}, expected ${expectPath}`);
        if (s.search !== '?qa=1') result.fail(sample.path, `language switch at ${w} px lost the query (now "${s.search}")`);
        if (s.hash !== sample.hash) result.fail(sample.path, `language switch at ${w} px lost the fragment (now "${s.hash}")`);
        if (s.lang !== expectLang) result.fail(sample.path, `language switch at ${w} px: <html lang="${s.lang}">, expected ${expectLang}`);
      }
      if (!(await marker(o.page))) result.warn(sample.path, `the language switch at ${w} px reloaded the page (client navigation keeps state)`);
    } finally {
      await o.close();
    }
  }

  // 5. A fragment in the address: the target is in view below the header after load.
  const frag = [];
  for (const v of ctx.pages.filter((p) => p.path === sample.path)) {
    const o = await openPage(ctx, `${v.url}${sample.hash}`, { width: 390 });
    try {
      if (o.navError) continue;
      await settle(o.page, { pause: 400 });
      const pos = await o.page.evaluate((id) => {
        const t = document.getElementById(id);
        const h = document.querySelector('header');
        if (!t) return null;
        const r = t.getBoundingClientRect();
        return { top: Math.round(r.top), header: h ? Math.round(h.getBoundingClientRect().bottom) : 0, vh: innerHeight };
      }, sample.hash.slice(1));
      frag.push({ url: v.url, ...pos });
      if (!pos) result.fail(v.url, `${sample.hash} does not exist`);
      else if (pos.top < pos.header - 1 || pos.top > pos.vh / 2) result.fail(v.url, `on load with ${sample.hash}, its target sits at y=${pos.top} (header ends at ${pos.header})`);
    } finally {
      await o.close();
    }
  }

  // 6. Reveal: reduced motion shows everything at once; with motion, blocks below the fold reveal on scroll.
  const revealPages = ctx.pages.filter((p) => p.reveal > 0);
  let revealViews = 0;
  let revealBlocks = 0;
  if (!revealPages.length) {
    result.skip('reduced motion and reveal', 'no page has [data-reveal] blocks yet');
  }
  // Both widths: a block may lay out at one width only (the demo phone's light image is display none below
  // 768 px). The 420 px tall window puts most blocks below the fold.
  for (const v of revealPages.slice(0, 6)) {
    for (const width of [390, 1280]) {
      const o = await openPage(ctx, v.url, { width, reducedMotion: 'reduce' });
      try {
        if (!o.navError) {
          await settle(o.page, { pause: 300 });
          // A block with no box at this width (display none) is skipped.
          const hidden = await o.page.evaluate(() => Array.from(document.querySelectorAll('[data-reveal]')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).filter((e) => Number(getComputedStyle(e).opacity) < 0.99 || (document.documentElement.classList.contains('js-reveal') && !e.classList.contains('is-in'))).length);
          if (hidden) result.fail(v.url, `with reduced motion, ${hidden} [data-reveal] blocks are not shown at once`, null, width);
        }
      } finally {
        await o.close();
      }
      const context = await newContext(ctx, { width, height: 420 });
      const m = await openPage(ctx, v.url, { context });
      try {
        if (m.navError) continue;
        await settle(m.page, { pause: 300 });
        const probe = await m.page.evaluate(() => {
          // Only blocks with a box count: one that is display none at this width is in no view at all.
          const all = Array.from(document.querySelectorAll('[data-reveal]')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
          const inView = all.filter((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
          const below = all.find((e) => e.getBoundingClientRect().top > innerHeight + 40);
          if (below) below.setAttribute('data-qa-below', '');
          return { blocks: all.length, inViewNotIn: inView.filter((e) => !e.classList.contains('is-in')).length, below: Boolean(below), belowIn: below ? below.classList.contains('is-in') : null };
        });
        revealViews += 1;
        revealBlocks += probe.blocks;
        if (probe.inViewNotIn) result.fail(v.url, `${probe.inViewNotIn} [data-reveal] blocks in the first view did not get is-in`, null, width);
        if (probe.below) {
          if (probe.belowIn) result.warn(v.url, 'a [data-reveal] block below the fold already had is-in before scrolling', null, width);
          await m.page.evaluate(() => document.querySelector('[data-qa-below]').scrollIntoView({ block: 'center' }));
          await m.page.waitForTimeout(900);
          const after = await m.page.evaluate(() => { const e = document.querySelector('[data-qa-below]'); return { in: e.classList.contains('is-in'), opacity: Number(getComputedStyle(e).opacity) }; });
          if (!after.in || after.opacity < 0.99) result.fail(v.url, `a [data-reveal] block scrolled into view is not revealed (is-in ${after.in}, opacity ${after.opacity})`, null, width);
        }
      } finally {
        await m.close();
      }
    }
  }

  result.data = { pages, navigation: nav, languageSwitch: switches, fragment: frag, revealPages: revealPages.map((p) => p.url), revealViews, revealBlocks };
  result.summary = `${counts.hydrated} pages hydrated, ${counts.noJs} rendered without JavaScript, ${counts.nav} navigation round trips, ${switches.length} language switches, ${revealViews} reveal views (${revealBlocks} blocks with a box)`;
}

if (isMain(import.meta.url)) standalone('hydration', run);
