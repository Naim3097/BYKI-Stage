// tools/images.mjs: sidecar rules (07 §9.1; 06 A17; ruling 19), size planning and the prep steps.
// The encoding test needs sharp from tools/node_modules and is skipped without it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { validateSidecar, planSizes, cropBox, featherAlpha, moduleSource, findMasters, run } from './images.mjs';

const made = [];
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});
const sharp = (() => {
  try {
    const s = createRequire(new URL('./package.json', import.meta.url))('sharp');
    s.cache(false);
    return s;
  } catch {
    return null;
  }
})();

test('sidecars: kind and source are required; kinds are a closed list', () => {
  assert.deepEqual(validateSidecar({ kind: 'device', source: 'kit p40, row 37' }), []);
  assert.ok(validateSidecar({ source: 'x' }).some((m) => /kind/.test(m)));
  assert.ok(validateSidecar({ kind: 'banner', source: 'x' }).some((m) => /kind/.test(m)));
  assert.ok(validateSidecar({ kind: 'photo' }).some((m) => /source/.test(m)));
  assert.ok(validateSidecar(null).length > 0);
});

test('generated images: only atmosphere, scene and device-scene, with the full provenance block (ruling 19)', () => {
  const provenance = { tool: 'x', model: 'y', date: '2026-12-29', prompt: 'p', negativePrompt: 'n', seed: 1, settings: 's' };
  assert.deepEqual(validateSidecar({ kind: 'atmosphere', source: 'generated', provenance }), []);
  assert.deepEqual(validateSidecar({ kind: 'scene', source: 'generated', provenance }), []);
  assert.deepEqual(validateSidecar({ kind: 'device-scene', source: 'generated', provenance }), [], 'the BYKI adapter in a scene');
  assert.ok(validateSidecar({ kind: 'device', source: 'generated', provenance }).some((m) => /device image cannot come from a generated source/.test(m)), 'the plain device cut-out stays refused');
  for (const kind of ['device', 'mascot', 'screen', 'photo', 'ui']) {
    assert.ok(validateSidecar({ kind, source: 'generated', provenance }).some((m) => /ruling 19/.test(m)), kind);
  }
  assert.ok(validateSidecar({ kind: 'scene', source: 'generated' }).some((m) => /provenance block/.test(m)));
  assert.ok(validateSidecar({ kind: 'device-scene', source: 'generated' }).some((m) => /provenance block/.test(m)), 'a generated device scene needs the provenance block too');
  const { seed, ...noSeed } = provenance;
  assert.ok(validateSidecar({ kind: 'scene', source: 'generated', provenance: noSeed }).some((m) => /provenance\.seed/.test(m)));
  assert.equal(seed, 1);
});

test('sidecar fields: widths or heights, quality, output, narrow and prep', () => {
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', widths: [480, 'big'] }).some((m) => /widths/.test(m)));
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', widths: [480], heights: [400] }).some((m) => /not both/.test(m)));
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', quality: { avif: 101 } }).some((m) => /quality/.test(m)));
  assert.ok(validateSidecar({ kind: 'mascot', source: 'x', output: 'src/img/x' }).some((m) => /output/.test(m)));
  assert.deepEqual(validateSidecar({ kind: 'mascot', source: 'x', heights: [480, 640], output: 'public/img/404/bykie-thinking' }), []);
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', narrow: 'x.gif' }).some((m) => /narrow/.test(m)));
  assert.deepEqual(validateSidecar({ kind: 'photo', source: 'x', narrow: { crop: [0, 0, 100, 100], widths: [480] } }), []);
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', prep: { crop: [10, 10, 5, 5] } }).some((m) => /crop/.test(m)));
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', prep: { lift: 'black' } }).some((m) => /lift/.test(m)));
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', prep: { feather: { top: 0.8 } } }).some((m) => /feather/.test(m)));
  assert.ok(validateSidecar({ kind: 'photo', source: 'x', prep: { alphaClean: 300 } }).some((m) => /alphaClean/.test(m)));
  assert.deepEqual(validateSidecar({ kind: 'photo', source: 'x', prep: { crop: { left: 0, top: 0, width: 10, height: 10 }, lift: '#070707', feather: { top: 0.1 }, alphaClean: 2 } }), []);
});

