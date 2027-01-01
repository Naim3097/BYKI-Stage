// The launch offer's order count (the owner, 1 January 2027, Order page item 3). It comes only from the payment
// service, never from this site, and only once `launch.counter` in src/site.config.js is on:
//   GET {site.pay}/launch  ->  200 { "orders": <paid orders so far, a whole number> }
// That route does not exist yet (1 January 2027): integrations/launch-counter/README.md is the request to the developer.
// While the switch is off nothing is asked. When on, it asks on load, every 30 seconds while the page is visible, and
// when the page becomes visible again. A failed or odd answer keeps the last real count, or leaves none: a made-up
// or guessed number is never shown.
import { useEffect, useState } from 'react';
import { site, launch } from '../site.config.js';

export const POLL_MS = 30000;

/** The count in the service's answer, or null when the answer is not a whole number of orders. */
export function readCount(data) {
  const n = data && typeof data === 'object' ? data.orders : undefined;
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/** The offer's size (`launch.limit` in src/site.config.js), or null when it is not a positive whole number. */
export function launchLimit(config = launch) {
  const n = config?.limit;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** The counter's figures: how many of the offer are taken (never more than its size), how many are left, and full. */
export function counterFigures(count, limit) {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(limit) || limit <= 0) return null;
  const taken = Math.min(count, limit);
  return { taken, left: limit - taken, full: taken >= limit, share: taken / limit };
}

/** The latest real count from the payment service, or null (switch off, no answer yet, or no good answer). */
export function useLaunchCount(enabled = Boolean(launch.counter && site.pay)) {
  const [count, setCount] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    let ctl = null;
    const ask = async () => {
      if (document.visibilityState === 'hidden') return;
      ctl?.abort();
      ctl = new AbortController();
      try {
        const res = await fetch(`${site.pay}/launch`, { cache: 'no-store', credentials: 'omit', signal: ctl.signal });
        const n = res.ok ? readCount(await res.json()) : null;
        if (live && n !== null) setCount(n);
      } catch {
        // No answer: keep the last real count.
      }
    };
    ask();
    const timer = setInterval(ask, POLL_MS);
    const onShow = () => {
      if (document.visibilityState === 'visible') ask();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      live = false;
      clearInterval(timer);
      ctl?.abort();
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [enabled]);
  return count;
}
