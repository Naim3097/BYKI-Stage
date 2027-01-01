// The store's state from GET /api/store, shared by the buy module, the next-action bar and checkout. Owner: the
// commerce UI builder. Contract: docs/revamp/build/contracts.md (commerce API) and server/commerce/view.js.
//
//   const store = useStore();   { status: 'idle' | 'loading' | 'ready' | 'error', body, at }
//
// - One request per language, shared by every component on the page and kept across client-side navigation.
// - The server render and the first client render are always 'idle', so hydration matches; the request starts
//   after hydration (07 §4.8). Components render their closed default until the answer arrives.
// - The store changes by itself: at `stateUntil` (the opening at sale.opensAt, early access at earlyAccessAt, the
//   end of the launch price) the state is asked again, with up to 5 s of jitter so every open tab does not ask in
//   the same second. A phone clock a little ahead of the server's is covered: while the answer is the same, it
//   asks again after 5, 10, 20 and then every 30 s, up to 10 times. A tab coming back into view asks again when
//   its answer is more than a minute old.
// - The answer is cached by the CDN (s-maxage=15, stale-while-revalidate=15), so just after 7 or 9 am it can still
//   say the old state. refresh(lang, { fresh: true }) asks `/api/store?locale=xx&fresh=<time>`, a new URL that
//   misses that cache, after any request in flight. Only a press of "Use code" answered 409 uses it
//   (EarlyAccess.jsx); the scheduled re-asks stay on the CDN, so the 9 am rush does not reach the origin.
// - A failed request is 'error': the buy module then shows the pre-launch block (fail closed), never a price.
// - Prices, limits and dates are read from `body` only (brief gate 14); nothing is cached in storage.
import { useEffect, useSyncExternalStore } from 'react';
import { usePage } from '../lib/page.js';
import { instant } from './format.js';
import { orderingOpen, storeAnswer } from './ordering.js';

const IDLE = Object.freeze({ status: 'idle', body: null, at: 0 });
const entries = new Map(); // lang -> { status, body, at }
const inflight = new Map(); // lang -> Promise
const timers = new Map(); // lang -> timeout id
const listeners = new Set();
const MAX_DELAY = 2 ** 31 - 1;
const STALE_MS = 60_000;

function emit() {
  for (const fn of listeners) fn();
}

function set(lang, entry) {
  entries.set(lang, Object.freeze(entry));
  emit();
}

/** The store states a browser can act on (ruling 11: waitlist and anything unknown read as closed). */
const KNOWN = new Set(['closed', 'before_open', 'paused', 'sold_out', 'all_reserved', 'early_access', 'open']);

/** The answer with an unknown state replaced by closed, so no caller ever sees one. */
function clean(body) {
  if (!body || typeof body !== 'object' || typeof body.state !== 'string') return { state: 'closed' };
  return KNOWN.has(body.state) ? body : { state: 'closed' };
}

function schedule(lang, body, previous, tries) {
  clearTimeout(timers.get(lang));
  timers.delete(lang);
  const until = instant(body?.stateUntil ?? null);
  if (until === null) return;
  const same = previous && previous.state === body.state && previous.stateUntil === body.stateUntil;
  let delay = until - Date.now();
  if (delay <= 0) {
    // The server has not reached stateUntil yet: this device's clock runs ahead. Ask again, a little later each time.
    if (same && tries >= 10) return;
    delay = [5_000, 10_000, 20_000][tries] ?? 30_000;
  } else {
    delay += Math.floor(Math.random() * 5_000);
  }
  if (delay > MAX_DELAY) return;
  timers.set(lang, setTimeout(() => { refresh(lang, { tries: same ? tries + 1 : 0 }); }, delay));
}

/**
 * Asks GET /api/store again now (one request at a time per language). Resolves to the cleaned body or null.
 * fresh: past the CDN's cache, after the request in flight (whose answer may be the cached one), never sharing it.
 */
export function refresh(lang, { tries = 0, fresh = false } = {}) {
  if (typeof window === 'undefined') return Promise.resolve(null);
  // Ordering on the payment service (./ordering.js; R3, the owner's items 5 and 7): the answer is the site config's, in
  // GET /api/store's shape, and nothing is asked.
  if (orderingOpen()) {
    const body = clean(storeAnswer());
    set(lang, { status: 'ready', body, at: Date.now() });
    return Promise.resolve(body);
  }
  const running = inflight.get(lang);
  if (running) return fresh ? running.then(() => refresh(lang, { fresh })) : running;
  const before = entries.get(lang);
  if (!before || before.status === 'idle') set(lang, { status: 'loading', body: null, at: 0 });
  const p = fetch(`/api/store?locale=${lang === 'ms' ? 'ms' : 'en'}${fresh ? `&fresh=${Date.now()}` : ''}`, {
    headers: { accept: 'application/json' }, cache: 'no-store', credentials: 'same-origin',
  })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`store ${r.status}`))))
    .then((raw) => {
      const body = clean(raw);
      const previous = before?.body ?? null;
      set(lang, { status: 'ready', body, at: Date.now() });
      schedule(lang, body, previous, tries);
      return body;
    })
    .catch(() => {
      // Keep the last good answer if there is one; otherwise fail closed.
      if (before?.status === 'ready') set(lang, { ...before, at: Date.now() });
      else set(lang, { status: 'error', body: null, at: Date.now() });
      return null;
    })
    .finally(() => { inflight.delete(lang); });
  inflight.set(lang, p);
  return p;
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let watching = false;
function watchVisibility() {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    for (const [lang, e] of entries) if (e.status !== 'loading' && Date.now() - e.at > STALE_MS) refresh(lang);
  });
}

/**
 * The store for the page's language. Starts the request after hydration if none has been made; the server
 * render and the hydration render see 'idle'.
 */
export function useStore() {
  const { lang } = usePage();
  const entry = useSyncExternalStore(subscribe, () => entries.get(lang) ?? IDLE, () => IDLE);
  useEffect(() => {
    watchVisibility();
    const e = entries.get(lang);
    if (!e || e.status === 'idle' || (e.status === 'error' && Date.now() - e.at > 10_000)) refresh(lang);
  }, [lang]);
  return entry;
}

/**
 * For code outside a render (open.js): calls fn with the language's entry now and after every change, and starts the
 * request as useStore() does. Returns the function that stops watching.
 */
export function watchStore(lang, fn) {
  watchVisibility();
  const e = entries.get(lang);
  if (!e || e.status === 'idle' || (e.status === 'error' && Date.now() - e.at > 10_000)) refresh(lang);
  const run = () => fn(entries.get(lang) ?? IDLE);
  run();
  return subscribe(run);
}

/** The last answer for a language without subscribing (null before one arrives). */
export const peekStore = (lang) => entries.get(lang)?.body ?? null;
