// The admin page's script (05 §11.5). Owner: the commerce UI builder. Plain browser JavaScript, no build step, no
// dependencies; served as a file so the CSP for /admin/* (script-src 'self') allows it.
//
// - Sign in: the admin token and the staff member's name, kept in sessionStorage for this tab only and forgotten
//   after 30 minutes without use. Every request sends Authorization: Bearer and X-Admin-Actor; every write also
//   sends X-Action-Id (a new UUID per action, so a double press is recorded once) and a JSON body.
// - Orders: the four lists (needs action, to ship, shipped, all) with search and a status filter, the order page
//   with its history, payments and emails, and only the actions the server allows for its state
//   (server/admin/orders.js allowedActions). Every action is confirmed in the page, naming the order and amount.
// - Store: pause or resume selling with a reason, and the sell limit. Health: the go-live rules, settings, cron
//   runs and outbox. CSV export of all orders.
// - A counts strip above the tabs (paid in 24 hours, to ship, needs review, refunds needed, units left) and a
//   warning when no alert email is set; refreshed on every tab change and after every action.
// - The payment checks (the 5-minute job's steps) from Health, and on their own every 5 minutes while the page is
//   signed in and visible. That automatic call does not count as use, so the idle sign-out still comes.
// - Packing slips, one from the order page or all from To ship, printed from #print; a to-ship CSV; append-only
//   notes on an order, and each event's detail in its history.
// - Nothing from the server is written as HTML: every value goes in with textContent.

const SESSION_KEY = 'byki-admin';
const IDLE_MS = 30 * 60 * 1000;
const CHECKS_MS = 5 * 60 * 1000;
const PRINT_MAX = 200;
const ORDER_NO = /^BYK-[0-9A-HJKMNP-TV-Z]{6}$/;
const STATES = [
  ['MY-01', 'Johor'], ['MY-02', 'Kedah'], ['MY-03', 'Kelantan'], ['MY-04', 'Melaka'], ['MY-05', 'Negeri Sembilan'],
  ['MY-06', 'Pahang'], ['MY-07', 'Pulau Pinang'], ['MY-08', 'Perak'], ['MY-09', 'Perlis'], ['MY-10', 'Selangor'],
  ['MY-11', 'Terengganu'], ['MY-12', 'Sabah'], ['MY-13', 'Sarawak'], ['MY-14', 'Kuala Lumpur'], ['MY-15', 'Labuan'],
  ['MY-16', 'Putrajaya'],
];
const STATUSES = ['created', 'pending_payment', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'needs_review'];
const EMAIL_KINDS = [
  ['order_received_transfer', 'Order received (bank transfer details)'], ['payment_received', 'Payment received'],
  ['payment_pending', 'Payment pending'], ['review_started', 'Payment under review'], ['order_expired', 'Order expired'],
  ['order_cancelled', 'Order cancelled'], ['order_shipped', 'Order shipped'], ['refund_recorded', 'Refund recorded'],
];
const REFUND_METHODS = [['bank_transfer', 'Bank transfer'], ['leanx_portal', 'LeanX portal'], ['other', 'Other']];
const REFUSALS = {
  already_paid: 'This order is already paid.',
  already_shipped: 'This order is already marked as shipped.',
  not_allowed: 'That action is not allowed in the order\u2019s current state. The page has been refreshed.',
  zone_change: 'The new address is in another delivery zone, so the delivery fee would change. Cancel and refund instead.',
  erased: 'This order\u2019s personal data has been erased.',
  no_stock: 'No unit is free for this order. Raise the sell limit on the Store tab first.',
  no_payment_recorded: 'No payment is recorded for this order.',
  refund_exceeds_paid: 'The refund is more than was paid.',
  refund_must_be_full: 'This refund must be for the full amount paid.',
  amount_mismatch: 'The amount does not match what the customer owes. Check the transfer.',
  unknown_payment: 'No payment has that reference.',
  provider_unavailable: 'The payment provider did not answer. Try again in a minute.',
  rate_limited: 'Too many requests. Wait a minute and try again.',
};
const STATUS_WORDS = {
  created: 'Created', pending_payment: 'Pending payment', paid: 'Paid', failed: 'Failed', expired: 'Expired',
  cancelled: 'Cancelled', refunded: 'Refunded', needs_review: 'Needs review',
};
const TONE = {
  paid: 'ok', refunded: 'none', pending_payment: 'warn', created: 'warn', needs_review: 'bad', failed: 'bad',
  expired: 'none', cancelled: 'none',
};

// ---------------------------------------------------------------- Small helpers

const $ = (id) => document.getElementById(id);

/** Builds an element. Values become attributes or text, never HTML. on* props add listeners. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}

/** Replaces an element's content. Lists are flattened; null, undefined and false are skipped (never written as text). */
function put(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/** "RM89.00" from sen; '' for nothing. */
function rm(sen) {
  if (!Number.isInteger(sen)) return '';
  const whole = String(Math.floor(Math.abs(sen) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sen < 0 ? '-' : ''}RM${whole}.${String(Math.abs(sen) % 100).padStart(2, '0')}`;
}

/** Ringgit typed by staff ("99", "99.5", "1,099.00") as sen, or null. */
function toSen(text) {
  const t = String(text ?? '').replace(/[,\s]/g, '').replace(/^RM/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [a, b = ''] = t.split('.');
  return Number(a) * 100 + Number(b.padEnd(2, '0'));
}

/** "2027-01-01 09:02" from a server instant ("2027-01-01T09:02:00+08:00"), which is already Malaysia time. */
function stamp(iso) {
  if (typeof iso !== 'string' || iso.length < 16) return '';
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

/** Today in Malaysia as YYYY-MM-DD. */
function todayMY() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** "Saved: Paid." from the server's outcome ("applied:paid", "needs_review:paid_after_cancel"). */
function savedWords(outcome) {
  if (typeof outcome !== 'string' || !outcome) return 'Saved.';
  const [kind, detail] = outcome.split(':');
  if (kind === 'applied') {
    const words = STATUS_WORDS[detail] ?? (detail ?? '').replace(/_/g, ' ');
    return `Saved: ${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
  }
  if (kind === 'needs_review') return `Saved: the order now needs review (${(detail ?? '').replace(/_/g, ' ')}).`;
  return `Saved (${outcome.replace(/_/g, ' ')}).`;
}

const zoneWords = (z) => ({ west: 'Peninsular', east: 'Sabah, Sarawak, Labuan' }[z] ?? z ?? '');

function status(st) {
  return h('span', { class: 'status' }, h('span', { class: `dot dot--${TONE[st] ?? 'none'}`, 'aria-hidden': 'true' }), STATUS_WORDS[st] ?? st);
}

function say(el, text, tone) {
  if (!el) return;
  el.textContent = text ?? '';
  el.hidden = !text;
  el.dataset.tone = tone ?? '';
}

function dl(pairs) {
  return h('dl', { class: 'dl' }, pairs.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => [h('dt', { text: k }), h('dd', {}, v)]));
}

function table(caption, head, rows) {
  return h('table', { class: 'table' },
    h('caption', { class: 'u-sr', text: caption }),
    h('thead', {}, h('tr', {}, head.map((t) => h('th', { scope: 'col', text: t })))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c))))));
}

