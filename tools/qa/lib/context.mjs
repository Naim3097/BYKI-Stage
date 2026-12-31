// The context every check receives, and the runner that lets each check also run on its own.
//
// createContext(opts):
//   1. picks the output folder (tools/qa/out/<run>/, or --out);
//   2. builds into --build-dir when --build is given;
//   3. uses --base as it is, or starts `vite preview` for the build on --port (stopped by its own process id
//      in close());
//   4. reads vercel.json (or --vercel) and the page list (pages.mjs);
//   5. launches the installed Chrome on first use, once per run.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseOptions, resolveBuildDir, defaultRunName, ROOT, USAGE } from './options.mjs';
import { startPreview, buildSite } from './server.mjs';
import { launchBrowser } from './browser.mjs';
import { Result, writeJson, summaryTable, failureLines } from './report.mjs';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export async function createContext(opts, { log = console.log } = {}) {
  const runName = opts.run ?? defaultRunName();
  const outDir = opts.out ? path.resolve(process.cwd(), opts.out) : path.join(ROOT, 'tools', 'qa', 'out', runName);
  fs.mkdirSync(outDir, { recursive: true });
  const buildDir = resolveBuildDir(opts);
  const cleanup = [];
  const ctx = { opts, root: ROOT, runName, outDir, buildDir, log, server: null };

  ctx.close = async () => {
    while (cleanup.length) {
      const fn = cleanup.pop();
      try { await fn(); } catch { /* keep closing the rest */ }
    }
  };

  try {
    if (opts.build) await buildSite({ buildDir, logFile: path.join(outDir, 'build.log'), log });
    if (opts.base) {
      ctx.base = opts.base;
    } else {
      const srv = await startPreview({ buildDir, port: opts.port, log });
      ctx.server = srv;
      ctx.base = srv.base;
      cleanup.push(() => srv.stop());
    }
    const u = new URL(ctx.base);
    ctx.origin = u.origin;
    ctx.local = LOCAL_HOSTS.has(u.hostname);
    const secret = String(process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? '').trim();
    ctx.bypass = secret && !ctx.local ? { name: 'x-vercel-protection-bypass', value: secret } : null;

    let browser = null;
    ctx.browser = () => {
      if (!browser) {
        browser = launchBrowser();
        cleanup.push(async () => { const b = await browser.catch(() => null); await b?.close().catch(() => {}); });
      }
      return browser;
    };

    ctx.vercelFile = opts.vercel ? path.resolve(process.cwd(), opts.vercel) : path.join(ROOT, 'vercel.json');
    ctx.vercel = JSON.parse(fs.readFileSync(ctx.vercelFile, 'utf8'));

    const { listPages } = await import('../pages.mjs');
    const list = await listPages(ctx);
    ctx.pageList = list;
    ctx.production = Boolean(list.production); // robots.txt allows crawling: a production build
    const byUrl = new Map([...list.pages, ...list.lost].map((p) => [p.url, p]));
    ctx.pageInfo = (url) => byUrl.get(url) ?? null;
    ctx.isPlaceholder = (url) => Boolean(byUrl.get(url)?.placeholder);
    const wanted = opts.pages ? new Set(opts.pages) : null;
    ctx.pages = wanted ? list.pages.filter((p) => wanted.has(p.url)) : list.pages;
    ctx.lost = wanted ? list.lost.filter((p) => wanted.has(p.url) || wanted.has('/404')) : list.lost;
    if (wanted) {
      const unknown = [...wanted].filter((w) => w !== '/404' && !byUrl.has(w));
      if (unknown.length) log(`Note: --pages lists paths that are not pages of this build: ${unknown.join(', ')}`);
    }
    /** Pages plus the 404 views, for checks that load every view. */
    ctx.views = () => [...ctx.pages, ...ctx.lost];
  } catch (err) {
    await ctx.close();
    throw err;
  }
  return ctx;
}

/** Runs one check into a Result, writes <check>.json and returns the result. Never throws. */
export async function runCheck(ctx, check, run, guard = null) {
  const result = new Result(check, ctx);
  if (guard) guard.check = check;
  try {
    await run(ctx, result);
  } catch (err) {
    result.error = String(err?.stack ?? err).split('\n').slice(0, 3).map((s) => s.trim()).join(' | ');
  }
  for (const s of guard?.stray.filter((x) => x.check === check) ?? []) {
    result.warn('(run)', `a library failed outside the check's control: ${s.message}`);
  }
  if (guard) guard.check = null;
  result.finish();
  writeJson(path.join(ctx.outDir, `${check}.json`), result.toJSON());
  return result;
}

/**
 * Keeps a run alive and tidy when a library fails outside any check's control. A promise rejected with
 * nobody waiting (puppeteer inside Lighthouse: "Target closed", seen when the laptop went to sleep in the
 * middle of a run) becomes a warning on the check that was running, and the run carries on. An uncaught
 * exception stops the run, but only after onFatal has closed the preview and the browsers it started.
 */
export function guardProcess(onFatal) {
  const guard = { check: null, stray: [], fatal: false };
  process.on('unhandledRejection', (reason) => {
    const message = String(reason?.message ?? reason).split('\n')[0];
    guard.stray.push({ check: guard.check, message });
    console.error(`\n  (during ${guard.check ?? 'setup'}, a library failed outside the check's control: ${message})`);
  });
  process.on('uncaughtException', (err) => {
    if (guard.fatal) return;
    guard.fatal = true;
    console.error(`\nQA stopped on an unexpected error during ${guard.check ?? 'setup'}: ${err?.stack ?? err}`);
    Promise.resolve().then(() => onFatal?.(err)).catch(() => {}).finally(() => process.exit(2));
  });
  return guard;
}

/** True when this module is the script node was started with. */
export function isMain(metaUrl) {
  if (!process.argv[1]) return false;
  const a = pathToFileURL(path.resolve(process.argv[1])).href;
  return process.platform === 'win32' ? a.toLowerCase() === metaUrl.toLowerCase() : a === metaUrl;
}

/** The command-line entry of a single check: node tools/qa/<check>.mjs [options]. */
export async function standalone(check, run) {
  let opts;
  try {
    opts = parseOptions();
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }
  let ctx = null;
  let code = 0;
  const stop = async () => {
    await ctx?.close();
    process.exit(130);
  };
  process.once('SIGINT', stop);
  const guard = guardProcess(() => ctx?.close());
  try {
    ctx = await createContext(opts);
    console.log(`QA ${check}: ${ctx.base}, build ${ctx.buildDir}, output ${ctx.outDir}`);
    const result = await runCheck(ctx, check, run, guard);
    console.log(`\n${summaryTable([result])}\n`);
    for (const line of failureLines(result, 40)) console.log(line);
    console.log(`\nDetails: ${path.join(ctx.outDir, `${check}.json`)}`);
    code = result.status === 'fail' || result.status === 'error' ? 1 : 0;
  } catch (err) {
    console.error(`QA ${check} could not run: ${err.message}`);
    code = 2;
  } finally {
    await ctx?.close();
  }
  process.exit(code);
}
