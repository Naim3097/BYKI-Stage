// Times are kept as instants (milliseconds since the epoch) and shown in Malaysia
// time. Malaysia has no daylight saving, so a fixed +08:00 offset is exact
// (05-commerce-architecture.md §5.2). Nothing here reads the server's own time zone.

export const MY_TZ = 'Asia/Kuala_Lumpur';
const MY_OFFSET_MS = 8 * 60 * 60 * 1000;

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** An ISO 8601 string in Malaysia time, for example "2027-01-01T09:02:11+08:00". */
export function isoMY(ms) {
  if (ms == null) return null;
  const shifted = new Date(ms + MY_OFFSET_MS).toISOString(); // "2027-01-01T09:02:11.000Z"
  return `${shifted.slice(0, 19)}+08:00`;
}

/** "2027-01-01": the calendar date in Malaysia. */
export function dateKeyMY(ms) {
  return new Date(ms + MY_OFFSET_MS).toISOString().slice(0, 10);
}

const dateFormats = new Map();
const timeFormats = new Map();

function intlLocale(locale) {
  return locale === 'ms' ? 'ms-MY' : 'en-MY';
}

/** "Sunday 3 January 2027" or "Ahad 3 Januari 2027". */
export function formatDateMY(ms, locale = 'en') {
  const key = intlLocale(locale);
  if (!dateFormats.has(key)) {
    dateFormats.set(key, new Intl.DateTimeFormat(key, {
      timeZone: MY_TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }));
  }
  const parts = dateFormats.get(key).formatToParts(ms);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`;
}

/** "11:59 pm" or "11:59 PTG". */
export function formatTimeMY(ms, locale = 'en') {
  const key = intlLocale(locale);
  if (!timeFormats.has(key)) {
    timeFormats.set(key, new Intl.DateTimeFormat(key, {
      timeZone: MY_TZ, hour: 'numeric', minute: '2-digit', hour12: true,
    }));
  }
  return timeFormats.get(key).format(ms);
}

/** "2027-01-01 09:02" in Malaysia time, for staff emails and the CSV. */
export function formatStampMY(ms) {
  if (ms == null) return '';
  const iso = new Date(ms + MY_OFFSET_MS).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

const OFFSET_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?\+08:00$/;

/** Parses "2027-01-01T07:00:00+08:00". Anything without the +08:00 offset is refused (05 §5.1). */
export function parseMYInstant(value) {
  if (typeof value !== 'string' || !OFFSET_INSTANT.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** Parses any ISO 8601 instant that carries an explicit offset or Z. */
export function parseInstantWithOffset(value) {
  if (typeof value !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** Accepts a Date, a number of milliseconds or a parseable string. Returns ms or null. */
export function toMs(value) {
  if (value == null) return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}
