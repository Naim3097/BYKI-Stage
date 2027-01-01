// The verdict's buy action by the store's state (03 §1.3 and §4.8: the verdict's action is this page's buy module;
// rulings C29 and C30). Owner: the compatibility builder. Pure, no React: tested by order.test.js. Only Verdict.jsx
// imports it, so it travels in the verdict's own chunk, loaded on first use (07 §14).
//
// Times are written as the buy module and /community write them, so the site has one form: "9:00 am" and
// "Friday 1 January 2027", or "9:00 pagi" and "Jumaat 1 Januari 2027", in Malaysia time (03b §2.3). whenMY() is a
// page-local copy of when() in src/commerce/format.js, which is not a stable import (build/contracts.md §5);
// order.test.js fails if the two ever write a time differently.

const TZ = 'Asia/Kuala_Lumpur';
const NBSP = '\u00A0';
const MY_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?\+08:00$/;
const intl = (lang) => (lang === 'ms' ? 'ms-MY' : 'en-MY');

/** { time, date } for a Malaysia instant from the server ("2027-01-01T09:00:00+08:00"), else null. */
export function whenMY(value, lang) {
  if (typeof value !== 'string' || !MY_INSTANT.test(value)) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  try {
    const parts = new Intl.DateTimeFormat(intl(lang), {
      timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).formatToParts(ms);
    const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
    const date = `${get('weekday')} ${[get('day'), get('month'), get('year')].join(NBSP)}`;
    const time = new Intl.DateTimeFormat(intl(lang), lang === 'ms'
      ? { timeZone: TZ, hour: 'numeric', minute: '2-digit', dayPeriod: 'long' }
      : { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(ms).replace(/\s+/g, NBSP);
    return time && date ? { time, date } : null;
  } catch {
    return null;
  }
}

const fillIn = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

/**
 * The order block of a verdict that works (Tested or Expected to work), as { lines, to, label }: the sentences
 * shown above the actions (none when open), the primary's target and its label. `o` holds the verdict's order
 * words plus `buy` (site words actions.buy). `store` is { state, opensAt, earlyAt } (data.js storeFrom).
 * - open: "Buy BYKI OBD", to the order form, /order (R3: every buy action opens the form in one step).
 * - early_access (C30): "Members can order now ...", then when everyone can order; "Order with your code", to
 *   /adapter#order, where the code form is.
 * - before_open: "Orders open at ..." and, while early access is on, the members line (C30); "Join the BYKI
 *   Community", to /community (C29).
 * - paused, sold_out, all_reserved: the state's line (02 §9.10); closed, a waitlist (ruling 11), anything unknown
 *   and a failed request: "Orders open soon." Both with "Join the BYKI Community", to /community.
 */
export function orderFor(store, o, lang) {
  const state = store?.state;
  if (state === 'open') return { lines: [], to: '/order', label: o.buy };
  if (state === 'early_access') {
    const opens = whenMY(store.opensAt, lang);
    return { lines: [o.now, opens ? fillIn(o.everyone, opens) : null].filter(Boolean), to: '/adapter#order', label: o.code };
  }
  const join = (lines) => ({ lines: lines.filter(Boolean), to: '/community', label: o.join });
  if (state === 'before_open') {
    const opens = whenMY(store.opensAt, lang);
    const early = opens ? whenMY(store.earlyAt, lang) : null;
    return join([opens ? fillIn(o.when, opens) : o.soon, early ? fillIn(o.early, early) : null]);
  }
  if (state === 'paused') return join([o.paused]);
  if (state === 'sold_out') return join([o.soldOut]);
  if (state === 'all_reserved') return join([o.reserved]);
  return join([o.soon]);
}
