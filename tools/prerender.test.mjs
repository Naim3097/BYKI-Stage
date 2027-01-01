// tools/prerender.mjs helpers and public/recover.js (07 §4.6, §4.7, §5.3; ruling C15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { chunkFiles, routeKeys, routeAssets, fillTemplate, fileFor, notFoundPage, sitemapXml, robotsTxt, goLiveProblem } from './prerender.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const template = '<!doctype html>\n<html lang="en">\n<head>\n<!--app-head-->\n<link rel="stylesheet" crossorigin href="/assets/index.css">\n<script type="module" crossorigin src="/assets/index.js"></script>\n<link rel="modulepreload" crossorigin href="/assets/vendor.js">\n</head>\n<body>\n<div id="root"><!--app-html--></div>\n</body>\n</html>\n';

test('fileFor: one folder per page (07 §5.3 item 1)', () => {
  assert.equal(fileFor('/'), 'index.html');
  assert.equal(fileFor('/ms'), 'ms/index.html');
  assert.equal(fileFor('/ms/adapter'), 'ms/adapter/index.html');
});

test('fillTemplate: lang, head and body, with "$" kept literally; refuses a template without markers', () => {
  const html = fillTemplate(template, { lang: 'ms', headHtml: '<title>$1 $& RM</title>', tailHtml: '<link rel="stylesheet" href="/assets/page.css">', appHtml: '<p>$\'</p>' });
  assert.match(html, /<html lang="ms">/);
  assert.match(html, /<title>\$1 \$& RM<\/title>/);
  assert.match(html, /<p>\$'<\/p>/);
  assert.ok(html.indexOf('/assets/index.css') < html.indexOf('/assets/page.css'), 'route CSS comes after the entry CSS');
  assert.throws(() => fillTemplate('<html lang="en"><head></head><body></body></html>', { lang: 'en', headHtml: '', appHtml: '' }), /marker/);
});

test('notFoundPage: no module script or modulepreload, known paths as JSON and /recover.js', () => {
  const html = notFoundPage(template, { lang: 'en', headHtml: '<title>Page not found | BYKI</title>', appHtml: '<h1>x</h1>', knownPaths: ['/', '/ms', '/</script><script>alert(1)//'] });
  assert.doesNotMatch(html, /type="module"/);
  assert.doesNotMatch(html, /modulepreload/);
  assert.match(html, /<script type="application\/json" id="known-paths">/);
  assert.match(html, /<script src="\/recover\.js" defer><\/script>/);
  assert.equal((html.match(/<\/script>/g) || []).length, 2, 'a "</script>" inside a path cannot end the JSON early');
  const json = /id="known-paths">([^<]*)<\/script>/.exec(html)[1];
  assert.deepEqual(JSON.parse(json), ['/', '/ms', '/</script><script>alert(1)//']);
});

test('chunkFiles, routeKeys and routeAssets: a page adds only what the entry does not already load', () => {
  const manifest = {
    'index.html': { file: 'assets/index.js', css: ['assets/index.css'], imports: ['_vendor.js'] },
    '_vendor.js': { file: 'assets/vendor.js' },
    'src/pages/Adapter.jsx': { file: 'assets/Adapter.js', css: ['assets/Adapter.css'], imports: ['_vendor.js', '_picture.js'] },
    '_picture.js': { file: 'assets/picture.js' },
    'src/content/en/site.js': { file: 'assets/site.js' },
    'src/content/en/adapter.js': { file: 'assets/adapter-words.js' },
  };
  assert.deepEqual([...chunkFiles(manifest, 'index.html').js], ['assets/index.js', 'assets/vendor.js']);
  const keys = routeKeys({ page: 'Adapter', words: ['adapter'] }, 'en');
  assert.deepEqual(keys, ['src/pages/Adapter.jsx', 'src/content/en/site.js', 'src/content/en/adapter.js']);
  const a = routeAssets(manifest, keys);
  assert.deepEqual(a.css, ['assets/Adapter.css']);
  assert.deepEqual(a.js, ['assets/Adapter.js', 'assets/picture.js', 'assets/site.js', 'assets/adapter-words.js']);
  assert.throws(() => routeAssets(manifest, ['src/pages/Missing.jsx']), /no entry/);
});

test('sitemapXml: loc, lastmod and alternates, escaped', () => {
  const xml = sitemapXml([{ url: '/', updated: '2026-12-01', alternates: [{ hreflang: 'en', url: '/' }, { hreflang: 'ms', url: '/ms' }, { hreflang: 'x-default', url: '/' }] }], 'https://byki.example');
  assert.match(xml, /<loc>https:\/\/byki\.example\/<\/loc>/);
  assert.match(xml, /<lastmod>2026-12-01<\/lastmod>/);
  assert.match(xml, /hreflang="ms" href="https:\/\/byki\.example\/ms"/);
  assert.match(xml, /xmlns:xhtml=/);
});

test('robotsTxt: production allows all but /api/ and the beta tester review and names the sitemap; anything else disallows all', () => {
  assert.equal(robotsTxt({ deployment: 'production', origin: 'https://byki.example' }), 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /beta-review\nDisallow: /ms/beta-review\n\nSitemap: https://byki.example/sitemap.xml\n');
  assert.equal(robotsTxt({ deployment: 'preview', origin: 'https://x.vercel.app' }), 'User-agent: *\nDisallow: /\n');
  assert.equal(robotsTxt({ deployment: 'development', origin: 'http://localhost:5180' }), 'User-agent: *\nDisallow: /\n');
});

test('goLiveProblem: production, open and a provisional device picture fail (ruling C15)', () => {
  assert.match(goLiveProblem({ deployment: 'production', commerce: 'open' }, { provisional: true }), /provisional/);
  assert.equal(goLiveProblem({ deployment: 'production', commerce: 'open' }, { provisional: false }), null);
  assert.equal(goLiveProblem({ deployment: 'production', commerce: 'closed' }, { provisional: true }), null);
  assert.equal(goLiveProblem({ deployment: 'preview', commerce: 'open' }, { provisional: true }), null);
});

/** Runs public/recover.js against a fake page. */
function recover(pathname, { known = ['/', '/adapter', '/ms', '/ms/adapter'], search = '', hash = '' } = {}) {
  const replaced = [];
  const attrs = {};
  const nodes = { en: { parentNode: null, tag: 'en' }, ms: { parentNode: null, tag: 'ms', title: 'Halaman tidak dijumpai | BYKI' } };
  const order = ['en', 'ms'];
  const parent = {
    querySelector: (sel) => (sel === '[data-lang="en"]' ? nodes.en : null),
    insertBefore: (a, b) => {
      order.splice(order.indexOf(a.tag), 1);
      order.splice(order.indexOf(b.tag), 0, a.tag);
    },
  };
  nodes.en.parentNode = parent;
  nodes.ms.parentNode = parent;
  nodes.ms.getAttribute = (n) => (n === 'data-title' ? nodes.ms.title : null);
  const document = {
    title: 'Page not found | BYKI',
    getElementById: (id) => (id === 'known-paths' ? { textContent: JSON.stringify(known) } : null),
    documentElement: { setAttribute: (k, v) => { attrs[k] = v; } },
    querySelectorAll: (sel) => (sel === '[data-lang="ms"]' ? [nodes.ms] : []),
  };
  const window = { location: { pathname, search, hash, replace: (u) => replaced.push(u) } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'public', 'recover.js'), 'utf8'), { window, document });
  return { replaced, lang: attrs.lang, title: document.title, order };
}

test('recover.js: a known page in the wrong case or with extra slashes is replaced; nothing else moves', () => {
  assert.deepEqual(recover('/Adapter', { search: '?a=1', hash: '#buy' }).replaced, ['/adapter?a=1#buy']);
  assert.deepEqual(recover('//adapter/').replaced, ['/adapter']);
  assert.deepEqual(recover('/no-such-page').replaced, []);
  assert.deepEqual(recover('/adapter').replaced, [], 'an exact path is never replaced (no loop)');
  // a path can only ever become a site path
  assert.deepEqual(recover('/\\evil.example', { known: ['/evil.example'] }).replaced, ['/evil.example']);
});

test('recover.js: on /ms paths the Malay block comes first, with lang="ms" and the Malay title', () => {
  const ms = recover('/ms/tiada');
  assert.equal(ms.lang, 'ms');
  assert.deepEqual(ms.order, ['ms', 'en']);
  assert.equal(ms.title, 'Halaman tidak dijumpai | BYKI');
  const en = recover('/nothing');
  assert.equal(en.lang, undefined);
  assert.deepEqual(en.order, ['en', 'ms']);
});
