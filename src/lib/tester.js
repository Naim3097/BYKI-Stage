// An iPhone tester sign-up (the owner, 1 January 2027, item 11): what the form on /iphone sends, and the checks on
// it. The form runs them in the browser; server/testers/ios.js runs the same checks again (its own copy, because
// server code imports only its own files; its test keeps the two the same) before the sign-up goes to the owner's
// Google Sheet. The email and phone rules are the order form's (src/lib/order.js), so a buyer and a tester are asked
// for the same things in the same way.
import { LIMITS as ORDER, phoneDigits } from './order.js';

export const LIMITS = { name: ORDER.name, email: ORDER.email, phone: 20 };

/** The form's fields, in its order. */
export const FIELDS = ['name', 'email', 'phone'];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LINK = /https?:|www\./i;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

/** The text with its spaces tidied, or null when it is missing, empty, too long or holds a control character. */
function text(value, max) {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed && trimmed.length <= max && !CONTROL.test(trimmed) ? trimmed : null;
}

/** A name: at most 80 characters, with at least one letter, and no web address (the usual spam). */
function name(value) {
  const n = text(value, LIMITS.name);
  return n && /\p{L}/u.test(n) && !LINK.test(n) ? n : null;
}

function email(value) {
  const e = text(value, LIMITS.email);
  return e && EMAIL.test(e) ? e.toLowerCase() : null;
}

/** A Malaysian phone number as it goes in the sheet: '+60123456789'. */
function phone(value) {
  if (typeof value !== 'string' || value.length > LIMITS.phone) return null;
  const digits = phoneDigits(value);
  return digits ? `+${digits}` : null;
}

/** The fields that are wrong, in the form's order (the error summary lists them all). */
export function wrongFields(input) {
  const v = input && typeof input === 'object' ? input : {};
  return FIELDS.filter((f) => ({ name, email, phone })[f](v[f]) === null);
}

/**
 * Checks a sign-up. Gives back { ok: true, tester: { name, email, phone, lang } } with the cleaned values (email in
 * lower case, phone as '+60...', lang 'en' or 'ms'), or { ok: false, field } naming the first thing that is wrong.
 */
export function parseTester(input) {
  const wrong = wrongFields(input);
  if (wrong.length) return { ok: false, field: wrong[0] };
  return {
    ok: true,
    tester: { name: name(input.name), email: email(input.email), phone: phone(input.phone), lang: input.lang === 'ms' ? 'ms' : 'en' },
  };
}
