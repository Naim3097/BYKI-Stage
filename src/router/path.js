// One spelling per page (07 §3.2): forward slashes only, no repeated slashes, no trailing slash,
// lower case. Pure, so node --test can check it, and public/recover.js repeats the same rule.

export function normalizePath(path) {
  let p = String(path ?? '/').replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  if (!p.startsWith('/')) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, '') || '/';
  return p.toLowerCase();
}

/**
 * The address the router writes on start when a host served a page under another spelling of its path
 * ("//adapter", "/ms//adapter", "/adapter/"): the clean path with the query and fragment kept, or null when
 * the path is already clean (03 §3.1; request qa-tools-000). The result always starts with a single "/",
 * so history.replaceState can never point at another origin.
 */
export function cleanAddress({ pathname, search = '', hash = '' } = {}) {
  const raw = String(pathname ?? '/');
  const clean = normalizePath(raw);
  return clean === raw ? null : clean + (search || '') + (hash || '');
}

/**
 * Splits a site link into { pathname, search, hash }, or returns null when it is not a path on this
 * site: only "/x", "/x?y" and "/x#z" are accepted. "//host", "http:", "mailto:" and "javascript:" are
 * refused, so the router can never send anyone to another origin.
 */
export function parseSiteHref(href) {
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//') || href.startsWith('/\\')) return null;
  const hashAt = href.indexOf('#');
  const beforeHash = hashAt === -1 ? href : href.slice(0, hashAt);
  const hash = hashAt === -1 ? '' : href.slice(hashAt);
  const queryAt = beforeHash.indexOf('?');
  const rawPath = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt);
  const search = queryAt === -1 ? '' : beforeHash.slice(queryAt);
  if (/[\s<>"]/.test(rawPath)) return null;
  const pathname = normalizePath(rawPath);
  if (pathname.startsWith('//')) return null;
  return { pathname, search: search === '?' ? '' : search, hash: hash === '#' ? '' : hash };
}
