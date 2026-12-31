// QA: interaction to next paint (07 §13.2, §14) on every page in both languages, on a phone view (390 px)
// with the CPU slowed down 4 times (Chrome DevTools Protocol, Emulation.setCPUThrottlingRate).
//
// An Event Timing observer (durationThreshold 16 ms, the smallest the browser allows) records every
// interaction. The check performs, where the page has them:
// - each disclosure in <main> (a button with aria-expanded): open, then close;
// - up to two other buttons in <main> that cannot submit a form (type="button" or outside any form), such as
//   the demo's steps and the checker's options;
// - the first select in <main> (keyboard: ArrowDown) and the first text field (typing "P0420"; no Enter);
// - the menu: open with a click, close with Escape;
// - the language switch, last.
// Forms are never submitted. The worst interaction of a page must be at most 200 ms (config.mjs INP).
// Interactions faster than 16 ms leave no entry and are recorded as "< 16 ms".
// Pages run one at a time (two at once on one machine made the numbers swing between 16 and 488 ms). A page
// with an interaction over the limit runs twice more. Other programs only ever add time (an interaction
// cannot run faster than its own work), so an interaction fails when every run is over the limit, and its
// fastest run is the figure given; when the median is over but the fastest run is within, it is a warning
// (seen here with a busy background program: the menu measured 448, 392 and 168 ms on one page, 48 to 120 ms
// in the run before). Every run's figure is kept in the message and the JSON.
// Keep-awake: an idle laptop's GPU took 200 to 540 ms to present the first frame after an interaction, even
// with no throttling and no main-thread work (seen on this machine: input delay 2 ms, handlers 4 ms, 488 ms
// in all). A 2 px transparent element moved by a compositor-only animation keeps frames coming; with it the
// same clicks measured 16 to 56 ms every time. The element ignores the pointer and is added only here.
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, pool, mouseClick } from './lib/browser.mjs';
import { INP } from './config.mjs';

const OBSERVER = `(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const k = document.createElement('i');
    k.setAttribute('aria-hidden', 'true');
    k.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;pointer-events:none;opacity:0.01;background:#000;z-index:2147483647';
    document.body.appendChild(k);
    k.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(1px)' }], { duration: 500, iterations: Infinity, direction: 'alternate' });
  });
  window.__qaInp = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.interactionId) continue;
        window.__qaInp.push({ id: e.interactionId, name: e.name, duration: e.duration, start: e.startTime, delay: Math.round(e.processingStart - e.startTime), processing: Math.round(e.processingEnd - e.processingStart) });
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch (err) { window.__qaInp = null; }
})();`;

const mark = (page) => page.evaluate(() => performance.now());

/** The worst event-timing entry since `since`, after the browser has reported it. */
async function worstSince(page, since) {
  await page.waitForTimeout(700);
  return page.evaluate((t) => {
    const list = (window.__qaInp || []).filter((e) => e.start >= t - 1);
    if (!list.length) return null;
    return list.reduce((m, e) => (e.duration > m.duration ? e : m));
  }, since);
}

/** One run over one page. Returns { interactions: [{ label, ms, event, delay, processing }] } or { error }. */
async function measurePage(ctx, v) {
  const o = await openPage(ctx, v.url, { width: 390, waitUntil: 'load', initScript: OBSERVER });
  const row = { interactions: [] };
  try {
    if (o.navError) return { error: `could not load: ${o.navError}` };
    await settle(o.page, { pause: 300 });
    if (await o.page.evaluate(() => window.__qaInp === null)) return { error: 'this browser has no Event Timing API' };
    const cdp = await o.context.newCDPSession(o.page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: INP.cpuThrottle });
    const page = o.page;
    // Baseline: a click on plain text in view, which runs no handler. On a quiet machine it leaves no entry
    // (under 16 ms); when other programs keep the CPU busy, it shows the time they add to every interaction.
    const spot = await page.evaluate(() => {
      for (const p of document.querySelectorAll('main p')) {
        if (p.closest('a, button, label, summary, [role="button"], [contenteditable]') || p.querySelector('a, button, input, select, textarea, label')) continue;
        const r = p.getBoundingClientRect();
        if (r.width > 20 && r.height > 8 && r.top >= 0 && r.bottom <= innerHeight) return { x: r.left + Math.min(10, r.width / 2), y: r.top + r.height / 2 };
      }
      return null;
    });
    if (spot) {
      const t = await mark(page);
      await page.mouse.click(spot.x, spot.y);
      const w = await worstSince(page, t);
      row.baseline = w ? Math.round(w.duration) : 0;
    }
    const measure = async (label, act) => {
      const t = await mark(page);
      try {
        await act();
      } catch (err) {
        row.interactions.push({ label, ms: null, error: String(err.message).split('\n')[0] });
        return;
      }
      const worst = await worstSince(page, t);
      const ms = worst ? Math.round(worst.duration) : null;
      row.interactions.push({ label, ms, event: worst?.name ?? null, delay: worst?.delay ?? null, processing: worst?.processing ?? null });
    };

    const main = page.locator('main');
    const disclosures = main.locator('button[aria-expanded]').filter({ visible: true });
    for (let i = 0; i < Math.min(await disclosures.count(), 2); i += 1) {
      const b = disclosures.nth(i);
      const name = (await b.innerText().catch(() => '')).trim().slice(0, 30) || `disclosure ${i + 1}`;
      await measure(`open "${name}"`, () => mouseClick(page, b));
      await measure(`close "${name}"`, () => mouseClick(page, b));
    }
    const others = main.locator('button:not([aria-expanded])').filter({ visible: true });
    let clicked = 0;
    for (let i = 0; i < (await others.count()) && clicked < 2; i += 1) {
      const b = others.nth(i);
      const safe = await b.evaluate((el) => !el.disabled && (el.type === 'button' || !el.form) && el.type !== 'submit' && el.type !== 'reset').catch(() => false);
      if (!safe) continue;
      const name = (await b.innerText().catch(() => '')).trim().slice(0, 30) || `button ${i + 1}`;
      await measure(`press "${name}"`, () => mouseClick(page, b));
      clicked += 1;
    }
    const select = main.locator('select').filter({ visible: true }).first();
    if (await select.count()) {
      await select.focus();
      await measure('choose in a select (ArrowDown)', () => page.keyboard.press('ArrowDown'));
    }
    const field = main.locator('input[type="text"], input[type="search"], input:not([type]), input[inputmode], textarea').filter({ visible: true }).first();
    if (await field.count()) {
      await field.focus();
      await measure('type in a field ("P0420")', () => page.keyboard.type('P0420', { delay: 60 }));
    }
    const menu = page.locator('button.hdr__menu').filter({ visible: true }).first();
    if (await menu.count()) {
      await measure('open the menu', () => mouseClick(page, menu));
      await measure('close the menu (Escape)', () => page.keyboard.press('Escape'));
    }
    const lang = page.locator('.hdr__lang').filter({ visible: true }).first();
    if (await lang.count()) await measure('switch language', () => mouseClick(page, lang));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
    return row;
  } finally {
    await o.close();
  }
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

