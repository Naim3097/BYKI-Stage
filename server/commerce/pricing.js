// Prices at an instant, and order totals, in whole sen (05-commerce-architecture.md §5).
//
// `at` is an instant in milliseconds. Window boundaries were parsed once with their
// +08:00 offset, so comparing instants needs no time zone and gives the same answer
// whatever the function's TZ is (Vercel functions run in UTC).

/** The price window covering `at`, with the window after it, or null. */
export function priceAt(product, at) {
  const windows = product?.prices ?? [];
  for (let i = 0; i < windows.length; i += 1) {
    const w = windows[i];
    if (at >= w.from && (w.until == null || at < w.until)) {
      const next = windows[i + 1] ?? null;
      return {
        rule: w.rule,
        sen: w.sen,
        from: w.from,
        until: w.until,
        untilIso: w.untilIso,
        next: next ? { rule: next.rule, sen: next.sen, from: next.from } : null,
      };
    }
  }
  return null;
}

/** The window that ended most recently before `at`, if it was a launch window. */
export function launchEndedBefore(product, at) {
  let ended = null;
  for (const w of product?.prices ?? []) {
    if (w.rule === 'launch' && w.until != null && w.until <= at) ended = w;
  }
  return ended;
}

/**
 * Prices an order on the server. The browser never sends a price, fee or zone.
 * @param {Object} config  normalised commerce config
 * @param {{ sku: string, quantity: number, zone: 'west'|'east', at: number, locale?: 'en'|'ms' }} input
 * @returns {{ ok: true, sku, items, subtotalSen, deliverySen, totalSen, priceRule, priceUntil, nextPriceSen }
 *   | { ok: false, error: 'unknown_sku'|'no_price'|'zone_not_served' }}
 */
export function quote(config, { sku, quantity, zone, at, locale = 'en' }) {
  const product = config.products[sku];
  if (!product) return { ok: false, error: 'unknown_sku' };
  const window = priceAt(product, at);
  if (!window) return { ok: false, error: 'no_price' };
  let deliverySen = 0;
  if (!product.noDelivery) {
    const fee = config.shipping[zone]?.feeSen;
    if (fee == null) return { ok: false, error: 'zone_not_served' };
    deliverySen = fee; // one fee per order, whatever the quantity (05 §6.3)
  }
  const lineTotalSen = window.sen * quantity;
  const items = [{
    lineNo: 1,
    sku,
    name: product.name[locale] ?? product.name.en,
    unitPriceSen: window.sen,
    quantity,
    lineTotalSen,
  }];
  return {
    ok: true,
    sku,
    items,
    subtotalSen: lineTotalSen,
    deliverySen,
    totalSen: lineTotalSen + deliverySen,
    priceRule: window.rule,
    priceUntil: window.until,
    nextPriceSen: window.next?.sen ?? null,
  };
}

/** True when at least one delivery zone has a fee, so a stocked product can be delivered. */
export function anyZoneServed(config) {
  return ['west', 'east'].some((z) => config.shipping[z]?.feeSen != null);
}
