// QA: keyboard use (07 §13.2; 03 §2.5, §2.10; brief §5.7) on every page in both languages at 390 and 1280 px,
// plus the 404.
//
// - Tab order starts with the skip link, and after the skip link Tab continues inside <main> (or after it).
// - Every focused element, walking forwards with Tab and backwards with Shift+Tab, is visible, has a focus
//   indicator (an outline or a box shadow; 07 §7.4) whose colour has at least 3:1 against the surface behind
//   it (WCAG 1.4.11), and is not entirely hidden under the sticky header or anything else (WCAG 2.4.11).
//   Partly hidden is a warning. The backward walk is the one that catches a missing scroll-padding-top.
// - No keyboard trap outside modal sheets: Tab never stays on one element and never loops without reaching
//   the end of the page.
// - Sheets (a visible button whose aria-controls points at a .sheet, a dialog or [aria-modal]; the menu
//   today): opening moves focus inside, Tab and Shift+Tab stay inside the sheet and its opener, Escape closes
//   it and returns focus to the opener.
// Before each walk the page must be quiet (waitForQuiet: the router idle, no request in flight, at most 3 s),
// so content that arrives with a request (the checkout form after /api/store) is there when the walk starts.
// The walk counts the focusable elements again before it gives up, in case the page grew after all.
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, waitForQuiet, evalWith, pool } from './lib/browser.mjs';
import { CHECK_WIDTHS, FOCUS_CONTRAST_MIN } from './config.mjs';

/** Runs in the page: everything the check needs to know about the focused element. */
export function focusState(qa) {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { none: true };
  if (!el.dataset) return { none: true };
  if (!el.__qaKey) el.__qaKey = `k${Math.random().toString(36).slice(2)}`;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  let opacity = 1;
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
  const visible = qa.rendered(el) && r.width >= 1 && r.height >= 1 && !qa.visuallyHidden(el) && qa.inViewport(r) && opacity > 0.05;
  const outlineWidth = parseFloat(cs.outlineWidth) || 0;
  const hasOutline = cs.outlineStyle !== 'none' && outlineWidth >= 1;
  const hasShadow = Boolean(cs.boxShadow) && cs.boxShadow !== 'none';
  let ringContrast = null;
  if (hasOutline) {
    const ring = qa.parseColor(cs.outlineColor);
    const behind = qa.background(el.parentElement || el);
    if (ring && behind && ring.a > 0.5) ringContrast = Math.round(qa.contrast(ring, behind) * 100) / 100;
  }
  const points = [[0.5, 0.5], [0.2, 0.25], [0.8, 0.25], [0.2, 0.75], [0.8, 0.75]];
  let covered = 0;
  let coveredBy = null;
  for (const [fx, fy] of points) {
    const x = r.left + r.width * fx;
    const y = r.top + r.height * fy;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { covered += 1; continue; }
    const top = document.elementFromPoint(x, y);
    if (!top || el.contains(top) || top.contains(el)) continue;
    covered += 1;
    coveredBy = coveredBy || qa.path(top);
  }
  const main = document.getElementById('main');
  return {
    key: el.__qaKey,
    el: qa.path(el),
    text: qa.excerpt(el, 30),
    isSkip: el.matches('a.skip, a[href="#main"]'),
    inMain: Boolean(main && (main.contains(el) || (main.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))),
    sheet: (el.closest('.sheet, [aria-modal="true"], dialog[open]') || {}).id || null,
    visible,
    opacity: Math.round(opacity * 100) / 100,
    indicator: hasOutline || hasShadow,
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
    ringContrast,
    covered,
    points: points.length,
    coveredBy,
  };
}

/** Runs in the page: how many elements could take focus (an upper bound for the walk). */
export function focusableCount() {
  return document.querySelectorAll('a[href], button, input, select, textarea, summary, iframe, [contenteditable="true"], [tabindex]').length;
}

/** Runs in the page: visible buttons that open a sheet, dialog or modal. */
export function sheetOpeners(qa) {
  const out = [];
  for (const b of document.querySelectorAll('button[aria-controls]')) {
    const target = document.getElementById(b.getAttribute('aria-controls'));
    if (!target || !target.matches('.sheet, dialog, [aria-modal="true"], [role="dialog"]')) continue;
    if (!qa.rendered(b) || b.getBoundingClientRect().width < 1) continue;
    out.push({ id: target.id, el: qa.path(b), text: qa.excerpt(b, 30) });
  }
  return out;
}

const inspect = (page) => evalWith(page, focusState);

