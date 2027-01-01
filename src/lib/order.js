// An order for BYKI OBD: what it costs, what the buyer fills in, and the checks on it.
// Used by the order form (in the browser) and by the payment service (server/), which
// works the amount out again by itself and never takes a total from the browser.
import { site } from '../site.config.js';

/** The states and federal territories, by where delivery is priced. Their names are the same in both languages. */
export const STATES = [
  ['Johor', 'peninsular'],
  ['Kedah', 'peninsular'],
  ['Kelantan', 'peninsular'],
  ['Kuala Lumpur', 'peninsular'],
  ['Melaka', 'peninsular'],
  ['Negeri Sembilan', 'peninsular'],
  ['Pahang', 'peninsular'],
  ['Perak', 'peninsular'],
  ['Perlis', 'peninsular'],
  ['Pulau Pinang', 'peninsular'],
  ['Putrajaya', 'peninsular'],
  ['Selangor', 'peninsular'],
  ['Terengganu', 'peninsular'],
  ['Labuan', 'east'],
  ['Sabah', 'east'],
  ['Sarawak', 'east'],
];

export const LIMITS = {
  name: 80,
  email: 120,
  address: 120,
  city: 60,
  bank: 80,
  qty: 5,
};

const sen = (ringgit) => Math.round(Number(ringgit) * 100);

/** 'peninsular' or 'east' for a state, or null when it is not one of ours. */
export const regionOf = (state) => STATES.find(([name]) => name === state)?.[1] ?? null;

/** True when a price is set, so an order can be priced at all. */
export const priced = () => sen(site.adapter.price) > 0;

/**
 * What an order costs, in sen: { unit, items, delivery, total }.
 * Without a state, delivery and total are null. Null when no price is set.
 */
export function priceOf({ qty, state }) {
  const unit = sen(site.adapter.price);
  if (!(unit > 0) || !Number.isInteger(qty) || qty < 1 || qty > LIMITS.qty) return null;
  const items = unit * qty;
  const region = regionOf(state);
  if (!region) return { unit, items, delivery: null, total: null };
  const delivery = sen(site.adapter.delivery[region]);
  return { unit, items, delivery, total: items + delivery };
}

/** Sen as ringgit with two decimals: 9630 is '96.30'. */
export const ringgit = (value) => (value / 100).toFixed(2);

/** A Malaysian phone number as digits with the country code ('60123456789'), or null. */
export function phoneDigits(value) {
  if (typeof value !== 'string') return null;
  let digits = value.replace(/[\s().-]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('0')) digits = `6${digits}`;
  return /^60\d{8,10}$/.test(digits) ? digits : null;
}

function text(value, max, { required = true } = {}) {
  if (value === undefined || value === null) return required ? null : '';
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (trimmed.length > max || (required && !trimmed)) return null;
  return trimmed;
}

/**
 * Checks an order. Gives back { ok: true, order } with the cleaned order,
 * or { ok: false, field } naming the first thing that is wrong.
 */
export function parseOrder(input) {
  if (!input || typeof input !== 'object') return { ok: false, field: 'name' };

  const name = text(input.name, LIMITS.name);
  if (!name) return { ok: false, field: 'name' };

  const email = text(input.email, LIMITS.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, field: 'email' };

  const phone = phoneDigits(input.phone);
  if (!phone) return { ok: false, field: 'phone' };

  const address1 = text(input.address1, LIMITS.address);
  if (!address1) return { ok: false, field: 'address1' };
  const address2 = text(input.address2, LIMITS.address, { required: false });
  if (address2 === null) return { ok: false, field: 'address2' };

  const postcode = typeof input.postcode === 'string' ? input.postcode.trim() : '';
  if (!/^\d{5}$/.test(postcode)) return { ok: false, field: 'postcode' };

  const city = text(input.city, LIMITS.city);
  if (!city) return { ok: false, field: 'city' };

  const region = regionOf(input.state);
  if (!region) return { ok: false, field: 'state' };

  const { qty } = input;
  if (!Number.isInteger(qty) || qty < 1 || qty > LIMITS.qty) return { ok: false, field: 'qty' };

  const bank = text(input.bank, LIMITS.bank);
  if (!bank) return { ok: false, field: 'bank' };

  return {
    ok: true,
    order: {
      name, email: email.toLowerCase(), phone, address1, address2, postcode, city,
      state: input.state, region, qty, bank,
      lang: input.lang === 'ms' ? 'ms' : 'en',
    },
  };
}
