// What the checker loads on first use (07 §14), so none of it is in the page's first load: the checker data
// (src/data/tested-cars.js) and the verdict's view (Verdict.jsx, with the port drawing), as their own chunks;
// and the store's state from /api/store for the verdict's buy action (03 §1.3; rulings C29 and C30).
// Owner: the compatibility builder.
// Nothing the visitor chooses is sent anywhere: the data is the same file for everyone, and the store request
// carries no answers (03b §6.3, "Nothing you choose here is saved or sent").
import { commerceHint } from '../../lib/env.js';
import { orderingOpen, storeAnswer } from '../../commerce/ordering.js';

let loading = null;
let loaded = null;

/** The checker if it has already loaded (a later visit in the same session renders at once), else null. */
export const loadedChecker = () => loaded;

/** { data, Verdict }, loaded once. A failed load can be tried again. */
export function loadChecker() {
  if (!loading) {
    loading = Promise.all([import('../../data/tested-cars.js'), import('./Verdict.jsx')])
      .then(([m, view]) => {
        loaded = {
          data: {
            expectedFrom: m.expectedFrom,
            makes: Array.isArray(m.makes) ? m.makes : [],
            models: m.models && typeof m.models === 'object' ? m.models : {},
            tested: Array.isArray(m.tested) ? m.tested : [],
          },
          Verdict: view.Verdict,
        };
        return loaded;
      })
      .catch((err) => {
        loading = null;
        throw err;
      });
  }
  return loading;
}

// The states /api/store can answer (server/commerce/view.js; contracts.md §13.1: early_access is ruling C30's).
// Anything else, a waitlist included (ruling 11), and any failure, render as closed.
const STATES = ['closed', 'before_open', 'early_access', 'open', 'paused', 'sold_out', 'all_reserved'];
const FRESH_MS = 60 * 1000;
let asked = null;

const stamp = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);

/**
 * What the verdict reads from a /api/store answer: { state, opensAt, earlyAt }. Only the state and two times, never
 * a price (gate 14). opensAt in before_open and early_access; earlyAt (earlyAccessAt) in before_open while early
 * access is on, which the server says by sending it (null when off), and only when it comes before the opening.
 */
export function storeFrom(body) {
  const state = STATES.includes(body?.state) ? body.state : 'closed';
  const opensAt = state === 'before_open' || state === 'early_access' ? stamp(body.opensAt) : null;
  const early = state === 'before_open' && opensAt ? stamp(body.earlyAccessAt) : null;
  const earlyAt = early && Date.parse(early) < Date.parse(opensAt) ? early : null;
  return { state, opensAt, earlyAt };
}

/** The neutral guess before /api/store answers: the build's commerce hint (src/lib/env.js). */
export const storeGuess = () => storeFrom(orderingOpen() ? storeAnswer() : { state: commerceHint === 'open' ? 'open' : 'closed' });

/** GET /api/store, at most once a minute. Resolves to storeFrom()'s answer, never rejects. */
export function loadStore() {
  if (orderingOpen()) return Promise.resolve(storeFrom(storeAnswer())); // the developer's payment service: no /api/store call
  if (asked && Date.now() - asked.at < FRESH_MS) return asked.promise;
  const promise = fetch('/api/store', { headers: { accept: 'application/json' }, credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : null))
    .then(storeFrom)
    .catch(() => storeFrom(null));
  asked = { at: Date.now(), promise };
  return promise;
}
