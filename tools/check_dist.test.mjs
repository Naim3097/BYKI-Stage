// tools/check_dist.mjs: a passing built page, then each rule of 07 §4.10 with a failing one (07 §11.5).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkPage, checkDist, urlOf, visibleText } from './check_dist.mjs';

const made = [];
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

const page = ({ lang = 'en', head = '', body = '<h1>BYKI</h1>', cls = 'site p-home', robots = null, canonical = true } = {}) => `<!doctype html>
<html lang="${lang}">
<head>
<title>BYKI</title>
<meta name="description" content="Plug in and read your car.">
${robots ? `<meta name="robots" content="${robots}">` : ''}
${canonical ? '<link rel="canonical" href="https://byki.example/">' : ''}
<link rel="stylesheet" crossorigin href="/assets/index-abc.css">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/pjs-latin.woff2">
<script type="module" crossorigin src="/assets/index-abc.js"></script>
${head}
</head>
<body><div id="root"><div class="${cls}">${body}<a href="/guide">Guide</a></div></div></body>
</html>`;

const ctx = (over = {}) => ({
  url: '/',
  relFile: 'index.html',
  entryCss: '/assets/index-abc.css',
  deployment: 'production',
  commerce: 'closed',
  origin: 'https://byki.example',
  exists: (p) => ['/', '/guide', '/assets/index-abc.css', '/assets/pjs-latin.woff2', '/assets/a.avif', '/recover.js'].includes(p),
  redirect: (p) => p === '/share.jpg',
  ...over,
});
const fails = (html, re, over) => {
  const out = checkPage(html, ctx(over));
  assert.ok(out.some((m) => re.test(m)), `expected ${re}, got: ${out.join(' | ') || 'none'}`);
};

test('a well-formed page passes', () => {
  assert.deepEqual(checkPage(page(), ctx()), []);
  assert.deepEqual(checkPage(page({ lang: 'ms' }), ctx({ url: '/ms', relFile: 'ms/index.html' })), []);
});

test('structure: lang matches the path, one h1, a title, canonical XOR noindex', () => {
  fails(page({ lang: 'en' }), /lang/, { url: '/ms/guide', relFile: 'ms/guide/index.html' });
  fails(page({ body: '<h1>A</h1><h1>B</h1>' }), /2 <h1>/);
  fails(page({ body: '<p>none</p>' }), /0 <h1>/);
  fails(page().replace('<title>BYKI</title>', ''), /no <title>/);
  fails(page({ robots: 'noindex' }), /both a canonical and robots noindex/);
  fails(page({ canonical: false }), /neither a canonical nor/);
});

test('scripts and styles: inline scripts, handlers, style attributes, javascript: and the entry CSS first', () => {
  fails(page({ head: '<script>window.x = 1</script>' }), /inline <script>/);
  assert.deepEqual(checkPage(page({ head: '<script type="application/ld+json">{"@type":"Organization"}</script>' }), ctx()), []);
  fails(page({ body: '<h1 onclick="x()">BYKI</h1>' }), /event handler/);
  fails(page({ body: '<h1 style="color:red">BYKI</h1>' }), /style attribute/);
  fails(page({ body: '<h1>BYKI</h1><a href="javascript:void(0)">x</a>' }), /javascript:/);
  fails(page().replace('<link rel="stylesheet" crossorigin href="/assets/index-abc.css">', '<link rel="stylesheet" href="/assets/page.css"><link rel="stylesheet" crossorigin href="/assets/index-abc.css">'), /first stylesheet/);
});

test('preloads: one image (two with media), one font (two on /demo)', () => {
  const img = (media = '') => `<link rel="preload" as="image" href="/assets/a.avif"${media ? ` media="${media}"` : ''}>`;
  assert.deepEqual(checkPage(page({ head: img() }), ctx()), []);
  assert.deepEqual(checkPage(page({ head: img('(max-width: 767px)') + img('(min-width: 768px)') }), ctx()), []);
  fails(page({ head: img() + img() }), /image preloads/);
  fails(page({ head: '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/inter.woff2">' }), /font preloads/);
  assert.deepEqual(checkPage(page({ cls: 'site p-demo', head: '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/pjs-latin.woff2">' }), ctx()), []);
});

test('links: every internal href is a page, a file or a redirect', () => {
  fails(page({ body: '<h1>BYKI</h1><a href="/no-such-page">x</a>' }), /goes to no page/);
  assert.deepEqual(checkPage(page({ body: '<h1>BYKI</h1><a href="/share.jpg">x</a><a href="https://byki.example/guide#pair">y</a><a href="https://wa.me/1">z</a>' }), ctx()), []);
});

test('content: unfilled facts, prices, Offers in any state and brackets (ruling 9, ruling C10)', () => {
  fails(page({ body: '<h1>{fact:app.phone}</h1>' }), /fact/);
  fails(page({ body: '<h1>Only RM89</h1>' }), /RM and a digit outside JSON-LD/);
  fails(page({ head: '<script type="application/ld+json">{"price":"RM89"}</script>' }), /while the commerce hint is closed/);
  assert.deepEqual(checkPage(page({ head: '<script type="application/ld+json">{"price":"RM89"}</script>' }), ctx({ commerce: 'open' })), []);
  fails(page({ head: '<script type="application/ld+json">{"@type":"Product","offers":{}}</script>' }), /Offer/, { commerce: 'open' });
  fails(page({ body: '<h1>Call [phone]</h1>' }), /reaches the page/);
  fails(page({ body: '<h1>BYKI</h1><img src="/a.webp" alt="[photo of device]">' }), /alt=/);
  fails(page().replace('Plug in and read your car.', 'Plug in [TBC].'), /meta description/);
});

