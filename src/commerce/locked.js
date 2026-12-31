// The purchase section's view for each store state (ruling C38; plan 3.5's state table). Owner: BUY. Pure functions,
// no React, so node --test covers every mapping (locked.test.js); BuyLive.jsx renders what they return.
//
//   view(entry, { showPrice })   entry is store.js's { status, body }; showPrice is site.sale.showPriceBeforeOpen (C39)
//   announcement(from, to)       'early', 'open' or null: the one polite announcement for a change between two answers
//
// A view: { state, locked, slot, why, members }
//   state     the data-store value: loading, error, closed, before_open, early_access, open, paused, sold_out, all_reserved
//   locked    true: the Buy control is the locked button. false: the live price block (early access or open)
//   slot      what the status slot holds: null (it keeps its room), 'time' (the opening time), 'price', or 'state'
//             (paused, sold out, all reserved: the state's own heading)
//   why       the reason line: 'loading', 'error', 'soon', 'when', 'halted', or null (a price state: the launch line
//             sits in the readout)
//   members   after the control: 'join' (the Community action), 'early' (the members' line, then the action),
//             'actions' (Check compatibility and Try the demo), 'retry' (Try again, then the action), or null
// The store's states, order and timing are store.js's and the server's; nothing here changes them.

/** The price in sen, or null: only a whole positive number from /api/store counts (brief gate 14). */
export function priceOf(body) {
  const sen = body?.product?.priceSen;
  return Number.isInteger(sen) && sen > 0 ? sen : null;
}

const CLOSED = Object.freeze({ state: 'closed', locked: true, slot: null, why: 'soon', members: 'join' });

export function view(entry, { showPrice = false } = {}) {
  const status = entry?.status;
  if (status === 'error') return { state: 'error', locked: true, slot: null, why: 'error', members: 'retry' };
  if (status !== 'ready') return { state: 'loading', locked: true, slot: null, why: 'loading', members: null };
  const body = entry.body ?? { state: 'closed' };
  switch (body.state) {
    case 'open':
    case 'early_access':
      // An answer without a price is never shown as open.
      return priceOf(body) ? { state: body.state, locked: false, slot: 'price', why: null, members: null } : CLOSED;
    case 'before_open':
      // No price before opening unless the switch is on (C39); the time comes from opensAt.
      return {
        state: 'before_open',
        locked: true,
        slot: showPrice === true && priceOf(body) ? 'price' : 'time',
        why: 'when',
        members: body.earlyAccessAt ? 'early' : 'join',
      };
    case 'paused':
    case 'sold_out':
    case 'all_reserved':
      return { state: body.state, locked: true, slot: 'state', why: 'halted', members: 'actions' };
    default:
      return CLOSED; // closed, waitlist (ruling 11), anything unknown
  }
}

/** The announcement for a change from one answered state to another; none for the first answer or no change. */
export function announcement(from, to) {
  if (!from || !to || from === to) return null;
  if (to === 'open') return 'open';
  if (to === 'early_access') return 'early';
  return null;
}
