// QA: redirects, short paths, retired URLs and the 404 (07 §5.3, §13.2; 03 §3.1 to §3.6).
//
// Over plain HTTP, without following redirects:
// - every redirect in vercel.json: its status (308 for permanent, 307 for temporary, or statusCode), its
//   Location, and that the destination then answers 200. A rule with a "has" header (Accept-Language on
//   /start) is requested with a matching header; the rule after it with a header that does not match;
// - every page with a trailing slash: 308 to the page without it;
// - every page answers 200, and the 404 views 404 with the 404 page;
// - the cases in config.mjs REDIRECT_CASES (03 §3.1, §3.3, §3.6; 07 §5.3): /index.html, the query kept by
//   /start, unknown partner slugs, the retired API's JSON 410s, the API's own JSON 404, wrong case, and
//   paths that try to leave the site.
// In the browser (config.mjs BROWSER_CASES and every redirect with a fragment):
// - recover.js on the 404: /Adapter?qa=1#order lands on /adapter?qa=1#order, repeated slashes collapse,
//   nothing ever leaves the site, and the Malay 404 shows Malay first with lang="ms" and the Malay title;
// - /start with a Malay and an English browser, and that the fragment's target exists and is in view
//   (a page may answer an old fragment with an alias, src/App.jsx).
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, resolveFragment, pool } from './lib/browser.mjs';
import { request, follow, resolveLocation, header } from './lib/http.mjs';
import { REDIRECT_CASES, BROWSER_CASES } from './config.mjs';

const LANG_SAMPLES = ['ms-MY,ms;q=0.9,en;q=0.8', 'en-US,en;q=0.9', 'zh-CN,zh;q=0.9', 'ta-IN,ta;q=0.9'];

/** Request headers for a rule: values that match its "has" conditions, and miss earlier rules on the same source. */
export function headersForRule(rule, earlier) {
  const headers = {};
  for (const h of rule.has ?? []) {
    if (h.type !== 'header') continue;
    const re = h.value ? new RegExp(h.value, 'i') : null;
    headers[h.key.toLowerCase()] = re ? (LANG_SAMPLES.find((s) => re.test(s)) ?? h.value.replace(/^\^/, '')) : 'qa';
  }
  if (!rule.has) {
    const blockers = earlier.filter((e) => e.source === rule.source && e.has).flatMap((e) => e.has.filter((h) => h.type === 'header'));
    for (const h of blockers) {
      const re = h.value ? new RegExp(h.value, 'i') : null;
      const miss = LANG_SAMPLES.find((s) => !re || !re.test(s));
      if (miss) headers[h.key.toLowerCase()] = miss;
    }
  }
  return headers;
}

const expectedStatus = (r) => r.statusCode ?? (r.permanent === false ? 307 : 308);
const isJson = (res) => /application\/json/i.test(header(res, 'content-type') ?? '');
const is404Page = (res) => /text\/html/i.test(header(res, 'content-type') ?? '') && /id="known-paths"/.test(res.body);

