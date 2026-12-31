// Commerce formatting and checks shared by the buy module, checkout and order status. Owner: the commerce UI builder.
// Pure functions, no React: tested by format.test.js.
//
// - Money comes from the server in sen (brief gate 14). rm(8900) is "RM89" on product pages; rm(8900, { cents: true })
//   is "RM89.00" in checkout and order status (05 §3.2).
// - Times come from the server as Malaysia instants ("2027-01-01T09:00:00+08:00", server/lib/time.js isoMY) and are
//   written in Malaysia time, as /community writes them: "9:00 am" and "Friday 1 January 2027", or "9:00 pagi" and
//   "Jumaat 1 Januari 2027". No-break spaces keep a time, and a day, month and year, on one line.
// - The checkout's field checks mirror server/commerce/validate.js, so a customer sees the error before the request;
//   the server still decides.

export const TZ = 'Asia/Kuala_Lumpur';
const NBSP = '\u00A0';
const MY_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?\+08:00$/;
const intl = (lang) => (lang === 'ms' ? 'ms-MY' : 'en-MY');

/** Milliseconds for a Malaysia instant from the server, or null for anything else. */
export function instant(value) {
  if (typeof value !== 'string' || !MY_INSTANT.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** "RM89", "RM1,234.50"; with cents, "RM89.00". Null for anything that is not a whole number of sen. */
export function rm(sen, { cents = false } = {}) {
  if (!Number.isInteger(sen) || sen < 0) return null;
  const whole = String(Math.floor(sen / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const part = sen % 100;
  return cents || part ? `RM${whole}.${String(part).padStart(2, '0')}` : `RM${whole}`;
}

/** The price as a number of ringgit, for analytics values (never shown). */
export const ringgit = (sen) => (Number.isInteger(sen) ? sen / 100 : null);

/** "Friday 1 January 2027" or "Jumaat 1 Januari 2027"; without the weekday, "1 January 2027". Null if Intl fails. */
export function dateMY(ms, lang, { weekday = true } = {}) {
  if (!Number.isFinite(ms)) return null;
  try {
    const parts = new Intl.DateTimeFormat(intl(lang), {
      timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).formatToParts(ms);
    const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
    const date = [get('day'), get('month'), get('year')].join(NBSP);
    return weekday ? `${get('weekday')} ${date}` : date;
  } catch {
    return null;
  }
}

/** "9:00 am" or "9:00 pagi", in Malaysia time. Null if Intl fails. */
export function timeMY(ms, lang) {
  if (!Number.isFinite(ms)) return null;
  try {
    return new Intl.DateTimeFormat(intl(lang), lang === 'ms'
      ? { timeZone: TZ, hour: 'numeric', minute: '2-digit', dayPeriod: 'long' }
      : { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(ms).replace(/\s+/g, NBSP);
  } catch {
    return null;
  }
}

/** { time, date } for a Malaysia instant string, or null. */
export function when(value, lang, opts) {
  const ms = instant(value);
  if (ms === null) return null;
  const time = timeMY(ms, lang);
  const date = dateMY(ms, lang, opts);
  return time && date ? { time, date } : null;
}

/**
 * The last minute of a price window that ends at `value` (05 §3.1: a window to 4 January 00:00 is "until
 * 3 January 2027, 11:59 pm MYT"), as { time, date }; and the day the next price starts, as nextDate.
 */
export function windowEnd(value, lang) {
  const ms = instant(value);
  if (ms === null) return null;
  const last = ms - 60_000;
  const time = timeMY(last, lang);
  const date = dateMY(last, lang, { weekday: false });
  const nextDate = dateMY(ms, lang, { weekday: false });
  return time && date && nextDate ? { time, date, nextDate } : null;
}

/** "2 to 4" (or "2 hingga 4"), or "3" when both ends agree. `days` is [min, max] from /api/store. */
export function dayRange(days, range) {
  if (!Array.isArray(days) || days.length !== 2 || !days.every((d) => Number.isInteger(d) && d >= 0)) return null;
  const [min, max] = days;
  if (min === max) return String(min);
  return String(range ?? '{min} to {max}').replace('{min}', String(min)).replace('{max}', String(max));
}

/**
 * The payment methods the store lists, in words: "FPX online banking", or "bank transfer or DuitNow transfer".
 * Unknown codes are left out; null when none is known.
 */
export function methodWords(codes, words) {
  const list = (Array.isArray(codes) ? codes : []).map((c) => words?.[c]).filter((s) => typeof s === 'string' && s);
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const join = words?.join ?? '{a} or {b}';
  return join.replace('{a}', list.slice(0, -1).join(', ')).replace('{b}', list[list.length - 1]);
}

// ---------------------------------------------------------------- Checkout field checks (server/commerce/validate.js)

const EAST_STATES = new Set(['MY-12', 'MY-13', 'MY-15']);
export const STATE_CODES = ['MY-01', 'MY-02', 'MY-03', 'MY-04', 'MY-05', 'MY-06', 'MY-07', 'MY-08', 'MY-09', 'MY-10',
  'MY-11', 'MY-12', 'MY-13', 'MY-14', 'MY-15', 'MY-16'];

/** Folds spaces like the server's normalizeText: NFC, one space between words, trimmed. */
export const tidy = (v) => String(v ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();

/** Length in characters, as the server counts (code points). */
const len = (s) => [...s].length;

const CONTROL = /[\u0000-\u001f\u007f-\u009f<>]/;

/** 'west' or 'east' for a state code, or null. */
export const stateZone = (code) => (STATE_CODES.includes(code) ? (EAST_STATES.has(code) ? 'east' : 'west') : null);

/** 'west' or 'east' for a Malaysian postcode, or null when it is not a known 5-digit postcode (05 §6.4). */
export function postcodeZone(postcode) {
  const p = String(postcode ?? '').replace(/\s/g, '');
  if (!/^\d{5}$/.test(p)) return null;
  const prefix = Number(p.slice(0, 2));
  if (prefix === 0 || prefix === 92 || prefix === 99) return null;
  return prefix >= 87 ? 'east' : 'west';
}

/** A Malaysian mobile number in the form the server keeps ("+60123456789"), or null. */
export function normalPhone(value) {
  let d = String(value ?? '').replace(/[\s\-().]/g, '');
  if (d.startsWith('+60')) d = d.slice(3);
  else if (d.startsWith('60')) d = d.slice(2);
  else if (d.startsWith('0')) d = d.slice(1);
  return /^1\d{8,9}$/.test(d) ? `+60${d}` : null;
}

/** The same email shape the server accepts (05 §9.5): one @, a dot in the domain, no spaces. */
export function emailOk(value) {
  const v = String(value ?? '').trim();
  if (!v || v.length > 254 || /\s/.test(v) || CONTROL.test(v)) return false;
  const parts = v.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || !domain.includes('.')) return false;
  return !(domain.startsWith('.') || domain.endsWith('.') || domain.includes('..'));
}

const NAME_CHARS = /^[\p{L}\p{M} .'’\-/@]+$/u;

/**
 * Checks the checkout form (05 §3.2), returning { field: code } for each problem, in the order of the form.
 * Codes: name, email, phone, line1, line2, postcode, city, state, zoneEast, zoneWest, confirm.
 * zoneEast: the postcode is east and the state west; zoneWest: the other way.
 */
export function checkForm(f) {
  const errors = {};
  const name = tidy(f.name);
  if (len(name) < 2 || len(name) > 100 || !/\p{L}/u.test(name) || !NAME_CHARS.test(name)) errors.name = 'name';
  if (!emailOk(f.email)) errors.email = 'email';
  if (!normalPhone(f.phone)) errors.phone = 'phone';
  const line1 = tidy(f.line1);
  if (len(line1) < 3 || len(line1) > 120 || CONTROL.test(line1)) errors.line1 = 'line1';
  const line2 = tidy(f.line2);
  if (len(line2) > 120 || CONTROL.test(line2)) errors.line2 = 'line2';
  const pz = postcodeZone(f.postcode);
  if (!pz) errors.postcode = 'postcode';
  const city = tidy(f.city);
  if (len(city) < 2 || len(city) > 60 || CONTROL.test(city)) errors.city = 'city';
  const sz = stateZone(f.state);
  if (!sz) errors.state = 'state';
  if (pz && sz && pz !== sz) errors.state = pz === 'east' ? 'zoneEast' : 'zoneWest';
  if (!f.confirm) errors.confirm = 'confirm';
  return errors;
}

/** The zone the form's postcode and state agree on, or null. */
export function formZone(f) {
  const pz = postcodeZone(f.postcode);
  const sz = stateZone(f.state);
  return pz && pz === sz ? pz : null;
}

/** A version 4 UUID for Idempotency-Key, from crypto.randomUUID or crypto.getRandomValues. */
export function uuid() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
