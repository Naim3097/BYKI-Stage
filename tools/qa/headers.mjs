// QA: response headers (07 §5.2, §5.3 items 7 to 9, §13.2).
//
// Static, from vercel.json (or --vercel), for every page of the build and config.mjs HEADER_PATHS:
// - each header name is set by exactly one rule for any path (Vercel does not document which rule wins);
// - the matrix below, from the merged rules.
// Live, over plain HTTP (raw headers, so a header sent twice is seen twice), for a sample of each kind:
// - every header appears once per response (a duplicate of a vercel.json header fails, another warns);
// - the same matrix on the real responses, plus /api/store's own cache (s-maxage=15,
//   stale-while-revalidate=15, set in code), JSON on the API, and HSTS on https deployments.
//
// The matrix (07 §5.2):
// - everywhere: X-Content-Type-Options nosniff, X-Frame-Options DENY, Permissions-Policy; no
//   Cross-Origin-Opener-Policy (it broke Lighthouse); no Access-Control-Allow-Origin;
// - pages, files, assets and the 404: the site CSP (default-src 'self', no 'unsafe-inline', frame-ancestors
//   'none'); no Referrer-Policy from vercel.json; no X-Robots-Tag from vercel.json;
// - checkout, status and admin: the same CSP, Referrer-Policy no-referrer, Cache-Control no-store,
//   X-Robots-Tag noindex;
// - /api: CSP default-src 'none', X-Robots-Tag noindex;
// - /assets/: Cache-Control public, max-age=31536000, immutable.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain, standalone } from './lib/context.mjs';
import { request } from './lib/http.mjs';
import { HEADER_PATHS } from './config.mjs';

