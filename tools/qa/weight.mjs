// QA: first-view weight (07 §13.2, §14; brief §5.6) of every page in both languages, plus the 404.
//
// A phone view (390 x 844 px, device pixel ratio 3) loads the page without scrolling until the network has
// been quiet for 500 ms. The bytes are what crossed the network (Chrome's encodedDataLength per response,
// headers included, after compression; vite preview compresses with gzip, Vercel with Brotli or gzip, so
// local numbers are close and slightly high). The budget is 350,000 bytes (config.mjs WEIGHT).
// Also recorded: the largest contentful paint element and its bytes, and the heaviest resources.
import { isMain, standalone } from './lib/context.mjs';
import { newContext, settle, pool, chromium } from './lib/browser.mjs';
import { WEIGHT } from './config.mjs';

const LCP_OBSERVER = `(() => {
  window.__qaLcp = null;
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const el = e.element;
        let path = '';
        for (let n = el; n && n.nodeType === 1 && path.split('>').length < 4; n = n.parentElement) {
          path = n.tagName.toLowerCase() + (n.id ? '#' + n.id : n.classList.length ? '.' + Array.from(n.classList).slice(0, 2).join('.') : '') + (path ? ' > ' + path : '');
        }
        window.__qaLcp = { url: e.url || '', el: path, size: e.size, time: Math.round(e.startTime) };
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (err) { /* no LCP in this browser */ }
})();`;

const kb = (n) => `${(n / 1000).toFixed(1)} kB`;

export async function run(ctx, result) {
  chromium();
  if (ctx.local) result.note('Local preview: vite preview compresses with gzip (not files under 1 kB, not the 404), Vercel with Brotli or gzip, so totals here are close and slightly high. Compression itself is judged on a deployment only.');
  const views = ctx.views();
  const rows = await pool(views, Math.min(ctx.opts.concurrency, 3), async (v) => {
    const context = await newContext(ctx, { width: WEIGHT.width, height: WEIGHT.height, dpr: WEIGHT.dpr, mobile: true });
    try {
      await context.addInitScript({ content: LCP_OBSERVER });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      const reqs = new Map();
      cdp.on('Network.requestWillBeSent', (e) => { if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url, type: e.type, bytes: 0, status: null, done: false }); });
      cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; r.encoding = e.response.headers['content-encoding'] || e.response.headers['Content-Encoding'] || ''; } });
      cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.done = true; } });
      cdp.on('Network.loadingFailed', (e) => { const r = reqs.get(e.requestId); if (r) { r.failed = e.errorText; r.done = true; } });
      let navError = null;
      let status = null;
      try {
        const resp = await page.goto(ctx.base + v.url, { waitUntil: 'load', timeout: 30000 });
        status = resp?.status() ?? null;
      } catch (err) {
        navError = String(err.message).split('\n')[0];
      }
      if (navError) { result.fail(v.url, `could not load: ${navError}`); return null; }
      await settle(page, { pause: 0 });
      // Quiet network: no request in flight for 500 ms (at most 10 s).
      const t0 = Date.now();
      let quietSince = Date.now();
      while (Date.now() - t0 < 10000) {
        const busy = [...reqs.values()].some((r) => !r.done);
        if (busy) quietSince = Date.now();
        else if (Date.now() - quietSince >= 500) break;
        await page.waitForTimeout(100);
      }
      const lcp = await page.evaluate(() => window.__qaLcp).catch(() => null);
      const list = [...reqs.values()].filter((r) => r.done && !r.failed);
      const total = list.reduce((s, r) => s + r.bytes, 0);
      const byType = {};
      for (const r of list) byType[r.type || 'Other'] = (byType[r.type || 'Other'] ?? 0) + r.bytes;
      const top = list.sort((a, b) => b.bytes - a.bytes).slice(0, 8).map((r) => ({ url: r.url.replace(ctx.base, ''), type: r.type, bytes: r.bytes, encoding: r.encoding || null }));
      const lcpBytes = lcp?.url ? (list.find((r) => r.url === lcp.url)?.bytes ?? null) : null;
      const expected = v.expectStatus ?? 200;
      if (status !== expected) result.fail(v.url, `status ${status} (expected ${expected})`);
      if (total > WEIGHT.maxBytes) {
        result.fail(v.url, `first view ${kb(total)} (budget ${kb(WEIGHT.maxBytes)}); heaviest: ${top.slice(0, 3).map((t) => `${t.url} ${kb(t.bytes)}`).join(', ')}`, { total, top });
      }
      // Compression is the server's: judged on a deployment only (vite preview skips small files and the 404).
      const uncompressed = ctx.local ? [] : top.filter((t) => /Script|Stylesheet|Document/.test(t.type) && !t.encoding && t.bytes > 2000);
      if (uncompressed.length) result.warn(v.url, `sent without compression: ${uncompressed.map((t) => t.url).join(', ')}`);
      return { url: v.url, status, total, requests: list.length, byType, lcp: lcp ? { ...lcp, bytes: lcpBytes } : null, top };
    } finally {
      await context.close().catch(() => {});
    }
  });
  const ok = rows.filter(Boolean);
  const max = ok.reduce((m, r) => (r.total > (m?.total ?? -1) ? r : m), null);
  result.data = { budget: WEIGHT, views: ok };
  result.summary = `${ok.length} pages at ${WEIGHT.width} x ${WEIGHT.height} DPR ${WEIGHT.dpr}; heaviest ${max ? `${max.url} ${kb(max.total)}` : 'none'} (budget ${kb(WEIGHT.maxBytes)})`;
}

if (isMain(import.meta.url)) standalone('weight', run);
