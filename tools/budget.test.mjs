// tools/budget.mjs: the srcset arithmetic, then a fixture build over each budget (07 §11.5, §14).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { slotWidth, mediaMatches, pickCandidate, routeOf, urlOf, measure } from './budget.mjs';
import * as config from './budget.config.mjs';

const made = [];
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

test('slotWidth reads sizes for a viewport', () => {
  assert.equal(slotWidth('100vw', 412), 412);
  assert.equal(slotWidth('(min-width: 1024px) 50vw, 100vw', 412), 412);
  assert.equal(slotWidth('(min-width: 1024px) 50vw, 100vw', 1440), 720);
  assert.equal(slotWidth('(max-width: 767px) 90vw, 600px', 412), 370.8);
  assert.equal(slotWidth('(max-width: 767px) 90vw, 600px', 1024), 600);
  assert.equal(slotWidth(undefined, 412), 412);
});

test('mediaMatches handles min-width and max-width joined by and', () => {
  assert.equal(mediaMatches('(max-width: 767px)', 412), true);
  assert.equal(mediaMatches('(min-width: 768px)', 412), false);
  assert.equal(mediaMatches('(min-width: 400px) and (max-width: 500px)', 412), true);
  assert.equal(mediaMatches('', 412), true);
});

test('pickCandidate: the smallest at least slot x DPR wide, else the largest', () => {
  const set = '/a-480.avif 480w, /a-1080.avif 1080w, /a-1440.avif 1440w, /a-1920.avif 1920w';
  assert.equal(pickCandidate(set, 412, 3).url, '/a-1440.avif');
  assert.equal(pickCandidate(set, 412, 1).url, '/a-480.avif');
  assert.equal(pickCandidate(set, 1000, 3).url, '/a-1920.avif');
  assert.equal(pickCandidate('', 412, 3), null);
});

test('routeOf and urlOf', () => {
  assert.equal(routeOf('<div class="site p-adapter p-buy">'), 'adapter');
  assert.equal(routeOf('<div class="x">'), null);
  assert.equal(urlOf('ms/demo/index.html'), '/ms/demo');
});

/** A fixture build: one page whose JS, CSS, font and LCP image have the given sizes. */
function build({ route = 'home', js = 1000, css = 500, font = 1000, image = 1000, interFace = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-budget-'));
  made.push(root);
  const dist = path.join(root, 'dist');
  const write = (rel, data) => {
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.writeFileSync(path.join(dist, rel), data);
  };
  // random bytes do not compress, so the gzip size is close to the raw size
  write('assets/index.js', crypto.randomBytes(js));
  write('assets/index.css', Buffer.concat([Buffer.from(interFace ? "@font-face { font-family: Inter; src: url('/assets/inter-x.woff2'); }\n" : ''), crypto.randomBytes(css)]));
  write('assets/font.woff2', Buffer.alloc(font));
  write('assets/hero-1440.avif', Buffer.alloc(image));
  write('assets/hero-480.avif', Buffer.alloc(10));
  write('.vite/manifest.json', JSON.stringify({ 'index.html': { file: 'assets/index.js', css: ['assets/index.css'], isEntry: true } }));
  write('index.html', `<html lang="en"><head>
<link rel="stylesheet" crossorigin href="/assets/index.css">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/font.woff2">
<link rel="preload" as="image" imagesrcset="/assets/hero-480.avif 480w, /assets/hero-1440.avif 1440w" imagesizes="100vw">
<script type="module" crossorigin src="/assets/index.js"></script>
</head><body><div class="site p-${route}"><h1>x</h1></div></body></html>`);
  return { root, env: { BUILD_DIR: dist } };
}

test('a page within every budget passes', () => {
  const { root, env } = build();
  const { problems, rows } = measure({ root, env, config });
  assert.deepEqual(problems, []);
  assert.equal(rows[0].lcp, 1000, 'the 1440w candidate, picked for 412 px at DPR 3');
});

test('each budget fails when exceeded: JS, CSS, fonts and the LCP image', () => {
  const over = (opts, re) => {
    const { root, env } = build(opts);
    const { problems } = measure({ root, env, config });
    assert.ok(problems.some((p) => re.test(p)), `expected ${re}, got: ${problems.join(' | ') || 'none'}`);
  };
  over({ js: 85_000 }, /JS \(gzip\) is .* over 80,000/);
  over({ css: 19_000 }, /CSS \(gzip\) is .* over 18,000/);
  over({ font: 61_000 }, /preloaded fonts is .* over 60,000/);
  over({ image: 151_000 }, /LCP image .* over 150,000/);
  // /demo gets the heavier JS and font limits
  const demo = build({ route: 'demo', js: 85_000, font: 61_000 });
  assert.deepEqual(measure({ root: demo.root, env: demo.env, config }).problems.filter((p) => /JS|fonts/.test(p)), []);
});

test('Inter outside /demo fails (ruling C6)', () => {
  const { root, env } = build({ interFace: true });
  const { problems } = measure({ root, env, config });
  assert.ok(problems.some((p) => /Inter/.test(p)), problems.join(' | '));
});

test('an exception raises one limit for one route, and needs a reason', () => {
  const { root, env } = build({ js: 85_000 });
  const withException = { ...config, exceptions: [{ route: 'home', budget: 'js', limit: 90_000, reason: 'a test', agreed: 'test' }] };
  assert.deepEqual(measure({ root, env, config: withException }).problems, []);
  const noReason = { ...config, exceptions: [{ route: 'home', budget: 'js', limit: 90_000 }] };
  const { problems } = measure({ root, env, config: noReason });
  assert.ok(problems.some((p) => /needs route, budget/.test(p)), problems.join(' | '));
  assert.ok(problems.some((p) => /over 80,000/.test(p)), 'an exception without a reason does not apply');
});
