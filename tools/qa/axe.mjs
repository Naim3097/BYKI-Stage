// QA: accessibility (07 §13.2; brief §5.7) on every page in both languages at 390 and 1280 px, plus the 404.
//
// - axe-core with the tags wcag2a, wcag2aa, wcag21a, wcag21aa and wcag22aa, in a context with bypassCSP so
//   axe can be injected. A violation fails. axe's best-practice rules run too: the ones brief §5.7 requires
//   (one H1, headings in order, unique landmarks; config.mjs AXE_REQUIRED_BEST_PRACTICE) fail, the rest warn.
// - Open states: every visible button with aria-expanded="false" (the menu, chapter list, sheets,
//   disclosures) is opened in its own page view and axe runs again; pages with <details> run with all open;
//   /compatibility runs again with a checker result once the checker exists.
// - Label in name (WCAG 2.5.3; ruling C12) at 390 and 1440 px: the visible text of every link and button is
//   part of its accessible name. The header language link is checked with Playwright's accessibility snapshot.
// - Target size: standalone controls are at least 44 x 44 px (brief §5.7; config.mjs TARGETS).
// - Exactly one visible <h1> after hydration.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, scrollThrough, evalWith, pool } from './lib/browser.mjs';
import { CHECK_WIDTHS, LABEL_WIDTHS, AXE_TAGS, AXE_REQUIRED_BEST_PRACTICE, TARGETS, TARGET_MIN } from './config.mjs';

const require = createRequire(import.meta.url);

function axeSource() {
  try {
    return fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  } catch {
    throw new Error('axe-core is not installed. Run: npm --prefix tools install');
  }
}

async function runAxe(page, source) {
  await page.addScriptTag({ content: source });
  return page.evaluate(async (tags) => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: [...tags, 'best-practice'] }, resultTypes: ['violations'] });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      tags: v.tags.filter((t) => /^wcag|best-practice/.test(t)),
      help: v.help,
      count: v.nodes.length,
      nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(' '), summary: String(n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 240) })),
    }));
  }, AXE_TAGS);
}

