// QA: Lighthouse (07 §13.2, §14; ruling C14) on every page in both languages (or --lh-pages), against the
// local preview only ("the same build, without network noise", 07 §13.2): a deployment's --base skips it.
//
// Mobile, simulated throttling (Lighthouse's default config), --lh-runs runs per page (default 3), one at a
// time in one installed Chrome started by chrome-launcher and stopped by its own process id. The median run
// is judged; a run that ends in a Lighthouse runtime error (such as NO_NAVSTART) is tried once more.
// Noise: on a busy machine some runs show long tasks that no script caused (Lighthouse: "Unattributable";
// seen here: 1,105 and 2,004 ms on placeholder pages whose other runs had TBT 0, and FCP 1,158, 927 and
// 1,005 ms on one page whose twin measured 909 to 910). So one throw-away run warms Chrome up first, and a
// page whose median fails any metric gets two more runs; every metric of that page is then judged on the
// median of all its runs (five with the default --lh-runs 3). A page that is really slow stays slow.
// Each run's numbers, the machine's benchmark index and the unattributable time are in the page's JSON.
//
// Fails on: LCP over 2.5 s, FCP over 1.0 s (C14), CLS over 0.05, TBT over 200 ms, accessibility under 100,
// best practices under 95, and SEO under 100 on indexed pages. Indexed means: not noindex on a production
// build; listed in sitemap.xml on any other build, where every page is noindex by design, so the SEO score
// is recomputed without the is-crawlable audit (the same weighted mean Lighthouse uses).
// Output: <out>/lighthouse/<page>.json with every run, trimmed (metrics, scores, failing audits).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { isMain, standalone } from './lib/context.mjs';
import { slugOf } from './lib/browser.mjs';
import { writeJson } from './lib/report.mjs';
import { LIGHTHOUSE } from './config.mjs';

const require = createRequire(import.meta.url);

async function load(name) {
  try {
    return await import(pathToFileURL(require.resolve(name)).href);
  } catch (err) {
    throw new Error(`${name} could not be loaded (npm --prefix tools install): ${String(err.message).split('\n')[0]}`);
  }
}

const METRICS = { lcp: 'largest-contentful-paint', fcp: 'first-contentful-paint', cls: 'cumulative-layout-shift', tbt: 'total-blocking-time', si: 'speed-index' };
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];

/** The parts of a Lighthouse result the check needs. */
export function trim(lhr) {
  const metrics = Object.fromEntries(Object.entries(METRICS).map(([k, id]) => [k, lhr.audits[id]?.numericValue ?? null]));
  const scores = Object.fromEntries(CATEGORIES.map((c) => [c, lhr.categories[c]?.score ?? null]));
  const failing = {};
  for (const c of ['accessibility', 'best-practices', 'seo']) {
    failing[c] = (lhr.categories[c]?.auditRefs ?? [])
      .filter((r) => r.weight > 0 && typeof lhr.audits[r.id]?.score === 'number' && lhr.audits[r.id].score < 1)
      .map((r) => ({ id: r.id, title: lhr.audits[r.id].title, score: lhr.audits[r.id].score, weight: r.weight }));
  }
  let weight = 0;
  let sum = 0;
  for (const r of lhr.categories.seo?.auditRefs ?? []) {
    const a = lhr.audits[r.id];
    if (r.id === 'is-crawlable' || !r.weight || !a || typeof a.score !== 'number') continue;
    weight += r.weight;
    sum += r.weight * a.score;
  }
  scores.seoWithoutCrawlable = weight ? Math.round((sum / weight) * 100) / 100 : null;
  const insight = (lhr.audits['lcp-breakdown-insight']?.details?.items ?? []).find((i) => i?.type === 'node');
  const lcpItem = insight ?? lhr.audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node;
  return {
    metrics,
    scores,
    failing,
    lcpElement: lcpItem ? (lcpItem.selector || lcpItem.snippet || '').slice(0, 120) : null,
    runtimeError: lhr.runtimeError?.code ?? null,
    benchmarkIndex: lhr.environment?.benchmarkIndex ?? null,
    unattributableMs: Math.round((lhr.audits['long-tasks']?.details?.items ?? []).filter((t) => t.url === 'Unattributable').reduce((n, t) => n + t.duration, 0)),
    warnings: (lhr.runWarnings ?? []).map((w) => String(w).slice(0, 200)),
    finalUrl: lhr.finalDisplayedUrl ?? lhr.finalUrl ?? null,
  };
}

