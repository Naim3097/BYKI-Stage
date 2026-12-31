// Writes src/demo/inter-demo.woff2: Inter for the demo phone only (07 §8.3; ruling C6), subset to the
// characters of the visitor's demo data in both languages (facts filled) plus the symbols the phone composes,
// with the weight axis kept from 300 to 700 (the statement's light line uses 300, 04 §4.2).
// Source: tools/demo/fonts/Inter-Variable.woff2 (Inter 4, SIL Open Font License 1.1: tools/demo/fonts/LICENSE),
// the file the old site served from public/fonts (772ca36).
// Needs subset-font from tools/ (npm --prefix tools install). Run after every data change:
//   node tools/demo/build-data.mjs && node tools/demo/subset-inter.mjs
// check_demo fails when a character of the data is missing from the font.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, isMain } from '../lib/files.mjs';
import { readSource, strip, loadFacts, fill, phoneChars, woff2CodePoints, LANGS, FONT, FONT_SOURCE } from './lib.mjs';

/** The characters the subset must hold. */
export async function wantedChars(root = ROOT) {
  const source = readSource(root);
  const facts = await loadFacts(root);
  const filled = {};
  for (const lang of LANGS) filled[lang] = await fill(root, strip(source[lang]), lang, facts);
  return phoneChars(filled);
}

if (isMain(import.meta.url)) {
  try {
    const require = createRequire(path.join(ROOT, 'tools', 'package.json'));
    const subsetFont = require('subset-font');
    const chars = await wantedChars();
    const input = fs.readFileSync(path.join(ROOT, FONT_SOURCE));
    const out = await subsetFont(input, chars.join(''), { targetFormat: 'woff2', variationAxes: { wght: { min: 300, max: 700 } } });
    fs.writeFileSync(path.join(ROOT, FONT), out);
    const have = woff2CodePoints(out);
    const missing = chars.filter((c) => !have.has(c.codePointAt(0)));
    console.log(`wrote ${FONT}: ${out.length.toLocaleString('en-US')} B, ${chars.length} characters${missing.length ? `; not in Inter: ${missing.map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(' ')}` : ''}`);
  } catch (err) {
    console.error(`subset-inter: ${err.message}`);
    process.exitCode = 1;
  }
}
