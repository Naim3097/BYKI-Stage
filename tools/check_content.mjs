// Checks the wording files before a build:   npm run check
//
//   1. src/content/en.js and src/content/ms.js hold the same entries, in the same shape.
//   2. No wording has a dash doing a comma's job (an em dash, an en dash, or a spaced hyphen).
//   3. Lists the long entries that read the same in both languages, to look at by eye.
import en from '../src/content/en.js';
import ms from '../src/content/ms.js';

// Stands in for whatever an entry asks for: a price, a link, a name, a date, a number.
const sample = (filled) =>
  Object.assign(new String(filled ? 'X' : ''), {
    price: filled ? 'RM 1' : '',
    playStore: filled ? 'https://example.com' : '',
    delivery: filled ? { peninsular: '1', east: '1' } : '',
    size: filled ? '1' : '',
    weight: filled ? '1' : '',
    temperature: filled ? '1' : '',
    certification: filled ? '1' : '',
    box: { en: filled ? 'a' : '', ms: filled ? 'b' : '' },
  });

const kind = (v) => (Array.isArray(v) ? 'list' : v === null ? 'empty' : typeof v);
const problems = [];
const same = [];
let count = 0;

function dashes(text, where, lang) {
  if (/[\u2014\u2013]/.test(text) || /\s-\s/.test(text) || text.includes('--')) problems.push(`${lang} ${where}: a dash in "${text}"`);
}

function walk(a, b, where, filled) {
  if (typeof a === 'function' && typeof b === 'function') {
    const arg = sample(filled);
    return walk(a(arg, arg), b(arg, arg), `${where}()`, filled);
  }
  if (kind(a) !== kind(b)) return problems.push(`${where}: ${kind(a)} in English, ${kind(b)} in Malay`);
  if (kind(a) === 'string') {
    count += 1;
    dashes(a, where, 'en');
    dashes(b, where, 'ms');
    if (filled && a === b && a.length > 24 && /\s/.test(a)) same.push(`${where}: "${a}"`);
    return;
  }
  if (kind(a) === 'list') {
    if (a.length !== b.length) problems.push(`${where}: ${a.length} items in English, ${b.length} in Malay`);
    return a.slice(0, b.length).forEach((item, i) => walk(item, b[i], `${where}[${i}]`, filled));
  }
  if (kind(a) === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(key in a)) problems.push(`${where}.${key}: missing in English`);
      else if (!(key in b)) problems.push(`${where}.${key}: missing in Malay`);
      else walk(a[key], b[key], where ? `${where}.${key}` : key, filled);
    }
  }
}

walk(en, ms, '', true); // every value of site.config.js filled in
walk(en, ms, '', false); // and none of them

const unique = [...new Set(problems)];
if (same.length) console.log(`The same in both languages (look at these):\n  ${[...new Set(same)].join('\n  ')}\n`);
if (unique.length) {
  console.error(`${unique.length} to fix:\n  ${unique.join('\n  ')}`);
  process.exit(1);
}
console.log(`Wording: ${count / 2} entries in each language, same shape, no dashes.`);
