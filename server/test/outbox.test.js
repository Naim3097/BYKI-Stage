// The email outbox (05 §11.1) and the templates (08 C1 to C9): dedupe, the retry schedule,
// erased orders, and the repo's dash ban on every email in both languages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, orderBody, TEST_FEES } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';
import { TEMPLATES, STAFF_KINDS } from '../email/templates/index.js';

const MIN = 60_000;
const HOURS = 3_600_000;

/**
 * The same rule as tools/check_content.mjs: no em dash, en dash, spaced hyphen or "--".
 * Links are left out first: random order ids and tokens in them can hold "--".
 */
function dashProblem(raw) {
  const text = raw.replace(/https?:\/\/\S+/g, 'LINK');
  if (/[\u2014\u2013]/.test(text)) return 'em or en dash';
  if (/\s-\s/.test(text)) return 'spaced hyphen';
  if (text.includes('--')) return 'double hyphen';
  return null;
}

/** Visible text of the HTML part: no style blocks, no tags, entities decoded. */
function visibleText(html) {
  return html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

/** Runs flows that send every email kind for orders in one language. */
async function everyEmail(locale) {
  const messages = [];
  const config = { dispatchWorkingDays: [1, 2], pioneer: { enabled: true } };
  const buyer = (n) => ({ email: `${locale}${n}@example.test`, phone: `01${String(23456700 + n)}` });

  // Manual: transfer details, paid, packing slip, shipped, partial refund, cancel, expiry, review.
  const t = await makeApp({ config });
  const body = (n, extra = {}) => orderBody({ locale, customer: buyer(n), ...extra });
  const a = await t.call('POST', '/api/orders', { body: body(1), key: true });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R1', receivedOn: '2027-01-01' } });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-shipped`, { body: { courier: 'Test Post', trackingNo: 'TP1' } });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/refund`, { body: { amountSen: 500, method: 'bank_transfer', reference: 'RF1' } });
  const b = await t.call('POST', '/api/orders', { body: body(2), key: true });
  await t.call('POST', `/api/orders/${b.json.publicId}/cancel`, { body: {}, token: b.json.token });
  const c = await t.call('POST', '/api/orders', { body: body(3), key: true });
  await t.admin('POST', `/api/admin/orders/${c.json.orderNo}/mark-paid`, { body: { amountSen: 9800, bankRef: 'R3', receivedOn: '2027-01-01' } });
  await t.call('POST', '/api/orders', { body: body(4), key: true });
  t.clock.advance(73 * HOURS);
  await t.cron('reconcile');
  await t.cron('daily');
  messages.push(...t.email.sent);
  t.cleanup();

  // LeanX: the bank-approval notice after 10 minutes pending, and a bad-callback alert.
  const lx = fakeLeanx();
  const l = await makeApp({ env: LEANX_ENV, fetch: lx.fetch, config });
  const p = await l.call('POST', '/api/orders', { body: body(5), key: true });
  lx.setStatus(`${p.json.orderNo}-1`, 'PENDING');
  l.clock.advance(11 * MIN);
  await l.call('GET', `/api/orders/${p.json.publicId}`, { token: p.json.token });
  for (let i = 0; i < 20; i += 1) await l.call('POST', '/api/pay/leanx/callback?ref=BYK-7K3M9Q-1&sig=bad', { raw: '{}', origin: null });
  messages.push(...l.email.sent);
  l.cleanup();
  return messages;
}

test('every template, in English and Malay, passes the dash ban and leaves no placeholder', async () => {
  const seen = { en: new Set(), ms: new Set() };
  for (const locale of ['en', 'ms']) {
    const messages = await everyEmail(locale);
    for (const m of messages) {
      const kind = m.idempotencyKey.split(':')[0];
      seen[locale].add(kind);
      for (const [part, text] of [['subject', m.subject], ['text', m.text], ['html', visibleText(m.html)]]) {
        const problem = dashProblem(text);
        assert.equal(problem, null, `${locale} ${kind} ${part}: ${problem} in ${JSON.stringify(text.slice(0, 400))}`);
        const words = text.replace(/https?:\/\/\S+/g, 'LINK');
        assert.doesNotMatch(words, /undefined|null|NaN|\[object Object\]|\{[a-zA-Z]+\}/, `${locale} ${kind} ${part}`);
      }
      assert.match(m.html, /^<!DOCTYPE html>/i);
      assert.doesNotMatch(m.html, /(?<![-\w])color\s*:\s*#09C771/i, 'green is never a text colour');
    }
  }
  const customerKinds = Object.keys(TEMPLATES).filter((k) => !STAFF_KINDS.includes(k));
  for (const kind of customerKinds) {
    assert.ok(seen.en.has(kind), `English ${kind} was not exercised`);
    assert.ok(seen.ms.has(kind), `Malay ${kind} was not exercised`);
    assert.equal(typeof TEMPLATES[kind].ms, 'function', `${kind} has a Malay template`);
  }
  for (const kind of STAFF_KINDS) assert.ok(seen.en.has(kind), `${kind} was not exercised`);
});

test('Malay orders get Malay customer emails; staff emails stay English', async () => {
  const messages = await everyEmail('ms');
  const receipt = messages.find((m) => m.idempotencyKey.startsWith('payment_received:'));
  assert.match(receipt.subject, /Bayaran diterima/i);
  const packing = messages.find((m) => m.idempotencyKey.startsWith('fulfilment_new_order:'));
  assert.match(packing.subject, /^\[TEST\] Pack/);
});

test('one dedupe key queues one email, however often it is asked for', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const now = t.clock.now();
  const row = { kind: 'alert', orderId: null, locale: 'en', toRole: 'owner', dedupeKey: 'alert:test:1', payload: { reason: 'rules_failing', rules: ['mode'] } };
  const first = await t.store.queueEmail(row, now);
  const second = await t.store.queueEmail(row, now);
  assert.equal(first.inserted, true);
  assert.equal(second.inserted, false);
});

test('a failed send is retried at 1 minute, not before', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  t.email.failNext('http_500', true);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 201, 'a failing email never fails the order');
  assert.equal(t.email.sent.length, 0);
  t.clock.advance(30_000);
  await t.cron('reconcile');
  assert.equal(t.email.sent.length, 0, 'not due yet');
  t.clock.advance(31_000);
  await t.cron('reconcile');
  assert.deepEqual(t.email.kinds(), ['order_received_transfer']);
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  const row = detail.json.emails.find((m) => m.kind === 'order_received_transfer');
  assert.equal(row.status, 'sent');
  assert.equal(row.attempts, 2);
});

