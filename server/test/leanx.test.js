// The LeanX provider against recorded-shape fixtures; no network (05 §8.3, §14.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLeanxProvider, mapLeanxStatus, leanxSignature, paymentUrlAllowed } from '../payments/leanx.js';
import { parseAmountToSen, senToAmount } from '../payments/amount.js';
import { ProviderError } from '../lib/errors.js';
import { testEnv, SECRETS } from './helpers/setup.js';
import { fakeLeanx, LEANX_ENV } from './helpers/leanx-fake.js';
import { callbackSignature } from '../commerce/tokens.js';

const env = testEnv(LEANX_ENV);
const order = { orderNo: 'BYK-7K3M9Q', customerName: 'Test Buyer', email: 'buyer@example.test', phoneE164: '+60123456789' };
const payment = { providerRef: 'BYK-7K3M9Q-1', amountSen: 9900 };

function provider(lx, envOverride = env) {
  return createLeanxProvider({ env: envOverride, fetch: lx.fetch, now: () => Date.parse('2027-01-01T01:00:00Z'), randomUUID: () => 'nonce-1' });
}

test('create bill: the body carries only what the API needs, amount from sen', async () => {
  const lx = fakeLeanx();
  const r = await provider(lx).createPayment({
    order, payment, returnUrl: 'https://byki.example/checkout/status?order=x&t=y', callbackUrl: 'https://byki.example/api/pay/leanx/callback?ref=BYK-7K3M9Q-1&sig=s',
  });
  assert.equal(r.type, 'redirect');
  assert.ok(r.url.startsWith('https://payment.leanx.dev/collection?'));
  const call = lx.createCalls()[0];
  assert.equal(call.method, 'POST');
  assert.equal(call.search, '?invoice_no=BYK-7K3M9Q-1');
  assert.deepEqual(Object.keys(call.body).sort(), ['amount', 'callback_url', 'collection_uuid', 'email', 'full_name', 'invoice_ref', 'phone_number', 'redirect_url']);
  assert.equal(call.body.amount, 99);
  assert.equal(call.body.phone_number, '0123456789');
  assert.equal(call.headers['auth-token'], LEANX_ENV.LEANX_AUTH_TOKEN);
  assert.equal(call.headers['x-signature'], undefined, 'unsigned unless LEANX_SIGN_REQUESTS=yes');
});

test('minimal customer fields send no name', async () => {
  const lx = fakeLeanx();
  await provider(lx, testEnv({ ...LEANX_ENV, LEANX_CUSTOMER_FIELDS: 'minimal' })).createPayment({ order, payment, returnUrl: 'https://x.example/', callbackUrl: null });
  assert.equal(lx.createCalls()[0].body.full_name, 'BYKI order BYK-7K3M9Q');
  assert.equal(lx.createCalls()[0].body.callback_url, undefined);
});

test('X-Signature matches a hand-computed vector', () => {
  const sig = leanxSignature({
    method: 'post', uuid: '00000000-0000-4000-8000-000000000001', path: '/api/v1/merchant/create-bill-page',
    timestamp: '1798764000', authToken: 'LP-TEST|token', nonce: 'nonce-1', key: Buffer.from('test-hash-key', 'utf8'),
  });
  assert.equal(sig, '8b9247117a4d06b37522e06a35c154f9ab316e7189667269ba70dba30c7330d1');
});

test('signed requests carry timestamp, nonce and signature', async () => {
  const lx = fakeLeanx();
  const signedEnv = testEnv({ ...LEANX_ENV, LEANX_SIGN_REQUESTS: 'yes', LEANX_UUID: '00000000-0000-4000-8000-000000000001' });
  await provider(lx, signedEnv).createPayment({ order, payment, returnUrl: 'https://x.example/', callbackUrl: null });
  const h = lx.createCalls()[0].headers;
  assert.equal(h['x-nonce'], 'nonce-1');
  assert.equal(h['x-timestamp'], String(Date.parse('2027-01-01T01:00:00Z') / 1000));
  assert.match(h['x-signature'], /^[0-9a-f]{64}$/);
});

