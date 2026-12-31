// Reading the built HTML without a browser: tags, attributes, ids, links, and which file serves a path.
// Node built-ins only. The prerender writes simple, well-formed HTML, so regular expressions are enough.
import fs from 'node:fs';
import path from 'node:path';

const decode = (s) => String(s)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, '\u00A0').replace(/&amp;/g, '&');

export function attrsOf(inner) {
  const out = {};
  for (const m of String(inner).matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

/** Every <name ...> start tag: [{ attrs, index }]. */
export const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))].map((m) => ({ attrs: attrsOf(m[1]), index: m.index }));

/** Every id in the document. */
export const idsOf = (html) => new Set([...html.matchAll(/\sid\s*=\s*"([^"]+)"/gi)].map((m) => decode(m[1])));

/** Every <a href> with the attributes that matter for links: [{ href, hreflang, lang, text }]. */
export function anchorsOf(html) {
  const out = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const a = attrsOf(m[1]);
    if (!('href' in a)) continue;
    out.push({ href: a.href, hreflang: a.hreflang ?? null, lang: a.lang ?? null, cls: a.class ?? '', text: decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 60) });
  }
  return out;
}

/** The page's URL from its file: index.html is '/', ms/adapter/index.html is '/ms/adapter'. */
export const urlOfFile = (relFile) => (relFile === 'index.html' ? '/' : `/${relFile.replace(/\/?index\.html$/, '').replace(/\.html$/, '')}`);

export const langOfUrl = (url) => (url === '/ms' || url.startsWith('/ms/') ? 'ms' : 'en');

/** The English path of a URL: '/ms/adapter' -> '/adapter', '/ms' -> '/'. */
export const englishPath = (url) => (url === '/ms' ? '/' : url.startsWith('/ms/') ? url.slice(3) : url);

/** The same page in the other language. */
export const twinOf = (url) => (langOfUrl(url) === 'ms' ? englishPath(url) : url === '/' ? '/ms' : `/ms${url}`);

/** True when name exists in dir with exactly this spelling (Vercel's file system is case-sensitive). */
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
 * The file in buildDir that serves a clean URL path, the way Vercel's cleanUrls does, or null.
 * '/' -> index.html; '/adapter' -> adapter.html or adapter/index.html; '/recover.js' -> recover.js.
 */
export function fileForPath(buildDir, urlPath) {
  const p = String(urlPath).split('#')[0].split('?')[0];
  const rel = p.replace(/^\/+/, '');
  if (p === '/' || p === '') return existsExact(buildDir, 'index.html') ? 'index.html' : null;
  if (/\.[A-Za-z0-9]+$/.test(p)) return existsExact(buildDir, rel) ? rel : null;
  for (const c of [`${rel}.html`, `${rel}/index.html`]) if (existsExact(buildDir, c)) return c;
  return null;
}

/** Every file under dir, as paths relative to dir with forward slashes. */
export function filesUnder(dir, test = () => true, base = dir, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '.vite' || e.name === 'node_modules') continue;
      filesUnder(full, test, base, out);
    } else if (e.isFile()) {
      const rel = path.relative(base, full).split(path.sep).join('/');
      if (test(rel)) out.push(rel);
    }
  }
  return out.sort();
}
