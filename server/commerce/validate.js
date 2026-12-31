// Validation of the order request (05-commerce-architecture.md §9.5).
//
// Field errors are codes, not English, so each language renders its own copy (§3.2).
// The browser never sends a price, fee, zone or status: such keys are unknown keys and
// the whole request is refused (05 §14.1, tamper.test.js).

import { normalizeText, hasForbiddenChars, isEmailAddress } from '../lib/text.js';
import { deliveryZone, zoneOfPostcode, STATES } from './shipping.js';

const TOP_KEYS = ['sku', 'quantity', 'locale', 'customer', 'address', 'requirementsConfirmed', 'expectedTotalSen', 'accessCode', 'website'];
/** accessCode as typed: a string of 6 to 64 characters. The early access match keeps to it too (early-access.js). */
export const ACCESS_CODE_LENGTH = Object.freeze({ min: 6, max: 64 });
const CUSTOMER_KEYS = ['name', 'email', 'phone'];
const ADDRESS_KEYS = ['line1', 'line2', 'postcode', 'city', 'state'];

const NAME_ALLOWED = /^[\p{L}\p{M} .'\u2019\-/@]+$/u;
const HAS_LETTER = /\p{L}/u;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const chars = (s) => [...s].length;

/** True when the hidden "website" field holds anything but the empty string. Absent counts as empty. */
export function honeypotFilled(body) {
  return isPlainObject(body) && body.website !== undefined && body.website !== '';
}

/** A string field: normalised, within length, no control characters or angle brackets. */
function text(value, { min, max, code, optional = false }) {
  if (value === undefined || value === null || value === '') {
    return optional ? { value: null } : { error: 'required' };
  }
  if (typeof value !== 'string') return { error: code };
  const v = normalizeText(value);
  if (v === '') return optional ? { value: null } : { error: 'required' };
  if (hasForbiddenChars(v) || chars(v) < min || chars(v) > max) return { error: code };
  return { value: v };
}

export function validateName(value) {
  const r = text(value, { min: 2, max: 100, code: 'name_format' });
  if (r.error) return r;
  if (!HAS_LETTER.test(r.value) || !NAME_ALLOWED.test(r.value)) return { error: 'name_format' };
  return r;
}

export function validateEmail(value) {
  const r = text(value, { min: 3, max: 254, code: 'email_format' });
  if (r.error) return r;
  if (!isEmailAddress(r.value)) return { error: 'email_format' };
  const at = r.value.lastIndexOf('@');
  const email = `${r.value.slice(0, at)}@${r.value.slice(at + 1).toLowerCase()}`;
  return { value: email, norm: email.toLowerCase() };
}

/**
 * Malaysian mobile numbers. Spaces, hyphens, dots and brackets are removed; a +60, 60 or 0
 * prefix is accepted, and so is none (a bare "12 345 6789"; an addition to §9.5, since
 * mobile numbers start with 1 there is no ambiguity). The rest must match ^1\d{8,9}$.
 * Stored in E.164: "+60123456789".
 */
export function validatePhone(value) {
  if (value === undefined || value === null || value === '') return { error: 'required' };
  if (typeof value !== 'string') return { error: 'phone_format' };
  const compact = normalizeText(value).replace(/[\s\-().]/g, '');
  let rest = null;
  if (compact.startsWith('+60')) rest = compact.slice(3);
  else if (compact.startsWith('60')) rest = compact.slice(2);
  else if (compact.startsWith('0')) rest = compact.slice(1);
  else rest = compact;
  if (!/^1\d{8,9}$/.test(rest)) return { error: 'phone_format' };
  return { value: `+60${rest}` };
}

/**
 * The address block. Returns the cleaned address with its delivery zone, or field errors.
 * @returns {{ value?: Object, fields: Object }}
 */
export function validateAddress(address, prefix = 'address') {
  const fields = {};
  if (!isPlainObject(address)) {
    fields[prefix] = 'required';
    return { fields };
  }
  for (const key of Object.keys(address)) {
    if (!ADDRESS_KEYS.includes(key)) fields[`${prefix}.${key}`] = 'unknown_key';
  }
  const line1 = text(address.line1, { min: 3, max: 120, code: 'line1_format' });
  const line2 = text(address.line2, { min: 0, max: 120, code: 'line2_format', optional: true });
  const city = text(address.city, { min: 2, max: 60, code: 'city_format' });
  if (line1.error) fields[`${prefix}.line1`] = line1.error;
  if (line2.error) fields[`${prefix}.line2`] = line2.error;
  if (city.error) fields[`${prefix}.city`] = city.error;

  let postcode = null;
  if (address.postcode === undefined || address.postcode === null || address.postcode === '') fields[`${prefix}.postcode`] = 'required';
  else if (typeof address.postcode !== 'string') fields[`${prefix}.postcode`] = 'postcode_format';
  else postcode = address.postcode.replace(/\s/g, '');

  let stateCode = null;
  if (address.state === undefined || address.state === null || address.state === '') fields[`${prefix}.state`] = 'required';
  else if (typeof address.state !== 'string' || !STATES[address.state]) fields[`${prefix}.state`] = 'state_unknown';
  else stateCode = address.state;

  let zone = null;
  if (postcode !== null && !fields[`${prefix}.postcode`]) {
    if (!/^\d{5}$/.test(postcode)) fields[`${prefix}.postcode`] = 'postcode_format';
    else if (stateCode) {
      const z = deliveryZone(postcode, stateCode);
      if (z.error) fields[z.field.replace('address', prefix)] = z.error;
      else zone = z.zone;
    } else {
      const z = zoneOfPostcode(postcode);
      if (z.error) fields[`${prefix}.postcode`] = z.error;
    }
  }
  if (Object.keys(fields).length) return { fields };
  return {
    value: { line1: line1.value, line2: line2.value, postcode, city: city.value, stateCode, zone },
    fields,
  };
}

/**
 * Validates and normalises the body of POST /api/orders.
 * @param {unknown} body  parsed JSON
 * @param {{ config: Object, liveCheckUnlocked: boolean }} options
 *   liveCheckUnlocked is true only when the request's accessCode matched LIVE_CHECK_CODE.
 * @returns {{ ok: true, value: Object } | { ok: false, fields: Object }}
 */
export function validateOrderRequest(body, { config, liveCheckUnlocked = false }) {
  const fields = {};
  if (!isPlainObject(body)) return { ok: false, fields: { body: 'required' } };

  for (const key of Object.keys(body)) {
    if (!TOP_KEYS.includes(key)) fields[key] = 'unknown_key';
  }

  // Product. A hidden product is unknown unless it was unlocked by its code.
  let sku = null;
  const product = typeof body.sku === 'string' ? config.products[body.sku] : null;
  if (body.sku === undefined || body.sku === null || body.sku === '') fields.sku = 'required';
  else if (!product || (product.hidden && !(body.sku === 'live-check' && liveCheckUnlocked))) fields.sku = 'sku_unknown';
  else sku = body.sku;

  const maxQty = product?.noDelivery ? 1 : config.maxQtyPerOrder;
  if (!Number.isInteger(body.quantity) || body.quantity < 1 || body.quantity > maxQty) fields.quantity = 'quantity_range';

  if (body.locale !== 'en' && body.locale !== 'ms') fields.locale = body.locale === undefined ? 'required' : 'locale_unknown';

  // Customer
  let customer = null;
  if (!isPlainObject(body.customer)) fields.customer = 'required';
  else {
    for (const key of Object.keys(body.customer)) {
      if (!CUSTOMER_KEYS.includes(key)) fields[`customer.${key}`] = 'unknown_key';
    }
    const name = validateName(body.customer.name);
    const email = validateEmail(body.customer.email);
    const phone = validatePhone(body.customer.phone);
    if (name.error) fields['customer.name'] = name.error;
    if (email.error) fields['customer.email'] = email.error;
    if (phone.error) fields['customer.phone'] = phone.error;
    if (!name.error && !email.error && !phone.error) {
      customer = { name: name.value, email: email.value, emailNorm: email.norm, phoneE164: phone.value };
    }
  }

  // Address. Every order carries one, the live check included, because the order row
  // requires it; the live check simply has no delivery fee.
  const address = validateAddress(body.address);
  Object.assign(fields, address.fields);

  if (body.requirementsConfirmed !== true) fields.requirementsConfirmed = 'required';

  const total = body.expectedTotalSen;
  if (!Number.isInteger(total) || total < 1 || total > 1_000_000) fields.expectedTotalSen = total === undefined ? 'required' : 'total_format';

  let accessCode = null;
  if (body.accessCode !== undefined && body.accessCode !== null) {
    const { min, max } = ACCESS_CODE_LENGTH;
    if (typeof body.accessCode !== 'string' || body.accessCode.length < min || body.accessCode.length > max) fields.accessCode = 'code_format';
    else accessCode = body.accessCode;
  }

  if (body.website !== undefined && typeof body.website !== 'string') fields.website = 'unknown_key';

  if (Object.keys(fields).length) return { ok: false, fields };
  return {
    ok: true,
    value: {
      sku,
      quantity: body.quantity,
      locale: body.locale,
      customer,
      address: address.value,
      expectedTotalSen: total,
      accessCode,
    },
  };
}
