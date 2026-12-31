// The two languages (07 §3.3). English at the root, Malay under /ms, with the same English slugs.
// Pure functions, no React: the router, the prerender and node --test import them.
// The site never guesses a language: the path decides (the /start short path is the only exception,
// and it lives in vercel.json).

export const languages = {
  en: { id: 'en', prefix: '', lang: 'en', og: 'en_MY', name: 'English', short: 'EN' },
  ms: { id: 'ms', prefix: '/ms', lang: 'ms', og: 'ms_MY', name: 'Bahasa Malaysia', short: 'BM' },
};

/** Language ids in the order the site lists them. */
export const langIds = ['en', 'ms'];

export const otherLang = (lang) => (lang === 'ms' ? 'en' : 'ms');

/**
 * Splits a normalised path into its language and its English path:
 * '/ms/adapter' gives { lang: 'ms', path: '/adapter' }, '/ms' gives { lang: 'ms', path: '/' }.
 */
export function splitPath(pathname) {
  const p = pathname || '/';
  if (p === '/ms' || p.startsWith('/ms/')) return { lang: 'ms', path: p.slice(3) || '/' };
  return { lang: 'en', path: p };
}

/** The path of an English path in a language: pathIn('ms', '/adapter') is '/ms/adapter'; Home is '/ms'. */
export function pathIn(lang, path) {
  const p = path || '/';
  const prefix = languages[lang]?.prefix ?? '';
  if (!prefix) return p;
  return p === '/' ? prefix : `${prefix}${p}`;
}