test('payment host allow-list', () => {
  const hosts = ['payment.leanx.dev'];
  assert.equal(paymentUrlAllowed('https://payment.leanx.dev/collection?id=1', hosts), true);
  for (const url of ['https://payment.leanx.dev.evil.example/x', 'http://payment.leanx.dev/x', 'https://evil.example/?u=payment.leanx.dev',
    'https://user:pw@payment.leanx.dev/x', 'https://payment.leanx.dev:8443/x', 'javascript:alert(1)', 'not a url']) {
    assert.equal(paymentUrlAllowed(url, hosts), false, url);
  }
});

test('create bill failures are provider errors', async () => {
  for (const mode of ['bad_host', 'http_url', 'http_500', 'code', 'timeout']) {
    const lx = fakeLeanx();
    lx.mode.create = mode;
    await assert.rejects(provider(lx).createPayment({ order, payment, returnUrl: 'https://x.example/', callbackUrl: null }), ProviderError, mode);
  }
});

test('status mapping, with unknown for anything unlisted', () => {
  const table = { SUCCESS: 'paid', PENDING: 'pending', 2011: 'pending', 2012: 'pending', 2111: 'not_found', FAILED: 'unknown', '': 'unknown', CANCELLED: 'unknown' };
  for (const [reported, state] of Object.entries(table)) assert.equal(mapLeanxStatus(reported), state, reported);
});

test('status words are matched whole, ignoring case and surrounding spaces', () => {
  const table = {
    success: 'paid', ' Success ': 'paid', '\tSUCCESS\n': 'paid', pending: 'pending', ' Pending': 'pending',
    SUCCESSFUL: 'unknown', 'SUCCESS!': 'unknown', 'SUC CESS': 'unknown', 'success ful': 'unknown', PENDINGX: 'unknown', ' 2111 ': 'not_found',
  };
  for (const [reported, state] of Object.entries(table)) assert.equal(mapLeanxStatus(reported), state, JSON.stringify(reported));
  assert.equal(mapLeanxStatus(2011), 'pending');
  assert.equal(mapLeanxStatus(null), 'unknown');
});

test('a refused payment page host is kept in the error detail: the host only', async () => {
  for (const [mode, host] of [['bad_host', 'payment.leanx.dev.evil.example'], ['http_url', 'payment.leanx.dev']]) {
    const lx = fakeLeanx();
    lx.mode.create = mode;
    const err = await provider(lx).createPayment({ order, payment, returnUrl: 'https://x.example/', callbackUrl: null }).catch((e) => e);
    assert.ok(err instanceof ProviderError, mode);
    assert.equal(err.code, 'bad_payment_host', mode);
    assert.deepEqual(err.detail, { host }, mode);
  }
  const lx = fakeLeanx();
  lx.mode.create = 'http_500';
  const other = await provider(lx).createPayment({ order, payment, returnUrl: 'https://x.example/', callbackUrl: null }).catch((e) => e);
  assert.deepEqual(other.detail, {}, 'other failures carry no host');
});

test('queryStatus: success, pending, not found, POST then GET on 405, errors', async () => {
  const lx = fakeLeanx();
  const p = provider(lx);
  await p.createPayment({ order, payment, returnUrl: 'https://x.example/', callbackUrl: null });
  assert.equal((await p.queryStatus(payment)).state, 'not_found');
  lx.setStatus(payment.providerRef, 'PENDING');
  assert.equal((await p.queryStatus(payment)).state, 'pending');
  lx.pay(payment.providerRef);
  const paid = await p.queryStatus(payment);
  assert.equal(paid.state, 'paid');
  assert.equal(paid.amountSen, 9900);
  assert.equal(paid.feeSen, 80);
  assert.equal(paid.method, 'FPX');
  assert.equal(paid.feeByCustomer, false);
  assert.equal(JSON.stringify(paid.raw).includes('buyer@example.test'), false, 'customer_details are dropped');
  lx.mode.statusMethod = 'GET';
  assert.equal((await p.queryStatus(payment)).raw.method, 'GET');
  for (const mode of ['http_500', 'code', 'timeout']) {
    lx.mode.status = mode;
    await assert.rejects(p.queryStatus(payment), ProviderError, mode);
  }
});

