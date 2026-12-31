// The router and api/index.js (07 §11.2): routes, 404/405/410, the rewrite's path
// recovery, request ids, headers, no CORS, and nothing happening on import.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routePath, createHandler } from '../router.js';
import { silentLogger } from '../lib/log.js';
import { makeApp, orderBody } from './helpers/setup.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('routePath: the URL path, or the path parameter after the /api rewrite', () => {
  const p = (u) => routePath(new URL(u, 'http://x'));
  assert.equal(p('/api/store'), '/api/store');
  assert.equal(p('/api/store/'), '/api/store');
  assert.equal(p('/api?path=store'), '/api/store');
  assert.equal(p('/api/?path=orders/abc/retry'), '/api/orders/abc/retry');
  assert.equal(p('/api/index?path=orders&path=abc'), '/api/orders/abc');
  assert.equal(p('/api/index.js?path=cron%2Fdaily'), '/api/cron/daily');
  assert.equal(p('/api'), '/api');
});

test('404, 405 with Allow, and 410 for the retired V10 endpoints', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const unknown = await t.call('GET', '/api/nothing');
  assert.equal(unknown.status, 404);
  assert.deepEqual(unknown.json, { error: 'not_found' });
  const wrong = await t.call('GET', '/api/orders');
  assert.equal(wrong.status, 405);
  assert.equal(wrong.headers.get('allow'), 'POST');
  assert.deepEqual(wrong.json, { error: 'method' });
  assert.equal((await t.call('DELETE', '/api/admin/store')).headers.get('allow'), 'GET, POST');
  for (const [method, p] of [['POST', '/api/analyze'], ['GET', '/api/dtc/lookup'], ['POST', '/api/engine/meta']]) {
    const r = await t.call(method, p, { body: method === 'POST' ? {} : undefined });
    assert.equal(r.status, 410, p);
    assert.deepEqual(r.json, { error: 'gone' });
  }
  const viaRewrite = await t.call('GET', '/api?path=store');
  assert.equal(viaRewrite.status, 200);
  assert.equal(viaRewrite.json.state, 'open');
});

test('every answer has a request id, the JSON safety headers and no CORS headers', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const answers = [
    await t.call('GET', '/api/store'),
    await t.call('POST', '/api/orders', { body: orderBody(), key: true }),
    await t.call('GET', '/api/nothing'),
    await t.call('POST', '/api/orders', { body: orderBody(), key: true, origin: 'https://evil.example' }),
    await t.call('OPTIONS', '/api/store', { origin: 'https://evil.example' }),
  ];
  for (const r of answers) {
    assert.match(r.headers.get('x-request-id'), /^[0-9a-f]{16}$/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-robots-tag'), 'noindex');
    for (const [name] of r.headers) assert.ok(!name.startsWith('access-control-'), name);
  }
  assert.equal(answers[1].headers.get('cache-control'), 'no-store');
  assert.equal(answers[1].headers.get('content-type'), 'application/json; charset=utf-8');
});

test('an unexpected error answers 500 with the request id and no detail', async () => {
  const handler = createHandler({
    context() {
      throw new TypeError('secret detail: something broke at line 12');
    },
  });
  const r = await handler(new Request('http://localhost:5190/api/store'));
  assert.equal(r.status, 500);
  const body = await r.json();
  assert.equal(body.error, 'server');
  assert.equal(body.requestId, r.headers.get('x-request-id'));
  assert.ok(!JSON.stringify(body).includes('secret detail'));
});

test('a database outage answers 503 unavailable', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  t.store.getOrderByPublicId = async () => {
    const err = new Error('Connection terminated unexpectedly');
    err.code = '57P01';
    throw err;
  };
  const r = await t.call('GET', `/api/orders/${a.json.publicId}`, { token: a.json.token });
  assert.equal(r.status, 503);
  assert.deepEqual(r.json, { error: 'unavailable' });
});

test('importing api/index.js with an empty environment does nothing and prints nothing', () => {
  const script = `
    const mod = await import(${JSON.stringify(new URL('../api/index.js', `file:///${ROOT.replace(/\\/g, '/')}/server/`).href)});
    if (typeof mod.default?.fetch !== 'function') throw new Error('no fetch handler');
    const r = await mod.default.fetch(new Request('http://localhost/api/store'));
    const body = await r.text();
    if (r.status !== 200 || body !== '{"state":"closed"}') throw new Error('unexpected ' + r.status + ' ' + body);
  `;
  const keep = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'windir'];
  const env = Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  const importOnly = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(new URL('api/index.js', `file:///${ROOT.replace(/\\/g, '/')}/`).href)});`], { env, encoding: 'utf8' });
  assert.equal(importOnly.status, 0, importOnly.stderr);
  assert.equal(importOnly.stdout, '', 'nothing is printed on import');
  assert.equal(importOnly.stderr, '');
  const withRequest = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env, encoding: 'utf8' });
  assert.equal(withRequest.status, 0, withRequest.stderr);
});

test('the request log line carries no personal data or token', async (tt) => {
  const lines = [];
  const log = { info: (o) => lines.push(o), warn: (o) => lines.push(o), error: (o) => lines.push(o), child: () => log };
  const t = await makeApp({ log: { ...silentLogger, ...log } });
  tt.after(t.cleanup);
  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.call('GET', `/api/orders/${a.json.publicId}`, { token: a.json.token });
  const text = JSON.stringify(lines);
  for (const value of ['aisyah@example.test', '+60123456789', '12 Jalan SS 2/24', a.json.token, a.json.publicId]) {
    assert.ok(!text.includes(value), `log contains ${value}`);
  }
  assert.ok(lines.some((l) => l.msg === 'request' && l.route === '/api/orders' && l.status === 201));
});
