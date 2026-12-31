// Development only: walks one bank-transfer order through the real API of a local dev
// server, the way a buyer and the owner would: store, order, status, mark paid, mark
// shipped. Nothing here talks to a payment provider or sends email (EMAIL_PROVIDER=log
// writes .eml files to the temp folder).
//
// Start a second dev server with the settings in docs/revamp/05b-backend-notes.md
// ("Try the manual flow locally"), then, in another terminal with the same settings file:
//
//   node --env-file=<that file> server/dev/try-manual-flow.mjs [http://localhost:5190]
//
// It refuses to run against anything but localhost or 127.0.0.1.

import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { readEnv } from '../config/env.js';
import { reveal } from '../lib/secret.js';
import { rm } from '../lib/money.js';

class Stop extends Error {}

const base = new URL(process.argv[2] ?? 'http://localhost:5190');
const origin = base.origin;

async function call(method, urlPath, { body, headers = {} } = {}) {
  const res = await fetch(new URL(urlPath, origin), {
    method,
    headers: { origin, ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

function step(n, text) {
  console.log(`\n${n}. ${text}`);
}

function fail(message, r, hint = null) {
  console.error(`   Stopped: ${message}${r ? ` (HTTP ${r.status}) ${r.text.slice(0, 300)}` : ''}`);
  if (hint) console.error(`   ${hint}`);
  throw new Stop();
}

async function main() {
  if (!['localhost', '127.0.0.1'].includes(base.hostname) || base.protocol !== 'http:') {
    fail('this script only runs against a local dev server (http://localhost:...).');
  }
  const adminToken = reveal(readEnv().secrets.admin);
  if (!adminToken) fail('ADMIN_TOKEN is not set in this terminal. Use the same settings file as the dev server.');

  const admin = (method, urlPath, body) => call(method, urlPath, {
    body,
    headers: {
      authorization: `Bearer ${adminToken}`,
      'x-admin-actor': 'Local try-out',
      ...(method === 'POST' ? { 'x-action-id': crypto.randomUUID() } : {}),
    },
  });

  step(0, 'The owner sets how many units can be sold (a new store starts at 0, which keeps it closed)');
  const settings = await admin('GET', '/api/admin/store');
  if (settings.status !== 200) fail('the admin API did not answer', settings, `Is the dev server running at ${origin} with the same settings file?`);
  if (settings.json.stock.sellLimit === 0) {
    const set = await admin('POST', '/api/admin/store', { sellLimit: 10 });
    if (set.status !== 200) fail('could not set the sell limit', set);
    console.log('   sell limit set to 10');
  } else console.log(`   sell limit already ${settings.json.stock.sellLimit}`);

  step(1, 'The store');
  const store = await call('GET', '/api/store');
  if (store.status !== 200 || store.json?.state !== 'open') {
    const state = store.json?.state;
    const hint = state === 'closed' ? `See which rule fails: GET ${origin}/api/admin/health with the admin token.`
      : state === 'before_open' ? 'Sales have not started yet. Add COMMERCE_FAKE_NOW=2027-01-02T10:00:00+08:00 to the settings file and restart the dev server.'
        : null;
    fail(`the store is ${state ?? 'not answering'}`, store, hint);
  }
  const fee = store.json.shipping?.west?.feeSen;
  if (fee == null) fail('Peninsular delivery has no fee', store, 'Set COMMERCE_CONFIG_PATH=server/dev/sample-commerce.dev.json in the settings file.');
  const total = store.json.product.priceSen + fee;
  console.log(`   open; ${store.json.product.name} ${rm(store.json.product.priceSen)} + delivery ${rm(fee)} = ${rm(total)}; payment ${store.json.payment.provider}`);

  step(2, 'Place an order (sample buyer, test environment)');
  const order = await call('POST', '/api/orders', {
    headers: { 'idempotency-key': crypto.randomUUID() },
    body: {
      sku: 'byki-obd',
      quantity: 1,
      locale: 'en',
      customer: { name: 'Sample Buyer', email: 'buyer@example.com', phone: '012 345 6789' },
      address: { line1: '1 Jalan Contoh', line2: '', postcode: '47300', city: 'Petaling Jaya', state: 'MY-10' },
      requirementsConfirmed: true,
      expectedTotalSen: total,
      accessCode: null,
      website: '',
    },
  });
  if (order.status !== 201) fail('the order was not created', order);
  const { orderNo, publicId, token, statusUrl } = order.json;
  console.log(`   ${orderNo} created, ${order.json.status}`);
  console.log(`   status page (once the checkout pages exist): ${origin}${statusUrl ?? ''}`);

  step(3, 'The buyer checks the status');
  const status1 = await call('GET', `/api/orders/${publicId}`, { headers: { 'x-order-token': token } });
  if (status1.status !== 200) fail('status not readable', status1);
  const tr = status1.json.transfer;
  console.log(`   ${status1.json.status}; transfer ${rm(status1.json.totalSen)} with reference ${tr?.reference ?? '?'} by ${tr?.payBy ?? '?'}`);

  step(4, 'The owner records the transfer (mark paid)');
  // The day the money arrived, by the server's clock (which COMMERCE_FAKE_NOW may move).
  const health = await admin('GET', '/api/admin/health');
  const receivedOn = String(health.json?.now ?? '').slice(0, 10);
  const paid = await admin('POST', `/api/admin/orders/${orderNo}/mark-paid`, { amountSen: total, bankRef: 'TRY-1', receivedOn });
  if (paid.status !== 200) fail('mark paid refused', paid);
  console.log(`   ${paid.json.order.status}`);

  step(5, 'The owner marks it shipped');
  const shipped = await admin('POST', `/api/admin/orders/${orderNo}/mark-shipped`, { courier: 'Sample Post (development)', trackingNo: 'TRY123' });
  if (shipped.status !== 200) fail('mark shipped refused', shipped);
  console.log(`   fulfilment ${shipped.json.order.fulfilment}, tracking ${shipped.json.order.trackingNo}`);

  step(6, 'The buyer checks again');
  const status2 = await call('GET', `/api/orders/${publicId}`, { headers: { 'x-order-token': token } });
  const shipment = status2.json?.shipment;
  console.log(`   ${status2.json?.status}; shipped with ${shipment?.courier ?? '?'}, tracking ${shipment?.trackingUrl ?? shipment?.trackingNo ?? '?'}`);

  console.log(`\nDone. Storage: ${health.json?.storage ?? '?'}; environment: ${health.json?.environment ?? '?'}.`);
  console.log(`Emails (EMAIL_PROVIDER=log) are .eml files in ${path.join(os.tmpdir(), 'byki-commerce-dev', 'mail')}`);
}

// No process.exit(): on Windows, exiting while fetch connections close can crash Node.
main().catch((err) => {
  if (!(err instanceof Stop)) console.error(err);
  process.exitCode = 1;
});