test('the 404 page: noindex, only /recover.js, no modulepreload, a known-paths list', () => {
  const lost = page({ robots: 'noindex', canonical: false }).replace('<script type="module" crossorigin src="/assets/index-abc.js"></script>', '').replace('</body>', '<script type="application/json" id="known-paths">["/"]</script><script src="/recover.js" defer></script></body>');
  assert.deepEqual(checkPage(lost, ctx({ url: '/404', relFile: '404.html' })), []);
  fails(page({ robots: 'noindex', canonical: false }), /may load only \/recover\.js/, { url: '/404', relFile: '404.html' });
  fails(lost.replace('</head>', '<link rel="modulepreload" href="/assets/x.js"></head>'), /preloads app modules/, { url: '/404', relFile: '404.html' });
  fails(lost.replace(' id="known-paths"', ''), /known-paths/, { url: '/404', relFile: '404.html' });
});

test('helpers: urlOf and visibleText', () => {
  assert.equal(urlOf('index.html'), '/');
  assert.equal(urlOf('ms/index.html'), '/ms');
  assert.equal(urlOf('ms/adapter/index.html'), '/ms/adapter');
  assert.equal(urlOf('404.html'), '/404');
  assert.equal(visibleText('<head><title>[x]</title></head><body><p>a &amp; b</p><script>[y]</script></body>').trim(), 'a & b');
});

test('checkDist on a fixture build: robots, sitemap, Bluetooth and secret values', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-check-dist-'));
  made.push(root);
  const dist = path.join(root, 'out');
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.writeFileSync(path.join(dist, rel), text);
  };
  fs.writeFileSync(path.join(root, 'vercel.json'), JSON.stringify({ redirects: [{ source: '/share.jpg', destination: '/og/en/home.jpg', permanent: true }] }));
  const html = page({ robots: 'noindex', canonical: false });
  write('index.html', html);
  write('guide/index.html', html);
  write('404.html', html.replace('<script type="module" crossorigin src="/assets/index-abc.js"></script>', '').replace('</body>', '<script type="application/json" id="known-paths">["/"]</script><script src="/recover.js" defer></script></body>'));
  write('recover.js', '');
  write('assets/index-abc.css', '');
  write('assets/index-abc.js', 'export {};');
  write('assets/pjs-latin.woff2', '');
  write('.vite/manifest.json', JSON.stringify({ 'index.html': { file: 'assets/index-abc.js', css: ['assets/index-abc.css'], isEntry: true } }));
  write('robots.txt', 'User-agent: *\nDisallow: /\n');
  write('sitemap.xml', '<?xml version="1.0"?><urlset></urlset>');
  const env = { BUILD_DIR: dist };
  const clean = checkDist({ root, env });
  assert.deepEqual(clean.problems, [], clean.problems.join(' | '));

  write('assets/bt.js', 'navigator.bluetooth.requestDevice()');
  write('assets/leak.js', 'const k = "sk_test_abcdefghijklmnop";');
  write('robots.txt', 'User-agent: *\nAllow: /\n');
  const { problems } = checkDist({ root, env: { ...env, PAYMENT_SECRET_KEY: 'sk_test_abcdefghijklmnop' } });
  assert.ok(problems.some((p) => /bluetooth/i.test(p)), problems.join(' | '));
  assert.ok(problems.some((p) => p.includes('PAYMENT_SECRET_KEY') && !p.includes('sk_test_abcdefghijklmnop')), 'names the variable, never prints its value');
  assert.ok(problems.some((p) => /robots\.txt/.test(p)), problems.join(' | '));
});

test('checkDist: a production build may not point at a local origin', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-check-dist-prod-'));
  made.push(root);
  const dist = path.join(root, 'out');
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.writeFileSync(path.join(dist, rel), text);
  };
  fs.writeFileSync(path.join(root, 'vercel.json'), '{}');
  write('index.html', page().replace('https://byki.example/', 'http://localhost:5181/'));
  write('.vite/manifest.json', JSON.stringify({ 'index.html': { file: 'assets/index-abc.js', css: ['assets/index-abc.css'] } }));
  write('robots.txt', 'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: http://localhost:5181/sitemap.xml\n');
  const { problems } = checkDist({ root, env: { BUILD_DIR: dist, VERCEL_ENV: 'production' } });
  assert.ok(problems.some((p) => /local origin|http:\/\/localhost:5181: set SITE_URL/.test(p)), problems.join(' | '));
  const dev = checkDist({ root, env: { BUILD_DIR: dist } });
  assert.ok(!dev.problems.some((p) => /SITE_URL/.test(p)), 'a local build may use the local origin');
});

test('content: while ordering is open on the payment service, only the site config\'s price and delivery fees may show (R3, PAY)', async () => {
  const { configAmounts } = await import('./check_dist.mjs');
  const amounts = configAmounts({ pay: 'https://pay.example', adapter: { price: 89, delivery: { peninsular: 7.3, east: 15.3 } } });
  assert.deepEqual([...amounts].sort((a, b) => a - b), [730, 1530, 8900]);
  assert.equal(configAmounts({ pay: '', adapter: { price: 89 } }), null);
  assert.equal(configAmounts({ pay: 'https://pay.example', adapter: { price: '' } }), null);
  const open = ctx({ amounts });
  assert.deepEqual(checkPage(page({ body: '<h1>RM89</h1><p>RM89.00, RM7.30 and RM15.30</p>' }), open), []);
  assert.match(checkPage(page({ body: '<h1>RM89</h1><p>Now RM79</p>' }), open).join('\n'), /RM79/);
  assert.match(checkPage(page({ body: '<h1>RM96.30</h1>' }), open).join('\n'), /RM and a digit outside JSON-LD/);
});
