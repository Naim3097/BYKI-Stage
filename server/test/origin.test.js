// Origin checks on state-changing browser requests (05 §9.10). No CORS is ever sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { originAllowed, publicOrigin } from '../commerce/origin.js';
import { makeApp, orderBody, testEnv } from './helpers/setup.js';

test('POST /api/orders: missing, foreign or cross-site origins get 403 and create nothing', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const cases = [
    { origin: null },
    { origin: 'https://evil.example' },
    { origin: 'http://localhost:5190.evil.example' },
    { origin: 'null' },
    { headers: { 'sec-fetch-site': 'cross-site' } },
    { headers: { 'sec-fetch-site': 'same-site' } },
  ];
  for (const c of cases) {
    const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true, ...c });
    assert.equal(r.status, 403, JSON.stringify(c));
    assert.deepEqual(r.json, { error: 'origin' });
    assert.equal(r.headers.get('access-control-allow-origin'), null);
  }
  assert.equal((await t.admin('GET', '/api/admin/orders?view=all')).json.rows.length, 0);
  const ok = await t.call('POST', '/api/orders', { body: orderBody(), key: true, headers: { 'sec-fetch-site': 'same-origin' } });
  assert.equal(ok.status, 201);
});

test('retry, cancel and admin writes check the origin; the callback does not', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  const cancel = await t.call('POST', `/api/orders/${a.json.publicId}/cancel`, { body: {}, token: a.json.token, origin: 'https://evil.example' });
  assert.equal(cancel.status, 403);
  const retry = await t.call('POST', `/api/orders/${a.json.publicId}/retry`, { body: {}, key: true, token: a.json.token, origin: 'https://evil.example' });
  assert.equal(retry.status, 403);
  const adminWrite = await t.admin('POST', '/api/admin/store', { body: { paused: true }, origin: 'https://evil.example' });
  assert.equal(adminWrite.status, 403);
  const adminRead = await t.admin('GET', '/api/admin/store', { origin: null });
  assert.equal(adminRead.status, 200, 'reads from scripts without an Origin are allowed');
});

test('OPTIONS gets no CORS answer', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const r = await t.call('OPTIONS', '/api/orders', { origin: 'https://evil.example' });
  assert.equal(r.status, 405);
  assert.equal(r.headers.get('access-control-allow-origin'), null);
  assert.equal(r.headers.get('access-control-allow-methods'), null);
});

test('allowed origins per deployment', () => {
  const prod = testEnv({ VERCEL: '1', VERCEL_ENV: 'production', SITE_URL: 'https://byki.example', STORE_STORAGE: undefined });
  assert.equal(originAllowed(prod, 'https://byki.example'), true);
  assert.equal(originAllowed(prod, 'https://www.byki.example'), false);
  assert.equal(originAllowed(prod, 'http://localhost:5180'), false);
  const preview = testEnv({ VERCEL: '1', VERCEL_ENV: 'preview', SITE_URL: undefined, VERCEL_URL: 'byki-abc123.vercel.app', VERCEL_BRANCH_URL: 'byki-git-feature.vercel.app', STORE_STORAGE: undefined });
  assert.equal(originAllowed(preview, 'https://byki-abc123.vercel.app'), true);
  assert.equal(originAllowed(preview, 'https://byki-git-feature.vercel.app'), true);
  assert.equal(originAllowed(preview, 'https://other.vercel.app'), false);
  assert.equal(publicOrigin(preview), 'https://byki-git-feature.vercel.app');
  const local = testEnv({ SITE_URL: undefined });
  assert.equal(originAllowed(local, 'http://localhost:5180'), true);
  assert.equal(originAllowed(local, 'http://127.0.0.1:5190'), true);
  assert.equal(originAllowed(local, 'https://localhost:5180'), false);
  assert.equal(publicOrigin(local, 'http://localhost:5180'), 'http://localhost:5180');
  assert.equal(publicOrigin(local, 'https://evil.example'), null);
});
