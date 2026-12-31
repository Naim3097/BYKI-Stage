// npm run og (07 §9.5; 06 §8): the share cards, public/og/<lang>/<card>.jpg, 1200 x 630, JPEG quality 82,
// at most 150 KB. 11 cards per language; the page-to-card mapping lives in src/route-table.js (`og`).
// Chrome (playwright-core from tools/node_modules, channel 'chrome') renders tools/og/template.html.
//
// The line on each card comes from the words, never from this file:
//   src/content/<lang>/<card>.js  meta.ogLine   the line (the page's H1 where it has one, 06 §8.2)
//                                 meta.ogLit    the one phrase lit in green, on black cards only (optional;
//                                               it must be part of ogLine)
//                                 meta.ogLabel  the obd2 card's readout label
//   The legal card reads src/content/<lang>/legal.js.
// A card whose line is missing is listed and skipped, and the run fails, so no card ships with stale words.
// The script fails when a line runs past three lines or out of the safe box, or a card is over 150 KB.
//
// Usage: node tools/og.mjs [card ...] [--out <folder>] [--lines <file.json>]
//   --out    write somewhere other than public/og (for trials)
//   --lines  read lines from a JSON file { en: { home: { line, lit, label } }, ms: {...} } instead of the
//            words (for trial renders only; the committed cards always come from the words)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT, isMain } from './lib/files.mjs';
import { parseWords } from './lib/words.mjs';

export const SIZE = { width: 1200, height: 630 };
export const MAX_BYTES = 150_000;
export const QUALITY = 82;
const KIT = 'docs/revamp/brand-kit/images';

/** Where the gradient card's logo goes: its top-left corner at gradient position t (02 §7.4), at y. */
export function gradientPoint(t, y, { width, height } = SIZE) {
  // CSS "to bottom right": the gradient line is perpendicular to the bottom-left to top-right diagonal.
  const d = Math.hypot(width, height);
  const len = (2 * width * height) / d;
  const ux = height / d;
  const uy = width / d;
  // t = ((x - cx) * ux + (y - cy) * uy) / len + 0.5, solved for x
  const x = ((t - 0.5) * len - (y - height / 2) * uy) / ux + width / 2;
  return { x: Math.round(x), y };
}

/** Same, solved for y at a given x (where the demo card's headline box starts). */
export function gradientY(t, x, { width, height } = SIZE) {
  const d = Math.hypot(width, height);
  const len = (2 * width * height) / d;
  const ux = height / d;
  const uy = width / d;
  return Math.round(((t - 0.5) * len - (x - width / 2) * ux) / uy + height / 2);
}

const black = { x: 60, y: 56 };
const top = { top: 134 };
const bottom = { bottom: 48 };

/**
 * The 11 cards of 06 §8.2 (surface, still and type). Lines come from the words. fontSize may differ by
 * language ({ en, ms }) where the Malay line is longer than 06 rendered.
 */
