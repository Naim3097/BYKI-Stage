// Two languages, one site. English lives at /, Bahasa Malaysia under /ms, page for page.
// A page reads its words from useLocale().c, and links through <Go> so a reader stays in their language.
import { createContext, useContext, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import en from './content/en.js';
import ms from './content/ms.js';
import { site } from './site.config.js';

export const languages = [
  { id: 'en', short: 'EN', name: 'English', base: '', tag: 'en', og: 'en_MY', content: en },
  { id: 'ms', short: 'BM', name: 'Bahasa Malaysia', base: '/ms', tag: 'ms', og: 'ms_MY', content: ms },
];

const byId = Object.fromEntries(languages.map((l) => [l.id, l]));

/** A path of the site in one language: '/app#check' in Malay is '/ms/app#check'. A part of the page ('#order') is left as it is. */
export function pathIn(lang, to) {
  if (typeof to !== 'string' || !to.startsWith('/')) return to;
  const { base } = byId[lang];
  if (!base) return to;
  return to === '/' ? base : `${base}${to}`;
}

/** A path without its language: '/ms/app' is '/app'. */
export function plainPath(pathname) {
  for (const { base } of languages) {
    if (base && (pathname === base || pathname.startsWith(`${base}/`))) return pathname.slice(base.length) || '/';
  }
  return pathname;
}

const Locale = createContext({ lang: 'en', c: en, path: (to) => to });

export function LocaleProvider({ lang, children }) {
  const value = useMemo(() => ({ lang, c: byId[lang].content, path: (to) => pathIn(lang, to) }), [lang]);
  return <Locale.Provider value={value}>{children}</Locale.Provider>;
}

/** The reader's language, its words (c), and path() for links. */
export const useLocale = () => useContext(Locale);

/** A link inside the site, kept in the reader's language. */
export function Go({ to, ...rest }) {
  const { path } = useLocale();
  return <Link to={path(to)} {...rest} />;
}

/** A date written out in the reader's language: 28 December 2026, 28 Disember 2026. */
export function longDate(lang, iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(lang === 'ms' ? 'ms-MY' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(y, m - 1, d));
}

const setMeta = (selector, value) => document.head.querySelector(selector)?.setAttribute('content', value);

/**
 * What a page tells the browser and search engines about itself: its title and summary,
 * its language, where it lives, and where the same page is in the other language.
 */
export function usePage({ title, description }, { index = true } = {}) {
  const { lang } = useLocale();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = title;
    document.documentElement.lang = byId[lang].tag;
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:locale"]', byId[lang].og);
    if (description) {
      setMeta('meta[name="description"]', description);
      setMeta('meta[property="og:description"]', description);
    }

    document.head.querySelectorAll('[data-page]').forEach((el) => el.remove());
    const add = (tag, attrs) => {
      const el = document.createElement(tag);
      Object.entries({ ...attrs, 'data-page': '' }).forEach(([k, v]) => el.setAttribute(k, v));
      document.head.appendChild(el);
    };
    if (!index) {
      add('meta', { name: 'robots', content: 'noindex' });
      return;
    }
    const origin = site.url || window.location.origin;
    const plain = plainPath(pathname);
    add('link', { rel: 'canonical', href: `${origin}${pathIn(lang, plain)}` });
    languages.forEach((l) => add('link', { rel: 'alternate', hreflang: l.tag, href: `${origin}${pathIn(l.id, plain)}` }));
    add('link', { rel: 'alternate', hreflang: 'x-default', href: `${origin}${pathIn('en', plain)}` });
  }, [title, description, lang, pathname, index]);
}
