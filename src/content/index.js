// Words loading (07 §6.1). Each words file is its own chunk, per language and page; the router
// preloads a page's words (route.words plus 'site') before the page is shown, and components read
// them synchronously with useWords(). {fact:} tokens are already filled at build time
// (tools/vite/content.mjs); an empty fact arrives as null, and components hide null.
import { load, read, has } from '../lib/modules.js';
import { usePage } from '../lib/page.js';

const files = import.meta.glob(['./en/*.js', './ms/*.js']);

const key = (id, lang) => `words:${lang}/${id}`;

/** Starts loading one words module. Resolves to its data. */
export function loadWords(id, lang) {
  const file = files[`./${lang}/${id}.js`];
  if (!file) return Promise.reject(new Error(`No words file src/content/${lang}/${id}.js`));
  return load(key(id, lang), file);
}

/** True when a words module exists in both languages. */
export function wordsExist(id) {
  return Boolean(files[`./en/${id}.js`] && files[`./ms/${id}.js`]);
}

/** Words already loaded for a language (for code outside a page render, such as the head). */
export function readWords(id, lang) {
  return read(key(id, lang));
}

/**
 * A page's words in the current language: useWords('site'), useWords('commerce').
 * The module must be in the route's `words` list (or be 'site'), so it is preloaded.
 */
export function useWords(id) {
  const { lang } = usePage();
  if (!has(key(id, lang))) {
    throw new Error(`Words "${id}" are not loaded for this page. Add '${id}' to the route's words in src/routes.js (or ask the foundation).`);
  }
  return read(key(id, lang));
}

/** The route's own words: the first module in route.words, which holds `meta`. */
export function usePageWords() {
  const { route } = usePage();
  return useWords(route.words[0]);
}
