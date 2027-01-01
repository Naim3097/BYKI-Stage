// The code check (07 §6.5, with §4.8, §7 and §11.2): the second step of npm run check. It fails on:
//   - a dependency outside the allow-list (07 §1.5): react, react-dom and @neondatabase/serverless at run
//     time; vite and @vitejs/plugin-react for the build;
//   - any import of react-router;
//   - dangerouslySetInnerHTML outside Legal.jsx and the JSON-LD writer;
//   - navigator.bluetooth in site or server code (04 §3.1);
//   - api/index.js failing to import under plain Node with an empty environment (it must do nothing on import);
//   - style attributes, inline scripts, inline event handlers and javascript: URLs (the strict CSP, 07 §4.8);
//   - CSS nesting, @import or 100vh, !important outside base.css and utilities.css, page CSS outside
//     @layer pages or not scoped under its page class, and tokens.css not opening with the layer order (07 §7);
//   - server code that breaks 07 §11.2: import.meta.env or import.meta.glob, imports other than node:*,
//     @neondatabase/serverless, its own files and the site's pure data modules (src/site.config.js,
//     content/legal/registry.js and, by ruling C3, src/content/facts.js), process.env read outside
//     server/config/env.js, and any file in api/ other than index.js.
// The back-end developer's files, copied byte for byte (DEVELOPER_FILES), skip the server rules and the api/ rule,
// and firebase-admin, which only they use, is on the allow-list (the owner's instruction, 1 January 2027).
// Node built-ins only (Vercel runs it during the build).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, rel, walk, read, isMain, report, lineAt } from './lib/files.mjs';
import { lex, jsxLines } from './lib/jslex.mjs';

export const ALLOWED = {
  // firebase-admin: the back-end developer's Firestore client, used only by his files in DEVELOPER_FILES below
  // (api/reviews.js saves the beta tester reviews; the owner's instruction of 1 January 2027, item 8).
  dependencies: ['react', 'react-dom', '@neondatabase/serverless', 'firebase-admin'],
  devDependencies: ['vite', '@vitejs/plugin-react'],
};
export const DANGEROUS_HTML_FILES = ['src/pages/Legal.jsx', 'src/seo/jsonld.js', 'src/seo/head.js', 'src/components/JsonLd.jsx'];
export const SERVER_MAY_IMPORT = ['src/site.config.js', 'content/legal/registry.js', 'src/content/facts.js'];
/**
 * The owner's back-end developer's files, copied byte for byte from the owner's repository (origin/main) and never
 * edited here (the owner's instruction, 1 January 2027 00:15). They follow his architecture (a Vercel function per
 * file, firebase-admin, process.env, imports from src/lib), not 07 §11.2, so the server rules and the one-function
 * rule skip them. One path per file: everything else in api/ and server/ is still checked.
 */
export const DEVELOPER_FILES = ['api/reviews.js', 'server/src/index.js', 'server/src/app.js', 'server/src/orders.js', 'server/src/leanx.js', 'server/src/store.js', 'server/src/mail.js', 'server/src/dev.js', 'server/test/pay-orders.test.js'];
export const IMPORTANT_FILES = ['src/styles/base.css', 'src/styles/utilities.css'];
export const LAYER_ORDER = '@layer reset, tokens, base, layout, components, pages, utilities;';

const CODE_EXT = /\.(?:js|mjs|jsx)$/;

/** Dependency allow-list (07 §1.5). */
export function checkDependencies(pkg) {
  const out = [];
  for (const field of ['dependencies', 'devDependencies']) {
    for (const name of Object.keys(pkg[field] ?? {})) {
      if (!ALLOWED[field].includes(name)) out.push(`package.json ${field}: "${name}" is not allowed (07 §1.5: no animation, router, UI kit, i18n or analytics library)`);
    }
  }
  for (const field of ['optionalDependencies', 'peerDependencies', 'bundleDependencies', 'bundledDependencies']) {
    if (pkg[field] && Object.keys(pkg[field]).length) out.push(`package.json ${field}: not used by this site`);
  }
  return out;
}

