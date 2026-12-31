// The order status link: /checkout/status?order=<public id>&t=<status token> (server/commerce/view.js statusPath).
// Owner: the commerce UI builder. Pure functions, no React: tested by status-link.test.js.
//
// LeanX may add its own query to the return URL with a second "?" (leanx.md L6), as in
// ?order=<id>&t=<token>?status=1&invoice=x. Each value is cut at the first "?" or "#" before it is checked,
// so a buyer who has just paid still sees the order. The patterns stay as strict as before.

export const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;
export const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

const cut = (value) => (typeof value === 'string' ? value.split(/[?#]/, 1)[0] : null);

/** { order, t } from the address, or null when either is missing or malformed. */
export function readStatusQuery(search) {
  const p = new URLSearchParams(search || '');
  const order = cut(p.get('order'));
  const t = cut(p.get('t'));
  return PUBLIC_ID.test(order ?? '') && TOKEN.test(t ?? '') ? { order, t } : null;
}