// ---------------------------------------------------------------- Sign-in and requests

let auth = null;

function saveAuth() {
  try {
    if (auth) sessionStorage.setItem(SESSION_KEY, JSON.stringify(auth));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // storage blocked: the session lasts for this page only
  }
}

function loadAuth() {
  try {
    const v = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    if (v && typeof v.token === 'string' && typeof v.actor === 'string' && Date.now() - v.at < IDLE_MS) return v;
  } catch {
    // nothing kept
  }
  return null;
}

function signOut(message) {
  auth = null;
  saveAuth();
  $('app').hidden = true;
  $('signout').hidden = true;
  $('who').hidden = true;
  $('env').hidden = true;
  $('counts').hidden = true;
  say($('alert-email'), '');
  $('signin').hidden = false;
  put($('view'));
  put($('print'));
  say($('signin-msg'), message ?? '', 'warn');
  $('signin-token').value = '';
  $('signin-token').focus();
}

class Stop extends Error {}

/**
 * One call to /api/admin/*. Returns { status, ok, data }. Signs out on 401 or after 30 idle minutes. A background
 * call (the automatic payment checks, and the counts after them) is not use: it leaves auth.at alone, so the
 * 30-minute idle sign-out still comes.
 */
async function api(path, { method = 'GET', body, actionId, background = false } = {}) {
  if (!auth || Date.now() - auth.at > IDLE_MS) {
    signOut('You were signed out after 30 minutes without use. Sign in again.');
    throw new Stop();
  }
  if (!background) {
    auth.at = Date.now();
    saveAuth();
  }
  const headers = { accept: 'application/json', authorization: `Bearer ${auth.token}`, 'x-admin-actor': auth.actor };
  const init = { method, headers, cache: 'no-store', credentials: 'same-origin' };
  if (method !== 'GET') {
    headers['content-type'] = 'application/json';
    headers['x-action-id'] = actionId ?? uuid();
    init.body = JSON.stringify(body ?? {});
  }
  let r;
  try {
    r = await fetch(path, init);
  } catch {
    return { status: 0, ok: false, data: { error: 'network' } };
  }
  if (r.status === 401) {
    signOut('The admin token was not accepted. Sign in again.');
    throw new Stop();
  }
  let data = null;
  try {
    data = await r.json();
  } catch {
    data = null;
  }
  return { status: r.status, ok: r.ok, data };
}

/** Words for a refused request. */
function problem(res) {
  const code = res.data?.error;
  if (res.status === 0) return 'The server could not be reached. Check the connection and try again.';
  if (code === 'invalid') {
    const fields = Object.entries(res.data?.fields ?? {}).map(([k, v]) => `${k}: ${v}`).join(', ');
    return `Check the form: ${fields || 'a value is missing or not accepted'}.`;
  }
  if (res.data?.reason === 'below_reserved_and_sold') {
    return `The sell limit cannot be lower than the units sold plus those in checkout now (sold ${res.data.sold ?? '?'}, in checkout ${res.data.reserved ?? '?'}).`;
  }
  if (REFUSALS[code]) return REFUSALS[code];
  if (res.status === 404) return 'Not found. The admin API is off when ADMIN_TOKEN is not set.';
  return `The server refused this (${res.status}${code ? `, ${code}` : ''}).`;
}

