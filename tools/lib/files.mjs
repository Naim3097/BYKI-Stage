// Small file helpers for the checks (Node built-ins only: npm run build runs them on Vercel).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The repository root (two levels above this file). */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A path relative to root, with forward slashes, for messages and allow-list matching. */
export const rel = (file, root = ROOT) => path.relative(root, file).split(path.sep).join('/');

const SKIP = new Set(['node_modules', '.git', '.vite', '.vercel']);

/**
 * Every file under dir (recursively) whose name passes `test`. Skips node_modules, .git and Vite's cache.
 * A missing dir gives an empty list.
 */
export function walk(dir, test = () => true, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, test, out);
    else if (e.isFile() && test(full)) out.push(full);
  }
  return out.sort();
}

export const read = (file) => fs.readFileSync(file, 'utf8');

/** The 1-based line of a character offset in text. */
export function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

/** True when this module is the script node was started with. */
export const isMain = (metaUrl) => Boolean(process.argv[1]) && metaUrl === pathToFileURL(path.resolve(process.argv[1])).href;

/** Today's date in Malaysia as YYYY-MM-DD (Vercel builds run in UTC; the words carry Malaysian dates). */
export function todayInMalaysia(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** True for a real calendar date written YYYY-MM-DD. */
export function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Prints a check's problems and warnings in one format, and returns the exit code. */
export function report(name, { problems = [], warnings = [], summary = '' }, log = console) {
  for (const w of warnings) log.log(`  warning  ${w}`);
  for (const p of problems) log.error(`  problem  ${p}`);
  if (problems.length) {
    log.error(`${name}: ${problems.length} problem${problems.length === 1 ? '' : 's'}${warnings.length ? `, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}` : ''}. ${summary}`.trim());
    return 1;
  }
  log.log(`${name}: passed${warnings.length ? ` with ${warnings.length} warning${warnings.length === 1 ? '' : 's'}` : ''}. ${summary}`.trim());
  return 0;
}
