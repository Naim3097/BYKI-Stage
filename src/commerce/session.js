// What the commerce pages keep for this tab only, in sessionStorage. Owner: the commerce UI builder.
// Nothing here goes into localStorage, a cookie, a URL or analytics.
//
//   byki:checkout   the checkout form and the quantity, so a customer who leaves to check their car, or comes back
//                   from the payment page, finds their details again; cleared once an order is paid
//   byki:access     the early access code the server accepted (ruling C30), sent as accessCode with the order
//   byki:order      the last order placed in this tab: its number and status link, for "You have an order in
//                   progress" on /checkout (05 §3.2)
// Every read and write is guarded: private modes and full storage fail quietly and the pages work without them.

const KEYS = { form: 'byki:checkout', access: 'byki:access', order: 'byki:order' };

function store() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function readJson(key) {
  try {
    const raw = store()?.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    const s = store();
    if (!s) return;
    if (value === null || value === undefined) s.removeItem(key);
    else s.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch {
    // storage full or blocked: nothing to keep
  }
}

const FORM_FIELDS = ['name', 'email', 'phone', 'line1', 'line2', 'postcode', 'city', 'state'];

/** The saved checkout form: { qty, name, email, ... } with strings only, or {}. */
export function readForm() {
  const v = readJson(KEYS.form) ?? {};
  const out = {};
  for (const k of FORM_FIELDS) if (typeof v[k] === 'string') out[k] = v[k].slice(0, 254);
  if (Number.isInteger(v.qty) && v.qty > 0 && v.qty < 100) out.qty = v.qty;
  return out;
}

/** Saves the fields given, keeping the others. */
export function saveForm(patch) {
  const next = { ...readForm(), ...patch };
  write(KEYS.form, next);
}

/** Sets the quantity the buy module chose, for /checkout to start from. */
export const saveQty = (qty) => saveForm({ qty });

export const clearForm = () => write(KEYS.form, null);

/** The accepted early access code, or null. */
export function readAccess() {
  try {
    const v = store()?.getItem(KEYS.access);
    return typeof v === 'string' && v.length >= 6 && v.length <= 64 ? v : null;
  } catch {
    return null;
  }
}

export const saveAccess = (code) => write(KEYS.access, code);
export const clearAccess = () => write(KEYS.access, null);

const STATUS_PATH = /^(\/ms)?\/checkout\/status\?order=[A-Za-z0-9_-]{22}&t=[A-Za-z0-9_-]+$/;
const ORDER_NO = /^BYK-[0-9A-HJKMNP-TV-Z]{6}$/;

/** The last order placed in this tab: { orderNo, url }, or null. */
export function readOrder() {
  const v = readJson(KEYS.order);
  if (!v || !ORDER_NO.test(v.orderNo ?? '') || !STATUS_PATH.test(v.url ?? '')) return null;
  return { orderNo: v.orderNo, url: v.url };
}

export function saveOrder(orderNo, url) {
  if (ORDER_NO.test(orderNo ?? '') && STATUS_PATH.test(url ?? '')) write(KEYS.order, { orderNo, url });
}

export const clearOrder = () => write(KEYS.order, null);
