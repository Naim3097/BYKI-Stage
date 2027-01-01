// node --test tools/vite/preview.test.mjs
// The preview's reading of vercel.json, checked against the real file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceToRegExp, headersFor, redirectFor, rewriteFor, requestUrl, sameSiteLocation, withQuery } from './preview.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const conf = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const req = (headers = {}) => ({ headers });

test('sourceToRegExp reads Vercel patterns', () => {
  assert.ok(sourceToRegExp('/api/:path*').test('/api'));
  assert.ok(sourceToRegExp('/api/:path*').test('/api/orders/abc'));
  assert.equal(sourceToRegExp('/api/:path*').exec('/api/orders/abc').groups.path, 'orders/abc');
  assert.ok(sourceToRegExp('/(.*)').test('/anything/here'));
  assert.ok(!sourceToRegExp('/share.jpg').test('/shareXjpg'));
});

test('redirects: 308 permanent, 307 temporary, fragments kept, /start by language', () => {
  assert.deepEqual(redirectFor(conf, '/scan', req()), { status: 308, location: '/app' });
  assert.deepEqual(redirectFor(conf, '/buy', req()), { status: 307, location: '/adapter#order' });
  assert.deepEqual(redirectFor(conf, '/dtc', req()), { status: 308, location: '/obd2#codes' });
  assert.deepEqual(redirectFor(conf, '/start', req({ 'accept-language': 'ms-MY,ms;q=0.9' })), { status: 307, location: '/ms/guide#start' });
  assert.deepEqual(redirectFor(conf, '/start', req({ 'accept-language': 'en-US' })), { status: 307, location: '/guide#start' });
  assert.equal(redirectFor(conf, '/adapter', req()), null);
});

test('redirects keep the request query, between the path and the fragment (07 §5.3 item 5; qa-tools-000)', () => {
  const en = req({ 'accept-language': 'en-US' });
  assert.deepEqual(redirectFor(conf, '/start', en, '?utm_source=box'), { status: 307, location: '/guide?utm_source=box#start' });
  assert.deepEqual(redirectFor(conf, '/start', req({ 'accept-language': 'ms-MY,ms;q=0.9' }), '?utm_source=box'), { status: 307, location: '/ms/guide?utm_source=box#start' });
  assert.deepEqual(redirectFor(conf, '/buy', req(), '?utm_source=x'), { status: 307, location: '/adapter?utm_source=x#order' });
  assert.deepEqual(redirectFor(conf, '/scan', req(), '?a=1&b=2'), { status: 308, location: '/app?a=1&b=2' });
  // no query: unchanged
  assert.deepEqual(redirectFor(conf, '/start', en, ''), { status: 307, location: '/guide#start' });
  assert.deepEqual(redirectFor(conf, '/dtc', req(), '?'), { status: 308, location: '/obd2#codes' });
  // a destination with a query of its own keeps it as it is
  assert.equal(withQuery('/x?y=1#z', '?q=2'), '/x?y=1#z');
  assert.equal(withQuery('/guide#start', 'utm_source=box'), '/guide?utm_source=box#start');
});

test('rewrites: only /api; every page is a prerendered file, so there is no shell fallback (07 §5.2)', () => {
  assert.equal(rewriteFor(conf, '/api/store'), '/api');
  assert.equal(rewriteFor(conf, '/api'), '/api');
  assert.equal(rewriteFor(conf, '/adapter'), null);
  assert.equal(rewriteFor(conf, '/apiary'), null);
  assert.equal(rewriteFor(conf, '/no-such-page'), null);
  // The order's page (R3, PAY): one prerendered shell serves every order number (src/routes.js orderShells).
  assert.equal(rewriteFor(conf, '/order/byki-mjxyz12-0123456789ab'), '/order/status');
  assert.equal(rewriteFor(conf, '/ms/order/byki-mjxyz12-0123456789ab'), '/ms/order/status');
  assert.equal(rewriteFor(conf, '/order/BYKI-MJXYZ12-0123456789AB'), '/order/status'); // as the service sends it
  assert.equal(rewriteFor(conf, '/order'), null);
  assert.equal(rewriteFor(conf, '/order/hello'), null); // not an order number: the 404 page
  // Every rewrite goes to api/ or to the order's shell: never a catch-all page fallback.
  // The shell is named by its clean address: with cleanUrls, Vercel answers 404 for a destination ending in .html.
  for (const r of conf.rewrites) assert.match(r.destination, /^\/api(\/|$)|^(\/ms)?\/order\/status$/, r.source);
});

