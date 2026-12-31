import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePath, parseSiteHref, cleanAddress } from './path.js';

test('normalizePath gives one spelling per page', () => {
  assert.equal(normalizePath('/Adapter'), '/adapter');
  assert.equal(normalizePath('/adapter/'), '/adapter');
  assert.equal(normalizePath('//adapter'), '/adapter');
  assert.equal(normalizePath('\\adapter\\'), '/adapter');
  assert.equal(normalizePath('/ms//Adapter///'), '/ms/adapter');
  assert.equal(normalizePath('/'), '/');
  assert.equal(normalizePath(''), '/');
  assert.equal(normalizePath('adapter'), '/adapter');
});

test('parseSiteHref accepts site paths only', () => {
  assert.deepEqual(parseSiteHref('/adapter#order'), { pathname: '/adapter', search: '', hash: '#order' });
  assert.deepEqual(parseSiteHref('/demo?step=results'), { pathname: '/demo', search: '?step=results', hash: '' });
  assert.deepEqual(parseSiteHref('/ms/Checkout/Status?order=1&t=x#top'), { pathname: '/ms/checkout/status', search: '?order=1&t=x', hash: '#top' });
  assert.equal(parseSiteHref('//evil.example'), null);
  assert.equal(parseSiteHref('/\\evil.example'), null);
  assert.equal(parseSiteHref('https://evil.example'), null);
  assert.equal(parseSiteHref('javascript:alert(1)'), null);
  assert.equal(parseSiteHref('mailto:a@b.c'), null);
  assert.equal(parseSiteHref(''), null);
  assert.equal(parseSiteHref(undefined), null);
});

test('a doubled slash inside a Malay path stays on the site', () => {
  // /ms//evil.example (07 §5.3 item 6) normalises to a site path, which is then a 404.
  assert.deepEqual(parseSiteHref('/ms//evil.example'), { pathname: '/ms/evil.example', search: '', hash: '' });
});

test('cleanAddress: the address the router replaces on start keeps the query and fragment (qa-tools-000)', () => {
  // 03 §3.1: repeated slashes collapse. A host that serves //adapter or /ms//adapter shows the page, and the
  // router then writes the clean path with history.replaceState (src/router/index.jsx, behaviour 8).
  assert.equal(cleanAddress({ pathname: '//adapter', search: '', hash: '' }), '/adapter');
  assert.equal(cleanAddress({ pathname: '/ms//adapter', search: '?qa=1', hash: '#order' }), '/ms/adapter?qa=1#order');
  assert.equal(cleanAddress({ pathname: '/demo/', search: '?step=results', hash: '' }), '/demo?step=results');
  // a clean address is left alone (no replaceState)
  assert.equal(cleanAddress({ pathname: '/adapter', search: '?a=1', hash: '#x' }), null);
  assert.equal(cleanAddress({ pathname: '/', search: '', hash: '' }), null);
  assert.equal(cleanAddress({ pathname: '/ms', search: '', hash: '' }), null);
  // never another origin: the result always starts with one slash
  assert.equal(cleanAddress({ pathname: '//evil.example', search: '', hash: '' }), '/evil.example');
  assert.equal(cleanAddress({ pathname: '///evil.example//x', search: '', hash: '' }), '/evil.example/x');
});
