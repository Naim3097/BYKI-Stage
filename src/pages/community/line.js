// Which store lines /community shows for an answer of GET /api/store (rulings C29 and C30). Owner: the community
// builder. Pure, no React: tested by line.test.js.
//
// It reads only `state`, `opensAt` and `earlyAccessAt`, never a price (brief gate 14). Times are formatted by
// src/commerce/format.js, so the page and the buy module write the same time ("9:00 am" and "Friday 1 January 2027",
// or "9:00 pagi" and "Jumaat 1 Januari 2027", in Malaysia time; 03b §2.3).
import { instant, when } from '../../commerce/format.js';

/** After the opening the page stays, without the "Orders open" line (C29). */
const AFTER = new Set(['open', 'paused', 'sold_out', 'all_reserved']);

/**
 * The lines for an answer, as { line, when, earlyAt }:
 * - 'soon': closed, waitlist (ruling 11), anything unknown, and before_open without a usable opensAt:
 *   "Orders open soon.", then "Until then, ...";
 * - 'when': before_open. `when` is { time, date } of opensAt; `earlyAt` is that of earlyAccessAt while early access
 *   is on (C30: the members line), else null (early access off: no members line);
 * - 'early': early_access (C30): the early access line in place of the opening line, and "Order with your code";
 * - 'after': open, paused, sold_out and all_reserved: no opening line, and the join line without "Until then".
 * Null when there is no answer (not asked yet, or the request failed): the page keeps what the server rendered.
 */
export function lineFor(body, lang) {
  if (!body || typeof body !== 'object') return null;
  const state = typeof body.state === 'string' ? body.state : '';
  if (AFTER.has(state)) return { line: 'after', when: null, earlyAt: null };
  if (state === 'early_access') return { line: 'early', when: null, earlyAt: null };
  if (state === 'before_open') {
    const opens = when(body.opensAt ?? null, lang);
    if (opens) {
      const early = instant(body.earlyAccessAt ?? null);
      const earlyAt = early !== null && early < instant(body.opensAt) ? when(body.earlyAccessAt, lang) : null;
      return { line: 'when', when: opens, earlyAt };
    }
  }
  return { line: 'soon', when: null, earlyAt: null };
}
