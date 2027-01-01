// Ordering, by the payment service's rule (the developer's backend, origin/main 531d404 and 1ee3fc6; server/README.md).
// Owner: PAY (R3; the owner's items 5 and 7, 1 January 2027).
//
// Ordering is open when src/site.config.js sets both the payment service (`pay`) and a price (`adapter.price`): his
// src/components/Order.jsx orderingOpen(). Nothing here asks a server: the price and the delivery fees are the site
// config's, worked out by his src/lib/order.js, so the server render, the first client render and every later render
// agree, and no page asks /api/store any more. The payment service works every amount out again by itself; what it
// charges is what counts.
//
// Every part of the site that shows whether BYKI OBD can be ordered reads it from here: the purchase section
// (BuyModule.jsx), the next-action bar (BuyBar.jsx), the header's action (open.js), the old store module (store.js),
// and, through storeAnswer(), pages that read a store state in GET /api/store's shape (Support, the checker).
import { site } from '../site.config.js';
import { LIMITS, priced, ringgit } from '../lib/order.js';

const sen = (ringgitValue) => Math.round(Number(ringgitValue) * 100);

/** True when the order form can take an order (the developer's orderingOpen()). */
export const orderingOpen = () => Boolean(site.pay && priced());

/** The price of one adapter in sen (8900), or null when no price is set. */
export const priceSen = () => (priced() ? sen(site.adapter.price) : null);

/** The delivery fee in sen for 'peninsular' or 'east', or null when no price is set. */
export const deliverySen = (region) => (priced() ? sen(site.adapter.delivery?.[region]) : null);

/** The delivery prices as words: { peninsular: '7.30', east: '15.30' }, or '' when no price is set (his deliveryPrices()). */
export const deliveryPrices = () => (priced()
  ? { peninsular: ringgit(deliverySen('peninsular')), east: ringgit(deliverySen('east')) }
  : '');

/** The most adapters in one order (his LIMITS.qty). */
export const maxQty = LIMITS.qty;

/**
 * The store's state in the shape GET /api/store gave (server/commerce/view.js), for the parts of the site written
 * against that answer: { state: 'open', product, shipping, payment } while ordering is open, else { state: 'closed' }.
 * Zones keep that answer's names: west is Peninsular Malaysia, east is Sabah, Sarawak and Labuan. Delivery days are not
 * given: the payment service does not set them.
 */
export function storeAnswer() {
  if (!orderingOpen()) return { state: 'closed' };
  return {
    state: 'open',
    product: { sku: 'byki-obd', priceSen: priceSen(), maxQty },
    shipping: { west: { feeSen: deliverySen('peninsular') }, east: { feeSen: deliverySen('east') } },
    payment: { provider: 'leanx', methods: ['FPX', 'ewallet'] },
  };
}