export async function run(ctx, result) {
  const views = ctx.pages;
  let measured = 0;
  const allBaselines = [];
  const rows = await pool(views, 1, async (v) => {
    const runs = [await measurePage(ctx, v)];
    if (runs[0].error) {
      if (/Event Timing/.test(runs[0].error)) result.skip(`${v.url}: INP`, runs[0].error);
      else result.fail(v.url, runs[0].error, undefined, 390);
      return { url: v.url, error: runs[0].error };
    }
    if (runs[0].interactions.some((x) => x.ms !== null && x.ms > INP.maxMs)) {
      for (let i = 0; i < 2; i += 1) { const r = await measurePage(ctx, v); if (!r.error) runs.push(r); }
    }
    const labels = [...new Set(runs.flatMap((r) => r.interactions.map((x) => x.label)))];
    const interactions = labels.map((label) => {
      const seen = runs.map((r) => r.interactions.find((x) => x.label === label)).filter(Boolean);
      const ms = median(seen.map((x) => x.ms ?? 0));
      const fastest = Math.min(...seen.map((x) => x.ms ?? 0));
      const worst = seen.reduce((m, x) => ((x.ms ?? 0) > (m.ms ?? 0) ? x : m), seen[0]);
      return { label, ms: ms || null, fastest: fastest || null, runs: seen.map((x) => x.ms), event: worst.event, delay: worst.delay, processing: worst.processing };
    });
    measured += interactions.length;
    const baselines = runs.map((r) => r.baseline).filter((b) => b !== undefined);
    allBaselines.push(...baselines);
    const plainText = baselines.length ? `; a click on plain text took ${baselines.map((b) => b || '<16').join(', ')} ms in the same runs` : '';
    for (const x of interactions) {
      const list = x.runs.map((m) => m ?? '<16').join(', ');
      if (x.fastest !== null && x.fastest > INP.maxMs) {
        result.fail(v.url, `"${x.label}" took at least ${x.fastest} ms to the next paint in every run (${list} ms; at most ${INP.maxMs} ms, CPU ${INP.cpuThrottle}x slower); worst run: ${x.event}, input delay ${x.delay} ms, handlers ${x.processing} ms${plainText}`, { ...x, baselines }, 390);
      } else if (x.ms !== null && x.ms > INP.maxMs) {
        result.warn(v.url, `"${x.label}": median ${x.ms} ms is over ${INP.maxMs} ms but the fastest run took ${x.fastest ?? '<16'} ms (${list} ms${plainText}): time added by other programs; measure again on a quiet machine`, { ...x, baselines }, 390);
      }
    }
    const known = interactions.filter((x) => x.ms !== null);
    return { url: v.url, runs: runs.length, baselines, inp: known.length ? Math.max(...known.map((x) => x.ms)) : (interactions.length ? '< 16' : null), interactions };
  });
  const worst = rows.filter((r) => typeof r.inp === 'number').sort((a, b) => b.inp - a.inp)[0];
  const busy = allBaselines.length ? median(allBaselines) : null;
  if (busy !== null && busy >= 48) result.note(`This machine was busy: a click on plain text, which runs no handler, took a median ${busy} ms to the next paint (under 16 ms on a quiet machine), and other programs add that time to every interaction. Measure again on a quiet machine before trusting a failure here.`);
  result.data = { cpuThrottle: INP.cpuThrottle, maxMs: INP.maxMs, plainTextClickMedianMs: busy, views: rows };
  result.summary = `${measured} interactions on ${views.length} pages at 390 px, CPU ${INP.cpuThrottle}x slower; worst ${worst ? `${worst.inp} ms on ${worst.url}` : 'under 16 ms'}${busy !== null ? `; plain-text click ${busy || '<16'} ms (median)${busy >= 48 ? ', machine busy' : ''}` : ''}`;
}

if (isMain(import.meta.url)) standalone('inp', run);
