// The site's router (07 §3.2): a flat list of known paths and no third-party router. Pages import
// Link, LanguageLink, navigate and useLocation from here and nowhere else.
//
// Behaviour:
// 1. Before a page changes, its code and words load (the preloader from src/routes.js) and <html>
//    carries aria-busy. The old page stays until the new one is ready, so nothing flashes.
// 2. After a push navigation Layout updates the title, scrolls to the fragment or the top, and moves
//    focus to the H1 (or to the fragment's target).
// 3. Back and Forward restore the scroll position exactly and do not move focus.
// 4. A fragment link on the same page pushes history and scrolls; focus goes to the target, or to the
//    first heading inside it.
// 5. Page modules may export `aliases` ({ care: '/guide#care' }); App replaces the URL after hydration.
// 6. Unknown paths render Lost in the current language.
// 7. It never sends anyone to another origin: Link and navigate accept site paths only.
// 8. On start, an address with another spelling of the page's path ("//adapter", "/ms//adapter") is
//    replaced with the clean one (history.replaceState), keeping the query and the fragment (03 §3.1).
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { normalizePath, parseSiteHref, cleanAddress } from './path.js';
import { languages, splitPath, pathIn } from '../i18n/index.js';
import { track } from '../lib/track.js';

export { normalizePath, parseSiteHref } from './path.js';

const LocationContext = createContext(null);

let setLocationState = null;
let preloader = () => Promise.resolve();
let currentKey = 'first';
let navId = 0;
const positions = new Map();

const newKey = () => Math.random().toString(36).slice(2, 10);
// C50 trim (BUILDS-1): the development messages test import.meta.env?.DEV in place, as Button.jsx does, so the
// production build folds them away (a helper function kept every message in the shipped JS).

/** Registered by src/main.jsx: loads a path's page code and words. */
export function setPreloader(fn) {
  preloader = fn;
}

/** Starts loading a path's page and words (Link does this on pointerenter and focus). */
export function warm(href) {
  const p = parseSiteHref(href);
  if (p) preloader(p.pathname).catch(() => {});
}

function here() {
  return { pathname: normalizePath(window.location.pathname), search: window.location.search, hash: window.location.hash };
}

/**
 * Goes to a page of this site. `to` is a site path ("/ms/adapter#order"). Options:
 * - replace: replace the current history entry instead of adding one;
 * - scroll: false keeps the scroll position and focus (for a query change the page handles itself).
 */
export async function navigate(to, { replace = false, scroll = true } = {}) {
  const next = parseSiteHref(to);
  if (!next) {
    if (import.meta.env?.DEV) console.error(`navigate: refused "${to}": only paths on this site are allowed`);
    return;
  }
  const url = next.pathname + next.search + next.hash;
  const now = here();
  if (next.pathname === now.pathname && next.search === now.search) {
    positions.set(currentKey, window.scrollY);
    if (!replace) currentKey = newKey();
    window.history[replace ? 'replaceState' : 'pushState']({ key: currentKey }, '', url);
    setLocationState?.((l) => ({ ...l, hash: next.hash, action: 'hash', key: currentKey, scroll }));
    return;
  }
  const id = ++navId;
  const html = document.documentElement;
  html.setAttribute('aria-busy', 'true');
  try {
    await preloader(next.pathname);
  } catch (err) {
    html.removeAttribute('aria-busy');
    if (import.meta.env?.DEV) console.error('navigate: preload failed, loading the page normally', err);
    window.location.assign(url); // for example a chunk from an older deployment
    return;
  }
  if (id !== navId) return; // a later navigation has started
  html.removeAttribute('aria-busy');
  positions.set(currentKey, window.scrollY);
  currentKey = newKey();
  window.history[replace ? 'replaceState' : 'pushState']({ key: currentKey }, '', url);
  setLocationState?.({ ...next, action: replace ? 'replace' : 'push', key: currentKey, scroll });
}

