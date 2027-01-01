// node --test tools/vite/env.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cleanOrigin, siteOrigin, deploymentOf, commerceHintOf, siteEnvOf, buildEnv, buildDirs, payUrlOf } from './env.mjs';

test('cleanOrigin keeps an origin and refuses paths, queries and other schemes', () => {
  assert.equal(cleanOrigin('', 'X'), '');
  assert.equal(cleanOrigin('  https://byki.example/  ', 'X'), 'https://byki.example');
  assert.throws(() => cleanOrigin('https://byki.example/ms', 'X'), /origin only/);
  assert.throws(() => cleanOrigin('https://byki.example/?a=1', 'X'), /origin only/);
  assert.throws(() => cleanOrigin('ftp://byki.example', 'X'), /https/);
  assert.throws(() => cleanOrigin('byki.example', 'X'), /not a URL/);
});

test('siteOrigin: SITE_URL, then site.url, then the Vercel production host, then the local preview', () => {
  assert.equal(siteOrigin({ url: '' }, { SITE_URL: 'https://a.example' }).origin, 'https://a.example');
  assert.equal(siteOrigin({ url: 'https://b.example' }, {}).origin, 'https://b.example');
  assert.equal(siteOrigin({ url: 'https://b.example' }, { SITE_URL: 'https://b.example/' }).origin, 'https://b.example');
  assert.throws(() => siteOrigin({ url: 'https://b.example' }, { SITE_URL: 'https://a.example' }), /differ/);
  assert.equal(siteOrigin({}, { VERCEL_PROJECT_PRODUCTION_URL: 'byki-website.vercel.app' }).origin, 'https://byki-website.vercel.app');
  const local = siteOrigin({}, {});
  assert.equal(local.origin, 'http://localhost:5181');
  assert.match(local.warning, /No site origin/);
});

test('deploymentOf: production and preview from VERCEL_ENV, anything else is development', () => {
  assert.equal(deploymentOf({ VERCEL_ENV: 'production' }), 'production');
  assert.equal(deploymentOf({ VERCEL_ENV: 'preview' }), 'preview');
  assert.equal(deploymentOf({ VERCEL_ENV: 'development' }), 'development');
  assert.equal(deploymentOf({}), 'development');
});

test('commerceHintOf: open only with COMMERCE_MODE=open, and on production only with SALES_APPROVED=yes', () => {
  assert.equal(commerceHintOf({}), 'closed');
  assert.equal(commerceHintOf({ COMMERCE_MODE: 'closed' }), 'closed');
  assert.equal(commerceHintOf({ COMMERCE_MODE: 'open' }), 'open');
  assert.equal(commerceHintOf({ COMMERCE_MODE: 'open', VERCEL_ENV: 'preview' }), 'open');
  assert.equal(commerceHintOf({ COMMERCE_MODE: 'open', VERCEL_ENV: 'production' }), 'closed');
  assert.equal(commerceHintOf({ COMMERCE_MODE: 'open', VERCEL_ENV: 'production', SALES_APPROVED: 'yes' }), 'open');
  assert.equal(commerceHintOf({ COMMERCE_MODE: 'live' }), 'closed');
});

test('siteEnvOf: SITE_ENV, else VERCEL_ENV, else production (ruling C13)', () => {
  assert.equal(siteEnvOf({}), 'production');
  assert.equal(siteEnvOf({ VERCEL_ENV: 'preview' }), 'preview');
  assert.equal(siteEnvOf({ VERCEL_ENV: 'development' }), 'development');
  assert.equal(siteEnvOf({ SITE_ENV: 'preview', VERCEL_ENV: 'production' }), 'preview');
  assert.equal(siteEnvOf({ SITE_ENV: 'production', VERCEL_ENV: 'preview' }), 'production');
  assert.equal(siteEnvOf({ SITE_ENV: 'staging' }), 'production', 'an unknown value falls through');
  assert.equal(siteEnvOf({ SITE_ENV: ' preview ' }), 'preview');
  assert.equal(buildEnv({ site: {}, env: { SITE_ENV: 'preview' } }).siteEnv, 'preview');
});

test('buildEnv carries the year of the build', () => {
  const env = buildEnv({ site: {}, env: {}, now: new Date('2027-03-01T00:00:00Z') });
  assert.equal(env.year, 2027);
  assert.equal(env.deployment, 'development');
  assert.equal(env.commerce, 'closed');
});

test('buildDirs: dist by default, BUILD_DIR for parallel builders, never the repository itself', () => {
  const repo = path.resolve('/work/site');
  assert.deepEqual(buildDirs(repo, {}), { client: path.join(repo, 'dist'), server: path.join(repo, 'dist') + '-server' });
  const scratch = path.resolve('/tmp/scratch/dist');
  assert.deepEqual(buildDirs(repo, { BUILD_DIR: scratch }), { client: scratch, server: `${scratch}-server` });
  assert.throws(() => buildDirs(repo, { BUILD_DIR: '.' }), /repository/);
  assert.throws(() => buildDirs(repo, { BUILD_DIR: '..' }), /repository/);
  assert.throws(() => buildDirs(repo, { BUILD_DIR: 'src/out' }), /inside src/);
  assert.throws(() => buildDirs(repo, { BUILD_DIR: 'public' }), /inside public/);
});

test('payUrlOf: VITE_PAY_URL as an origin for one run; a Vercel build takes only an https service that is not this computer', () => {
  assert.equal(payUrlOf({}), '');
  assert.equal(payUrlOf({ VITE_PAY_URL: 'http://localhost:3001/' }), 'http://localhost:3001');
  assert.equal(payUrlOf({ VITE_PAY_URL: 'https://pay.example.com', VERCEL_ENV: 'production' }), 'https://pay.example.com');
  assert.throws(() => payUrlOf({ VITE_PAY_URL: 'http://localhost:3001', VERCEL_ENV: 'production' }), /this computer only/);
  assert.throws(() => payUrlOf({ VITE_PAY_URL: 'https://127.0.0.1:3001', VERCEL_ENV: 'preview' }), /this computer only/);
  assert.throws(() => payUrlOf({ VITE_PAY_URL: 'http://pay.example.com', VERCEL_ENV: 'preview' }), /this computer only/);
  assert.throws(() => payUrlOf({ VITE_PAY_URL: 'https://pay.example.com/orders' }), /origin only/);
  assert.equal(buildEnv({ site: {}, env: { VITE_PAY_URL: 'http://localhost:5513' } }).payUrl, 'http://localhost:5513');
});
