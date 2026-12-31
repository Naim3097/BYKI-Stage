// One result shape for every check, the JSON files and the summary table (07 §13.1).
//
// A result: { check, status, summary, failures, warnings, skipped, notes, data, timeMs }
//   status    'pass' | 'fail' | 'warn' | 'skip' | 'error'
//   failures  [{ page, placeholder, width, message, detail }]  (page and width when they apply)
//   warnings  the same shape; they never fail a run
//   skipped   [{ what, why }]: parts of the check that did not apply yet (for example no checker on a placeholder page)
import fs from 'node:fs';
import path from 'node:path';

export class Result {
  constructor(check, ctx) {
    this.check = check;
    this.ctx = ctx;
    this.started = Date.now();
    this.failures = [];
    this.warnings = [];
    this.skipped = [];
    this.notes = [];
    this.data = {};
    this.summary = '';
    this.error = null;
    this.skippedAll = false; // set when nothing in the check applied to this site yet
  }

  #item(page, message, detail, width) {
    const it = { page: page ?? null, message };
    if (page && this.ctx?.isPlaceholder) it.placeholder = this.ctx.isPlaceholder(page);
    if (width) it.width = width;
    if (detail !== undefined) it.detail = detail;
    return it;
  }

  /** A failure. page is a site path ('/ms/adapter') or null for the whole site. */
  fail(page, message, detail, width) { this.failures.push(this.#item(page, message, detail, width)); }

  warn(page, message, detail, width) { this.warnings.push(this.#item(page, message, detail, width)); }

  skip(what, why) { this.skipped.push({ what, why }); }

  note(text) { this.notes.push(text); }

  get status() {
    if (this.error) return 'error';
    if (this.failures.length) return 'fail';
    if (this.warnings.length) return 'warn';
    if (this.skippedAll) return 'skip';
    return 'pass';
  }

  toJSON() {
    return {
      check: this.check,
      status: this.status,
      summary: this.summary,
      timeMs: this.timeMs ?? Date.now() - this.started,
      error: this.error,
      counts: {
        failures: this.failures.length,
        failuresOnPlaceholderPages: this.failures.filter((f) => f.placeholder).length,
        warnings: this.warnings.length,
        skipped: this.skipped.length,
      },
      failures: this.failures,
      warnings: this.warnings,
      skipped: this.skipped,
      notes: this.notes,
      data: this.data,
    };
  }

  finish() {
    this.timeMs = Date.now() - this.started;
    return this;
  }
}

export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

export const formatMs = (ms) => {
  if (ms < 1000) return `${ms} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
};

/** A plain-text table: rows are arrays of cells; the first row is the header. */
export function table(rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i] ?? '').length)));
  const line = (r) => r.map((c, i) => String(c ?? '').padEnd(widths[i])).join('  ').trimEnd();
  return [line(rows[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...rows.slice(1).map(line)].join('\n');
}

/** The summary table for a set of results. */
export function summaryTable(results) {
  const rows = [['check', 'status', 'failures', 'on placeholder pages', 'warnings', 'skipped', 'time', 'summary']];
  for (const r of results) {
    const j = r.toJSON ? r.toJSON() : r;
    rows.push([
      j.check,
      j.status.toUpperCase(),
      j.counts.failures,
      j.counts.failures ? j.counts.failuresOnPlaceholderPages : '',
      j.counts.warnings,
      j.counts.skipped || '',
      formatMs(j.timeMs),
      (j.error ? `error: ${j.error}` : j.summary).slice(0, 110),
    ]);
  }
  return table(rows);
}

/** The first few failures of a result, one line each, for the console. */
export function failureLines(result, max = 12) {
  const j = result.toJSON ? result.toJSON() : result;
  const out = [];
  for (const f of j.failures.slice(0, max)) {
    const where = [f.page, f.width ? `${f.width} px` : null].filter(Boolean).join(' @ ');
    out.push(`  ${j.check}: ${where ? `${where}: ` : ''}${f.message}${f.placeholder ? ' [placeholder page]' : ''}`);
  }
  if (j.failures.length > max) out.push(`  ${j.check}: ... and ${j.failures.length - max} more (see ${j.check}.json)`);
  return out;
}