test('strict amount parsing', () => {
  assert.equal(parseAmountToSen('89.00'), 8900);
  assert.equal(parseAmountToSen(89), 8900);
  assert.equal(parseAmountToSen('89.5'), 8950);
  assert.equal(parseAmountToSen(15.8), 1580);
  for (const v of ['89.505', '1e2', '-1', ' 89', '89.', '', null, undefined, NaN, 0.30000000000000004, '8,900']) {
    assert.equal(parseAmountToSen(v), null, String(v));
  }
  assert.equal(senToAmount(9750), 97.5);
});

test('verifyCallback: our signed reference first, then the JWT', () => {
  const lx = fakeLeanx();
  const p = provider(lx);
  lx.bills.set(payment.providerRef, { amount: '99.00', status: 'SUCCESS' });
  const sig = callbackSignature(SECRETS.CALLBACK_SECRET, payment.providerRef);
  const url = (ref, s) => new URL(`https://byki.example/api/pay/leanx/callback?ref=${ref}&sig=${s}`);
  const body = lx.callbackBody(payment.providerRef);
  const ok = p.verifyCallback({ url: url(payment.providerRef, sig), rawBody: body });
  assert.equal(ok.ok, true);
  assert.equal(ok.providerRef, payment.providerRef);
  assert.equal(ok.claim.invoiceStatus, 'SUCCESS');
  assert.equal(ok.claim.amountSen, 9900);
  assert.equal(p.verifyCallback({ url: url(payment.providerRef, 'bad'), rawBody: body }).error, 'not_found');
  assert.equal(p.verifyCallback({ url: url('BYK-7K3M9Q-2', sig), rawBody: body }).error, 'not_found');
  assert.equal(p.verifyCallback({ url: url(payment.providerRef, sig), rawBody: '{oops' }).error, 'bad_request');
  assert.equal(p.verifyCallback({ url: url(payment.providerRef, sig), rawBody: lx.callbackBody(payment.providerRef, { key: 'wrong-key' }) }).error, 'unauthorized');
  const pathForm = new URL(`https://byki.example/api/pay/leanx/callback/${payment.providerRef}/${sig}`);
  assert.equal(p.verifyCallback({ url: pathForm, rawBody: body }).ok, true);
  // The path form as vercel.json's /api rewrite delivers it, and with a query LeanX may add.
  for (const u of [
    `https://byki.example/api?path=pay/leanx/callback/${payment.providerRef}/${sig}`,
    `https://byki.example/api/index?path=pay&path=leanx&path=callback&path=${payment.providerRef}&path=${sig}`,
    `https://byki.example/api/pay/leanx/callback/${payment.providerRef}/${sig}?x-vercel-protection-bypass=b&invoice_no=X1`,
  ]) {
    const v = p.verifyCallback({ url: new URL(u), rawBody: body });
    assert.equal(v.ok, true, u);
    assert.equal(v.providerRef, payment.providerRef, u);
  }
  assert.equal(p.verifyCallback({ url: new URL(`https://byki.example/api?path=pay/leanx/callback/${payment.providerRef}/bad`), rawBody: body }).error, 'not_found');
  assert.equal(p.verifyCallback({ url: new URL(`https://byki.example/api/pay/leanx/callback/${payment.providerRef}/bad`), rawBody: body }).error, 'not_found');
});

test('healthCheck reads the merchant name', async () => {
  const lx = fakeLeanx();
  const r = await provider(lx).healthCheck();
  assert.equal(r.ok, true);
  assert.match(r.detail, /BYKI TEST MERCHANT/);
});
