// QA: full-page screenshots of every page in both languages (07 §13.2) at 320, 360, 390, 412, 768, 1024,
// 1280, 1440 and 1920 px, plus reduced motion and forced colours at 390 and 1280 px, and the 404.
// Files: <out>/shots/<lang>/<page>-<width>[-reduced|-forced].jpg (JPEG quality 70).
//
// The page is scrolled to the bottom first, so blocks that reveal on scroll are in their end state.
// Fails on: a page that does not load or answers an unexpected status (the 404 views must answer 404), and a
// blank screenshot (a single colour). Also, at 390 and 1440 px (03 §2.3 "Test"): never two primary actions in
// one view. A primary is .btn--primary or [data-primary], plus the header action while the header is lit.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, scrollThrough, evalWith, pool, slugOf } from './lib/browser.mjs';
import { WIDTHS, STATE_SHOT_WIDTHS, PRIMARY_WIDTHS } from './config.mjs';

const require = createRequire(import.meta.url);
let sharp = null;
try { sharp = require('sharp'); } catch { sharp = null; }

/** Runs in the page: the primary actions at least half in view. */
export function visiblePrimaries(qa) {
  const set = new Set(document.querySelectorAll('.btn--primary, [data-primary]'));
  const lit = document.querySelector('header.hdr--lit .hdr__act');
  if (lit) set.add(lit);
  // Shown means below the sticky header's bottom edge, except for the header's own action (request adapter-003;
  // src/lib/view.js leaves the same strip out of "in view").
  const hdr = document.querySelector('header.hdr');
  const top = hdr && getComputedStyle(hdr).position !== 'static' ? hdr.getBoundingClientRect().bottom : 0;
  const out = [];
  for (const el of set) {
    if (!qa.rendered(el) || qa.visuallyHidden(el)) continue;
    if (Number(getComputedStyle(el).opacity) < 0.05) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || !qa.inViewport(r)) continue;
    const from = el.closest('header.hdr') ? 0 : top;
    const shown = Math.min(r.bottom, innerHeight) - Math.max(r.top, from);
    if (shown < r.height / 2) continue;
    out.push(`${qa.path(el)} "${qa.excerpt(el, 30)}"`);
  }
  return out;
}

/** Scrolls down half a viewport at a time and returns the views with more than one primary. */
async function primariesPerView(page) {
  const problems = [];
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = await page.evaluate(() => window.innerHeight);
  for (let y = 0; ; y += Math.round(vh / 2)) {
    const top = Math.min(y, Math.max(0, height - vh));
    await page.evaluate((t) => window.scrollTo(0, t), top);
    await page.waitForTimeout(180);
    const seen = await evalWith(page, visiblePrimaries);
    if (seen.length > 1) problems.push({ scrollY: top, primaries: seen });
    if (top >= height - vh) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return problems;
}

async function isBlank(buf) {
  if (!sharp) return null;
  const { channels } = await sharp(buf).stats();
  return channels.slice(0, 3).every((c) => c.stdev < 1.5);
}

export async function run(ctx, result) {
  const widths = ctx.opts.widths ?? WIDTHS;
  const views = ctx.views();
  const jobs = [];
  for (const v of views) {
    for (const w of widths) jobs.push({ v, w, variant: 'default' });
    for (const w of STATE_SHOT_WIDTHS) {
      jobs.push({ v, w, variant: 'reduced' });
      jobs.push({ v, w, variant: 'forced' });
    }
  }
  if (!sharp) result.note('sharp is not installed (npm --prefix tools install), so blank screenshots were not detected.');
  const dir = path.join(ctx.outDir, 'shots');
  const shots = await pool(jobs, ctx.opts.concurrency, async ({ v, w, variant }) => {
    const file = path.join(dir, v.lang, `${slugOf(v.url)}-${w}${variant === 'default' ? '' : `-${variant}`}.jpg`);
    const o = await openPage(ctx, v.url, {
      width: w,
      waitUntil: 'load',
      reducedMotion: variant === 'reduced' ? 'reduce' : 'no-preference',
      forcedColors: variant === 'forced' ? 'active' : 'none',
    });
    try {
      const expected = v.expectStatus ?? 200;
      if (o.navError) {
        result.fail(v.url, `${variant} shot: could not load: ${o.navError}`, undefined, w);
        return { url: v.url, width: w, variant, error: o.navError };
      }
      if (o.status !== expected) result.fail(v.url, `${variant} shot: status ${o.status} (expected ${expected})`, undefined, w);
      await settle(o.page);
      let primaries = null;
      if (variant === 'default' && PRIMARY_WIDTHS.includes(w)) {
        primaries = await primariesPerView(o.page);
        for (const p of primaries) result.fail(v.url, `${p.primaries.length} primary actions in one view at scrollY ${p.scrollY}: ${p.primaries.join(', ')}`, p, w);
      }
      await scrollThrough(o.page);
      await o.page.waitForTimeout(300);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const height = await o.page.evaluate(() => document.documentElement.scrollHeight);
      if (height > 16000) result.warn(v.url, `${variant} shot: the page is ${height} px tall; Chrome may cut a screenshot above 16,000 px`, undefined, w);
      const buf = await o.page.screenshot({ path: file, type: 'jpeg', quality: 70, fullPage: true });
      const blank = await isBlank(buf);
      if (blank) result.fail(v.url, `${variant} shot is blank (one colour): ${path.relative(ctx.outDir, file)}`, undefined, w);
      return { url: v.url, width: w, variant, status: o.status, height, blank, file: path.relative(ctx.outDir, file).split(path.sep).join('/'), primaryProblems: primaries?.length ?? null };
    } finally {
      await o.close();
    }
  });
  result.data = { widths, stateWidths: STATE_SHOT_WIDTHS, primaryWidths: PRIMARY_WIDTHS, shots };
  const taken = shots.filter((s) => s.file).length;
  result.summary = `${taken} of ${jobs.length} screenshots in ${path.relative(ctx.outDir, dir) || 'shots'}/; one-primary check at ${PRIMARY_WIDTHS.join(' and ')} px`;
}

if (isMain(import.meta.url)) standalone('shots', run);
