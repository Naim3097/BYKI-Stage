// QA: what the browser reports while each page loads and scrolls (07 §13.2), in both languages at 390 and
// 1280 px, plus the 404: console errors and warnings, uncaught page errors, failed requests, responses with
// status 400 or more, CSP violations (a securitypolicyviolation listener, under the real headers of the
// preview or deployment), and "hydration" lines (src/main.jsx logs every recoverable hydration error with
// that prefix; 07 §4.8 rule 4).
//
// - requests to any other origin, which QA blocks (nothing outward) and the site's CSP should never make.
// Every finding fails. One exception: a 404 view logs its own document's 404 status, which is expected.
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, scrollThrough, cspViolations, pool } from './lib/browser.mjs';
import { CHECK_WIDTHS } from './config.mjs';
import { site } from '../../src/site.config.js';

/** The payment service's origin, the one other origin the pages may call (vercel.json connect-src). */
const PAY_ORIGIN = (() => { try { return site.pay ? new URL(site.pay).origin : null; } catch { return null; } })();

const HYDRATION = /hydrat|did not match|server rendered HTML|server-rendered|Minified React error #(418|419|421|422|423|425)/i;
const CSP = /Content Security Policy|Refused to (load|apply|execute|connect|frame|run)/i;

/** Classifies what one page view reported. Returns [{ kind, text }]. */
export function classify(o, { url, lost = false, csp = [] }) {
  const out = [];
  const docUrl = o.response?.url() ?? '';
  const isOwn404 = (u) => lost && u && docUrl && u.split('#')[0] === docUrl.split('#')[0];
  for (const m of o.events.console) {
    if (m.type !== 'error' && m.type !== 'warning') continue;
    if (lost && /Failed to load resource: the server responded with a status of 404/.test(m.text) && isOwn404(m.url)) continue;
    if (HYDRATION.test(m.text)) out.push({ kind: 'hydration', text: m.text });
    else if (CSP.test(m.text)) { if (!csp.length) out.push({ kind: 'csp', text: m.text }); }
    else if (/^Failed to load resource/.test(m.text)) continue; // reported below with its URL and status
    else out.push({ kind: m.type === 'error' ? 'console error' : 'console warning', text: m.text });
  }
  for (const e of o.events.pageErrors) out.push({ kind: HYDRATION.test(e) ? 'hydration' : 'page error', text: e });
  for (const f of o.events.failed) out.push({ kind: 'request failed', text: `${f.url} (${f.error})` });
  for (const u of new Set(o.events.external ?? [])) {
    // The order form's payment service (src/site.config.js `pay`; vercel.json connect-src, R3 PAY): QA still blocks it
    // (nothing outward), and the page shows its "list could not load" line; the call itself is expected.
    if (PAY_ORIGIN && u.startsWith(`${PAY_ORIGIN}/`)) continue;
    out.push({ kind: 'request to another origin', text: `${u} (blocked by QA; the CSP allows 'self' only)` });
  }
  for (const h of o.events.httpErrors) {
    if (isOwn404(h.url) && h.status === 404) continue;
    out.push({ kind: 'http error', text: `${h.status} ${h.url}` });
  }
  for (const v of csp) out.push({ kind: 'csp', text: `${v.directive} blocked ${v.blocked || 'inline'}${v.source ? ` in ${v.source}:${v.line}` : ''}${v.sample ? ` "${v.sample}"` : ''}` });
  return out.map((x) => ({ ...x, text: String(x.text).replace(/\s+/g, ' ').slice(0, 300) }));
}

export async function run(ctx, result) {
  const views = ctx.views();
  const jobs = views.flatMap((v) => CHECK_WIDTHS.map((w) => ({ v, w })));
  const kinds = {};
  const rows = await pool(jobs, ctx.opts.concurrency, async ({ v, w }) => {
    const o = await openPage(ctx, v.url, { width: w });
    try {
      if (o.navError) {
        result.fail(v.url, `could not load: ${o.navError}`, undefined, w);
        return { url: v.url, width: w, error: o.navError };
      }
      const expected = v.expectStatus ?? 200;
      if (o.status !== expected) result.fail(v.url, `status ${o.status} (expected ${expected})`, undefined, w);
      const { hydrated } = await settle(o.page, { pause: 200 });
      await scrollThrough(o.page);
      await o.page.waitForLoadState('networkidle').catch(() => {});
      await o.page.waitForTimeout(300);
      const found = classify(o, { url: v.url, lost: Boolean(v.lost), csp: await cspViolations(o.page) });
      if (hydrated === false) found.push({ kind: 'hydration', text: 'the page did not hydrate within 6 s (no React root)' });
      for (const f of found) {
        kinds[f.kind] = (kinds[f.kind] ?? 0) + 1;
        result.fail(v.url, `${f.kind}: ${f.text}`, f, w);
      }
      return { url: v.url, width: w, status: o.status, hydrated, findings: found };
    } finally {
      await o.close();
    }
  });
  result.data = { widths: CHECK_WIDTHS, views: rows };
  const kindText = Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', ');
  result.summary = `${jobs.length} page views; ${kindText || 'no console errors, warnings, failed requests, CSP violations or hydration lines'}`;
}

if (isMain(import.meta.url)) standalone('console', run);
