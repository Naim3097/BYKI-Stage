// GET /api/admin/slips?cursor=  and  GET /api/admin/slips?orderNo=  (plan build P1-A): packing slips.
//
// - Without orderNo: the "To ship" list (paid, not shipped), oldest paid first, 50 a page, with `next` for the
//   following page and `total` (every order waiting to ship).
// - With orderNo: one slip for a paid order, shipped or not; 404 for anything else.
// Each slip holds what goes in the parcel and on the label: the order number, when it was paid, the name, phone
// and address, the items and the number of units. Never a price, an email address or a token. Orders whose
// personal data has been erased have nothing to print and are skipped. The sender is the company's own details
// from src/site.config.js; a blank one is left out.

import { HttpError } from '../lib/errors.js';
import { isoMY } from '../lib/time.js';
import { normalizeOrderNo, ORDER_NO_RE } from '../commerce/tokens.js';
import { STATES } from '../commerce/shipping.js';

const PAGE = 50;

function slipOf(view) {
  const items = view.items.map((i) => ({ name: i.name, quantity: i.quantity }));
  return {
    orderNo: view.orderNo,
    paidAt: isoMY(view.paidAt),
    environment: view.environment,
    name: view.customerName,
    phone: view.phoneE164,
    address: {
      line1: view.addressLine1,
      line2: view.addressLine2 || null,
      postcode: view.postcode,
      city: view.city,
      state: view.stateCode,
      stateName: STATES[view.stateCode]?.en ?? null,
      zone: view.deliveryZone,
    },
    items,
    units: items.reduce((n, i) => n + i.quantity, 0),
  };
}

function sender(site) {
  const out = {};
  for (const key of ['company', 'address', 'phone']) {
    const value = typeof site?.[key] === 'string' ? site[key].trim() : '';
    if (value) out[key] = value;
  }
  return out;
}

const printable = (view) => Boolean(view) && view.status === 'paid' && !view.personalDataErasedAt;

export async function packingSlips(ctx, url) {
  const store = ctx.store();
  const raw = url.searchParams.get('orderNo');
  if (raw !== null) {
    const orderNo = normalizeOrderNo(raw);
    if (!orderNo || !ORDER_NO_RE.test(orderNo)) throw new HttpError(404, 'not_found');
    const view = await store.getOrderByNo(orderNo);
    if (!printable(view)) throw new HttpError(404, 'not_found');
    ctx.orderNo = orderNo;
    return { slips: [slipOf(view)], total: 1, next: null, sender: sender(ctx.site) };
  }

  const cursor = url.searchParams.get('cursor') || null;
  const [page, counts] = await Promise.all([
    store.listOrders({ view: 'to_ship', q: '', status: null }, cursor, PAGE),
    store.digestCounts(ctx.now),
  ]);
  const slips = [];
  for (const row of page.rows) {
    const view = await store.getOrderByNo(row.orderNo);
    if (printable(view) && view.fulfilment === 'unfulfilled') slips.push(slipOf(view));
  }
  ctx.log.info({ msg: 'admin_slips', slips: slips.length });
  return { slips, total: counts.toShip, next: page.next, sender: sender(ctx.site) };
}
