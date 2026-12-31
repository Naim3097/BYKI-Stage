// Page code and words are loaded before a page is shown (router preload), then read synchronously
// while rendering. One cache for both, keyed "page:Home" or "words:ms/home".
const cache = new Map();

// The dev server renders pages on the server through Vite's SSR loader, which re-runs a module after it
// changes but never re-runs this cache. So on the dev server's side every load asks the loader again
// (Vite answers from its own cache until the file changes); otherwise an edited page or words file would
// render stale on the server and fail hydration in the browser. The browser and the prerender keep the
// one-time cache.
const refreshOnServer = Boolean(import.meta.env?.DEV) && typeof window === 'undefined';

/** Starts (or reuses) a load. `loader` returns a module promise; its default export is kept. */
export function load(key, loader) {
  const existing = cache.get(key);
  if (existing && !refreshOnServer) return existing.promise;
  const entry = existing ?? {};
  entry.promise = Promise.resolve()
    .then(loader)
    .then((mod) => {
      entry.value = mod && 'default' in mod ? mod.default : mod;
      entry.module = mod;
      return entry.value;
    })
    .catch((err) => {
      if (!('value' in entry)) cache.delete(key); // never loaded: let a later navigation try again
      throw err;
    });
  cache.set(key, entry);
  return entry.promise;
}

/** The loaded value. Throws when it was not loaded before render: a preload is missing. */
export function read(key) {
  const entry = cache.get(key);
  if (!entry || !('value' in entry)) throw new Error(`Not loaded before render: ${key}. Add it to the route's words in src/routes.js.`);
  return entry.value;
}

/** The whole module (for named exports such as a page's `aliases`), or undefined. */
export function readModule(key) {
  return cache.get(key)?.module;
}

/** True when the key is loaded. */
export function has(key) {
  return 'value' in (cache.get(key) ?? {});
}
