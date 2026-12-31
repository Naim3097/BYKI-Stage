// What happens to an order: it is placed, a Lean.x bill is made for it, and it is settled.
//
// An order is 'pending' until Lean.x itself says the bill is paid. The buyer coming back to the
// site and Lean.x's callback are both only reasons to ask; neither is taken as proof of payment.
//   pending  a bill is made, not yet paid
//   paid     Lean.x reports the bill paid, for the order's own total
//   failed   the bill could not be made, or Lean.x reports the payment failed or cancelled
//   expired  not paid within three hours
//   review   Lean.x reports a paid amount that is not the order's total: for a person to look at
// An order that failed or expired still becomes 'paid' if Lean.x later reports it paid.
import { randomBytes } from 'node:crypto';
import { parseOrder, priceOf, ringgit } from '../../src/lib/order.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const BANKS_FOR = 5 * MINUTE;
const CHECK_GAP = 5 * 1000; // one order is not asked about more often than this
const EXPIRES_AFTER = 3 * HOUR;
const MAIL_FOR = 48 * HOUR; // an email that could not be sent is tried again for this long

export const REF = /^BYKI-[0-9A-Z]{6,12}-[0-9A-F]{12}$/;

export function createOrders({ store, leanx, mailer, siteUrl, publicUrl, now = Date.now, log = console }) {
  let banks = { list: null, at: 0 };
  const checked = new Map(); // reference: when Lean.x was last asked about it
  const mailing = new Set(); // references whose emails are being sent right now

  async function listBanks() {
    if (banks.list && now() - banks.at < BANKS_FOR) return banks.list;
    try {
      banks = { list: await leanx.banks(), at: now() };
    } catch (err) {
      log.error('[orders] the list of banks could not be read', err?.message);
      // An older list is better than none: the bill is refused if a bank has since gone.
      if (!banks.list) throw err;
    }
    return banks.list;
  }

  async function sendMail(ref) {
    if (mailing.has(ref)) return;
    mailing.add(ref);
    try {
      const order = await store.get(ref);
      if (!order) return;
      const late = now() - (order.settledAt ?? order.createdAt) > MAIL_FOR;
      for (const [field, send] of [['teamMail', mailer.toTeam], ['customerMail', mailer.toCustomer]]) {
        if (order[field] !== 'due') continue;
        if (late) {
          log.error(`[orders] ${ref}: ${field} was never sent`);
          await store.update(ref, { [field]: 'missed' });
        } else if (await send(order)) {
          await store.update(ref, { [field]: 'sent' });
        }
      }
    } catch (err) {
      log.error('[orders] sending emails failed', ref, err?.message);
    } finally {
      mailing.delete(ref);
    }
  }

  /** Asks Lean.x what became of an order's bill and records it. Gives back the order as it is now. */
  async function settle(ref, { force = false } = {}) {
    const order = await store.get(ref);
    if (!order || !order.billNo || order.status === 'paid' || order.status === 'review') return order;
    if (!force && now() - (checked.get(ref) ?? 0) < CHECK_GAP) return order;
    checked.set(ref, now());

    const bill = await leanx.checkBill(order.billNo);
    if (!bill.ok) return order;

    if (bill.status === 'paid') {
      const right = Math.round(bill.amount * 100) === order.total;
      const after = await store.transition(ref, (o) => (o.status === 'paid' || o.status === 'review' ? null : {
        status: right ? 'paid' : 'review',
        settledAt: now(),
        teamMail: 'due',
        customerMail: right ? 'due' : 'none',
        ...(right ? {} : { reportedAmount: bill.amount }),
      }));
      if (after) {
        checked.delete(ref);
        if (right) log.info(`[orders] ${ref} paid`);
        else log.error(`[orders] ${ref}: Lean.x reports RM${bill.amount} paid, the order is RM${ringgit(order.total)}`);
        // Not waited for: the caller gets its answer first.
        sendMail(ref);
        return after;
      }
    } else if (bill.status === 'failed') {
      const after = await store.transition(ref, (o) => (o.status === 'pending' ? { status: 'failed', settledAt: now(), failed: bill.raw } : null));
      if (after) return after;
    }
    return store.get(ref);
  }

  return {
    banks: listBanks,
    settle,

    /** Places an order from the form. Gives { ok: true, ref, payUrl } or { ok: false, error, field? }. */
    async place(input) {
      const parsed = parseOrder(input);
      if (!parsed.ok) return { ok: false, error: 'invalid_order', field: parsed.field };
      const o = parsed.order;

      const price = priceOf(o);
      if (!price || price.total === null) return { ok: false, error: 'not_open' };

      let bank;
      try {
        bank = (await listBanks()).find((b) => b.id === o.bank);
      } catch {
        return { ok: false, error: 'payment_unavailable' };
      }
      if (!bank) return { ok: false, error: 'invalid_order', field: 'bank' };

      const at = now();
      const ref = `BYKI-${at.toString(36).toUpperCase()}-${randomBytes(6).toString('hex').toUpperCase()}`;
      await store.create({
        ref,
        status: 'pending',
        qty: o.qty,
        unit: price.unit,
        items: price.items,
        deliveryFee: price.delivery,
        total: price.total,
        customer: { name: o.name, email: o.email, phone: o.phone },
        delivery: { address1: o.address1, address2: o.address2, postcode: o.postcode, city: o.city, state: o.state, region: o.region },
        bank,
        billNo: null,
        payUrl: null,
        lang: o.lang,
        createdAt: at,
        created: new Date(at).toISOString(),
        teamMail: 'none',
        customerMail: 'none',
      });

      const bill = await leanx.createBill({
        ref,
        amount: ringgit(price.total),
        name: o.name,
        email: o.email,
        phone: o.phone,
        bank: bank.id,
        // Both addresses are built here, never from anything the browser sent.
        redirectUrl: `${siteUrl}${o.lang === 'ms' ? '/ms' : ''}/order/${ref}`,
        callbackUrl: `${publicUrl}/callback`,
      });
      if (!bill.ok) {
        await store.update(ref, { status: 'failed', settledAt: now(), failed: 'bill not made' });
        return { ok: false, error: 'payment_unavailable' };
      }
      await store.update(ref, { billNo: bill.billNo, payUrl: bill.payUrl });
      log.info(`[orders] ${ref} placed, RM${ringgit(price.total)}`);
      return { ok: true, ref, payUrl: bill.payUrl };
    },

    /** What the buyer's page may know about an order: nothing that names the buyer. Null when there is no such order. */
    async status(ref) {
      let order = await store.get(ref);
      if (!order) return null;
      if (order.status === 'pending') order = await settle(ref);
      return {
        ref: order.ref,
        // 'review' is shown to the buyer as still being checked.
        status: order.status === 'review' ? 'pending' : order.status,
        qty: order.qty,
        items: order.items,
        delivery: order.deliveryFee,
        total: order.total,
        ...(order.status === 'pending' && order.payUrl ? { payUrl: order.payUrl } : {}),
      };
    },

    /** Lean.x's callback named this order: ask Lean.x about it now. */
    async called(ref) {
      const order = await store.get(ref);
      if (!order) return;
      await settle(ref, { force: order.status === 'pending' });
    },

    /** Run every few minutes: asks about orders still pending, expires old ones, and sends emails that are due. */
    async sweep() {
      for (const order of await store.where('status', 'pending')) {
        try {
          const after = await settle(order.ref, { force: true });
          if (after?.status === 'pending' && now() - order.createdAt > EXPIRES_AFTER) {
            await store.transition(order.ref, (o) => (o.status === 'pending' ? { status: 'expired', settledAt: now() } : null));
          }
        } catch (err) {
          log.error('[orders] sweep failed for', order.ref, err?.message);
        }
      }
      const due = [...await store.where('teamMail', 'due'), ...await store.where('customerMail', 'due')];
      for (const ref of new Set(due.map((o) => o.ref))) await sendMail(ref);
      for (const [ref, at] of checked) if (now() - at > HOUR) checked.delete(ref);
    },
  };
}