test('planSizes: never enlarged, widths by default, heights for Bykie', () => {
  assert.deepEqual(planSizes(2000, 1126).map((s) => s.width), [480, 768, 1080, 1440, 1920]);
  assert.deepEqual(planSizes(1200, 675).map((s) => s.width), [480, 768, 1080]);
  assert.deepEqual(planSizes(300, 200).map((s) => s.width), [300], 'a small master gives one size, its own');
  assert.deepEqual(planSizes(592, 1100, { heights: [400, 560, 800] }).map((s) => [s.width, s.height]), [[215, 400], [301, 560], [431, 800]]);
  assert.deepEqual(planSizes(592, 1100, { heights: [480, 640] }).map((s) => s.label), [480, 640]);
});

test('cropBox and featherAlpha', () => {
  assert.deepEqual(cropBox([10, 20, 110, 220], 500, 500), { left: 10, top: 20, width: 100, height: 200 });
  assert.throws(() => cropBox([0, 0, 600, 10], 500, 500), /outside/);
  assert.equal(cropBox(null, 1, 1), null);
  const f = { top: 0.1 };
  assert.ok(featherAlpha(50, 0, 100, 100, f) > 0.95, 'opaque stage at the edge');
  assert.equal(featherAlpha(50, 50, 100, 100, f), 0, 'untouched past the feather');
  assert.ok(featherAlpha(50, 5, 100, 100, f) > 0 && featherAlpha(50, 5, 100, 100, f) < 1);
});

test('moduleSource: imports every file and exports the Picture shape', () => {
  const src = moduleSource({ name: 'hero', files: { avif: (s) => `${s.width}.avif`, webp: (s) => `${s.width}.webp` }, sizes: [{ width: 480, height: 270 }, { width: 1440, height: 810 }], hash: 'abc', from: 'assets-src/home/hero.jpg', side: { kind: 'photo', source: 'kit' } });
  assert.match(src, /import avif480 from '\.\/hero\/480\.avif';/);
  assert.match(src, /width: 1440,/);
  assert.match(src, /avif: \[\[480, avif480\], \[1440, avif1440\]\]/);
  assert.match(src, /fallback: webp480/);
  assert.match(src, /\/\/ hash: abc/);
});

test('findMasters: a master needs a sidecar unless it is another image\'s narrow source', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-images-'));
  made.push(root);
  const dir = path.join(root, 'assets-src', 'home');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'hero.jpg'), 'x');
  fs.writeFileSync(path.join(dir, 'hero-tall.jpg'), 'x');
  fs.writeFileSync(path.join(dir, 'stray.jpg'), 'x');
  fs.writeFileSync(path.join(dir, 'hero.json'), JSON.stringify({ kind: 'photo', source: 'kit', narrow: 'hero-tall.jpg' }));
  const { masters, problems } = findMasters(path.join(root, 'assets-src'), root);
  assert.deepEqual(masters.map((m) => m.name), ['hero']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /stray\.jpg: no sidecar/);
});

test('run: encodes AVIF and WebP, writes the module, skips an unchanged master', { skip: sharp ? false : 'sharp is not installed (npm --prefix tools install)' }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-images-run-'));
  made.push(root);
  const dir = path.join(root, 'assets-src', 'shared');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'plate.jpg'), await sharp({ create: { width: 900, height: 500, channels: 3, background: { r: 0, g: 0, b: 0 } } }).jpeg().toBuffer());
  fs.writeFileSync(path.join(dir, 'plate.json'), JSON.stringify({ kind: 'atmosphere', source: 'kit p1', prep: { lift: '#070707', feather: { top: 0.1 } } }));
  const opts = { root, assetsDir: path.join(root, 'assets-src'), outDir: path.join(root, 'src', 'assets', 'img'), log: null };
  const first = await run(opts);
  assert.deepEqual(first.problems, []);
  assert.equal(first.written.length, 1);
  const mod = fs.readFileSync(path.join(root, 'src', 'assets', 'img', 'shared', 'plate.js'), 'utf8');
  assert.match(mod, /\[480, avif480\], \[768, avif768\]/);
  const webp = path.join(root, 'src', 'assets', 'img', 'shared', 'plate', '480.webp');
  const { data, info } = await sharp(fs.readFileSync(webp)).raw().toBuffer({ resolveWithObject: true });
  assert.ok(data[(Math.floor(info.height / 2) * info.width) * info.channels] >= 6, 'the black point is lifted to the stage');
  const meta = await sharp(fs.readFileSync(webp)).metadata();
  assert.equal(meta.exif, undefined, 'metadata stripped');
  const second = await run(opts);
  assert.equal(second.written.length, 0);
  assert.equal(second.skipped.length, 1);
  const check = await run({ ...opts, check: true });
  assert.deepEqual(check.stale, []);
});
