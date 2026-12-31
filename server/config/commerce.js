// Prices, price windows, limits and delivery zones. Imported only by server code, so
// no price ships in the client bundle or the prerendered HTML
// (05-commerce-architecture.md §5.1).
//
// THE PRICE IS CONFIRMED: the owner, in writing, 31 December 2026 at about 09:33 MYT
// ("Just 89."). One price, RM89, from 7 am on Friday 1 January 2027 (when early access
// starts), with no end: no launch price and no RM99. With no 'launch' rule, the
// per-customer cap (launchCustomerCap) and the promotion terms rule of
// commerce/store-state.js do not apply; the owner accepted no limit per customer at
// about 11:05 (3 per order stays). docs/revamp/build/price-rm89.md has the record.
// Delivery fees, dispatch days and couriers are the owner's (Q13) and are left empty:
// an empty value means "not decided", and the store stays closed until a zone has a fee.
//
// Rules, checked at start-up and by server/test/pricing.test.js:
// - every instant carries the +08:00 offset (Malaysia time);
// - price windows are [from, until), with no gap and no overlap after the first `from`;
// - every price and fee is a whole number of sen (RM1 = 100 sen);
// - bump `version` on every change: it is stored on each order as the price record.

export const commerce = {
  version: '2027-01-01.3',
  currency: 'MYR',
  maxQtyPerOrder: 3, // C6
  products: {
    'byki-obd': {
      name: { en: 'BYKI OBD adapter', ms: 'Penyesuai BYKI OBD' },
      prices: [
        { rule: 'regular', sen: 8900, from: '2027-01-01T07:00:00+08:00', until: null },
      ],
      launchCustomerCap: 3, // C6: units per email or phone while the 'launch' rule applies
    },
    // C21: the go-live check. RM1.00 in total, no stock, no delivery fee, no Pemandu
    // Perintis number. Hidden, and orderable only with LIVE_CHECK_CODE, once per code.
    'live-check': {
      hidden: true,
      noDelivery: true,
      stocked: false,
      name: { en: 'Live payment check', ms: 'Semakan bayaran langsung' },
      prices: [{ rule: 'check', sen: 100, from: '2026-12-01T00:00:00+08:00', until: null }],
    },
  },
  // C30: BYKI Community members order from 7 am with EARLY_ACCESS_CODE (unset or invalid: no early access,
  // and the store still opens at 9 am); everyone orders from opensAt.
  sale: { opensAt: '2027-01-01T09:00:00+08:00', earlyAccessAt: '2027-01-01T07:00:00+08:00' },
  launchEndedNoteDays: 0, // 0 hides the "launch price ended" note (05 §3.1)
  shipping: {
    // feeSen null means the zone is not served. Fees are the owner's (Q13).
    // Estimates are working days after dispatch, from Pos Malaysia's 1 to 3 and 3 to 7 (08 F11).
    west: { feeSen: null, days: [1, 3] },
    east: { feeSen: null, days: [3, 7] },
  },
  dispatchWorkingDays: null, // for example [1, 2]; null leaves the sentence out (Q13)
  pioneer: { enabled: false, cap: 500, per: 'order', from: '2027-01-01T07:00:00+08:00' }, // C9
  limits: { onlineMinutes: 30, onlinePendingHours: 24, transferHours: 24, maxAttempts: 5 }, // C10, C3
  // Couriers offered in the admin page's "Mark shipped". Each: { id, name, trackingUrl }, where
  // trackingUrl is an https address containing {tracking}. Empty until the owner names one (Q13).
  couriers: [],
  // Optional line for checkout and receipts, for example around public holidays (05 §6.3).
  deliveryNotice: null, // { en: '...', ms: '...' }
};
