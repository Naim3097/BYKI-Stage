// `vite preview` (port 5181) behaves like Vercel's static hosting for QA (07 §11.3):
// headers, redirects (with `has`, keeping the query), cleanUrls, trailingSlash: false, rewrites, the 404 page and a
// case-sensitive file system. /api runs api/index.js through a plain import(), as on Vercel.
// It reads vercel.json on every request, so a change shows without a restart.
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';

/** A Vercel source pattern ("/api/:path*", "/:path((?!api).*)", "/(.*)") as a RegExp with named groups. */
export function sourceToRegExp(source) {
  let out = '';
  for (let i = 0; i < source.length; ) {
    const rest = source.slice(i);
    const named = /^\/:([A-Za-z_]\w*)\*/.exec(rest);
    if (named) {
      out += `(?:/(?<${named[1]}>.*))?`;
      i += named[0].length;
      continue;
    }
    const param = /^:([A-Za-z_]\w*)/.exec(rest);
    if (param) {
      i += param[0].length;
      if (source[i] === '(') {
        const end = matchParen(source, i);
        out += `(?<${param[1]}>${source.slice(i + 1, end)})`;
        i = end + 1;
      } else {
        out += `(?<${param[1]}>[^/]+)`;
      }
      continue;
    }
    if (source[i] === '(') {
      const end = matchParen(source, i);
      out += source.slice(i, end + 1);
      i = end + 1;
      continue;
    }
    out += /[.+?^${}|[\]\\]/.test(source[i]) ? `\\${source[i]}` : source[i];
    i += 1;
  }
  return new RegExp(`^${out}$`);
}

function matchParen(s, start) {
  let depth = 0;
  for (let i = start; i < s.length; i += 1) {
    if (s[i] === '\\') { i += 1; continue; }
    if (s[i] === '(') depth += 1;
    if (s[i] === ')') { depth -= 1; if (depth === 0) return i; }
  }
  throw new Error(`Unbalanced parentheses in "${s}"`);
}

function fill(destination, groups = {}) {
  return destination.replace(/:([A-Za-z_]\w*)\*?/g, (_, name) => groups[name] ?? '');
}

function hasMatches(has = [], req) {
  return has.every((h) => {
    if (h.type !== 'header') return false;
    const v = req.headers[String(h.key).toLowerCase()];
    if (v === undefined) return false;
    return h.value === undefined ? true : new RegExp(h.value).test(Array.isArray(v) ? v.join(',') : v);
  });
}

/** Headers for a path: every matching rule applies, later rules win for the same name. */
export function headersFor(conf, pathname) {
  const out = {};
  for (const rule of conf.headers ?? []) {
    if (sourceToRegExp(rule.source).test(pathname)) for (const h of rule.headers) out[h.key] = h.value;
  }
  return out;
}

/**
 * A redirect keeps the request's query when its destination has no query of its own, between the path and
 * the fragment: /start?utm_source=box goes to /guide?utm_source=box#start (07 §5.3 item 5; request
 * qa-tools-000). Vercel's own behaviour is confirmed on the first preview deployment.
 */
export function withQuery(location, search) {
  const s = String(search ?? '');
  if (!s || s === '?') return location;
  const at = location.indexOf('#');
  const base = at === -1 ? location : location.slice(0, at);
  if (base.includes('?')) return location;
  return `${base}${s.startsWith('?') ? s : `?${s}`}${at === -1 ? '' : location.slice(at)}`;
}

/** The first matching redirect as { status, location }, or null. `search` is the request's query, kept. */
export function redirectFor(conf, pathname, req, search = '') {
  for (const r of conf.redirects ?? []) {
    const m = sourceToRegExp(r.source).exec(pathname);
    if (m && hasMatches(r.has, req)) {
      const status = r.statusCode ?? (r.permanent === false ? 307 : 308);
      return { status, location: withQuery(fill(r.destination, m.groups), search) };
    }
  }
  return null;
}

/** The first matching rewrite destination, or null. */
export function rewriteFor(conf, pathname) {
  for (const r of conf.rewrites ?? []) {
    const m = sourceToRegExp(r.source).exec(pathname);
    if (m) return fill(r.destination, m.groups);
  }
  return null;
}

