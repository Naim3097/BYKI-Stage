// tools/check_code.mjs: each rule with a failing fixture (07 §11.5).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkDependencies, checkCss, checkHtml, checkSiteSource, checkServerSource, checkCode, importsOf, LAYER_ORDER } from './check_code.mjs';

const made = [];
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

test('dependencies: only the allow-list (07 §1.5)', () => {
  assert.deepEqual(checkDependencies({ dependencies: { react: '1', 'react-dom': '1', '@neondatabase/serverless': '1' }, devDependencies: { vite: '6', '@vitejs/plugin-react': '4' } }), []);
  assert.equal(checkDependencies({ dependencies: { react: '1', 'react-router-dom': '7' } }).length, 1);
  assert.equal(checkDependencies({ devDependencies: { 'framer-motion': '1' } }).length, 1);
  assert.equal(checkDependencies({ optionalDependencies: { x: '1' } }).length, 1);
});

test('imports: static, dynamic, re-exports and side-effect imports, never inside comments or strings', () => {
  const specs = importsOf("import a from 'a';\nimport 'b';\nexport { c } from 'c';\nconst d = await import('d');\n// import e from 'e';\nconst s = \"import f from 'f'\";\n").map((i) => i.spec);
  assert.deepEqual(specs, ['a', 'b', 'c', 'd']);
});

test('CSS: nesting, @import, 100vh and !important fail', () => {
  assert.deepEqual(checkCss('@layer base {\n  .a { color: red; }\n  @media (min-width: 40em) { .a { color: blue; } }\n}\n', { file: 'x.css' }), []);
  assert.match(checkCss('.a { .b { color: red; } }', { file: 'x.css' })[0], /nesting/);
  assert.match(checkCss('.a { &:hover { color: red; } }', { file: 'x.css' })[0], /nesting/);
  assert.match(checkCss('@import url("x.css");', { file: 'x.css' })[0], /@import/);
  assert.match(checkCss('.a { height: 100vh; }', { file: 'x.css' })[0], /100vh/);
  assert.deepEqual(checkCss('.a { height: 100dvh; }', { file: 'x.css' }), []);
  assert.match(checkCss('.a { color: red !important; }', { file: 'x.css' })[0], /!important/);
  assert.deepEqual(checkCss('.a { color: red !important; }', { file: 'src/styles/base.css', importantAllowed: true }), []);
  // keyframe steps are not nesting; a comment or string holding a brace is not CSS
  assert.deepEqual(checkCss('@keyframes k { from { opacity: 0; } to { opacity: 1; } }\n/* .a { .b {} } */\n.q::after { content: "{"; }', { file: 'x.css' }), []);
});

test('page CSS: inside @layer pages and under its page class', () => {
  const ok = '@layer pages {\n  .p-home .hero { color: red; }\n  .p-legal h2, .p-legal h3 { margin: 0; }\n}\n';
  assert.deepEqual(checkCss(ok, { file: 'src/styles/pages/home.css', pageCss: true }), []);
  assert.match(checkCss('.p-home .hero { color: red; }', { file: 'p.css', pageCss: true })[0], /@layer pages/);
  assert.match(checkCss('@layer pages { .hero { color: red; } }', { file: 'p.css', pageCss: true })[0], /page class/);
  assert.ok(checkCss('@layer components { .p-home .hero { color: red; } }', { file: 'p.css', pageCss: true }).some((m) => /only @layer pages/.test(m)));
});

test('HTML: inline scripts, handlers, style attributes and javascript: URLs fail; JSON scripts pass', () => {
  assert.deepEqual(checkHtml('<script type="module" src="/src/main.jsx"></script><script type="application/ld+json">{}</script><script type="application/json" id="k">[]</script>', 'index.html'), []);
  assert.match(checkHtml('<script>alert(1)</script>', 'index.html')[0], /inline <script>/);
  assert.match(checkHtml('<body onload="x()">', 'index.html')[0], /event handler/);
  assert.match(checkHtml('<div style="color:red">', 'index.html')[0], /style attribute/);
  assert.match(checkHtml('<a href="javascript:void(0)">', 'index.html')[0], /javascript:/);
});

test('site source: style attributes, handler strings, dangerouslySetInnerHTML, Bluetooth, 100vh and react-router', () => {
  assert.deepEqual(checkSiteSource("export function A() {\n  return <div className=\"a\" onClick={go}>x</div>;\n}\n", 'src/components/A.jsx'), []);
  assert.match(checkSiteSource('const a = <div style={{ color: "red" }} />;', 'src/components/A.jsx')[0], /style attribute/);
  assert.match(checkSiteSource('const a = <div onclick="go()" />;', 'src/components/A.jsx')[0], /event handler string/);
  assert.match(checkSiteSource('const a = <div dangerouslySetInnerHTML={{ __html: x }} />;', 'src/components/A.jsx')[0], /dangerouslySetInnerHTML/);
  assert.deepEqual(checkSiteSource('const a = <div dangerouslySetInnerHTML={{ __html: x }} />;', 'src/pages/Legal.jsx'), []);
  assert.match(checkSiteSource('navigator.bluetooth.requestDevice();', 'src/lib/x.js')[0], /bluetooth/);
  assert.match(checkSiteSource("const u = 'javascript:alert(1)';", 'src/lib/x.js')[0], /javascript:/);
  assert.match(checkSiteSource("const h = '100vh';", 'src/lib/x.js')[0], /100vh/);
  assert.match(checkSiteSource("import { Link } from 'react-router-dom';", 'src/pages/A.jsx')[0], /react-router/);
  assert.match(checkSiteSource("const r = await import('react-router');", 'src/lib/x.js')[0], /react-router/);
  // the words in a comment are not code
  assert.deepEqual(checkSiteSource('// never use style={{}} or 100vh here\nexport const a = 1;\n', 'src/lib/x.js'), []);
});