/**
 * Walks the page with Tab (or Shift+Tab). Returns { steps, wrapped, trap, first }. The number of presses is
 * the count of focusable elements plus 8; when that runs out, the elements are counted again and the walk
 * goes on if the page has grown since (a form that arrived during the walk), so only a real trap fails.
 */
export async function walk(page, key) {
  const budget = async () => (await evalWith(page, focusableCount)) + 8;
  let max = await budget();
  const steps = [];
  const seen = new Set();
  let first = null;
  let prev = null;
  let stuck = 0;
  for (let i = 0; ; i += 1) {
    if (i >= max) {
      const now = await budget();
      if (now <= i) break;
      max = now;
    }
    await page.keyboard.press(key);
    const s = await inspect(page);
    if (s.none) return { steps, wrapped: true, trap: null, first };
    if (!first) first = s;
    else if (s.key === first.key) return { steps, wrapped: true, trap: null, first };
    if (prev && s.key === prev.key) {
      stuck += 1;
      if (stuck >= 2) return { steps, wrapped: false, trap: `focus stays on ${s.el}`, first };
      continue;
    }
    stuck = 0;
    if (seen.has(s.key)) return { steps, wrapped: false, trap: `focus loops back to ${s.el} without reaching the end of the page`, first };
    seen.add(s.key);
    steps.push(s);
    prev = s;
  }
  return { steps, wrapped: false, trap: `after ${max} presses of ${key} focus had not reached the end of the page`, first };
}

