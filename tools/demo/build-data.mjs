// Writes the demo's generated files from src/demo/sample-data.json (07 §8.3; 04 §3.1, §13):
//   src/content/en/demo.js, src/content/ms/demo.js   one language each, without meta and gated blocks, as
//                                                     words modules (the router preloads one; {fact:} filled
//                                                     at build time by tools/vite/content.mjs). Their meta and
//                                                     ui keys are kept by hand and carried over.
//   src/demo/teaser.json                             Home's kit rows and code card, both languages, facts filled.
// Run: node tools/demo/build-data.mjs           writes the files
//      node tools/demo/build-data.mjs --check   lists the files that are out of date (check_demo runs this)
// After a data change, also run node tools/demo/subset-inter.mjs (the phone font follows the characters).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMain } from '../lib/files.mjs';
import { parseWords } from '../lib/words.mjs';
import { readSource, strip, wordsSource, wordsFile, teaserExtract, loadFacts, fill, LANGS, HAND_KEPT, TEASER } from './lib.mjs';

/** The generated files' expected contents: [{ file, text }]. */
export async function expected(root = ROOT) {
  const source = readSource(root);
  const out = [];
  const facts = await loadFacts(root);
  const filled = {};
  for (const lang of LANGS) {
    const data = strip(source[lang]);
    const file = wordsFile(lang);
    const abs = path.join(root, file);
    const current = fs.existsSync(abs) ? parseWords(fs.readFileSync(abs, 'utf8'), file).value : {};
    const handKept = {};
    for (const k of HAND_KEPT) if (current[k] !== undefined) handKept[k] = current[k];
    if (!handKept.meta) throw new Error(`${file} has no meta: write it by hand first (07 §6.2)`);
    out.push({ file, text: wordsSource(lang, handKept, data) });
    filled[lang] = await fill(root, data, lang, facts);
  }
  out.push({ file: TEASER, text: `${JSON.stringify(teaserExtract(filled), null, 2)}\n` });
  return out;
}

/** Files whose contents differ from what the data gives. */
export async function stale(root = ROOT) {
  const list = await expected(root);
  return list.filter(({ file, text }) => {
    const abs = path.join(root, file);
    return !fs.existsSync(abs) || fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') !== text;
  }).map((x) => x.file);
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  try {
    if (check) {
      const bad = await stale();
      if (bad.length) {
        console.error(`demo data: out of date: ${bad.join(', ')}. Run node tools/demo/build-data.mjs.`);
        process.exitCode = 1;
      } else console.log('demo data: generated files are up to date.');
    } else {
      for (const { file, text } of await expected()) {
        fs.writeFileSync(path.join(ROOT, file), text);
        console.log(`wrote ${file} (${Buffer.byteLength(text).toLocaleString('en-US')} B)`);
      }
    }
  } catch (err) {
    console.error(`demo data: ${err.message}`);
    process.exitCode = 1;
  }
}