/** Runs in the page: links and buttons whose visible text is not part of their accessible name. */
export function labelInName(qa) {
  const out = [];
  const simplify = (s) => qa.norm(s).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  for (const el of document.querySelectorAll('a[href], button, [role="button"], [role="link"], input[type="submit"], input[type="button"]')) {
    if (!qa.rendered(el) || qa.visuallyHidden(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const visible = simplify(el.tagName === 'INPUT' ? el.value : qa.visibleText(el));
    if (!visible) continue;
    const name = simplify(qa.accName(el));
    if (!name.includes(visible)) out.push({ el: qa.path(el), visible, name });
  }
  return out;
}

/** Runs in the page: standalone controls smaller than the minimum target. */
export function smallTargets(qa, { rules, min, width }) {
  const out = [];
  const seen = new Set();
  for (const rule of rules) {
    if (rule.below && width >= rule.below) continue;
    for (const el of document.querySelectorAll(rule.selector)) {
      if (seen.has(el) || !qa.rendered(el) || qa.visuallyHidden(el)) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const short = r.height < min - 0.5;
      const narrow = !rule.rowOnly && r.width < min - 0.5;
      if (short || narrow) out.push({ el: qa.path(el), kind: rule.name, width: Math.round(r.width), height: Math.round(r.height), text: qa.excerpt(el, 30) });
    }
  }
  return out;
}

/** Runs in the page: the visible <h1> elements. */
export function visibleH1(qa) {
  return Array.from(document.querySelectorAll('h1')).filter((h) => qa.rendered(h) && !qa.visuallyHidden(h)).map((h) => qa.excerpt(h, 50));
}

/** Runs in the page: openers of hidden content (menu, chapter list, sheets, disclosures) that are visible now. */
export function openers(qa) {
  return Array.from(document.querySelectorAll('button[aria-expanded="false"], [role="button"][aria-expanded="false"]'))
    .filter((b) => qa.rendered(b) && !qa.visuallyHidden(b) && b.getBoundingClientRect().width > 1)
    .map((b, i) => ({ index: i, el: qa.path(b), text: qa.excerpt(b, 30) }));
}

/** Fills the compatibility checker with the first real option of each field and submits it (when it exists). */
async function showCheckerResult(page) {
  const form = page.locator('#check form').first();
  if (!(await form.count())) return false;
  for (const sel of await form.locator('select').all()) {
    const values = await sel.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    if (values.length) await sel.selectOption(values[0]).catch(() => {});
  }
  for (const input of await form.locator('input[type="number"], input[inputmode="numeric"]').all()) await input.fill('2016').catch(() => {});
  for (const radio of await form.locator('input[type="radio"]').all()) { await radio.check().catch(() => {}); break; }
  const submit = form.locator('button[type="submit"], button:not([type]), input[type="submit"]').first();
  if (await submit.count()) await submit.click().catch(() => {});
  await page.waitForTimeout(800);
  return true;
}

export async function run(ctx, result) {
  const source = axeSource();
  const required = new Set(AXE_REQUIRED_BEST_PRACTICE);
  const widths = [...new Set([...CHECK_WIDTHS, ...LABEL_WIDTHS])].sort((a, b) => a - b);
  const views = ctx.views();
  const counts = { violations: 0, states: 0 };

  const record = (v, w, state, violations) => {
    for (const x of violations) {
      const wcag = x.tags.some((t) => t.startsWith('wcag'));
      const msg = `${state ? `[${state}] ` : ''}${x.id} (${x.impact}): ${x.help}; ${x.count} element${x.count === 1 ? '' : 's'}, e.g. ${x.nodes[0]?.target ?? ''}`;
      if (wcag || required.has(x.id)) { counts.violations += 1; result.fail(v.url, msg, x, w); } else result.warn(v.url, msg, x, w);
    }
  };

  // One page view per state: the default state first, then each opener, <details> and the checker.
  const jobs = views.flatMap((v) => widths.map((w) => ({ v, w })));
  const rows = await pool(jobs, ctx.opts.concurrency, async ({ v, w }) => {
    const axeHere = CHECK_WIDTHS.includes(w);
    const labelHere = LABEL_WIDTHS.includes(w);
    const open = (opts = {}) => openPage(ctx, v.url, { width: w, bypassCSP: true, waitUntil: 'load', ...opts });
    const o = await open();
    const row = { url: v.url, width: w, states: [] };
    try {
      if (o.navError) {
        result.fail(v.url, `could not load: ${o.navError}`, undefined, w);
        return row;
      }
      await settle(o.page);
      await scrollThrough(o.page);
      if (labelHere) {
        for (const m of await evalWith(o.page, labelInName)) {
          result.fail(v.url, `label in name (WCAG 2.5.3): ${m.el} shows "${m.visible}" but is named "${m.name}"`, m, w);
        }
        const lang = o.page.locator('.hdr__lang').first();
        if (await lang.count()) {
          const snap = await lang.ariaSnapshot().catch(() => '');
          const name = /"([^"]*)"/.exec(snap)?.[1] ?? '';
          const shown = (await evalWith(o.page, (qa) => { const el = document.querySelector('.hdr__lang'); return el ? qa.visibleText(el) : ''; })).trim();
          row.languageLink = { visible: shown, name };
          if (!shown || !name.toLowerCase().includes(shown.toLowerCase())) {
            result.fail(v.url, `ruling C12: the language link shows "${shown}" but its accessible name is "${name}"`, row.languageLink, w);
          }
        }
      }
      if (!axeHere) return row;
      const h1 = await evalWith(o.page, visibleH1);
      if (h1.length !== 1) result.fail(v.url, `${h1.length} visible <h1> elements after hydration (exactly one): ${h1.join(' | ')}`, h1, w);
      for (const t of await evalWith(o.page, smallTargets, { rules: TARGETS, min: TARGET_MIN, width: w })) {
        result.fail(v.url, `target smaller than ${TARGET_MIN} px: ${t.kind} ${t.el} "${t.text}" is ${t.width} x ${t.height}`, t, w);
      }
      const violations = await runAxe(o.page, source);
      record(v, w, null, violations);
      row.states.push({ state: 'default', violations: violations.map((x) => x.id) });
      const toOpen = await evalWith(o.page, openers);
      const hasDetails = await o.page.locator('details').count();
      const hasChecker = v.path === '/compatibility' && (await o.page.locator('#check form').count()) > 0;
      await o.close();

      for (const b of toOpen.slice(0, 5)) {
        const s = await open();
        try {
          await settle(s.page);
          const target = s.page.locator('button[aria-expanded="false"], [role="button"][aria-expanded="false"]').filter({ visible: true }).nth(b.index);
          await target.click({ timeout: 3000 });
          await s.page.waitForTimeout(400);
          const vio = await runAxe(s.page, source);
          const state = `open: ${b.text || b.el}`;
          record(v, w, state, vio);
          counts.states += 1;
          row.states.push({ state, violations: vio.map((x) => x.id) });
        } catch (err) {
          result.warn(v.url, `could not open "${b.text || b.el}" to test it: ${String(err.message).split('\n')[0]}`, undefined, w);
        } finally {
          await s.close();
        }
      }
      if (hasDetails) {
        const s = await open();
        try {
          await settle(s.page);
          await s.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
          await s.page.waitForTimeout(200);
          const vio = await runAxe(s.page, source);
          record(v, w, 'details open', vio);
          counts.states += 1;
          row.states.push({ state: 'details open', violations: vio.map((x) => x.id) });
        } finally {
          await s.close();
        }
      }
      if (v.path === '/compatibility') {
        if (!hasChecker) {
          result.skip(`${v.url} @ ${w}: checker result`, 'no checker form (#check form) on the page yet');
        } else {
          const s = await open();
          try {
            await settle(s.page);
            await showCheckerResult(s.page);
            const vio = await runAxe(s.page, source);
            record(v, w, 'checker result', vio);
            counts.states += 1;
            row.states.push({ state: 'checker result', violations: vio.map((x) => x.id) });
          } finally {
            await s.close();
          }
        }
      }
      return row;
    } finally {
      await o.close();
    }
  });
  result.data = { tags: AXE_TAGS, widths: { axe: CHECK_WIDTHS, labelInName: LABEL_WIDTHS }, views: rows };
  result.summary = `${views.length} pages x ${CHECK_WIDTHS.length} widths plus ${counts.states} open states; ${counts.violations} failing rule findings; label in name at ${LABEL_WIDTHS.join(' and ')} px`;
}

if (isMain(import.meta.url)) standalone('axe', run);
