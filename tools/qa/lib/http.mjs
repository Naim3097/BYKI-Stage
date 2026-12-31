// Plain HTTP for redirects.mjs and headers.mjs: one request, no redirect following, raw headers kept (so a
// header sent twice is seen twice). Requests go to the tested origin only; the protection bypass header (a
// deployment only, read from the environment) is added to those requests and never written anywhere.
import http from 'node:http';
import https from 'node:https';

/**
 * GET (or HEAD) base + path. Returns { status, headers, raw, body, location } where headers maps lower-case
 * names to arrays of values, raw is [[name, value], ...] as received, and body is the first 256 KB as text.
 */
export function request(ctx, path, { headers = {}, method = 'GET', timeout = 15000 } = {}) {
  const base = new URL(ctx.base);
  const lib = base.protocol === 'https:' ? https : http;
  const h = { 'user-agent': 'byki-qa', 'accept-encoding': 'identity', ...headers };
  if (ctx.bypass) h[ctx.bypass.name] = ctx.bypass.value;
  return new Promise((resolve, reject) => {
    const req = lib.request({
      protocol: base.protocol,
      hostname: base.hostname,
      port: base.port || (base.protocol === 'https:' ? 443 : 80),
      method,
      path, // as given: "//evil.example" and "/Adapter" must reach the server unchanged
      headers: h,
      timeout,
    }, (res) => {
      const raw = [];
      for (let i = 0; i < res.rawHeaders.length; i += 2) raw.push([res.rawHeaders[i], res.rawHeaders[i + 1]]);
      const map = {};
      for (const [k, v] of raw) (map[k.toLowerCase()] ??= []).push(v);
      const chunks = [];
      let size = 0;
      res.on('data', (c) => { if (size < 262144) { chunks.push(c); size += c.length; } });
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: map,
        raw,
        body: Buffer.concat(chunks).toString('utf8'),
        location: map.location?.[0] ?? null,
      }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error(`timed out after ${timeout} ms`)));
    req.on('error', reject);
    req.end();
  });
}

/** The first value of a header, or null. */
export const header = (res, name) => res.headers[name.toLowerCase()]?.[0] ?? null;

/** Resolves a Location against the tested origin. Returns { url, sameOrigin, rel } (rel: path + query + hash). */
export function resolveLocation(ctx, location, from = '/') {
  const u = new URL(location, new URL(from, ctx.base));
  return { url: u.href, sameOrigin: u.origin === ctx.origin, rel: u.pathname + u.search + u.hash };
}

/** Follows redirects on the tested origin (at most 6 hops). Returns { chain: [{ path, status, location }], final, offSite }. */
export async function follow(ctx, path, opts = {}) {
  const chain = [];
  let current = path;
  for (let i = 0; i < 6; i += 1) {
    const res = await request(ctx, current, opts);
    chain.push({ path: current, status: res.status, location: res.location });
    if (res.status < 300 || res.status >= 400 || !res.location) return { chain, final: res, offSite: false };
    const next = resolveLocation(ctx, res.location, current);
    if (!next.sameOrigin) return { chain, final: res, offSite: next.url };
    current = next.rel.split('#')[0];
  }
  return { chain, final: null, offSite: false, loop: true };
}