export const CARDS = [
  { id: 'home', words: 'home', surface: 'black', fontSize: 92, box: bottom, maxWidth: 820, breakBeforeLit: true,
    still: { file: `${KIT}/page-23-img1-2400x1350.jpg`, height: 630, top: 0, right: -140, feather: { left: 260 } } },
  { id: 'how-it-works', words: 'how-it-works', surface: 'black', fontSize: 68, box: top, maxWidth: 760,
    still: { file: `${KIT}/page-21-img1-2400x1350.jpg`, height: 600, top: 120, right: -60, feather: { left: 200, top: 140 } } },
  { id: 'demo', words: 'demo', surface: 'gradient', fontSize: 68, box: { top: gradientY(0.37, 60) }, maxWidth: 1080 },
  { id: 'app', words: 'app', surface: 'black', fontSize: 72, box: bottom, maxWidth: 640,
    still: { file: `${KIT}/page-04-img1-1400x1750.jpg`, height: 760, top: 40, right: 60, feather: { left: 140 } } },
  { id: 'adapter', words: 'adapter', surface: 'black', fontSize: 64, box: bottom, maxWidth: 520,
    still: { file: `${KIT}/page-12-img1-1400x1750.jpg`, height: 788, top: -60, right: 0, feather: { left: 220 } } },
  { id: 'compatibility', words: 'compatibility', surface: 'black', fontSize: 60, box: top, maxWidth: 680,
    still: { file: `${KIT}/page-03-img1-2400x1350.jpg`, height: 675, top: -22, right: -60 } },
  { id: 'guide', words: 'guide', surface: 'black', fontSize: 88, box: bottom, maxWidth: 1080 },
  { id: 'obd2', words: 'obd2', surface: 'black', fontSize: 88, box: bottom, maxWidth: 560, readout: { figure: 'P0420' } },
  { id: 'support', words: 'support', surface: 'black', fontSize: 88, box: bottom, maxWidth: 1080 },
  // 06 rendered only the English About card. The Malay line needs 44 px to stay within three lines and 600 px.
  { id: 'about', words: 'about', surface: 'black', fontSize: { en: 56, ms: 44 }, box: bottom, maxWidth: 600,
    still: { file: `${KIT}/page-01-img1-2400x1350.jpg`, height: 630, top: 0, right: -260, feather: { left: 300 } } },
  { id: 'legal', words: 'legal', surface: 'black', fontSize: 88, box: bottom, maxWidth: 1080 },
];

/** The line, lit phrase and label for a card in a language, from the words (or a --lines file). */
export function lineFor(card, lang, { root = ROOT, lines = null } = {}) {
  if (lines) {
    const l = lines?.[lang]?.[card.id];
    return l ? { line: l.line, lit: l.lit ?? null, label: l.label ?? null } : null;
  }
  const file = path.join(root, 'src', 'content', lang, `${card.words}.js`);
  if (!fs.existsSync(file)) return null;
  const { value } = parseWords(fs.readFileSync(file, 'utf8'), file);
  const meta = value?.meta ?? {};
  if (typeof meta.ogLine !== 'string' || !meta.ogLine.trim()) return null;
  return { line: meta.ogLine, lit: meta.ogLit ?? null, label: meta.ogLabel ?? null };
}

/** Problems with a card's words before rendering (06 §8.1 "never on a card"). */
export function lineProblems(card, words) {
  const out = [];
  const { line, lit, label } = words;
  if (/[{}]/.test(line)) out.push('a share card line is plain words: no tokens');
  if (/[\u2013\u2014]|\s-\s/.test(line)) out.push('no dashes on a card');
  if (/\bRM\s?\d|\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Januari|Februari|Mac|Mei|Jun|Julai|Ogos|Oktober|Disember)\b/i.test(line)) out.push('no price or date on a card (D1)');
  if (/\b(?:Scan now|AI|Live)\b/.test(line) || /health score/i.test(line)) out.push('"Scan now", "AI", "Live" and health scores never go on a card');
  if (lit && !line.includes(lit)) out.push(`the lit phrase "${lit}" is not part of the line`);
  if (lit && card.surface === 'gradient') out.push('the gradient card is all white: no lit phrase');
  if (card.readout && !label) out.push('the obd2 card needs meta.ogLabel (the readout label)');
  return out;
}

function chromium() {
  const require = createRequire(path.join(ROOT, 'tools', 'package.json'));
  try {
    return require('playwright-core').chromium;
  } catch {
    throw new Error('playwright-core is not installed: run npm --prefix tools install');
  }
}

