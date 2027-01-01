// /support: what the store says, for the commerce part of the page (03b §6.9; rulings C29 and C30). Owner: the
// guide and support builder.
//
// The prerender and the first client render show the store closed: no price, no ordering section, and the
// "How do I order?" answer that leads to the BYKI Community (C29). After hydration the page asks GET /api/store
// once (server/commerce/view.js storeBody) and reads only what it shows:
// - `open`, and `early_access` from 7 am for community members (C30): the price, the launch price's end and the
//   next price, the payment methods, delivery (only once both fees are set) and the most per order. Every amount
//   is in sen and every time is a Malaysia-time instant.
// - `before_open`: the opening time, for "Orders open at ...".
// - `paused`, `sold_out`, `all_reserved`: no ordering answer at all; the buy module on /adapter says why.
// - anything else (closed, a waitlist, an unknown state, a failed request): the closed page stays (ruling 11).
// Never a code, never a secret: the early access code is the buy module's business, not this page's.
import { useEffect, useState } from 'react';
import { orderingOpen, storeAnswer } from '../../commerce/ordering.js';

/** The states in which orders are taken, so the price and the ordering answers show. */
export const TAKING = new Set(['open', 'early_access']);
/** States in which no order can be taken for now, whatever the reason: the buy module explains. */
export const HELD = new Set(['paused', 'sold_out', 'all_reserved']);

const MY_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?\+08:00$/; // server/lib/time.js isoMY
const TZ = 'Asia/Kuala_Lumpur';
const NBSP = '\u00A0';
const MINUTE = 60 * 1000;
const intl = (lang) => (lang === 'ms' ? 'ms-MY' : 'en-MY');

const sen = (v) => Number.isInteger(v) && v >= 0;
const instant = (v) => (typeof v === 'string' && MY_INSTANT.test(v) ? Date.parse(v) : NaN);
const range = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 0) && v[0] <= v[1];

/** 8900 sen is "RM89"; 8950 sen is "RM89.50" (03b §2.3: no space after RM). */
export function rm(amount) {
  const whole = Math.trunc(amount / 100);
  const part = amount % 100;
  return part ? `RM${whole}.${String(part).padStart(2, '0')}` : `RM${whole}`;
}

/**
 * { time, date } in Malaysia time: "9:00 am" and "1 January 2027" (with `weekday`, "Friday 1 January 2027"), or the
 * Malay "9:00 pagi" and "Jumaat 1 Januari 2027", as /community writes them. No-break spaces keep each on one line.
 * Null if Intl fails.
 */
export function myTime(ms, lang, { weekday = false } = {}) {
  try {
    const parts = new Intl.DateTimeFormat(intl(lang), {
      timeZone: TZ, ...(weekday ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', year: 'numeric',
    }).formatToParts(ms);
    const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
    const day = [get('day'), get('month'), get('year')].join(NBSP);
    const date = weekday ? `${get('weekday')} ${day}` : day;
    const time = new Intl.DateTimeFormat(intl(lang), lang === 'ms'
      ? { timeZone: TZ, hour: 'numeric', minute: '2-digit', dayPeriod: 'long' }
      : { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(ms).replace(/\s+/g, NBSP);
    return { time, date };
  } catch {
    return null;
  }
}

/**
 * The last minute a price applies: "11:59 pm" and "3 January 2027". The server's `priceUntil` is the first minute
 * of the next price, so a minute is taken off, as 03b §2.5 writes the launch price's end.
 */
export const lastMinute = (ms, lang) => myTime(ms - MINUTE, lang);

/** The parts of /api/store's answer the page uses: { state, taking, ... }, or null for no usable answer. */
export function readStore(body) {
  if (!body || typeof body !== 'object' || typeof body.state !== 'string') return null;
  const { state } = body;
  if (!TAKING.has(state)) {
    const opensAt = state === 'before_open' ? instant(body.opensAt) : NaN;
    return { state, taking: false, opensAt: Number.isFinite(opensAt) ? opensAt : null };
  }
  const product = body.product ?? {};
  const price = sen(product.priceSen) ? product.priceSen : null;
  const until = instant(product.priceUntil);
  const launch = product.priceRule === 'launch' && Number.isFinite(until) && sen(product.nextPriceSen)
    ? { until, next: product.nextPriceSen }
    : null;
  const zone = (z) => (z && sen(z.feeSen) ? { fee: z.feeSen, days: range(z.days) ? z.days : null } : null);
  const west = zone(body.shipping?.west);
  const east = zone(body.shipping?.east);
  const methods = Array.isArray(body.payment?.methods) ? body.payment.methods.filter((m) => typeof m === 'string') : [];
  const max = Number.isInteger(product.maxQty) && product.maxQty > 0 ? product.maxQty : null;
  return { state, taking: true, price, launch, methods, delivery: west && east ? { west, east } : null, max };
}

/** GET /api/store once after hydration. Null until it answers, and null when the answer cannot be read. */
export function useStore(lang) {
  // Ordering on the developer's payment service (src/commerce/ordering.js): the answer is the site config's, the same
  // in the prerender and in every render after it, and nothing is asked of /api/store.
  const [store, setStore] = useState(() => (orderingOpen() ? readStore(storeAnswer()) : null));
  useEffect(() => {
    if (orderingOpen()) return undefined;
    const ctl = new AbortController();
    fetch(`/api/store?locale=${lang}`, { headers: { accept: 'application/json' }, credentials: 'same-origin', signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => setStore(readStore(body)))
      .catch(() => {}); // offline, no server, or the page was left: the closed page stays
    return () => ctl.abort();
  }, [lang]);
  return store;
}