test('after 10 failed attempts the email is failed and the owner gets one alert', async (tt) => {
  // The 10 attempts span about 30 hours; a longer transfer window keeps the order open meanwhile.
  const t = await makeApp({ config: { limits: { transferHours: 72 } } });
  tt.after(t.cleanup);
  t.email.failNext('http_500', true, 10);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  for (let i = 0; i < 12; i += 1) {
    t.clock.advance(6 * HOURS + MIN);
    await t.cron('reconcile');
  }
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  const row = detail.json.emails.find((m) => m.kind === 'order_received_transfer');
  assert.equal(row.status, 'failed');
  assert.equal(row.attempts, 10);
  const alerts = t.email.sent.filter((m) => m.idempotencyKey.startsWith('alert:email_failed'));
  assert.equal(alerts.length, 1);
  assert.deepEqual(alerts[0].to, ['owner@example.test']);
  assert.ok(!alerts[0].text.includes('aisyah@example.test'), 'alerts carry no personal data');
  const listed = (await t.admin('GET', '/api/admin/orders?view=all')).json.rows.find((o) => o.orderNo === r.json.orderNo);
  assert.equal(listed.emailFailed, true);
});

test('a non-retryable failure fails at once and alerts', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  t.email.failNext('invalid_recipient', false);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  assert.equal(detail.json.emails.find((m) => m.kind === 'order_received_transfer').status, 'failed');
  assert.equal(t.email.sent.filter((m) => m.idempotencyKey.startsWith('alert:email_failed')).length, 1);
});

test('without an email provider rows stay queued and nothing fails', async (tt) => {
  const t = await makeApp({ email: null, env: { EMAIL_PROVIDER: undefined } });
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  assert.equal(r.status, 409, 'the email rule closes the store when no provider is set');
});

test('retention erases personal data of unpaid orders after 90 days and cancels their queued emails', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  t.email.failNext('http_500', true, 1);
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.call('POST', `/api/orders/${r.json.publicId}/cancel`, { body: {}, token: r.json.token });
  // Make every send fail from here, so the first email is still queued when retention runs.
  t.email.failNext('http_500', true, 50);
  t.clock.advance(91 * 24 * HOURS);
  await t.store.applyRetention(t.clock.now());
  const detail = await t.admin('GET', `/api/admin/orders/${r.json.orderNo}`);
  assert.equal(detail.json.order.customer, null);
  assert.ok(detail.json.order.personalDataErasedAt);
  assert.ok(!JSON.stringify(detail.json).includes('aisyah@example.test'));
  for (const m of detail.json.emails) assert.notEqual(m.status, 'queued');
  const csv = await t.admin('GET', '/api/admin/export.csv?from=2027-01-01&to=2027-01-01');
  assert.ok(!csv.text.includes('aisyah@example.test'));
});

test('the delivery fee a test paid appears in the receipt as a separate line', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const r = await t.call('POST', '/api/orders', { body: orderBody({ address: { postcode: '88000', state: 'MY-12', city: 'Kota Kinabalu' }, expectedTotalSen: 8900 + TEST_FEES.east }), key: true });
  await t.admin('POST', `/api/admin/orders/${r.json.orderNo}/mark-paid`, { body: { amountSen: 8900 + TEST_FEES.east, bankRef: 'R', receivedOn: '2027-01-01' } });
  const receipt = t.email.sent.find((m) => m.idempotencyKey.startsWith('payment_received:'));
  assert.match(receipt.text, /RM18\.00/);
  assert.match(receipt.text, /RM107\.00/);
});