const median = (xs) => {
  const s = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
const sec = (ms) => `${(ms / 1000).toFixed(2)} s`;

export async function run(ctx, result) {
  if (!ctx.local) {
    result.skip('lighthouse', 'Lighthouse runs against the local preview only (07 §13.2); run without --base, or with a localhost --base');
    result.skippedAll = true;
    result.summary = 'skipped: not a local preview';
    return;
  }
  const { default: lighthouse } = await load('lighthouse');
  const chromeLauncher = await load('chrome-launcher');
  const pages = ctx.opts.lhPages ? ctx.pages.filter((p) => ctx.opts.lhPages.includes(p.url)) : ctx.pages;
  const runs = ctx.opts.lhRuns ?? 3;
  const dir = path.join(ctx.outDir, 'lighthouse');
  fs.mkdirSync(dir, { recursive: true });
  const launchChrome = () => chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions'], logLevel: 'silent' });
  let chrome = await launchChrome();
  result.note(`Chrome for Lighthouse: process ${chrome.pid}, port ${chrome.port}; stopped at the end.`);
  const rows = [];
  // A Lighthouse runtime error is tried once more. A lost Chrome (its target or connection closed, seen when
  // the laptop went to sleep in the middle of a run) is stopped by its process id and replaced first.
  const LOST = /Target closed|Session closed|ECONNREFUSED|ECONNRESET|socket hang up|WebSocket|Protocol error/i;
  const once = async (url) => {
    let r = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const out = await lighthouse(ctx.base + url, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: CATEGORIES });
        r = trim(out.lhr);
      } catch (err) {
        r = { runtimeError: String(err.message).split('\n')[0] };
      }
      if (!r.runtimeError) break;
      const lost = LOST.test(r.runtimeError);
      if (!lost && attempt >= 1) break;
      if (lost) {
        const old = chrome.pid;
        try { await chrome.kill(); } catch { /* already gone */ }
        chrome = await launchChrome();
        result.note(`Chrome for Lighthouse (process ${old}) was lost on ${url} ("${r.runtimeError}"); restarted as process ${chrome.pid}, port ${chrome.port}.`);
      }
    }
    return r;
  };
  const L = LIGHTHOUSE;
  const metricFails = (rs) => {
    const ok = rs.filter((r) => !r.runtimeError);
    const m = (k) => median(ok.map((r) => r.metrics[k]));
    return ok.length > 0 && (m('lcp') > L.lcpMs || m('fcp') > L.fcpMs || m('cls') > L.cls || m('tbt') > L.tbtMs);
  };
  try {
    await once(pages[0]?.url ?? '/'); // warm-up, not judged
    for (const v of pages) {
      const all = [];
      for (let i = 0; i < runs; i += 1) all.push(await once(v.url));
      if (metricFails(all)) for (let i = 0; i < 2; i += 1) all.push(await once(v.url));
      const ok = all.filter((r) => !r.runtimeError);
      writeJson(path.join(dir, `${slugOf(v.url)}.json`), { url: v.url, runs: all });
      if (!ok.length) {
        result.fail(v.url, `every Lighthouse run failed: ${all.map((r) => r.runtimeError).join('; ')}`);
        rows.push({ url: v.url, error: all[0]?.runtimeError });
        continue;
      }
      const m = Object.fromEntries(Object.keys(METRICS).map((k) => [k, median(ok.map((r) => r.metrics[k]))]));
      const s = Object.fromEntries([...CATEGORIES, 'seoWithoutCrawlable'].map((k) => [k, median(ok.map((r) => r.scores[k]))]));
      // The run closest to the median LCP, for the audit lists.
      const rep = ok.reduce((best, r) => (Math.abs((r.metrics.lcp ?? 0) - m.lcp) < Math.abs((best.metrics.lcp ?? 0) - m.lcp) ? r : best), ok[0]);
      const indexed = ctx.production ? !v.noindex : Boolean(v.inSitemap);
      const per = (k, f) => ok.map((r) => f(r.metrics[k])).join(', ');
      const runsText = ok.length === 1 ? '1 run' : `median of ${ok.length} runs`;
      if (m.lcp !== null && m.lcp > L.lcpMs) result.fail(v.url, `LCP ${sec(m.lcp)} (at most ${sec(L.lcpMs)}; ${runsText}: ${per('lcp', sec)}); LCP element ${rep.lcpElement ?? 'unknown'}`, { lcp: m.lcp, runs: ok.map((r) => r.metrics.lcp) });
      if (m.fcp !== null && m.fcp > L.fcpMs) result.fail(v.url, `FCP ${sec(m.fcp)} (at most ${sec(L.fcpMs)}, ruling C14; ${runsText}: ${per('fcp', sec)})`, { fcp: m.fcp, runs: ok.map((r) => r.metrics.fcp) });
      if (m.cls !== null && m.cls > L.cls) result.fail(v.url, `CLS ${m.cls.toFixed(3)} (at most ${L.cls}; ${runsText}: ${per('cls', (x) => x.toFixed(3))})`, { cls: m.cls, runs: ok.map((r) => r.metrics.cls) });
      if (m.tbt !== null && m.tbt > L.tbtMs) result.fail(v.url, `TBT ${Math.round(m.tbt)} ms (at most ${L.tbtMs} ms; ${runsText}: ${per('tbt', Math.round)} ms; unattributable long tasks ${ok.map((r) => r.unattributableMs).join(', ')} ms)`, { tbt: m.tbt, runs: ok.map((r) => ({ tbt: r.metrics.tbt, unattributableMs: r.unattributableMs, benchmarkIndex: r.benchmarkIndex })) });
      const list = (c) => rep.failing[c].map((a) => a.id).join(', ');
      if (s.accessibility !== null && s.accessibility * 100 < L.accessibility) result.fail(v.url, `accessibility ${Math.round(s.accessibility * 100)} (needs ${L.accessibility}): ${list('accessibility')}`, rep.failing.accessibility);
      if (s['best-practices'] !== null && s['best-practices'] * 100 < L.bestPractices) result.fail(v.url, `best practices ${Math.round(s['best-practices'] * 100)} (at least ${L.bestPractices}): ${list('best-practices')}`, rep.failing['best-practices']);
      if (indexed) {
        const seo = ctx.production ? s.seo : s.seoWithoutCrawlable;
        const failingSeo = rep.failing.seo.filter((a) => ctx.production || a.id !== 'is-crawlable');
        if (seo !== null && seo * 100 < L.seo) result.fail(v.url, `SEO ${Math.round(seo * 100)}${ctx.production ? '' : ' without is-crawlable'} (needs ${L.seo}): ${failingSeo.map((a) => a.id).join(', ')}`, failingSeo);
      }
      rows.push({ url: v.url, runs: all.length, ok: ok.length, indexed, metrics: m, scores: s, lcpElement: rep.lcpElement });
    }
  } finally {
    try { await chrome.kill(); } catch { /* already gone */ }
  }
  if (!ctx.production) result.note('Not a production build: every page is noindex by design, so SEO is judged without the is-crawlable audit, on the pages in sitemap.xml.');
  result.data = { thresholds: LIGHTHOUSE, runsPerPage: runs, production: Boolean(ctx.production), pages: rows };
  const done = rows.filter((r) => r.metrics);
  const worstLcp = done.reduce((w, r) => (r.metrics.lcp > (w?.metrics.lcp ?? -1) ? r : w), null);
  const worstFcp = done.reduce((w, r) => (r.metrics.fcp > (w?.metrics.fcp ?? -1) ? r : w), null);
  const extra = rows.filter((r) => r.runs > runs).length;
  result.summary = `${done.length} of ${pages.length} pages, ${runs === 1 ? '1 run' : `${runs} runs`} each${extra ? ` (${extra} with 2 more after a failing median)` : ''}, mobile, simulated; worst LCP ${worstLcp ? `${sec(worstLcp.metrics.lcp)} ${worstLcp.url}` : '-'}, worst FCP ${worstFcp ? `${sec(worstFcp.metrics.fcp)} ${worstFcp.url}` : '-'}`;
}

if (isMain(import.meta.url)) standalone('lighthouse', run);
