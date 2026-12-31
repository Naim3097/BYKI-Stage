// The BYKI payment service. It runs on BYKI's own server, behind Caddy, because Lean.x takes
// calls only from addresses on its allow list and a Vercel function has no fixed address.
// How to set it up: server/README.md. Its settings: server/deploy/env.example.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { priced } from '../../src/lib/order.js';
import { createApp } from './app.js';
import { createLeanx } from './leanx.js';
import { createMailer } from './mail.js';
import { createOrders } from './orders.js';
import { firestoreStore } from './store.js';

const env = (name) => (process.env[name] ?? '').trim();
const address = (name) => env(name).replace(/\/+$/, '');

const missing = ['SITE_URL', 'PUBLIC_URL', 'LEANX_AUTH_TOKEN', 'LEANX_COLLECTION_UUID', 'FIREBASE_SERVICE_ACCOUNT_FILE']
  .filter((name) => !env(name));
if (missing.length) {
  console.error(`[byki-pay] not started. These settings are empty: ${missing.join(', ')}`);
  process.exit(1);
}
if (!priced()) {
  console.error('[byki-pay] not started. No price is set in src/site.config.js');
  process.exit(1);
}

const key = JSON.parse(readFileSync(env('FIREBASE_SERVICE_ACCOUNT_FILE'), 'utf8'));
const firebase = initializeApp({
  credential: cert({ projectId: key.project_id, clientEmail: key.client_email, privateKey: key.private_key }),
});

const mailer = createMailer({
  apiKey: env('RESEND_API_KEY'),
  from: env('RESEND_FROM'),
  notify: env('ORDER_NOTIFY_EMAIL'),
  replyTo: env('ORDER_REPLY_TO') || env('ORDER_NOTIFY_EMAIL'),
});
if (!mailer.ready || !env('ORDER_NOTIFY_EMAIL')) {
  console.error('[byki-pay] RESEND_API_KEY, RESEND_FROM or ORDER_NOTIFY_EMAIL is empty: emails wait until they are set');
}

const orders = createOrders({
  store: firestoreStore(getFirestore(firebase)),
  leanx: createLeanx({
    host: address('LEANX_API_HOST') || 'https://api.leanx.io',
    authToken: env('LEANX_AUTH_TOKEN'),
    collectionUuid: env('LEANX_COLLECTION_UUID'),
  }),
  mailer,
  siteUrl: address('SITE_URL'),
  publicUrl: address('PUBLIC_URL'),
});

const origins = (env('ALLOWED_ORIGINS') || address('SITE_URL')).split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
const server = createServer(createApp({ orders, origins }));
const port = Number(env('PORT')) || 3001;
// Only this computer can reach it: Caddy passes the calls on.
server.listen(port, '127.0.0.1', () => console.log(`[byki-pay] listening on 127.0.0.1:${port} for ${origins.join(', ')}`));

let sweeping = false;
const timer = setInterval(async () => {
  if (sweeping) return;
  sweeping = true;
  try {
    await orders.sweep();
  } catch (err) {
    console.error('[byki-pay] sweep failed', err?.message);
  } finally {
    sweeping = false;
  }
}, 2 * 60 * 1000);

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    clearInterval(timer);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
