// QA: every check in order (07 §13.2), one shared preview and one shared Chrome for the whole run.
//
//   node tools/qa/run.mjs                          build in dist/ must exist; starts vite preview on 5181
//   node tools/qa/run.mjs --build --build-dir dist  the final QA: build, then test that build
//   node tools/qa/run.mjs --base http://localhost:5212 --build-dir <scratch build>   a preview already running
//
// Prints the summary table, writes <out>/summary.json and <out>/summary.txt next to each check's JSON, and
// exits 1 when any check fails or errors, 2 when the run could not start. The preview it starts (if any) and
// the browsers are stopped by their own process ids at the end, also on Ctrl+C. A library error outside any
// check's control is a warning on the running check; an uncaught one stops the run after closing the preview
// and the browsers, and the checks that finished still get their summary (exit 2).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseOptions, CHECKS, USAGE } from './lib/options.mjs';
import { createContext, runCheck, guardProcess } from './lib/context.mjs';
import { summaryTable, failureLines, writeJson, formatMs } from './lib/report.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  let opts;
  try {
    opts = parseOptions();
  } catch (err) {
    console.error(err.message);
    return 2;
  }
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }
  const unknown = [...(opts.only ?? []), ...opts.skip].filter((c) => !CHECKS.includes(c));
  if (unknown.length) {
    console.error(`Unknown check: ${unknown.join(', ')}. The checks are: ${CHECKS.join(', ')}`);
    return 2;
  }
  const checks = CHECKS.filter((c) => (!opts.only || opts.only.includes(c)) && !opts.skip.includes(c));
  const started = Date.now();
  let ctx = null;
  const onSigint = async () => {
    console.error('\nStopping: closing the browser and the preview this run started.');
    await ctx?.close();
    process.exit(130);
  };
  process.once('SIGINT', onSigint);
  const results = [];
  const guard = guardProcess(async () => {
    await ctx?.close();
    if (ctx) writeSummary(ctx, results, started, guard.check ?? 'the run');
  });
  try {
    ctx = await createContext(opts);
  } catch (err) {
    console.error(`QA could not start: ${err.message}`);
    return 2;
  }
  try {
    console.log(`QA run "${ctx.runName}": ${ctx.base}${ctx.server ? ` (vite preview started here, process ${ctx.server.pid})` : ''}`);
    console.log(`Build: ${ctx.buildDir}`);
    console.log(`Output: ${ctx.outDir}`);
    console.log(`Pages: ${ctx.pages.length} (${ctx.pages.filter((p) => p.placeholder).length} still placeholders), plus ${ctx.lost.length} 404 views; ${ctx.production ? 'production' : 'non-production'} build`);
    console.log(`Checks: ${checks.join(', ')}\n`);
    for (const check of checks) {
      const t0 = Date.now();
      process.stdout.write(`- ${check} ... `);
      // A script that does not load is that check's error; the other checks still run.
      let checkRun;
      try {
        checkRun = (await import(pathToFileURL(path.join(here, `${check}.mjs`)).href)).run;
      } catch (err) {
        checkRun = async () => { throw new Error(`${check}.mjs did not load: ${err.message}`); };
      }
      const result = await runCheck(ctx, check, checkRun, guard);
      results.push(result);
      const j = result.toJSON();
      console.log(`${j.status.toUpperCase()} (${formatMs(Date.now() - t0)})${j.counts.failures ? `, ${j.counts.failures} failures${j.counts.failuresOnPlaceholderPages ? `, ${j.counts.failuresOnPlaceholderPages} on placeholder pages` : ''}` : ''}${j.error ? `: ${j.error}` : ''}`);
    }
  } finally {
    await ctx.close();
  }

  return writeSummary(ctx, results, started);
}

/** Prints the table, the failures and the verdict, writes summary.txt and summary.json; returns the exit code. */
function writeSummary(ctx, results, started, stoppedDuring = null) {
  const table = summaryTable(results);
  const lines = results.flatMap((r) => failureLines(r, 8));
  const failed = results.filter((r) => r.status === 'fail' || r.status === 'error');
  const total = results.reduce((n, r) => n + r.failures.length, 0);
  const onPlaceholders = results.reduce((n, r) => n + r.failures.filter((f) => f.placeholder).length, 0);
  let verdict = failed.length
    ? `FAIL: ${failed.length} of ${results.length} checks failed (${total} failures, ${onPlaceholders} of them on placeholder pages)`
    : `PASS: ${results.length} checks`;
  if (stoppedDuring) verdict = `STOPPED during ${stoppedDuring} by an unexpected error; ${results.length} checks finished before it. ${verdict}`;
  const text = [
    `QA run "${ctx.runName}" on ${ctx.base}, ${new Date(started).toISOString()}, ${formatMs(Date.now() - started)}`,
    '',
    table,
    '',
    ...lines,
    '',
    verdict,
    `Details: ${ctx.outDir}`,
  ].join('\n');
  console.log(`\n${table}\n`);
  for (const l of lines) console.log(l);
  console.log(`\n${verdict}\nDetails: ${ctx.outDir}`);
  fs.writeFileSync(path.join(ctx.outDir, 'summary.txt'), `${text}\n`);
  writeJson(path.join(ctx.outDir, 'summary.json'), {
    run: ctx.runName,
    base: ctx.base,
    buildDir: ctx.buildDir,
    production: Boolean(ctx.production),
    started: new Date(started).toISOString(),
    timeMs: Date.now() - started,
    verdict,
    stoppedDuring,
    pages: ctx.pages.length,
    placeholders: ctx.pages.filter((p) => p.placeholder).map((p) => p.url),
    checks: results.map((r) => {
      const j = r.toJSON();
      return { check: j.check, status: j.status, counts: j.counts, timeMs: j.timeMs, summary: j.summary, error: j.error ?? null };
    }),
  });
  return stoppedDuring ? 2 : (failed.length ? 1 : 0);
}

main().then((code) => process.exit(code), (err) => {
  console.error(err?.stack ?? err);
  process.exit(2);
});