/** Import specifiers in plain JS (static, dynamic and re-exports), with their lines. */
export function importsOf(source) {
  // Statements are found in `code` (string contents blanked, so "import x from 'y'" inside a string is not
  // one) and each specifier is read from `bare` at the same place: both keep every character's position.
  const { code, bare } = lex(source);
  const out = [];
  const re = /\bimport\s*(?:[\w*${}\s,]+from\s*)?(['"])[^'"]*\1|\bexport\s*(?:\*|\{[^}]*\})\s*from\s*(['"])[^'"]*\2|\bimport\s*\(\s*(['"])[^'"]*\3\s*\)/g;
  for (const m of code.matchAll(re)) {
    const quoteAt = m.index + m[0].search(/['"]/);
    const end = bare.indexOf(bare[quoteAt], quoteAt + 1);
    out.push({ spec: bare.slice(quoteAt + 1, end), line: lineAt(bare, m.index) });
  }
  return out;
}

/** CSS problems in one stylesheet: nesting, @import, 100vh, and the layer and scope of page CSS. */
export function checkCss(source, { file, pageCss = false, importantAllowed = false } = {}) {
  const out = [];
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => m.replace(/[^\n]/g, 'x'));
  const at = (i) => `${file}:${lineAt(css, i)}`;
  if (/@import\b/i.test(css)) out.push(`${at(css.search(/@import\b/i))}: @import is not allowed (07 §7)`);
  for (const m of css.matchAll(/\b100vh\b/g)) out.push(`${at(m.index)}: 100vh: use 100dvh or 100svh (07 §7.7)`);
  if (!importantAllowed) for (const m of css.matchAll(/!\s*important/gi)) out.push(`${at(m.index)}: !important is allowed only in base.css (the reset) and utilities.css`);

  const groups = new Set(['media', 'supports', 'layer', 'container', 'scope', 'document', 'starting-style']);
  const stack = [];
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (c === ';') start = i + 1;
    else if (c === '}') {
      stack.pop();
      start = i + 1;
    } else if (c === '{') {
      const prelude = css.slice(start, i).trim();
      start = i + 1;
      const parent = stack[stack.length - 1];
      let type;
      let name = '';
      if (prelude.startsWith('@')) {
        name = /^@(-[a-z]+-)?([a-z-]+)/i.exec(prelude)?.[2]?.toLowerCase() ?? '';
        type = groups.has(name) ? 'group' : name === 'keyframes' ? 'keyframes' : 'decl';
      } else if (parent?.type === 'keyframes') {
        type = 'decl';
      } else {
        type = 'rule';
      }
      if ((parent?.type === 'rule' || parent?.type === 'decl') || (type === 'rule' && prelude.includes('&'))) {
        out.push(`${at(i)}: CSS nesting ("${prelude.slice(0, 60)}"): write each rule at the top level of its layer (07 §7)`);
      }
      const inPages = stack.some((s) => s.type === 'group' && s.name === 'layer' && /^@layer\s+pages\s*$/i.test(s.prelude)) || (name === 'layer' && /^@layer\s+pages\s*$/i.test(prelude));
      if (pageCss && type === 'rule') {
        if (!inPages) out.push(`${at(i)}: page CSS must sit inside @layer pages ("${prelude.slice(0, 60)}")`);
        for (const sel of prelude.split(',').map((s) => s.trim()).filter(Boolean)) {
          if (!/(?:^|[\s>+~(])\.p-[a-z0-9-]+/.test(sel)) out.push(`${at(i)}: page CSS selectors start from the page class .p-<route id> or .p-<scope> ("${sel.slice(0, 60)}")`);
        }
      }
      if (pageCss && type === 'group' && name === 'layer' && !/^@layer\s+pages\s*$/i.test(prelude)) out.push(`${at(i)}: page CSS uses only @layer pages ("${prelude.slice(0, 60)}")`);
      stack.push({ type, name, prelude });
    }
  }
  return out;
}

