// The development file store refuses anywhere but local development (05 §10.3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createFileStore } from '../storage/file.js';
import { createStore } from '../storage/index.js';
import { StoreUnavailable } from '../lib/errors.js';
import { testEnv, tempDir, makeApp, orderBody } from './helpers/setup.js';

const notLocal = [
  { VERCEL: '1' },
  { VERCEL_ENV: 'preview' },
  { VERCEL_ENV: 'production' },
  { NODE_ENV: 'production' },
];

test('createFileStore throws with VERCEL=1, VERCEL_ENV=preview or production, or NODE_ENV=production', () => {
  const tmp = tempDir();
  try {
    for (const vars of notLocal) {
      const env = testEnv(vars);
      assert.equal(env.localOnly, false, JSON.stringify(vars));
      assert.throws(() => createFileStore({ env, filePath: path.join(tmp.dir, 's.json') }), /local development only/, JSON.stringify(vars));
    }
    assert.throws(() => createFileStore({}), /local development only/);
    assert.doesNotThrow(() => createFileStore({ env: testEnv(), filePath: path.join(tmp.dir, 's.json') }));
  } finally {
    tmp.cleanup();
  }
});

test('createStore refuses the file store outside local development as storage unavailable', () => {
  for (const vars of notLocal) {
    const env = testEnv(vars);
    assert.ok(env.problems.some((p) => p.name === 'STORE_STORAGE' && p.issue === 'file_is_local_only'));
    assert.throws(() => createStore(env), StoreUnavailable, JSON.stringify(vars));
  }
  assert.throws(() => createStore(testEnv({ STORE_STORAGE: undefined, DATABASE_URL: undefined })), StoreUnavailable);
});

test('a deployment configured with the file store reads as closed and takes no orders', async (tt) => {
  const t = await makeApp({ env: { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_URL: 'byki-x.vercel.app', SITE_URL: undefined }, store: null, sellLimit: null });
  tt.after(t.cleanup);
  assert.deepEqual((await t.call('GET', '/api/store', { origin: 'https://byki-x.vercel.app' })).json, { state: 'closed' });
  const r = await t.call('POST', '/api/orders', { body: orderBody(), key: true, origin: 'https://byki-x.vercel.app' });
  assert.ok([409, 503].includes(r.status), `status ${r.status}`);
  assert.notEqual(r.status, 201);
});

test('the file store keeps its data across instances', async () => {
  const tmp = tempDir();
  try {
    const file = path.join(tmp.dir, 'store.json');
    const env = testEnv();
    const a = createFileStore({ env, filePath: file });
    await a.updateStore({ sellLimit: 7 }, 'test', Date.now());
    const b = createFileStore({ env, filePath: file });
    assert.equal((await b.getStock('byki-obd')).sellLimit, 7);
  } finally {
    tmp.cleanup();
  }
});