export async function run(ctx, result) {
  const rules = ctx.vercel.redirects ?? [];
  const rows = { rules: [], cases: [], slashes: [], pages: [], browser: [] };
  const fragmentTargets = [];

  // 1. vercel.json redirects.
  for (let i = 0; i < rules.length; i += 1) {
    const r = rules[i];
    if (/[:(*]/.test(r.source)) {
      result.skip(`redirect ${r.source}`, 'a source with parameters; add a sample case to config.mjs REDIRECT_CASES');
      continue;
    }
    const headers = headersForRule(r, rules.slice(0, i));
    const label = `${r.source}${Object.keys(headers).length ? ` (${Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('; ')})` : ''}`;
    let res;
    try {
      res = await request(ctx, r.source, { headers });
    } catch (err) {
      result.fail(r.source, `redirect ${label}: request failed: ${err.message}`);
      continue;
    }
    const want = expectedStatus(r);
    const row = { source: r.source, headers, status: res.status, location: res.location, want, destination: r.destination };
    rows.rules.push(row);
    if (res.status !== want) { result.fail(r.source, `redirect ${label}: status ${res.status}, expected ${want} to ${r.destination}`, row); continue; }
    const loc = res.location ? resolveLocation(ctx, res.location, r.source) : null;
    if (!loc) { result.fail(r.source, `redirect ${label}: no Location header`, row); continue; }
    if (!loc.sameOrigin) { result.fail(r.source, `redirect ${label}: Location leaves the site: ${loc.url}`, row); continue; }
    if (loc.rel !== r.destination) { result.fail(r.source, `redirect ${label}: Location ${loc.rel}, expected ${r.destination}`, row); continue; }
    const destPath = r.destination.split('#')[0];
    const f = await follow(ctx, destPath);
    row.final = f.final?.status ?? null;
    if (f.offSite) result.fail(r.source, `redirect ${label}: the destination ${destPath} redirects off the site to ${f.offSite}`, row);
    else if (f.loop) result.fail(r.source, `redirect ${label}: the destination ${destPath} redirects in a loop`, row);
    else if (f.final.status !== 200) result.fail(destPath, `redirect ${r.source} -> ${r.destination}: the destination answers ${f.final.status}${f.chain.length > 1 ? ` after ${f.chain.map((c) => c.path).join(' -> ')}` : ''}`, row);
    if (r.destination.includes('#') && f.final?.status === 200) fragmentTargets.push({ source: r.source, destination: r.destination, headers });
  }

  // 2. Trailing slashes and page statuses.
  for (const p of ctx.pages) {
    if (p.url === '/') continue;
    const res = await request(ctx, `${p.url}/`).catch((err) => ({ error: err.message }));
    const loc = res.location ? resolveLocation(ctx, res.location, `${p.url}/`) : null;
    rows.slashes.push({ url: `${p.url}/`, status: res.status, location: loc?.rel ?? null });
    if (res.error || res.status !== 308 || loc?.rel !== p.url) result.fail(p.url, `${p.url}/ answers ${res.status ?? res.error}${loc ? ` to ${loc.rel}` : ''}; expected 308 to ${p.url}`);
  }
  for (const v of ctx.views()) {
    const res = await request(ctx, v.url).catch((err) => ({ error: err.message }));
    const want = v.expectStatus ?? 200;
    rows.pages.push({ url: v.url, status: res.status ?? res.error });
    if (res.status !== want) result.fail(v.url, `answers ${res.status ?? res.error}, expected ${want}`);
    else if (v.lost && !is404Page(res)) result.fail(v.url, 'the 404 answer is not the 404 page (no known-paths list)');
  }

  // 3. config.mjs REDIRECT_CASES.
  for (const c of REDIRECT_CASES) {
    const res = await request(ctx, c.path, { headers: c.headers ?? {} }).catch((err) => ({ error: err.message }));
    const loc = res.location ? resolveLocation(ctx, res.location, c.path) : null;
    const row = { ...c, status: res.status ?? res.error, location: loc?.rel ?? res.location ?? null };
    rows.cases.push(row);
    const page = c.path.split('?')[0];
    if (res.error) { result.fail(page, `${c.path}: request failed: ${res.error}`, row); continue; }
    if (c.sameSite) {
      if (loc && !loc.sameOrigin) result.fail(page, `${c.path} redirects off the site to ${loc.url} (${c.why})`, row);
      else if (loc) {
        const f = await follow(ctx, loc.rel.split('#')[0]);
        if (f.offSite) result.fail(page, `${c.path} ends off the site at ${f.offSite} (${c.why})`, row);
      }
      continue;
    }
    if (c.expect && res.status !== c.expect) { result.fail(page, `${c.path} answers ${res.status}${loc ? ` to ${loc.rel}` : ''}, expected ${c.expect}${c.location ? ` to ${c.location}` : ''} (${c.why})`, row); continue; }
    if (c.location && loc?.rel !== c.location) result.fail(page, `${c.path} goes to ${loc?.rel ?? 'nowhere'}, expected ${c.location} (${c.why})`, row);
    if (c.json && !isJson(res)) result.fail(page, `${c.path} answers ${header(res, 'content-type') ?? 'no content type'}, expected JSON (${c.why})`, row);
    if (c.html404 && !is404Page(res)) result.fail(page, `${c.path} does not answer with the 404 page (${c.why})`, row);
  }

  // 4. Browser: recover.js, /start by language, and redirect fragments.
  const browserJobs = [
    ...BROWSER_CASES.map((c) => ({ kind: 'case', c })),
    ...fragmentTargets.map((t) => ({ kind: 'fragment', t })),
  ];
  const results = await pool(browserJobs, ctx.opts.concurrency, async (job) => {
    if (job.kind === 'fragment') {
      const { t } = job;
      const lang = t.headers['accept-language'];
      const locale = lang ? lang.split(',')[0] : undefined;
      const r = await resolveFragment(ctx, t.source, { locale });
      const page = (r.final ?? t.destination).split(/[?#]/)[0];
      if (r.error) result.fail(t.source, `browser: ${t.source} could not load: ${r.error}`);
      else if (!r.exists) result.fail(page, `redirect ${t.source} -> ${t.destination}: lands on ${r.final}, and the fragment's target does not exist`, r);
      else if (!r.inView) result.fail(page, `redirect ${t.source} -> ${t.destination}: the target is not in view below the header (top ${r.top}, header ${r.headerBottom})`, r);
      return { kind: 'fragment', source: t.source, ...r };
    }
    const { c } = job;
    if (c.lost) {
      const o = await openPage(ctx, c.path, { width: 390, waitUntil: 'load' });
      try {
        if (o.navError) { result.fail(c.path, `browser: could not load: ${o.navError}`); return { ...c, error: o.navError }; }
        await settle(o.page, { pause: 300 });
        const s = await o.page.evaluate(() => {
          const first = document.querySelector('main [data-lang]');
          return { lang: document.documentElement.lang, first: first ? first.getAttribute('data-lang') : null, title: document.title, path: location.pathname };
        });
        const titles = await o.page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-title]')).map((e) => [e.getAttribute('data-lang'), e.getAttribute('data-title')])));
        if (s.path !== c.path) result.fail(c.path, `the 404 moved the visitor to ${s.path}`, s);
        if (s.lang !== c.lost) result.fail(c.path, `the 404 has lang="${s.lang}", expected ${c.lost} (${c.why})`, s);
        if (s.first !== c.lost) result.fail(c.path, `the 404 shows ${s.first} first, expected ${c.lost} (${c.why})`, s);
        if (titles[c.lost] && s.title !== titles[c.lost]) result.fail(c.path, `the 404 title is "${s.title}", expected "${titles[c.lost]}"`, s);
        return { ...c, ...s };
      } finally {
        await o.close();
      }
    }
    if (c.target) {
      const r = await resolveFragment(ctx, c.path, { locale: c.locale });
      const page = c.final.split(/[?#]/)[0];
      if (r.error) result.fail(c.path, `browser (${c.locale}): could not load: ${r.error}`);
      else if (r.final !== c.final) result.fail(c.path, `browser (${c.locale}): ${c.path} lands on ${r.final}, expected ${c.final} (${c.why})`, r);
      else if (!r.exists) result.fail(page, `browser (${c.locale}): ${c.path} lands on ${r.final}, and #${c.final.split('#')[1]} does not exist (${c.why})`, r);
      else if (!r.inView) result.fail(page, `browser (${c.locale}): the target of ${c.final} is not in view below the header (top ${r.top}, header ${r.headerBottom})`, r);
      return { ...c, ...r };
    }
    const o = await openPage(ctx, c.path, { width: 390, waitUntil: 'load' });
    try {
      if (o.navError) { result.fail(c.path.split(/[?#]/)[0], `browser: ${c.path} could not load: ${o.navError}`); return { ...c, error: o.navError }; }
      if (c.final) await o.page.waitForURL((u) => u.pathname + u.search + u.hash === c.final, { timeout: 5000 }).catch(() => {});
      await settle(o.page, { pause: 400 });
      const u = new URL(o.page.url());
      const final = u.pathname + u.search + u.hash;
      const page = c.path.split(/[?#]/)[0];
      if (u.origin !== ctx.origin) result.fail(page, `browser: ${c.path} left the site for ${u.href} (${c.why})`);
      else if (c.final && final !== c.final) result.fail(page, `browser: ${c.path} ends on ${final}, expected ${c.final} (${c.why})`);
      return { ...c, final, origin: u.origin };
    } finally {
      await o.close();
    }
  });
  rows.browser = results;
  result.data = rows;
  result.summary = `${rows.rules.length} vercel.json redirects, ${rows.slashes.length} trailing slashes, ${rows.pages.length} page statuses, ${rows.cases.length} extra cases, ${results.length} browser cases`;
}

if (isMain(import.meta.url)) standalone('redirects', run);