async function signIn(e) {
  e.preventDefault();
  const token = $('signin-token').value.trim();
  const actor = $('signin-name').value.trim().replace(/\s+/g, ' ');
  const msg = $('signin-msg');
  if (!token || !actor) {
    say(msg, 'Enter the admin token and your name.', 'bad');
    return;
  }
  if (!/^[\p{L}\p{N} ._'-]{1,40}$/u.test(actor)) {
    say(msg, 'Use letters, digits, spaces, dots, hyphens or apostrophes in your name (up to 40).', 'bad');
    return;
  }
  auth = { token, actor, at: Date.now() };
  let res;
  try {
    res = await api('/api/admin/health');
  } catch {
    return; // signOut has already said why
  }
  if (res.status === 404) {
    auth = null;
    say(msg, 'The admin API is not set up on this deployment (ADMIN_TOKEN is not set).', 'bad');
    return;
  }
  if (res.status === 429) {
    auth = null;
    say(msg, 'Too many wrong tokens from this connection. Wait 15 minutes and try again.', 'bad');
    return;
  }
  if (!res.ok) {
    auth = null;
    say(msg, problem(res), 'bad');
    return;
  }
  saveAuth();
  $('signin-token').value = '';
  say(msg, '');
  start(res.data);
}

function start(health) {
  $('signin').hidden = true;
  $('app').hidden = false;
  $('signout').hidden = false;
  $('who').hidden = false;
  $('who').textContent = `Signed in as ${auth.actor}`;
  if (health) showEnv(health);
  go('needs_action');
}

function showEnv(health) {
  const env = health.environment ?? '';
  $('env').hidden = false;
  $('env').textContent = `${health.deployment ?? ''} · ${env}${env === 'live' ? '' : ' (test payments)'}`;
  $('env').dataset.tone = env === 'live' ? 'live' : 'test';
}

// ---------------------------------------------------------------- Navigation

let current = 'needs_action';

function go(view, arg) {
  current = view;
  for (const b of document.querySelectorAll('.tab')) b.setAttribute('aria-pressed', String(b.dataset.view === view || (view === 'order' && b.dataset.view === arg?.from)));
  say($('app-msg'), '');
  const v = $('view');
  put(v, h('p', { class: 'note', text: 'Loading\u2026' }));
  const run = view === 'store' ? showStore : view === 'health' ? showHealth : view === 'order' ? () => showOrder(arg.orderNo, arg.from) : () => showList(view);
  run().catch((err) => {
    if (err instanceof Stop) return;
    put(v, h('p', { class: 'msg', 'data-tone': 'bad', text: 'Something went wrong while loading. Try again.' }));
  });
  refreshSummary().catch(() => {});
}

// ---------------------------------------------------------------- Counts strip

/** The line above the tabs, from GET /api/admin/summary, and the warning when OWNER_EMAIL is not set. */
async function refreshSummary({ background = false } = {}) {
  let res;
  try {
    res = await api('/api/admin/summary', { background });
  } catch {
    return; // signed out
  }
  if (!res.ok || !res.data || !auth) return;
  const c = res.data.counts ?? {};
  const s = res.data.stock ?? {};
  const strip = $('counts');
  strip.textContent = [
    `Paid in 24 hours: ${c.paidLast24h ?? 0}`, `To ship: ${c.toShip ?? 0}`, `Needs review: ${c.needsReview ?? 0}`,
    `Refunds needed: ${c.refundsNeeded ?? 0}`, `Units left: ${s.available ?? 0}`,
  ].join(' \u00b7 ');
  strip.hidden = false;
  say($('alert-email'), res.data.alertEmail === 'missing' ? 'No alert email is set. Set OWNER_EMAIL in Vercel.' : '', 'warn');
}

// ---------------------------------------------------------------- Payment checks

let checksBusy = false;

/** POST /api/admin/run-checks with a new action id each run. null while a run from this page is going. */
async function runChecks({ background = false } = {}) {
  if (checksBusy) return null;
  checksBusy = true;
  try {
    return await api('/api/admin/run-checks', { method: 'POST', body: {}, actionId: uuid(), background });
  } finally {
    checksBusy = false;
  }
}

function checksWords(d) {
  const p = d?.payments ?? {};
  const failed = p.failed ? ` (${p.failed} without an answer)` : '';
  return `Done. Payments asked about: ${p.checked ?? 0} of ${p.due ?? 0}${failed}. Orders expired: ${d?.expiry?.expired ?? 0}. Emails tried: ${d?.emails?.attempted ?? 0}.`;
}

/** Every 5 minutes while signed in and the page is visible: the fallback for the 5-minute job (plan G-P0-3). */
function autoChecks() {
  if (!auth || document.visibilityState !== 'visible' || Date.now() - auth.at > IDLE_MS) return;
  runChecks({ background: true })
    .then((res) => (res?.ok ? refreshSummary({ background: true }) : null))
    .catch(() => {});
}

// ---------------------------------------------------------------- Order lists

const LIST_TITLES = { needs_action: 'Needs action', to_ship: 'To ship', shipped: 'Shipped', all: 'All orders' };

async function showList(view, opts = {}) {
  const v = $('view');
  const q = opts.q ?? '';
  const st = opts.status ?? '';
  const params = new URLSearchParams({ view });
  if (q) params.set('q', q);
  if (st && view === 'all') params.set('status', st);
  if (opts.cursor) params.set('cursor', opts.cursor);
  const res = await api(`/api/admin/orders?${params}`);
  if (!res.ok) {
    put(v, h('p', { class: 'msg', 'data-tone': 'bad', text: problem(res) }));
    return;
  }
  const rows = res.data.rows ?? [];
  const body = rows.map((r) => [
    h('button', { class: 'link', type: 'button', text: r.orderNo, onclick: () => go('order', { orderNo: r.orderNo, from: view }) }),
    [status(r.status), r.reviewReason ? h('span', { class: 'sub', text: r.reviewReason }) : null],
    r.fulfilment === 'shipped' ? 'Shipped' : r.status === 'paid' ? 'To ship' : '',
    r.customerName ?? '',
    String(r.quantity ?? ''),
    zoneWords(r.deliveryZone),
    rm(r.totalSen),
    stamp(r.createdAt),
    [r.refundNeeded ? 'Refund needed. ' : '', r.emailFailed ? 'Email failed. ' : '', r.environment && r.environment !== 'live' ? 'Test. ' : ''].join('').trim(),
  ]);

  const search = h('input', { id: 'list-q', type: 'search', value: q, autocomplete: 'off', spellcheck: 'false' });
  const filter = view === 'all'
    ? h('select', { id: 'list-status' }, h('option', { value: '', text: 'Any status' }), STATUSES.map((s) => h('option', { value: s, text: STATUS_WORDS[s], selected: s === st })))
    : null;
  const controls = h('form', {
    class: 'controls',
    onsubmit: (e) => {
      e.preventDefault();
      showList(view, { q: search.value.trim(), status: filter?.value ?? '' }).catch(() => {});
    },
  },
  h('div', { class: 'field' }, h('label', { for: 'list-q', text: 'Search by order number, name, email or phone' }), search),
  filter ? h('div', { class: 'field' }, h('label', { for: 'list-status', text: 'Status' }), filter) : null,
  h('button', { class: 'btn', type: 'submit', text: 'Search' }),
  view === 'all' ? h('button', { class: 'btn btn--quiet', type: 'button', text: 'Export CSV', onclick: () => { exportCsv(); } }) : null,
  view === 'to_ship' ? [
    h('button', { class: 'btn btn--quiet', type: 'button', text: 'Export to-ship CSV', onclick: () => { exportCsv({ status: 'to_ship' }); } }),
    h('button', { class: 'btn btn--quiet', type: 'button', text: 'Print all packing slips', onclick: () => { printAllSlips().catch(() => {}); } }),
  ] : null);

  const out = [
    h('h2', { text: LIST_TITLES[view] }),
    controls,
    rows.length
      ? table(LIST_TITLES[view], ['Order', 'Status', 'Fulfilment', 'Customer', 'Qty', 'Zone', 'Total', 'Created', 'Notes'], body)
      : h('p', { class: 'note', text: q || st ? 'No order matches.' : 'Nothing here.' }),
  ];
  if (res.data.next) {
    out.push(h('button', { class: 'btn btn--quiet', type: 'button', text: 'Next 50', onclick: () => showList(view, { q, status: st, cursor: res.data.next }).catch(() => {}) }));
  }
  put(v, ...out);
}

/** Downloads /api/admin/export.csv; params become its query (status: 'to_ship' for paid orders not yet shipped). */
async function exportCsv(params = {}) {
  if (!auth) return;
  auth.at = Date.now();
  saveAuth();
  const query = new URLSearchParams(params).toString();
  let r;
  try {
    r = await fetch(`/api/admin/export.csv${query ? `?${query}` : ''}`, { headers: { authorization: `Bearer ${auth.token}`, 'x-admin-actor': auth.actor }, cache: 'no-store' });
  } catch {
    say($('app-msg'), 'The export could not be downloaded. Check the connection.', 'bad');
    return;
  }
  if (r.status === 401) {
    signOut('The admin token was not accepted. Sign in again.');
    return;
  }
  if (!r.ok) {
    say($('app-msg'), `The export was refused (${r.status}).`, 'bad');
    return;
  }
  const url = URL.createObjectURL(await r.blob());
  const a = h('a', { href: url, download: `byki-${params.status === 'to_ship' ? 'to-ship' : 'orders'}-${todayMY()}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  say($('app-msg'), 'The CSV file was downloaded. It holds customers\u2019 personal data: keep it safe and delete it when done.', 'ok');
}

// ---------------------------------------------------------------- Packing slips

/** One slip: the parcel's contents and label details. No price, email or token reaches it (server/admin/slips.js). */
function slipEl(s, sender) {
  const a = s.address ?? {};
  const place = `${a.postcode ?? ''} ${a.city ?? ''}`.trim();
  const lines = [a.line1, a.line2, place, a.stateName ?? a.state].filter(Boolean);
  return h('section', { class: 'slip' },
    h('h2', { text: `Packing slip ${s.orderNo}` }),
    s.environment && s.environment !== 'live' ? h('p', { class: 'msg', 'data-tone': 'warn', text: 'A test order: no real money moved.' }) : null,
    h('div', { class: 'cols' },
      h('section', { class: 'card' }, h('h3', { text: 'Deliver to' }), dl([
        ['Name', s.name], ['Phone', s.phone], ['Address', lines.map((l, i) => [i ? h('br') : null, l])], ['Zone', zoneWords(a.zone)],
      ])),
      sender && Object.keys(sender).length
        ? h('section', { class: 'card' }, h('h3', { text: 'From' }), dl([['Company', sender.company], ['Address', sender.address], ['Phone', sender.phone]]))
        : null),
    h('h3', { text: 'Order' }),
    dl([['Order', s.orderNo], ['Paid', stamp(s.paidAt)], ['Units', String(s.units ?? 0)]]),
    table('Items', ['Item', 'Qty'], (s.items ?? []).map((i) => [i.name, String(i.quantity)])));
}

/** Puts the slips in #print, opens the print dialog, and clears them once printing is done. */
function printSlips(slips, sender) {
  const box = $('print');
  put(box, slips.map((s) => slipEl(s, sender ?? {})));
  window.addEventListener('afterprint', () => put(box), { once: true });
  window.print();
}

async function printOne(orderNo) {
  const res = await api(`/api/admin/slips?orderNo=${encodeURIComponent(orderNo)}`);
  if (!res.ok) {
    say($('app-msg'), res.status === 404 ? 'This order has no packing slip: it is not paid, or its details were erased.' : problem(res), 'bad');
    return;
  }
  printSlips(res.data.slips ?? [], res.data.sender);
}

/** Every order waiting to ship, oldest paid first, up to PRINT_MAX slips. */
async function printAllSlips() {
  const slips = [];
  let sender = {};
  let total = 0;
  let cursor = null;
  do {
    const res = await api(`/api/admin/slips${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
    if (!res.ok) {
      say($('app-msg'), problem(res), 'bad');
      return;
    }
    slips.push(...(res.data.slips ?? []));
    sender = res.data.sender ?? {};
    total = res.data.total ?? slips.length;
    cursor = res.data.next;
  } while (cursor && slips.length < PRINT_MAX);
  if (!slips.length) {
    say($('app-msg'), 'Nothing is waiting to ship.', 'ok');
    return;
  }
  const batch = slips.slice(0, PRINT_MAX);
  say($('app-msg'), total > batch.length
    ? `Printing the ${batch.length} oldest of ${total} orders to ship. Print again after marking these shipped.`
    : `Printing ${batch.length} packing slip${batch.length === 1 ? '' : 's'}.`, 'ok');
  printSlips(batch, sender);
}

/** An event's detail for the history: a note's text, or the rest as "key: value", cut to 120 characters. */
function detailWords(e) {
  const d = e.detail;
  if (!d || typeof d !== 'object') return '';
  if (e.action === 'note' && typeof d.text === 'string') return d.text;
  const text = Object.entries(d).filter(([, x]) => x !== null && x !== undefined && x !== '')
    .map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : String(x)}`).join(', ');
  return text.length > 120 ? `${text.slice(0, 119)}\u2026` : text;
}

// ---------------------------------------------------------------- One order

/**
 * An action form: fields, a button, then an in-page confirmation naming the order and amount. `build` returns
 * { body, confirm } from the form, or { error }.
 */
function actionForm({ id, title, note, fields = [], button, build, path, danger = false, after }) {
  const actionId = { value: uuid() };
  const msg = h('p', { class: 'msg', role: 'alert', hidden: true });
  const submit = h('button', { class: danger ? 'btn btn--danger' : 'btn', type: 'submit', text: button });
  const confirmBox = h('div', { class: 'confirm', hidden: true });
  const form = h('form', { class: 'form action', id, novalidate: true }, h('h3', { text: title }), note ? h('p', { class: 'note', text: note }) : null, fields, msg, submit, confirmBox);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const built = build(form);
    if (built.error) {
      say(msg, built.error, 'bad');
      return;
    }
    say(msg, '');
    submit.hidden = true;
    const yes = h('button', { class: danger ? 'btn btn--danger' : 'btn', type: 'button', text: 'Confirm' });
    const back = h('button', { class: 'btn btn--quiet', type: 'button', text: 'Back' });
    put(confirmBox, h('p', { text: built.confirm }), h('div', { class: 'row' }, yes, back));
    confirmBox.hidden = false;
    yes.focus();
    back.addEventListener('click', () => {
      confirmBox.hidden = true;
      submit.hidden = false;
      submit.focus();
    });
    yes.addEventListener('click', async () => {
      yes.disabled = true;
      yes.textContent = 'Saving\u2026';
      let res;
      try {
        res = await api(path, { method: 'POST', body: built.body, actionId: actionId.value });
      } catch {
        return;
      }
      if (res.ok) {
        actionId.value = uuid();
        after?.(res.data);
        return;
      }
      if (res.status !== 0) actionId.value = uuid(); // a refused action may be fixed and sent again as a new one
      confirmBox.hidden = true;
      submit.hidden = false;
      say(msg, problem(res), 'bad');
    });
  });
  return form;
}

function input(id, label, attrs = {}, hint) {
  return h('div', { class: 'field' },
    h('label', { for: id, text: label }),
    hint ? h('span', { class: 'hint', id: `${id}-h`, text: hint }) : null,
    h('input', { id, name: id, 'aria-describedby': hint ? `${id}-h` : null, ...attrs }));
}

function select(id, label, options, value) {
  return h('div', { class: 'field' },
    h('label', { for: id, text: label }),
    h('select', { id, name: id }, options.map(([v, t]) => h('option', { value: v, text: t, selected: v === value }))));
}

const val = (form, id) => form.querySelector(`#${id}`)?.value?.trim() ?? '';

async function showOrder(orderNo, from) {
  const v = $('view');
  if (!ORDER_NO.test(orderNo)) {
    put(v, h('p', { class: 'msg', 'data-tone': 'bad', text: 'That is not an order number.' }));
    return;
  }
  const res = await api(`/api/admin/orders/${encodeURIComponent(orderNo)}`);
  if (!res.ok) {
    put(v, h('p', { class: 'msg', 'data-tone': 'bad', text: problem(res) }));
    return;
  }
  const { order: o, events = [], paymentEvents = [], emails = [] } = res.data;
  const reload = (outcome) => {
    go('order', { orderNo, from });
    setTimeout(() => say($('app-msg'), savedWords(outcome), 'ok'), 50);
  };
  const owed = Math.max(0, (o.totalSen ?? 0) - (o.paidSen ?? 0));
  const refundable = Math.max(0, (o.paidSen ?? 0) - (o.refundedSen ?? 0));
  const a = o.actions ?? {};
  const c = o.customer;
  const actions = [];

  if (a.markPaid) {
    // LeanX: only for a payment staff can see as successful in the LeanX portal (plan build P0-A).
    const lx = o.provider === 'leanx';
    actions.push(actionForm({
      id: 'act-paid',
      title: lx ? 'Record a payment seen in the LeanX portal' : 'Mark paid (bank transfer)',
      button: lx ? 'Record the payment' : 'Mark paid',
      note: lx
        ? 'Only when the LeanX portal shows this payment as successful. Try Check again first.'
        : `Check the bank statement first: the transfer should be ${rm(owed)} with reference ${o.orderNo.replace('-', '')}.`,
      fields: [
        input('paid-amount', 'Amount received (RM)', { type: 'text', inputmode: 'decimal', value: (owed / 100).toFixed(2), required: true }),
        lx
          ? input('paid-ref', 'LeanX reference', { type: 'text', maxlength: 80, required: true }, 'As the LeanX portal shows it')
          : input('paid-ref', 'Bank reference', { type: 'text', maxlength: 80, required: true }, 'As it appears on the bank statement'),
        input('paid-on', lx ? 'Paid on' : 'Received on', { type: 'date', value: todayMY(), max: todayMY(), required: true }),
      ],
      path: `/api/admin/orders/${o.orderNo}/mark-paid`,
      build: (f) => {
        const amountSen = toSen(val(f, 'paid-amount'));
        const bankRef = val(f, 'paid-ref');
        const receivedOn = val(f, 'paid-on');
        if (!amountSen) return { error: 'Enter the amount received, for example 99.00.' };
        if (!bankRef) return { error: lx ? 'Enter the LeanX reference.' : 'Enter the bank reference.' };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn) || receivedOn > todayMY()) return { error: 'Enter the date the money arrived (not in the future).' };
        return {
          body: { amountSen, bankRef, receivedOn },
          confirm: lx
            ? `Record ${rm(amountSen)} for ${o.orderNo} as paid in the LeanX portal on ${receivedOn}, reference ${bankRef}?`
            : `Mark ${o.orderNo} paid: ${rm(amountSen)} received on ${receivedOn}, reference ${bankRef}?`,
        };
      },
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.accept) {
    actions.push(actionForm({
      id: 'act-accept', title: 'Accept the payment', button: 'Accept',
      note: 'For a payment that arrived late or needs a check: accepting it makes the order paid, if a unit is free.',
      path: `/api/admin/orders/${o.orderNo}/resolve`,
      build: () => ({ body: { action: 'accept' }, confirm: `Accept the payment of ${rm(o.paidSen)} for ${o.orderNo}?` }),
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.markShipped) {
    actions.push(actionForm({
      id: 'act-ship', title: 'Mark shipped', button: 'Mark shipped',
      note: 'The customer gets the shipping email with the tracking number.',
      fields: [
        input('ship-courier', 'Courier', { type: 'text', maxlength: 60, required: true }),
        input('ship-no', 'Tracking number', { type: 'text', maxlength: 60, required: true, spellcheck: 'false' }),
      ],
      path: `/api/admin/orders/${o.orderNo}/mark-shipped`,
      build: (f) => {
        const courier = val(f, 'ship-courier');
        const trackingNo = val(f, 'ship-no');
        if (!courier) return { error: 'Enter the courier.' };
        if (!/^[A-Za-z0-9 -]+$/.test(trackingNo)) return { error: 'Enter the tracking number (letters, digits, spaces and hyphens).' };
        return { body: { courier, trackingNo }, confirm: `Mark ${o.orderNo} shipped with ${courier}, tracking ${trackingNo}?` };
      },
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.correctDetails && c) {
    actions.push(actionForm({
      id: 'act-correct', title: 'Correct the delivery details', button: 'Save the details',
      note: 'Only before dispatch, and only within the same delivery zone.',
      fields: [
        input('fix-name', 'Name', { type: 'text', value: c.name ?? '', maxlength: 100 }),
        input('fix-phone', 'Phone', { type: 'tel', value: c.phone ?? '', maxlength: 20 }),
        input('fix-line1', 'Address line 1', { type: 'text', value: c.address?.line1 ?? '', maxlength: 120 }),
        input('fix-line2', 'Address line 2', { type: 'text', value: c.address?.line2 ?? '', maxlength: 120 }),
        input('fix-postcode', 'Postcode', { type: 'text', inputmode: 'numeric', value: c.address?.postcode ?? '', maxlength: 5 }),
        input('fix-city', 'Town or city', { type: 'text', value: c.address?.city ?? '', maxlength: 60 }),
        select('fix-state', 'State', STATES, c.address?.state ?? ''),
      ],
      path: `/api/admin/orders/${o.orderNo}/correct-details`,
      build: (f) => {
        const body = {};
        const name = val(f, 'fix-name');
        const phone = val(f, 'fix-phone');
        if (name !== (c.name ?? '')) body.name = name;
        if (phone !== (c.phone ?? '')) body.phone = phone;
        const address = {
          line1: val(f, 'fix-line1'), line2: val(f, 'fix-line2'), postcode: val(f, 'fix-postcode'), city: val(f, 'fix-city'), state: val(f, 'fix-state'),
        };
        const was = c.address ?? {};
        if (address.line1 !== (was.line1 ?? '') || address.line2 !== (was.line2 ?? '') || address.postcode !== (was.postcode ?? '')
          || address.city !== (was.city ?? '') || address.state !== (was.state ?? '')) {
          if (!address.line2) delete address.line2;
          body.address = address;
        }
        if (!Object.keys(body).length) return { error: 'Nothing has changed.' };
        return { body, confirm: `Save the new ${Object.keys(body).join(', ')} for ${o.orderNo}?` };
      },
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.refund) {
    actions.push(actionForm({
      id: 'act-refund', title: 'Record a refund', button: 'Record the refund', danger: true,
      note: 'Send the money first (bank transfer or the LeanX portal), then record it here. The customer gets an email.',
      fields: [
        input('ref-amount', 'Amount refunded (RM)', { type: 'text', inputmode: 'decimal', value: (refundable / 100).toFixed(2), required: true }),
        select('ref-method', 'How it was refunded', REFUND_METHODS, 'bank_transfer'),
        input('ref-reference', 'Refund reference', { type: 'text', maxlength: 80 }),
        input('ref-note', 'Note', { type: 'text', maxlength: 200 }),
        input('ref-payment', 'Payment reference', { type: 'text', maxlength: 20 }, 'Only when the order has more than one payment'),
      ],
      path: `/api/admin/orders/${o.orderNo}/refund`,
      build: (f) => {
        const amountSen = toSen(val(f, 'ref-amount'));
        if (!amountSen) return { error: 'Enter the amount refunded, for example 99.00.' };
        const body = { amountSen, method: val(f, 'ref-method') };
        for (const [k, id] of [['reference', 'ref-reference'], ['note', 'ref-note'], ['paymentRef', 'ref-payment']]) {
          const x = val(f, id);
          if (x) body[k] = x;
        }
        return { body, confirm: `Record a refund of ${rm(amountSen)} for ${o.orderNo}? This cannot be undone.` };
      },
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.cancel) {
    // A review with no money recorded can be closed this way (plan build P0-A).
    const review = o.status === 'needs_review';
    actions.push(actionForm({
      id: 'act-cancel',
      title: review ? 'Close the review and free the unit' : 'Cancel the order',
      button: review ? 'Close the review' : 'Cancel the order',
      danger: true,
      note: review
        ? 'Only when the LeanX portal shows no successful payment. The customer gets the cancellation email.'
        : 'For an order that has not been paid. Its unit goes back on sale.',
      fields: [input('cancel-reason', 'Reason', { type: 'text', maxlength: 200 }, 'Kept in the order history')],
      path: `/api/admin/orders/${o.orderNo}/cancel`,
      build: (f) => {
        const reason = val(f, 'cancel-reason');
        const confirm = review
          ? `Close the review of ${o.orderNo} and cancel the order (${rm(o.totalSen)})? This cannot be undone.`
          : `Cancel ${o.orderNo} (${rm(o.totalSen)})? This cannot be undone.`;
        return { body: reason ? { reason } : {}, confirm };
      },
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.recheck) {
    actions.push(actionForm({
      id: 'act-recheck', title: 'Ask LeanX about the payment', button: 'Check the payment now',
      note: 'Asks the payment provider for this order\u2019s latest payment status.',
      path: `/api/admin/orders/${o.orderNo}/recheck`,
      build: () => ({ body: {}, confirm: `Ask LeanX about the payment for ${o.orderNo}?` }),
      after: (d) => reload(d?.outcome),
    }));
  }
  if (a.resendEmail) {
    actions.push(actionForm({
      id: 'act-email', title: 'Send an email again', button: 'Send',
      // No email is picked for you (S11, the purchase review): the first option used to be the bank-transfer email.
      fields: [select('email-kind', 'Email', [['', 'Choose an email'], ...EMAIL_KINDS], '')],
      path: `/api/admin/orders/${o.orderNo}/resend-email`,
      build: (f) => {
        const kind = val(f, 'email-kind');
        if (!kind) return { error: 'Choose the email to send.' };
        const label = EMAIL_KINDS.find(([k]) => k === kind)?.[1] ?? kind;
        return { body: { kind }, confirm: `Send "${label}" to the customer of ${o.orderNo} again?` };
      },
      after: () => reload('the email is queued'),
    }));
  }
  if (a.note) {
    actions.push(actionForm({
      id: 'act-note', title: 'Add a note', button: 'Add the note',
      fields: [input('note-text', 'Note', { type: 'text', maxlength: 500, required: true, autocomplete: 'off' },
        'Notes stay after customer details are erased. Do not write names, phone numbers, addresses or bank details.')],
      path: `/api/admin/orders/${o.orderNo}/note`,
      build: (f) => {
        const text = val(f, 'note-text');
        if (!text) return { error: 'Write the note.' };
        if (text.length > 500 || /[<>]/.test(text)) return { error: 'Use up to 500 characters, without < or >.' };
        return { body: { text }, confirm: `Add this note to ${o.orderNo}? A note cannot be changed or removed.` };
      },
      after: (d) => reload(d?.outcome),
    }));
  }

  const items = (o.items ?? []).map((i) => [i.name, String(i.quantity), rm(i.unitPriceSen), rm(i.lineTotalSen)]);
  const payments = (o.payments ?? []).map((p) => [String(p.attempt), p.provider ?? '', p.status ?? '', rm(p.amountSen), p.paidAmountSen != null ? rm(p.paidAmountSen) : '', p.reference ?? '', p.bankRef ?? p.bank ?? '', stamp(p.confirmedAt ?? p.createdAt)]);

  put(v,
    h('p', {}, h('button', { class: 'link', type: 'button', text: `Back to ${LIST_TITLES[from] ?? 'the list'}`, onclick: () => go(from ?? 'needs_action') })),
    h('h2', {}, o.orderNo, ' ', status(o.status)),
    o.environment !== 'live' ? h('p', { class: 'msg', 'data-tone': 'warn', text: 'A test order: no real money moved.' }) : null,
    o.reviewReason ? h('p', { class: 'msg', 'data-tone': 'bad', text: `Needs review: ${o.reviewReason}` }) : null,
    h('div', { class: 'cols' },
      h('section', { class: 'card' }, h('h3', { text: 'Order' }), dl([
        ['Status', STATUS_WORDS[o.status] ?? o.status], ['Fulfilment', o.fulfilment === 'shipped' ? 'Shipped' : 'Not shipped'],
        ['Payment', o.provider === 'manual' ? 'Bank transfer' : o.provider], ['Price', o.priceRule],
        ['Subtotal', rm(o.subtotalSen)], ['Delivery', `${rm(o.deliverySen)} (${zoneWords(o.deliveryZone)})`], ['Total', rm(o.totalSen)],
        ['Paid', rm(o.paidSen)], ['Refunded', o.refundedSen ? rm(o.refundedSen) : ''],
        ['Created', stamp(o.createdAt)], ['Pay by', stamp(o.expiresAt)], ['Paid at', stamp(o.paidAt)], ['Cancelled at', stamp(o.cancelledAt)],
        ['Shipped', o.shippedAt ? `${stamp(o.shippedAt)}, ${o.courier ?? ''} ${o.trackingNo ?? ''}` : ''],
        ['Pioneer numbers', (o.pioneerNumbers ?? []).join(', ')], ['Language', o.locale],
      ])),
      h('section', { class: 'card' }, h('h3', { text: 'Customer' }), c ? dl([
        ['Name', c.name], ['Email', c.email], ['Phone', c.phone],
        ['Address', [c.address?.line1, c.address?.line2, `${c.address?.postcode ?? ''} ${c.address?.city ?? ''}`, c.address?.stateName ?? c.address?.state].filter(Boolean).join(', ')],
      ]) : h('p', { class: 'note', text: `Personal data erased on ${stamp(o.personalDataErasedAt)}.` }))),
    o.status === 'paid' && c
      ? h('p', {}, h('button', { class: 'btn btn--quiet', type: 'button', text: 'Print packing slip', onclick: () => { printOne(o.orderNo).catch(() => {}); } }))
      : null,
    h('h3', { text: 'Items' }),
    table('Items', ['Item', 'Qty', 'Unit price', 'Line total'], items),
    actions.length ? h('section', { class: 'actions-list', 'aria-label': 'Actions' }, actions) : h('p', { class: 'note', text: 'No action is open for this order in its current state.' }),
    h('h3', { text: 'Payments' }),
    payments.length ? table('Payments', ['Attempt', 'Provider', 'State', 'Amount', 'Paid', 'Reference', 'Bank reference', 'When'], payments) : h('p', { class: 'note', text: 'No payment recorded.' }),
    paymentEvents.length ? [h('h3', { text: 'Payment messages' }), table('Payment messages', ['When', 'Source', 'Reported', 'Read as', 'Amount', 'Outcome'],
      paymentEvents.map((e) => [stamp(e.at), e.source ?? '', e.reportedStatus ?? '', e.mappedState ?? '', e.amountSen != null ? rm(e.amountSen) : '', e.outcome ?? '']))] : null,
    h('h3', { text: 'History' }),
    table('History', ['When', 'Who', 'What', 'From', 'To', 'Detail'], events.map((e) => [stamp(e.at), e.actor ?? '', e.action ?? '', e.fromStatus ?? '', e.toStatus ?? '', detailWords(e)])),
    emails.length ? [h('h3', { text: 'Emails' }), table('Emails', ['Kind', 'To', 'State', 'Created', 'Sent'],
      emails.map((m) => [m.kind ?? '', m.toRole ?? m.to ?? '', m.status ?? '', stamp(m.createdAt), stamp(m.sentAt)]))] : null,
  );
  $('view').focus();
}

// ---------------------------------------------------------------- Store

async function showStore() {
  const v = $('view');
  const res = await api('/api/admin/store');
  if (!res.ok) {
    put(v, h('p', { class: 'msg', 'data-tone': 'bad', text: problem(res) }));
    return;
  }
  const s = res.data;
  const stock = s.stock ?? {};
  const pause = actionForm({
    id: 'store-pause',
    title: s.paused ? 'Resume selling' : 'Pause selling',
    note: s.paused ? 'New orders open again at once if every go-live rule passes.' : 'New orders stop at once. Paid orders are not affected.',
    fields: s.paused ? [] : [input('pause-reason', 'Reason (staff only)', { type: 'text', maxlength: 200 })],
    button: s.paused ? 'Resume selling' : 'Pause selling',
    danger: !s.paused,
    path: '/api/admin/store',
    build: (f) => (s.paused
      ? { body: { paused: false, pausedReason: null }, confirm: 'Resume selling now?' }
      : { body: { paused: true, pausedReason: val(f, 'pause-reason') || null }, confirm: 'Pause selling now? Visitors see "Ordering is paused".' }),
    after: () => { go('store'); },
  });
  const limit = actionForm({
    id: 'store-limit', title: 'Sell limit', button: 'Save the sell limit',
    note: 'How many units the site may sell in total, counting the ones already sold. 0 keeps the store closed.',
    fields: [input('sell-limit', 'Units', { type: 'number', min: 0, step: 1, inputmode: 'numeric', value: String(stock.sellLimit ?? 0) })],
    path: '/api/admin/store',
    build: (f) => {
      const n = Number(val(f, 'sell-limit'));
      if (!Number.isInteger(n) || n < 0) return { error: 'Enter a whole number, 0 or more.' };
      return { body: { sellLimit: n }, confirm: `Set the sell limit to ${n} (sold ${stock.sold ?? 0}, in checkout ${stock.reserved ?? 0})?` };
    },
    after: () => { go('store'); },
  });
  put(v,
    h('h2', { text: 'Store' }),
    dl([
      ['What visitors see', s.state], ['Payments', s.environment === 'live' ? 'Live' : `${s.environment} (test)`],
      ['Paused', s.paused ? `Yes${s.pausedReason ? `: ${s.pausedReason}` : ''}` : 'No'],
      ['Sell limit', String(stock.sellLimit ?? 0)], ['Sold', String(stock.sold ?? 0)], ['In checkout now', String(stock.reserved ?? 0)],
      ['Still for sale', String(stock.available ?? 0)],
    ]),
    h('div', { class: 'actions-list' }, pause, limit),
    h('h3', { text: 'Recent changes' }),
    (s.recentChanges ?? []).length
      ? table('Recent changes', ['When', 'Who', 'Before', 'After'], s.recentChanges.map((c) => [stamp(c.at), c.actor ?? '', JSON.stringify(c.before ?? {}), JSON.stringify(c.after ?? {})]))
      : h('p', { class: 'note', text: 'No change recorded yet.' }),
  );
}

// ---------------------------------------------------------------- Health

function outboxWords(o) {
  const oldest = Number.isFinite(o.oldestQueuedMs) && o.oldestQueuedMs > 0 ? `; the oldest has waited ${Math.round(o.oldestQueuedMs / 60000)} min` : '';
  return `Waiting to send: ${o.queued ?? 0}. Failed: ${o.failed ?? 0}${oldest}.`;
}

function rulesList(rules) {
  return h('ul', { class: 'rules', role: 'list' }, (rules ?? []).map((r) => h('li', {},
    h('span', { class: `dot dot--${r.ok ? 'ok' : 'bad'}`, 'aria-hidden': 'true' }),
    h('span', {}, h('strong', { text: r.name }), ` ${r.ok ? 'passes' : 'fails'}`, r.issue ? `: ${r.issue}` : ''))));
}

async function showHealth(probe = false) {
  const v = $('view');
  const res = await api(`/api/admin/health${probe ? '?probe=leanx' : ''}`);
  if (!res.ok) {
    put(v, h('p', { class: 'msg', 'data-tone': 'bad', text: problem(res) }));
    return;
  }
  const d = res.data;
  showEnv(d);
  const ea = d.earlyAccess;
  const checksMsg = h('p', { class: 'msg', role: 'status', hidden: true });
  const checksBtn = h('button', { class: 'btn', type: 'button', text: 'Run the payment checks now' });
  checksBtn.addEventListener('click', async () => {
    checksBtn.disabled = true;
    checksBtn.textContent = 'Running the checks\u2026';
    say(checksMsg, '');
    let r = null;
    try {
      r = await runChecks();
    } catch {
      return; // signed out
    } finally {
      checksBtn.disabled = false;
      checksBtn.textContent = 'Run the payment checks now';
    }
    if (!r) say(checksMsg, 'The checks are already running from this page.', 'warn');
    else if (r.ok) {
      say(checksMsg, checksWords(r.data), 'ok');
      refreshSummary().catch(() => {});
    } else if (r.status === 429) say(checksMsg, 'The checks ran less than a minute ago. Wait a minute, then try again.', 'warn');
    else say(checksMsg, problem(r), 'bad');
  });
  put(v,
    h('h2', { text: 'Health' }),
    h('p', { class: 'msg', 'data-tone': d.state === 'open' ? 'ok' : 'warn', text: `Visitors see: ${d.state}` }),
    h('h3', { text: 'Go-live rules' }),
    rulesList(d.rules),
    h('h3', { text: 'Settings' }),
    dl([
      ['Deployment', d.deployment], ['Payments', d.environment], ['Commerce mode', d.commerceMode],
      ['Payment provider', d.provider === 'leanx' ? `LeanX (${d.leanxEnvironment ?? '?'}), merchant ${d.leanxMerchantId ?? 'not set'}` : d.provider],
      ['Email provider', d.emailProvider],
      ['Alert email (OWNER_EMAIL)', d.alertEmail === 'set' ? 'Set' : 'Missing: alerts reach nobody'],
      ['Packing email (FULFILMENT_EMAIL)', d.fulfilmentEmail === 'set' ? 'Set' : 'Missing: new paid orders are not emailed to anyone'],
      ['Storage', d.storage], ['Schema version', d.schemaVersion != null ? String(d.schemaVersion) : ''],
      ['Config version', d.configVersion], ['Server time', stamp(d.now)],
      ['Early access', ea ? `${ea.on ? 'On' : 'Off'}${ea.from ? `, ${stamp(ea.from)} to ${stamp(ea.until)}` : ''}; code ${ea.code}` : ''],
      ['LeanX check', d.probe ? `${d.probe.ok ? 'OK' : 'Failed'}${d.probe.detail ? `: ${d.probe.detail}` : ''}` : ''],
    ]),
    (d.configProblems ?? []).length ? [h('h3', { text: 'Config problems' }), h('ul', {}, d.configProblems.map((p) => h('li', { text: typeof p === 'string' ? p : JSON.stringify(p) })))] : null,
    (d.envProblems ?? []).length ? [h('h3', { text: 'Environment problems' }), h('ul', {}, d.envProblems.map((p) => h('li', { text: `${p.name}: ${p.issue}` })))] : null,
    h('h3', { text: 'Scheduled jobs' }),
    (d.cronRuns ?? []).length
      ? table('Scheduled jobs', ['Job', 'Started', 'Finished', 'Result'], d.cronRuns.map((r) => [r.name, stamp(r.startedAt), stamp(r.finishedAt), r.ok ? 'OK' : `Failed${r.detail ? `: ${JSON.stringify(r.detail)}` : ''}`]))
      : h('p', { class: 'note', text: 'No run recorded yet.' }),
    h('h3', { text: 'Payment checks' }),
    h('p', { class: 'note', text: 'Asks LeanX about open payments, expires orders whose time has passed and retries emails: the steps of the 5-minute job. While this page is signed in and on screen, it also runs every 5 minutes by itself.' }),
    h('p', {}, checksBtn),
    checksMsg,
    h('h3', { text: 'Email outbox' }),
    h('p', { class: 'note', text: d.outbox ? outboxWords(d.outbox) : 'Not available.' }),
    // Asks LeanX once, only when pressed (05 §12); never on its own.
    d.provider === 'leanx'
      ? h('p', {}, h('button', { class: 'btn btn--quiet', type: 'button', text: 'Check the LeanX connection', onclick: () => { showHealth(true).catch(() => {}); } }))
      : null,
  );
}

// ---------------------------------------------------------------- Start

$('signin-form').addEventListener('submit', signIn);
$('signout').addEventListener('click', () => signOut('Signed out.'));
for (const b of document.querySelectorAll('.tab')) b.addEventListener('click', () => go(b.dataset.view));
setInterval(() => {
  if (auth && Date.now() - auth.at > IDLE_MS) signOut('You were signed out after 30 minutes without use. Sign in again.');
}, 60_000);
setInterval(autoChecks, CHECKS_MS);

auth = loadAuth();
if (auth) {
  start(null);
  api('/api/admin/health').then((r) => { if (r.ok) showEnv(r.data); }).catch(() => {});
} else {
  $('signin-token').focus();
}