test('headers: each header name comes from exactly one rule on every path (07 §5.2)', () => {
  const paths = ['/', '/ms', '/adapter', '/checkout', '/checkout/status', '/ms/checkout/status', '/admin', '/admin/orders', '/api/store', '/assets/index-abc.js', '/no-such-page', '/order', '/order/status', '/ms/order/byki-mjxyz12-0123456789ab'];
  for (const p of paths) {
    const seen = new Map();
    for (const rule of conf.headers) {
      if (!sourceToRegExp(rule.source).test(p)) continue;
      for (const h of rule.headers) {
        assert.ok(!seen.has(h.key), `${p}: ${h.key} is set by "${seen.get(h.key)}" and "${rule.source}"`);
        seen.set(h.key, rule.source);
      }
    }
    assert.ok(seen.has('Content-Security-Policy'), `${p} has a CSP`);
    assert.ok(seen.has('X-Content-Type-Options'), `${p} has nosniff`);
  }
});

test('headers: checkout, status and admin are no-store, no-referrer and noindex; /api is locked down', () => {
  for (const p of ['/checkout', '/checkout/status', '/ms/checkout/status', '/admin', '/order', '/ms/order', '/order/status', '/ms/order/byki-mjxyz12-0123456789ab']) {
    const h = headersFor(conf, p);
    assert.equal(h['Cache-Control'], 'no-store', p);
    assert.equal(h['Referrer-Policy'], 'no-referrer', p);
    assert.equal(h['X-Robots-Tag'], 'noindex', p);
    assert.doesNotMatch(h['Content-Security-Policy'], /manifest-src/, p);
  }
  const api = headersFor(conf, '/api/store');
  assert.equal(api['Content-Security-Policy'], "default-src 'none'; frame-ancestors 'none'");
  assert.equal(api['X-Robots-Tag'], 'noindex');
  const page = headersFor(conf, '/adapter');
  assert.match(page['Content-Security-Policy'], /script-src 'self'; style-src 'self'/);
  assert.equal(page['Referrer-Policy'], undefined);
  assert.equal(headersFor(conf, '/assets/index-abc.js')['Cache-Control'], 'public, max-age=31536000, immutable');
});

test('a path starting with // stays a path, and no redirect can name another host', () => {
  // new URL('//evil.example/x', base) reads evil.example as the host; the preview server must not
  assert.equal(requestUrl('//evil.example/x/').pathname, '//evil.example/x/');
  assert.equal(requestUrl('//evil.example/x/').host, 'localhost');
  assert.equal(requestUrl('/ms/adapter?a=1').search, '?a=1');
  // the trailing-slash redirect of '//evil.example//attacker.example/' must stay on the site
  assert.equal(sameSiteLocation('//attacker.example'), '/attacker.example');
  assert.equal(sameSiteLocation('/ms/adapter'), '/ms/adapter');
  assert.equal(sameSiteLocation('https://wa.me/1'), 'https://wa.me/1');
});

test('CSP: every page may call the payment service; no other page gains anything (R3, PAY; the owner\'s items 5 and 7)', () => {
  // Client-side navigation keeps the first document's CSP, so the order form's calls need the payment service's
  // origin on every page, not only on /order (src/site.config.js `pay`, server/README.md).
  for (const p of ['/', '/ms', '/adapter', '/order', '/ms/order', '/order/status', '/order/byki-mjxyz12-0123456789ab', '/no-such-page']) {
    const csp = headersFor(conf, p)['Content-Security-Policy'];
    assert.match(csp, /connect-src 'self' https:\/\/pay\.bykiofficial\.com(;|$)/, p);
  }
});