export async function run(ctx, result) {
  const views = ctx.views();
  const jobs = views.flatMap((v) => CHECK_WIDTHS.map((w) => ({ v, w })));
  let stepsTotal = 0;
  let sheetsTested = 0;
  let quietTotal = 0;
  let notQuiet = 0;
  const rows = await pool(jobs, ctx.opts.concurrency, async ({ v, w }) => {
    const row = { url: v.url, width: w };
    const reported = new Set();
    const once = (kind, s, fn) => {
      const k = `${kind} ${s.el}`;
      if (!reported.has(k)) { reported.add(k); fn(); }
    };
    const judge = (s, dir) => {
      if (!s.visible) once('visible', s, () => result.fail(v.url, `focused element is not visible (${dir}): ${s.el} "${s.text}" (opacity ${s.opacity})`, s, w));
      else if (!s.indicator) once('indicator', s, () => result.fail(v.url, `no focus indicator (${dir}): ${s.el} "${s.text}" has outline ${s.outline}`, s, w));
      else if (s.ringContrast !== null && s.ringContrast < FOCUS_CONTRAST_MIN) once('contrast', s, () => result.fail(v.url, `focus ring contrast ${s.ringContrast}:1 (needs ${FOCUS_CONTRAST_MIN}:1) on ${s.el} "${s.text}": ${s.outline}`, s, w));
      if (s.visible && s.covered >= s.points) once('covered', s, () => result.fail(v.url, `focused element is entirely hidden (${dir}, WCAG 2.4.11): ${s.el} "${s.text}" under ${s.coveredBy ?? 'the edge of the view'}`, s, w));
      else if (s.visible && s.covered > 0 && s.coveredBy) once('partly', s, () => result.warn(v.url, `focused element is partly hidden (${dir}): ${s.el} "${s.text}" under ${s.coveredBy}`, s, w));
    };
    const fresh = async ({ quiet = false } = {}) => {
      const o = await openPage(ctx, v.url, { width: w, waitUntil: 'load', mobile: false });
      if (o.navError) throw new Error(`could not load: ${o.navError}`);
      const { hydrated } = await settle(o.page);
      if (quiet) {
        const q = await waitForQuiet(o.page, { router: hydrated === true, idleMs: 150, steadyMs: 100, cap: 3000 });
        row.quietMs = (row.quietMs ?? 0) + q.waited;
        quietTotal += q.waited;
        if (!q.quiet) { row.notQuiet = (row.notQuiet ?? 0) + 1; notQuiet += 1; }
      }
      return o;
    };

    // Forward walk: starts with the skip link.
    let o = await fresh({ quiet: true }).catch((err) => { result.fail(v.url, err.message, undefined, w); return null; });
    if (!o) return row;
    try {
      const fwd = await walk(o.page, 'Tab');
      row.forward = fwd.steps.length;
      stepsTotal += fwd.steps.length;
      if (!fwd.first) result.fail(v.url, 'Tab focuses nothing on the page', undefined, w);
      else if (!fwd.first.isSkip) result.fail(v.url, `Tab order does not start with the skip link: the first stop is ${fwd.first.el} "${fwd.first.text}"`, fwd.first, w);
      if (fwd.trap) result.fail(v.url, `keyboard trap (Tab): ${fwd.trap}`, undefined, w);
      for (const s of fwd.steps) judge(s, 'Tab');
      row.order = fwd.steps.map((s) => s.el);
    } finally {
      await o.close();
    }

    // Backward walk: elements scrolled into view from below land at the top, under a sticky header if any.
    o = await fresh({ quiet: true }).catch(() => null);
    if (o) {
      try {
        const back = await walk(o.page, 'Shift+Tab');
        row.backward = back.steps.length;
        stepsTotal += back.steps.length;
        if (back.trap) result.fail(v.url, `keyboard trap (Shift+Tab): ${back.trap}`, undefined, w);
        for (const s of back.steps) judge(s, 'Shift+Tab');
      } finally {
        await o.close();
      }
    }

    // The skip link takes the next Tab into <main>.
    o = await fresh().catch(() => null);
    if (o) {
      try {
        await o.page.keyboard.press('Tab');
        const s0 = await inspect(o.page);
        if (s0.isSkip) {
          await o.page.keyboard.press('Enter');
          await o.page.waitForTimeout(200);
          await o.page.keyboard.press('Tab');
          const s1 = await inspect(o.page);
          row.afterSkip = s1.none ? null : s1.el;
          if (s1.none || !s1.inMain) result.fail(v.url, `after the skip link, Tab goes to ${s1.none ? 'nothing' : `${s1.el} "${s1.text}"`}, not into <main>`, s1, w);
        }
      } finally {
        await o.close();
      }
    }

    // Sheets: focus moves in, stays in, and Escape closes and returns focus.
    o = await fresh().catch(() => null);
    if (o) {
      let openersHere = [];
      try {
        openersHere = await evalWith(o.page, sheetOpeners);
      } finally {
        await o.close();
      }
      for (const op of openersHere) {
        const s = await fresh().catch(() => null);
        if (!s) continue;
        sheetsTested += 1;
        try {
          const opener = s.page.locator(`button[aria-controls="${op.id}"]`).filter({ visible: true }).first();
          await opener.focus();
          await s.page.keyboard.press('Enter');
          await s.page.waitForTimeout(350);
          const inside = await inspect(s.page);
          if (inside.none || inside.sheet !== op.id) {
            result.fail(v.url, `opening "${op.text}" does not move focus into #${op.id} (focus is on ${inside.none ? 'nothing' : inside.el})`, inside, w);
          }
          const count = await s.page.evaluate((id) => document.getElementById(id)?.querySelectorAll('a[href], button, input, select, textarea, [tabindex]').length ?? 0, op.id);
          let escaped = null;
          for (const key of ['Tab', 'Shift+Tab']) {
            for (let i = 0; i < count + 3 && !escaped; i += 1) {
              await s.page.keyboard.press(key);
              const st = await inspect(s.page);
              const isOpener = await s.page.evaluate((id) => document.activeElement?.getAttribute('aria-controls') === id, op.id);
              if (st.none || (st.sheet !== op.id && !isOpener)) escaped = `${key} reaches ${st.none ? 'the browser' : `${st.el} "${st.text}"`}`;
              else judge(st, `${key} in #${op.id}`);
            }
          }
          if (escaped) result.fail(v.url, `focus leaves the open sheet #${op.id}: ${escaped}`, undefined, w);
          await s.page.keyboard.press('Escape');
          await s.page.waitForTimeout(350);
          const after = await s.page.evaluate((id) => {
            const sheet = document.getElementById(id);
            const shown = Boolean(sheet && !sheet.hidden && sheet.getClientRects().length && getComputedStyle(sheet).visibility !== 'hidden');
            return { shown, onOpener: document.activeElement?.getAttribute('aria-controls') === id };
          }, op.id);
          if (after.shown) result.fail(v.url, `Escape does not close #${op.id}`, undefined, w);
          else if (!after.onOpener) result.fail(v.url, `after Escape, focus does not return to "${op.text}"`, undefined, w);
          row.sheets = [...(row.sheets ?? []), { id: op.id, escaped, closed: !after.shown, focusReturned: after.onOpener }];
        } catch (err) {
          result.fail(v.url, `could not test the sheet #${op.id}: ${String(err.message).split('\n')[0]}`, undefined, w);
        } finally {
          await s.close();
        }
      }
    }
    return row;
  });
  result.data = { widths: CHECK_WIDTHS, views: rows, quietMs: quietTotal, notQuiet };
  result.summary = `${jobs.length} page views, ${stepsTotal} focus stops checked, ${sheetsTested} sheet tests${notQuiet ? `; ${notQuiet} walks started on a page still busy after 3 s` : ''}`;
}

if (isMain(import.meta.url)) standalone('keyboard', run);