export async function renderCards({ root = ROOT, outDir = path.join(root, 'public', 'og'), only = [], lines = null, log = console } = {}) {
  const fileUrl = (p) => pathToFileURL(path.join(root, p)).href;
  const fonts = [
    { url: fileUrl('src/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2'), range: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
    { url: fileUrl('src/assets/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2'), range: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF' },
  ];
  const logos = {
    black: fileUrl('docs/revamp/brand-kit/vectors/byki-logo-reversed.svg'),
    gradient: fileUrl('docs/revamp/brand-kit/vectors/byki-logo-on-gradient-white.svg'),
  };
  const gradientLogo = gradientPoint(0.457, 56);
  const cards = only.length ? CARDS.filter((c) => only.includes(c.id)) : CARDS;
  const missing = [];
  const problems = [];
  const written = [];
  const jobs = [];
  for (const lang of ['en', 'ms']) {
    for (const card of cards) {
      const words = lineFor(card, lang, { root, lines });
      if (!words) {
        missing.push(`${lang}/${card.id}`);
        continue;
      }
      const issues = lineProblems(card, words);
      if (issues.length) {
        problems.push(...issues.map((i) => `${lang}/${card.id}: ${i}`));
        continue;
      }
      jobs.push({ lang, card, words });
    }
  }
  if (jobs.length) {
    const browser = await chromium().launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
      for (const { lang, card, words } of jobs) {
        await page.goto(pathToFileURL(path.join(root, 'tools', 'og', 'template.html')).href);
        const result = await page.evaluate((c) => window.renderCard(c), {
          lang,
          surface: card.surface,
          fonts,
          logo: card.surface === 'gradient' ? { url: logos.gradient, ...gradientLogo } : { url: logos.black, ...black },
          still: card.still ? { ...card.still, url: fileUrl(card.still.file) } : null,
          line: words.line,
          lit: words.lit,
          breakBeforeLit: Boolean(card.breakBeforeLit && words.lit),
          readout: card.readout ? { figure: card.readout.figure, label: words.label } : null,
          fontSize: typeof card.fontSize === 'object' ? card.fontSize[lang] : card.fontSize,
          maxWidth: card.maxWidth,
          box: card.box,
        });
        if (!result.fontsLoaded) problems.push(`${lang}/${card.id}: Plus Jakarta Sans did not load`);
        if (result.overflow) {
          problems.push(`${lang}/${card.id}: the line runs ${result.lines} lines or leaves the safe box (${JSON.stringify(result.box)})`);
          continue;
        }
        const jpeg = await page.screenshot({ type: 'jpeg', quality: QUALITY, clip: { x: 0, y: 0, ...SIZE } });
        if (jpeg.length > MAX_BYTES) {
          problems.push(`${lang}/${card.id}: ${jpeg.length.toLocaleString('en-US')} B, over ${MAX_BYTES.toLocaleString('en-US')} B`);
          continue;
        }
        const out = path.join(outDir, lang, `${card.id}.jpg`);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, jpeg);
        written.push(`${path.relative(root, out).split(path.sep).join('/')} (${jpeg.length.toLocaleString('en-US')} B, ${result.lines} line${result.lines === 1 ? '' : 's'})`);
        if (log) log.log(`  wrote  ${written[written.length - 1]}`);
      }
    } finally {
      await browser.close();
    }
  }
  return { written, missing, problems };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const value = (flag) => {
    const k = args.indexOf(flag);
    return k === -1 ? null : args[k + 1];
  };
  const outArg = value('--out');
  const linesArg = value('--lines');
  const only = args.filter((a, k) => !a.startsWith('--') && args[k - 1] !== '--out' && args[k - 1] !== '--lines');
  try {
    const r = await renderCards({
      outDir: outArg ? path.resolve(outArg) : undefined,
      only,
      lines: linesArg ? JSON.parse(fs.readFileSync(linesArg, 'utf8')) : null,
    });
    for (const p of r.problems) console.error(`  problem  ${p}`);
    if (r.missing.length) console.error(`  missing  no meta.ogLine yet for ${r.missing.join(', ')} (the page builders add it to the words)`);
    console.log(`og: wrote ${r.written.length} card${r.written.length === 1 ? '' : 's'}${r.missing.length ? `, ${r.missing.length} missing` : ''}${r.problems.length ? `, ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}` : ''}.`);
    process.exitCode = r.problems.length || r.missing.length ? 1 : 0;
  } catch (err) {
    console.error(`og: ${err.message}`);
    process.exitCode = 1;
  }
}