test('server source: Vite features, process.env, Bluetooth and imports (07 §11.2; ruling C3)', () => {
  const root = path.resolve('/repo');
  assert.deepEqual(checkServerSource("import fs from 'node:fs';\nimport { neon } from '@neondatabase/serverless';\nimport { x } from '../config/env.js';\nimport { site } from '../../src/site.config.js';\nimport { facts } from '../../src/content/facts.js';\nimport { legal } from '../../content/legal/registry.js';\n", 'server/store/a.js', root), []);
  assert.match(checkServerSource('const k = import.meta.env.KEY;', 'server/a.js', root)[0], /import\.meta/);
  assert.match(checkServerSource('const k = process.env.KEY;', 'server/a.js', root)[0], /process\.env/);
  assert.deepEqual(checkServerSource('const k = process.env.KEY;', 'server/config/env.js', root), []);
  assert.match(checkServerSource("import x from 'express';", 'server/a.js', root)[0], /package "express"/);
  assert.match(checkServerSource("import { words } from '../src/content/en/home.js';", 'server/a.js', root)[0], /may import only/);
  // tests may import packages and read process.env; server/dev is a development tool
  assert.deepEqual(checkServerSource("import x from 'some-package';\nconst k = process.env.K;", 'server/a.test.js', root), []);
  assert.deepEqual(checkServerSource("import x from 'vite';\nconst k = process.env.K;", 'server/dev/try.mjs', root), []);
});

test('checkCode on a fixture project: tokens.css order, api/ files and every rule together', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-check-code-'));
  made.push(root);
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  write('package.json', JSON.stringify({ dependencies: { react: '1' }, devDependencies: { vite: '6' } }));
  write('index.html', '<!doctype html><html lang="en"><head><title>x</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>');
  write('src/main.jsx', "import React from 'react';\nexport default function Main() { return <main className=\"a\" />; }\n");
  write('src/styles/tokens.css', `${LAYER_ORDER}\n@layer tokens { :root { --a: 1px; } }\n`);
  write('api/index.js', 'export default function handler() {}\n');
  write('server/config/env.js', 'export const env = () => process.env;\n');
  assert.deepEqual(checkCode({ root, runApi: true }).problems, []);

  write('src/styles/tokens.css', '@layer tokens { :root { --a: 1px; } }\n');
  write('api/other.js', 'export default 1;\n');
  write('api/index.js', "throw new Error('needs a secret');\n");
  const { problems } = checkCode({ root, runApi: true });
  assert.ok(problems.some((p) => p.includes('tokens.css')), problems.join(' | '));
  assert.ok(problems.some((p) => p.startsWith('api/other.js')), problems.join(' | '));
  assert.ok(problems.some((p) => p.includes('does not import cleanly')), problems.join(' | '));
});

// R3 REVIEWS (owner item 8): the back-end developer's api/reviews.js, byte for byte, with firebase-admin.
test('the back-end developer\'s api/reviews.js passes as it is; any other api/ file or firebase-admin import still fails', () => {
  assert.deepEqual(checkDependencies({ dependencies: { react: '1', 'react-dom': '1', 'firebase-admin': '14' } }), []);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-check-code-'));
  made.push(root);
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  write('package.json', JSON.stringify({ dependencies: { react: '1', 'firebase-admin': '14' }, devDependencies: { vite: '6' } }));
  write('src/styles/tokens.css', `${LAYER_ORDER}\n@layer tokens { :root { --a: 1px; } }\n`);
  write('src/lib/review.js', 'export const LIMITS = { code: 64 };\n');
  write('api/index.js', 'export default function handler() {}\n');
  write('api/reviews.js', "import { getFirestore } from 'firebase-admin/firestore';\nimport { LIMITS } from '../src/lib/review.js';\nconst codes = process.env.BETA_REVIEW_CODES;\nexport default async function handler(req, res) {}\n");
  assert.deepEqual(checkCode({ root, runApi: false }).problems, []);

  write('api/other.js', "import { getFirestore } from 'firebase-admin/firestore';\n");
  write('server/store/x.js', "import { getFirestore } from 'firebase-admin/firestore';\n");
  const { problems } = checkCode({ root, runApi: false });
  assert.ok(problems.some((p) => p.startsWith('api/other.js') && p.includes('holds only index.js')), problems.join(' | '));
  assert.ok(problems.some((p) => p.startsWith('api/other.js') && p.includes('"firebase-admin/firestore"')), problems.join(' | '));
  assert.ok(problems.some((p) => p.startsWith('server/store/x.js') && p.includes('"firebase-admin/firestore"')), problems.join(' | '));
  assert.ok(!problems.some((p) => p.startsWith('api/reviews.js')), problems.join(' | '));
});
