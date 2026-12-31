// Command-line options shared by run.mjs and every check (tools/qa/README.md lists them).
// Plain Node: nothing here starts a browser or a server.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root (three levels above this file). */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** The checks in the order run.mjs runs them (07 §13.2). */
export const CHECKS = [
  'pages', 'shots', 'overflow', 'console', 'axe', 'keyboard', 'hydration', 'motion',
  'weight', 'inp', 'lighthouse', 'redirects', 'headers', 'links',
];

export const USAGE = `Usage: node tools/qa/run.mjs [options]        (every check, in order)
       node tools/qa/<check>.mjs [options]   (one check: ${CHECKS.join(', ')})

Target
  --base <url>          Test this site and start nothing (a running preview, or a preview deployment).
  --build-dir <dir>     The build to read and serve. Default: BUILD_DIR, else dist/.
  --port <n>            Port for the vite preview the script starts when --base is not given. Default 5181.
  --build               Run "npm run build" into --build-dir first. Needs --build-dir or BUILD_DIR,
                        so it never overwrites dist/ by accident (pass --build-dir dist for the final QA).
Output
  --run <name>          Output folder name under tools/qa/out/. Default: the date and time.
  --out <dir>           Write the run somewhere else than tools/qa/out/<run>/.
Scope
  --only <a,b>          Run only these checks (run.mjs).
  --skip <a,b>          Skip these checks (run.mjs).
  --pages </,/ms/x>     Only these pages (paths as in the build, both languages if you list both).
  --widths <320,390>    Widths for shots and overflow. Default: 320 360 390 412 768 1024 1280 1440 1920.
  --concurrency <n>     Pages tested at the same time. Default 4.
  --lh-runs <n>         Lighthouse runs per page (median). Default 3.
  --lh-pages </,/ms>    Pages Lighthouse measures. Default: every page.
  --vercel <file>       Read redirects and headers from this file instead of vercel.json (headers, redirects, links).
  --help                This text.

A protected preview deployment needs VERCEL_AUTOMATION_BYPASS_SECRET in the shell. It is sent only to
the --base origin and never written to a file (07 §13.1).`;

const list = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
const int = (name, v, min = 1) => {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n) || n < min) throw new Error(`${name} needs a whole number of ${min} or more (got "${v}")`);
  return n;
};

/** Parses argv into options. Throws with a readable message on anything it does not know. */
export function parseOptions(argv = process.argv.slice(2), env = process.env) {
  const o = {
    base: null,
    buildDir: null,
    port: 5181,
    build: false,
    run: null,
    out: null,
    only: null,
    skip: [],
    pages: null,
    widths: null,
    concurrency: 4,
    lhRuns: 3,
    lhPages: null,
    vercel: null,
    help: false,
  };
  const args = [];
  for (const a of argv) {
    const m = /^(--[a-z-]+)=(.*)$/.exec(a);
    if (m) args.push(m[1], m[2]); else args.push(a);
  }
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    const value = () => {
      const v = args[i + 1];
      if (v === undefined || /^--[a-z]/.test(v)) throw new Error(`${a} needs a value`);
      i += 1;
      return v;
    };
    switch (a) {
      case '--base': o.base = value().replace(/\/+$/, ''); break;
      case '--build-dir': o.buildDir = value(); break;
      case '--port': o.port = int(a, value(), 1); break;
      case '--build': o.build = true; break;
      case '--run': o.run = value(); break;
      case '--out': o.out = value(); break;
      case '--only': o.only = list(value()); break;
      case '--skip': o.skip = list(value()); break;
      case '--pages': o.pages = list(value()); break;
      case '--widths': o.widths = list(value()).map((w) => int('--widths', w, 200)); break;
      case '--concurrency': o.concurrency = int(a, value(), 1); break;
      case '--lh-runs': o.lhRuns = int(a, value(), 1); break;
      case '--lh-pages': o.lhPages = list(value()); break;
      case '--vercel': o.vercel = value(); break;
      case '--help': case '-h': o.help = true; break;
      default: throw new Error(`Unknown option "${a}". Run with --help for the list.`);
    }
  }
  for (const name of [...(o.only ?? []), ...o.skip]) {
    if (!CHECKS.includes(name)) throw new Error(`Unknown check "${name}". The checks are: ${CHECKS.join(', ')}`);
  }
  if (o.base) {
    let u;
    try { u = new URL(o.base); } catch { throw new Error(`--base is not a URL: "${o.base}"`); }
    if (u.pathname !== '/' || u.search || u.hash) throw new Error(`--base must be an origin only, like http://localhost:5212 (got "${o.base}")`);
    o.base = u.origin;
  }
  if (o.build && o.base) throw new Error('--build makes a build to serve; with --base nothing is served. Use one of them.');
  if (o.build && !o.buildDir && !String(env.BUILD_DIR ?? '').trim()) {
    throw new Error('--build needs --build-dir (or BUILD_DIR), so a QA build never overwrites dist/ while builders share the tree. For the final QA, pass --build-dir dist.');
  }
  if (o.pages) o.pages = o.pages.map(normalizeUrlPath);
  if (o.lhPages) o.lhPages = o.lhPages.map(normalizeUrlPath);
  return o;
}

/**
 * "/ms/adapter/" and "ms/adapter" both give "/ms/adapter"; "", "home" and "/" give "/".
 * Git Bash turns an argument's leading "/" into its install folder ("C:/Program Files/Git/ms"); that is undone.
 */
export function normalizeUrlPath(p) {
  let raw = String(p).trim();
  if (/^[A-Za-z]:[\\/]/.test(raw)) {
    const m = /[\\/]Git[\\/](.*)$/i.exec(raw);
    if (!m) throw new Error(`"${raw}" is a Windows path, not a site path. In Git Bash write site paths without the leading slash (home, ms/adapter) or set MSYS_NO_PATHCONV=1.`);
    raw = m[1].replace(/\\/g, '/');
  }
  if (raw === 'home') raw = '/';
  const s = `/${raw.replace(/^\/+/, '')}`.replace(/\/{2,}/g, '/');
  return s.length > 1 ? s.replace(/\/+$/, '') : s;
}

/** The build folder: --build-dir, else BUILD_DIR, else dist/ (absolute). */
export function resolveBuildDir(o, env = process.env) {
  const raw = o.buildDir ?? (String(env.BUILD_DIR ?? '').trim() || 'dist');
  return path.resolve(ROOT, raw);
}

/** A run name from the clock: 2026-12-29T13-05-12. */
export function defaultRunName(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
}