/** The kind of a path, for the matrix. */
export function kindOf(p) {
  if (/^\/(ms\/)?checkout(\/|$)/.test(p)) return 'checkout';
  if (/^\/(ms\/)?order(\/|$)/.test(p)) return 'checkout'; // the order form and its status page (R3 PAY)
  if (/^\/admin(\/|$)/.test(p)) return 'admin';
  if (/^\/api(\/|$)/.test(p)) return 'api';
  if (/^\/assets\//.test(p)) return 'asset';
  return 'page';
}

/** Problems with one path's headers (a map of lower-case name to value), for its kind. */
export function matrixProblems(kind, h, { live = false, https = false, apiStore = false } = {}) {
  const out = [];
  const has = (n) => h[n] !== undefined;
  const eq = (n, v) => String(h[n] ?? '').trim().toLowerCase() === v.toLowerCase();
  const need = (n, v) => { if (!eq(n, v)) out.push(`${n} is ${has(n) ? `"${h[n]}"` : 'missing'}, expected "${v}"`); };
  need('x-content-type-options', 'nosniff');
  need('x-frame-options', 'DENY');
  if (!has('permissions-policy')) out.push('permissions-policy is missing');
  if (has('cross-origin-opener-policy')) out.push(`cross-origin-opener-policy is set ("${h['cross-origin-opener-policy']}"); 07 §5.2 leaves it out (Lighthouse NO_NAVSTART)`);
  if (has('access-control-allow-origin')) out.push(`access-control-allow-origin is set ("${h['access-control-allow-origin']}")`);
  const csp = String(h['content-security-policy'] ?? '');
  if (kind === 'api') {
    if (!/default-src 'none'/.test(csp)) out.push(`content-security-policy is "${csp || 'missing'}", expected default-src 'none'`);
    need('x-robots-tag', 'noindex');
    if (live && apiStore && !/s-maxage=15/.test(h['cache-control'] ?? '')) out.push(`cache-control is "${h['cache-control'] ?? 'missing'}", expected s-maxage=15, stale-while-revalidate=15 (set in code)`);
  } else {
    if (!/default-src 'self'/.test(csp) || !/frame-ancestors 'none'/.test(csp)) out.push(`content-security-policy is "${csp || 'missing'}", expected the site CSP`);
    if (/'unsafe-inline'|'unsafe-eval'/.test(csp)) out.push(`content-security-policy allows ${csp.match(/'unsafe-(inline|eval)'/)[0]}`);
  }
  if (kind === 'checkout' || kind === 'admin') {
    need('referrer-policy', 'no-referrer');
    need('cache-control', 'no-store');
    need('x-robots-tag', 'noindex');
  }
  if (kind === 'page' || kind === 'asset') {
    if (has('referrer-policy')) out.push(`referrer-policy is set ("${h['referrer-policy']}"); only checkout, status and admin set it`);
    if (!live && has('x-robots-tag')) out.push(`x-robots-tag is set by vercel.json ("${h['x-robots-tag']}") on a page`);
  }
  if (kind === 'asset') need('cache-control', 'public, max-age=31536000, immutable');
  if (live && https && !has('strict-transport-security')) out.push('strict-transport-security is missing (07 §5.3 item 9)');
  return out;
}

export async function run(ctx, result) {
  const { sourceToRegExp } = await import(pathToFileURL(path.join(ctx.root, 'tools', 'vite', 'preview.mjs')).href);
  const rules = (ctx.vercel.headers ?? []).map((r) => ({ ...r, re: sourceToRegExp(r.source) }));
  const samples = Object.entries(HEADER_PATHS).flatMap(([, list]) => list);
  const staticPaths = [...new Set([...ctx.pageList.pages.map((p) => p.url), ...samples])];
  const rows = { static: [], live: [] };

  // 1. Static: one rule per header name, and the matrix on the merged headers.
  for (const p of staticPaths) {
    const setters = {};
    const merged = {};
    for (const r of rules) {
      if (!r.re.test(p)) continue;
      for (const h of r.headers) {
        const n = h.key.toLowerCase();
        (setters[n] ??= []).push(r.source);
        merged[n] = h.value;
      }
    }
    for (const [n, srcs] of Object.entries(setters)) {
      if (srcs.length > 1) result.fail(p, `vercel.json: ${n} is set by ${srcs.length} rules for ${p}: ${srcs.join(' and ')} (07 §5.2: exactly one)`, { header: n, sources: srcs });
    }
    for (const problem of matrixProblems(kindOf(p), merged)) result.fail(p, `vercel.json for ${p} (${kindOf(p)}): ${problem}`);
    rows.static.push({ path: p, kind: kindOf(p), rules: [...new Set(Object.values(setters).flat())] });
  }

  // 2. Live: raw headers on a sample of each kind (a real file under /assets/ from the build).
  const assetDir = ctx.buildDir ? path.join(ctx.buildDir, 'assets') : null;
  const realAsset = assetDir && fs.existsSync(assetDir) ? fs.readdirSync(assetDir).find((f) => f.endsWith('.js')) : null;
  const livePaths = [...new Set([
    ...HEADER_PATHS.page, ...HEADER_PATHS.checkout, ...HEADER_PATHS.admin, ...HEADER_PATHS.api,
    ...(realAsset ? [`/assets/${realAsset}`] : []), ...HEADER_PATHS.file, ...HEADER_PATHS.lost,
  ])];
  if (!realAsset) result.skip('live /assets/ headers', 'no build folder with assets to pick a real file from');
  const configured = new Set(rules.flatMap((r) => r.headers.map((h) => h.key.toLowerCase())));
  const https = new URL(ctx.base).protocol === 'https:';
  for (const p of livePaths) {
    let res;
    try {
      res = await request(ctx, p);
    } catch (err) {
      result.fail(p, `request failed: ${err.message}`);
      continue;
    }
    const counts = {};
    for (const [k] of res.raw) counts[k.toLowerCase()] = (counts[k.toLowerCase()] ?? 0) + 1;
    for (const [n, c] of Object.entries(counts)) {
      if (c < 2 || n === 'set-cookie') continue;
      const msg = `${n} appears ${c} times in the response to ${p}: ${res.headers[n].map((v) => `"${v.slice(0, 60)}"`).join(', ')}`;
      if (configured.has(n)) result.fail(p, msg); else result.warn(p, msg);
    }
    const h = Object.fromEntries(Object.entries(res.headers).map(([k, v]) => [k, v.join(', ')]));
    const kind = kindOf(p);
    for (const problem of matrixProblems(kind, h, { live: true, https, apiStore: p === '/api/store' })) result.fail(p, `live ${p} (${kind}, status ${res.status}): ${problem}`);
    if (kind === 'api' && !/application\/json/.test(h['content-type'] ?? '')) result.fail(p, `live ${p}: content-type "${h['content-type'] ?? 'missing'}", expected JSON`);
    rows.live.push({ path: p, kind, status: res.status, headers: h });
  }
  if (!https) result.note('Not https: Strict-Transport-Security is checked on a deployment only (07 §5.3 item 9).');
  if (ctx.local) result.note('Local preview: Vercel adds its own headers on a deployment (X-Robots-Tag noindex on previews, HSTS); run against a preview deployment for 07 §5.3 items 7 to 9.');
  result.data = rows;
  result.summary = `${rows.static.length} paths checked against vercel.json (${rules.length} header rules), ${rows.live.length} live responses`;
}

if (isMain(import.meta.url)) standalone('headers', run);