/** True when `rel` exists with exactly this spelling (Vercel's file system is case-sensitive). */
function existsExact(dir, rel) {
  let cur = dir;
  for (const part of rel.split('/').filter(Boolean)) {
    let names;
    try { names = fs.readdirSync(cur); } catch { return false; }
    if (!names.includes(part)) return false;
    cur = path.join(cur, part);
  }
  try { return fs.statSync(cur).isFile(); } catch { return false; }
}

/**
 * The request's URL with its path kept as a path, as tools/vite/ssr-dev.mjs does: new URL('//evil.example/x', base)
 * would read "evil.example" as the host, so the origin is prefixed instead.
 */
export function requestUrl(raw, origin = 'http://localhost') {
  const s = String(raw || '/');
  return new URL(s.startsWith('/') ? `${origin}${s}` : s, origin);
}

/** A redirect to a path on this site: a leading "//" is collapsed, so it can never read as another host. */
export function sameSiteLocation(location) {
  return String(location).replace(/^\/{2,}/, '/');
}

function toRequest(req) {
  const url = requestUrl(req.originalUrl ?? req.url, `http://${req.headers.host ?? 'localhost'}`);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined || k.startsWith(':')) continue;
    if (Array.isArray(v)) v.forEach((x) => headers.append(k, x)); else headers.set(k, v);
  }
  headers.set('x-forwarded-for', req.socket?.remoteAddress ?? '127.0.0.1');
  const init = { method: req.method ?? 'GET', headers };
  if (init.method !== 'GET' && init.method !== 'HEAD') { init.body = Readable.toWeb(req); init.duplex = 'half'; }
  return new Request(url, init);
}

export function vercelLike() {
  return {
    name: 'byki-vercel-like-preview',
    configurePreviewServer(server) {
      const root = server.config.root;
      const dist = path.resolve(root, server.config.build.outDir);
      server.middlewares.use(async (req, res, next) => {
        try {
          const conf = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
          const url = requestUrl(req.originalUrl ?? req.url ?? '/');
          let p;
          try { p = decodeURIComponent(url.pathname); } catch { p = url.pathname; }
          for (const [k, v] of Object.entries(headersFor(conf, p))) res.setHeader(k, v);

          const notFound = () => {
            res.statusCode = 404;
            const page = path.join(dist, '404.html');
            if (fs.existsSync(page)) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(fs.readFileSync(page)); }
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            return res.end('404');
          };
          const redirect = (status, location) => { res.statusCode = status; res.setHeader('Location', sameSiteLocation(location)); res.end(); };

          if (conf.trailingSlash === false && p.length > 1 && p.endsWith('/')) return redirect(308, (p.replace(/\/+$/, '') || '/') + url.search);
          const r = redirectFor(conf, p, req, url.search);
          if (r) return redirect(r.status, r.location);

          if (p === '/api' || p.startsWith('/api/')) {
            const mod = await import(pathToFileURL(path.join(root, 'api', 'index.js')).href);
            const response = await mod.default.fetch(toRequest(req));
            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            return res.end(Buffer.from(await response.arrayBuffer()));
          }

          // The file system, with cleanUrls.
          const rel = p.replace(/^\/+/, '');
          if (/\.[A-Za-z0-9]+$/.test(p)) {
            if (conf.cleanUrls && p.endsWith('.html')) {
              const bare = p.replace(/(?:\/index)?\.html$/, '') || '/';
              return redirect(308, bare + url.search);
            }
            if (existsExact(dist, rel)) return next();
          } else {
            const candidates = p === '/' ? ['index.html'] : [`${rel}.html`, `${rel}/index.html`];
            const hit = candidates.find((c) => existsExact(dist, c));
            if (hit) { req.url = `/${hit}${url.search}`; return next(); }
          }

          const target = rewriteFor(conf, p);
          if (target && target !== p) {
            // As on Vercel with cleanUrls: a page is known by its clean address, so a destination that names the
            // .html file finds nothing there (the order pages answered 404 on production this way, 1 January 2027).
            const t = target.replace(/^\/+/, '');
            const files = /\.[A-Za-z0-9]+$/.test(t)
              ? (conf.cleanUrls && t.endsWith('.html') ? [] : [t])
              : [`${t}.html`, `${t}/index.html`];
            const file = files.find((c) => existsExact(dist, c));
            if (file) { req.url = `/${file}${url.search}`; return next(); }
          }
          return notFound();
        } catch (err) {
          next(err);
        }
      });
    },
  };
}