/** Inline scripts, handlers, style attributes and javascript: URLs in an HTML file. */
export function checkHtml(source, file) {
  const out = [];
  for (const m of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase();
    if (!/\bsrc\s*=/.test(attrs) && type !== 'application/json' && type !== 'application/ld+json') out.push(`${file}:${lineAt(source, m.index)}: an inline <script> (the CSP allows only script files)`);
  }
  for (const m of source.matchAll(/<[a-z][^>]*\s(on[a-z]+)\s*=/gi)) out.push(`${file}:${lineAt(source, m.index)}: an inline event handler (${m[1]})`);
  for (const m of source.matchAll(/<[a-z][^>]*\sstyle\s*=/gi)) out.push(`${file}:${lineAt(source, m.index)}: a style attribute (the CSP allows only stylesheet files)`);
  for (const m of source.matchAll(/javascript:/gi)) out.push(`${file}:${lineAt(source, m.index)}: a javascript: URL`);
  return out;
}

/** Rules for site source files (src/**). */
export function checkSiteSource(source, file) {
  const out = [];
  const lines = file.endsWith('.jsx') ? jsxLines(source) : lex(source).bare.split('\n');
  lines.forEach((line, k) => {
    const at = `${file}:${k + 1}`;
    if (/\bstyle\s*=\s*[{"']/.test(line)) out.push(`${at}: a style attribute: use a class (the CSP allows only stylesheet files, 07 §4.8)`);
    if (/\bon[a-z]+\s*=\s*["']/.test(line) && file.endsWith('.jsx')) out.push(`${at}: an inline event handler string: use a React handler`);
    if (/dangerouslySetInnerHTML/.test(line) && !DANGEROUS_HTML_FILES.includes(file)) out.push(`${at}: dangerouslySetInnerHTML is allowed only in Legal.jsx and the JSON-LD writer`);
    if (/navigator\s*\.\s*bluetooth/.test(line)) out.push(`${at}: navigator.bluetooth (04 §3.1: the demo never touches Bluetooth)`);
    if (/['"`]javascript:/i.test(line)) out.push(`${at}: a javascript: URL`);
    if (/\b100vh\b/.test(line)) out.push(`${at}: 100vh: use 100dvh or 100svh (07 §7.7)`);
  });
  for (const { spec, line } of file.endsWith('.jsx') ? importsOfJsx(source) : importsOf(source)) {
    if (/^react-router/.test(spec)) out.push(`${file}:${line}: imports ${spec} (the site has its own router, src/router/)`);
  }
  return out;
}

function importsOfJsx(source) {
  const out = [];
  jsxLines(source).forEach((line, k) => {
    for (const m of line.matchAll(/\bimport\s*(?:[\w*${}\s,]+from\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\bexport\s*(?:\*|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]/g)) {
      out.push({ spec: m[1] ?? m[2] ?? m[3], line: k + 1 });
    }
  });
  return out;
}

/** 07 §11.2 for one server file. `relFile` is relative to root; `isTest` relaxes the import rules. */
export function checkServerSource(source, relFile, root) {
  const out = [];
  const { bare } = lex(source);
  const isTest = /(^|\/)test\//.test(relFile) || /\.test\.m?js$/.test(relFile);
  const isDev = relFile.startsWith('server/dev/');
  if (/import\.meta\.(?:env|glob)/.test(bare)) out.push(`${relFile}:${lineAt(bare, bare.search(/import\.meta\.(?:env|glob)/))}: import.meta.env and import.meta.glob are Vite features: server code is plain Node (07 §11.2)`);
  if (/navigator\s*\.\s*bluetooth/.test(bare)) out.push(`${relFile}: navigator.bluetooth`);
  if (!isTest && !isDev && relFile !== 'server/config/env.js') {
    for (const m of bare.matchAll(/process\s*\.\s*env\b/g)) out.push(`${relFile}:${lineAt(bare, m.index)}: process.env is read only by server/config/env.js (07 §11.2 rule 4)`);
  }
  if (isDev) return out;
  for (const { spec, line } of importsOf(source)) {
    const at = `${relFile}:${line}`;
    if (spec.startsWith('node:')) continue;
    if (spec === '@neondatabase/serverless') continue;
    if (spec.startsWith('.')) {
      const target = rel(path.resolve(root, path.dirname(relFile), spec), root);
      if (target.startsWith('server/') || target.startsWith('api/')) continue;
      if (SERVER_MAY_IMPORT.includes(target)) continue;
      out.push(`${at}: imports ${target}: server code may import only its own files, ${SERVER_MAY_IMPORT.join(', ')} (07 §11.2; ruling C3)`);
      continue;
    }
    if (isTest) continue;
    out.push(`${at}: imports the package "${spec}": server code may import only node:* and @neondatabase/serverless (07 §11.2)`);
  }
  return out;
}

/** Imports api/index.js in a child Node process with an empty environment (07 §6.5). */
export function checkApiImport(root) {
  const file = path.join(root, 'api', 'index.js');
  if (!fs.existsSync(file)) return ['api/index.js is missing'];
  const script = `await import(${JSON.stringify(pathToFileURL(file).href)});`;
  // An empty environment: no app variable at all. Windows itself needs SystemRoot to start a process.
  const env = process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot ?? 'C:\\Windows' } : {};
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: root, env, encoding: 'utf8', timeout: 20000 });
  if (r.status !== 0) {
    const why = (r.stderr || r.stdout || String(r.error ?? '')).trim().split('\n').slice(0, 6).join(' | ');
    return [`api/index.js does not import cleanly under plain Node with an empty environment (07 §6.5): ${why}`];
  }
  return [];
}

export function checkCode({ root = ROOT, runApi = true } = {}) {
  const problems = [];
  const pkgFile = path.join(root, 'package.json');
  const pkg = JSON.parse(read(pkgFile));
  problems.push(...checkDependencies(pkg));

  const siteFiles = walk(path.join(root, 'src'), (f) => CODE_EXT.test(f) && !/\.test\.m?js$/.test(f));
  for (const f of siteFiles) problems.push(...checkSiteSource(read(f), rel(f, root)));

  for (const f of [path.join(root, 'index.html'), ...walk(path.join(root, 'public'), (x) => x.endsWith('.html'))]) {
    if (fs.existsSync(f)) problems.push(...checkHtml(read(f), rel(f, root)));
  }
  for (const f of walk(path.join(root, 'public'), (x) => /\.m?js$/.test(x))) {
    const text = read(f);
    if (/navigator\s*\.\s*bluetooth/.test(text)) problems.push(`${rel(f, root)}: navigator.bluetooth`);
  }

  for (const f of walk(path.join(root, 'src'), (x) => x.endsWith('.css'))) {
    const r = rel(f, root);
    problems.push(...checkCss(read(f), { file: r, pageCss: r.startsWith('src/styles/pages/'), importantAllowed: IMPORTANT_FILES.includes(r) }));
  }
  const tokens = path.join(root, 'src', 'styles', 'tokens.css');
  if (fs.existsSync(tokens) && read(tokens).replace(/^\uFEFF/, '').split('\n')[0].trim() !== LAYER_ORDER) {
    problems.push(`src/styles/tokens.css: the first line must be "${LAYER_ORDER}" (07 §7.1)`);
  }

  for (const dir of ['server', 'api']) {
    for (const f of walk(path.join(root, dir), (x) => /\.(?:m?js|jsx)$/.test(x))) {
      const r = rel(f, root);
      if (r.endsWith('.jsx')) {
        problems.push(`${r}: JSX in server code (07 §11.2)`);
        continue;
      }
      if (DEVELOPER_FILES.includes(r)) continue;
      problems.push(...checkServerSource(read(f), r, root));
    }
  }
  const apiFiles = walk(path.join(root, 'api'), () => true).map((f) => rel(f, root));
  for (const f of apiFiles) if (f !== 'api/index.js' && !DEVELOPER_FILES.includes(f)) problems.push(`${f}: api/ holds only index.js, because Vercel makes every file there its own function (07 §11.2 rule 7)`);

  // Anywhere else in the repository's own code: no react-router import
  for (const f of walk(path.join(root, 'tools'), (x) => /\.(?:m?js|jsx)$/.test(x))) {
    for (const { spec, line } of importsOf(read(f))) if (/^react-router/.test(spec)) problems.push(`${rel(f, root)}:${line}: imports ${spec}`);
  }

  if (runApi) problems.push(...checkApiImport(root));
  return { problems, stats: { site: siteFiles.length } };
}

if (isMain(import.meta.url)) {
  const started = Date.now();
  const result = checkCode();
  process.exitCode = report('check_code', { ...result, summary: `${result.stats.site} site files (${Date.now() - started} ms).` });
}
