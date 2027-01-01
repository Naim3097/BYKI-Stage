// Unit tests for the QA scripts' pure parts (npm test). No browser, no server, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOptions, normalizeUrlPath } from './lib/options.mjs';
import { headersForRule } from './redirects.mjs';
import { crowdedTicks } from './motion.mjs';
import { kindOf, matrixProblems } from './headers.mjs';
import { trim } from './lighthouse.mjs';

test('normalizeUrlPath: slashes, "home" and Git Bash path conversion', () => {
  assert.equal(normalizeUrlPath('/ms/adapter/'), '/ms/adapter');
  assert.equal(normalizeUrlPath('ms//adapter'), '/ms/adapter');
  assert.equal(normalizeUrlPath(''), '/');
  assert.equal(normalizeUrlPath('home'), '/');
  assert.equal(normalizeUrlPath('C:/Program Files/Git/ms/adapter'), '/ms/adapter');
  assert.equal(normalizeUrlPath('C:/Program Files/Git/'), '/');
  assert.throws(() => normalizeUrlPath('C:/Users/x/dist'), /Windows path/);
});

test('parseOptions: --build never writes dist/ by accident, --base is an origin', () => {
  assert.throws(() => parseOptions(['--build'], {}), /--build needs --build-dir/);
  assert.equal(parseOptions(['--build'], { BUILD_DIR: 'x' }).build, true);
  assert.equal(parseOptions(['--build', '--build-dir', 'dist'], {}).buildDir, 'dist');
  assert.throws(() => parseOptions(['--build', '--build-dir', 'x', '--base', 'http://localhost:5212'], {}), /Use one of them/);
  assert.throws(() => parseOptions(['--base', 'http://localhost:5212/adapter'], {}), /origin only/);
  assert.equal(parseOptions(['--base=http://localhost:5212/'], {}).base, 'http://localhost:5212');
  assert.deepEqual(parseOptions(['--pages=home,ms/adapter'], {}).pages, ['/', '/ms/adapter']);
  assert.throws(() => parseOptions(['--only', 'nope'], {}), /Unknown check/);
  assert.throws(() => parseOptions(['--port'], {}), /needs a value/);
});

test('headersForRule: a "has" rule gets a matching header, the rule after it one that misses', () => {
  const ms = { source: '/start', has: [{ type: 'header', key: 'accept-language', value: '^ms' }], destination: '/ms/guide#start', permanent: false };
  const plain = { source: '/start', destination: '/guide#start', permanent: false };
  assert.match(headersForRule(ms, [])['accept-language'], /^ms/);
  assert.doesNotMatch(headersForRule(plain, [ms])['accept-language'], /^ms/);
  assert.deepEqual(headersForRule({ source: '/scan', destination: '/app' }, [ms]), {});
});

test('crowdedTicks: nested elements and one wave are one thing; two separate movements are two', () => {
  const rec = (id, el, firstSeen, duration, props = ['transform']) => ({ id, el, pseudo: '', name: '', props, duration, firstSeen, scrollDriven: false });
  const opts = { ignoreMs: 16, exempt: [] };
  const nested = { recs: [rec(0, 'section', 0, 600), rec(1, 'section > h2', 0, 1200)], ticks: [{ t: 40, y: 0, running: [0, 1] }], nested: { 0: [1], 1: [0] } };
  assert.equal(crowdedTicks(nested, opts).length, 0);
  const wave = { recs: [rec(0, 'li.a', 0, 600), rec(1, 'li.b', 40, 600)], ticks: [{ t: 80, y: 0, running: [0, 1] }], nested: {} };
  assert.equal(crowdedTicks(wave, opts).length, 0);
  const two = { recs: [rec(0, 'header a', 0, 800), rec(1, 'main p', 0, 900)], ticks: [{ t: 80, y: 0, running: [0, 1] }], nested: {} };
  assert.equal(crowdedTicks(two, opts)[0].things.length, 2);
  const tiny = { recs: [rec(0, 'a', 0, 1), rec(1, 'b', 0, 900)], ticks: [{ t: 0, y: 0, running: [0, 1] }], nested: {} };
  assert.equal(crowdedTicks(tiny, opts).length, 0, 'a 1 ms animation (the reduced-motion net) does not count');
  const colour = { recs: [rec(0, 'a', 0, 300, ['background-color']), rec(1, 'b', 500, 900)], ticks: [{ t: 600, y: 0, running: [0, 1] }], nested: {} };
  assert.equal(crowdedTicks(colour, opts).length, 0, 'a colour fade is not a moving thing');
});

test('headers matrix (07 §5.2)', () => {
  assert.equal(kindOf('/ms/checkout/status'), 'checkout');
  assert.equal(kindOf('/api/store'), 'api');
  assert.equal(kindOf('/assets/x.js'), 'asset');
  assert.equal(kindOf('/checkoutx'), 'page');
  assert.equal(kindOf('/ms/order/BYKI-QA00000-0123456789AB'), 'checkout');
  assert.equal(kindOf('/orders'), 'page');
  const base = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=()' };
  const csp = "default-src 'self'; script-src 'self'; frame-ancestors 'none'";
  assert.deepEqual(matrixProblems('page', { ...base, 'content-security-policy': csp }), []);
  assert.equal(matrixProblems('page', { ...base, 'content-security-policy': csp, 'referrer-policy': 'no-referrer' }).length, 1);
  assert.equal(matrixProblems('checkout', { ...base, 'content-security-policy': csp, 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' }).length, 1, 'no-store is missing');
  assert.deepEqual(matrixProblems('api', { ...base, 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'x-robots-tag': 'noindex' }), []);
  assert.equal(matrixProblems('page', { ...base, 'content-security-policy': csp, 'cross-origin-opener-policy': 'same-origin' }).length, 1);
  assert.equal(matrixProblems('page', { ...base, 'content-security-policy': csp }, { live: true, https: true }).length, 1, 'HSTS on https');
});

test('lighthouse trim: SEO without is-crawlable uses the weighted mean', () => {
  const lhr = {
    audits: {
      'largest-contentful-paint': { numericValue: 900 },
      'first-contentful-paint': { numericValue: 800 },
      'cumulative-layout-shift': { numericValue: 0 },
      'total-blocking-time': { numericValue: 0 },
      'speed-index': { numericValue: 900 },
      'is-crawlable': { score: 0, title: 'Page is blocked from indexing' },
      'document-title': { score: 1, title: 'Title' },
      'meta-description': { score: 1, title: 'Description' },
      'lcp-breakdown-insight': { details: { items: [{ type: 'table' }, { type: 'node', selector: 'main h1' }] } },
    },
    categories: {
      performance: { score: 1, auditRefs: [] },
      accessibility: { score: 1, auditRefs: [] },
      'best-practices': { score: 1, auditRefs: [] },
      seo: { score: 0.66, auditRefs: [{ id: 'is-crawlable', weight: 4.043 }, { id: 'document-title', weight: 1 }, { id: 'meta-description', weight: 1 }] },
    },
  };
  const t = trim(lhr);
  assert.equal(t.scores.seo, 0.66);
  assert.equal(t.scores.seoWithoutCrawlable, 1);
  assert.deepEqual(t.failing.seo.map((a) => a.id), ['is-crawlable']);
  assert.equal(t.lcpElement, 'main h1');
  assert.equal(t.metrics.fcp, 800);
});