/** Wraps the app. `url` is given on the server only. */
export function Router({ url, children }) {
  const [loc, setLoc] = useState(() => {
    if (url !== undefined) {
      const p = parseSiteHref(url) ?? { pathname: '/', search: '', hash: '' };
      return { ...p, action: 'first', key: 'first' };
    }
    return { ...here(), action: 'first', key: currentKey };
  });

  useEffect(() => {
    setLocationState = setLoc;
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const state = window.history.state;
    const keyed = Boolean(state && typeof state.key === 'string');
    if (keyed) currentKey = state.key;
    // The page already rendered from normalizePath(); the address bar now says the same (behaviour 8).
    const clean = cleanAddress(window.location);
    if (clean) window.history.replaceState({ ...(state ?? {}), key: currentKey }, '', clean);
    else if (!keyed) window.history.replaceState({ ...(state ?? {}), key: currentKey }, '');

    const onPop = async (e) => {
      const key = e.state && typeof e.state.key === 'string' ? e.state.key : null;
      const next = here();
      if (!key) {
        // A plain fragment link (the skip link) made this entry. The browser has already scrolled.
        currentKey = newKey();
        window.history.replaceState({ key: currentKey }, '');
        setLoc((l) => ({ ...l, hash: next.hash, action: 'native', key: currentKey }));
        return;
      }
      positions.set(currentKey, window.scrollY);
      currentKey = key;
      const id = ++navId;
      try {
        await preloader(next.pathname);
      } catch {
        window.location.reload();
        return;
      }
      if (id !== navId) return;
      setLoc({ ...next, action: 'pop', key, y: positions.get(key) ?? 0 });
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (setLocationState === setLoc) setLocationState = null;
    };
  }, []);

  return <LocationContext.Provider value={loc}>{children}</LocationContext.Provider>;
}

/** { pathname, search, hash, action, key }. action: first, push, replace, pop, hash or native. */
export function useLocation() {
  const loc = useContext(LocationContext);
  if (!loc) throw new Error('useLocation() needs <Router>');
  return loc;
}

/**
 * A site path in a language. English paths are written everywhere ("/warranty#claim"); on Malay pages
 * they become "/ms/warranty#claim". A path that is already Malay is left as it is. null when `to` is
 * not a path on this site.
 */
export function localize(to, lang) {
  const p = parseSiteHref(to);
  if (!p) return null;
  const path = splitPath(p.pathname).lang === 'ms' ? p.pathname : pathIn(lang, p.pathname);
  return path + p.search + p.hash;
}

const isPlainLeftClick = (e, rest) => !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey
  || e.shiftKey || e.altKey || rest.target || rest.download);

/**
 * A link inside the site, in the current language. Plain left clicks navigate inside the app; modified
 * clicks, `target` and `download` are left to the browser. Preloads its target on pointerenter and focus.
 */
export function Link({ to, replace = false, onClick, onPointerEnter, onFocus, children, ...rest }) {
  const loc = useLocation();
  const href = localize(to, splitPath(loc.pathname).lang);
  if (!href) {
    if (import.meta.env?.DEV) console.error(`<Link to="${to}">: only paths on this site are allowed`);
    return <a {...rest}>{children}</a>;
  }
  return (
    <a
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (!isPlainLeftClick(e, rest)) return;
        e.preventDefault();
        navigate(href, { replace });
      }}
      onPointerEnter={(e) => { onPointerEnter?.(e); warm(href); }}
      onFocus={(e) => { onFocus?.(e); warm(href); }}
    >
      {children}
    </a>
  );
}

/**
 * The language switch: a link to this page in `lang`. Its href works without JavaScript and for
 * crawlers; on click it keeps the query and the fragment of the address at that moment
 * (/demo?step=results becomes /ms/demo?step=results).
 */
export function LanguageLink({ lang, onClick, children, ...rest }) {
  const loc = useLocation();
  const { lang: from, path } = splitPath(loc.pathname);
  const href = pathIn(lang, path);
  // Once mounted, the address is written from the page's own URL, as the click below reads it. A page served from a
  // shell (/order/<ref> is the prerendered /order/status) hydrates over the shell's href, and React keeps a server
  // attribute that differs, so "open in new tab" and copy link would lead to the shell (R3, CHECK-FLOW N1).
  const self = useRef(null);
  useEffect(() => {
    const live = pathIn(lang, splitPath(normalizePath(window.location.pathname)).path);
    if (self.current && self.current.getAttribute('href') !== live) self.current.setAttribute('href', live);
  }, [lang, loc.pathname]);
  return (
    <a
      ref={self}
      lang={languages[lang].lang}
      hrefLang={languages[lang].lang}
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (!isPlainLeftClick(e, rest)) return;
        e.preventDefault();
        const current = splitPath(normalizePath(window.location.pathname)).path;
        if (from !== lang) track('language_switch', { from, to: lang, page: path === '/' ? 'home' : path.slice(1).split('/')[0] });
        navigate(pathIn(lang, current) + window.location.search + window.location.hash);
      }}
      onPointerEnter={() => warm(href)}
      onFocus={() => warm(href)}
    >
      {children}
    </a>
  );
}
