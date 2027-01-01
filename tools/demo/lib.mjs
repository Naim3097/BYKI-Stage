// Shared helpers for the demo tools (07 §8.3; 04 §3.1, §8, §13, §14). Owner: the demo builder.
//   - strip(block): one language of src/demo/sample-data.json without meta and without every block whose
//     gate (or option) is off, as the visitor downloads it;
//   - wordsSource(...): that data as a strict words module (07 §6.2), so the router preloads one language
//     and tools/vite/content.mjs fills its {fact:} tokens at build time;
//   - teaserExtract(...): the few fields Home's kit rows and code card need (ruling C6);
//   - J1979 decoding for the data checks (04 §8.2, T2) and a WOFF2 cmap reader for the font check (07 §8.3).
// Node built-ins only, plus the repository's own tools.
import fs from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

export const SOURCE = 'src/demo/sample-data.json';
export const TEASER = 'src/demo/teaser.json';
export const FONT = 'src/demo/inter-demo.woff2';
export const FONT_SOURCE = 'tools/demo/fonts/Inter-Variable.woff2';
export const LANGS = ['en', 'ms'];
export const wordsFile = (lang) => `src/content/${lang}/demo.js`;

/** Keys of the words module that are kept by hand; everything else is written from the sample data. */
export const HAND_KEPT = ['meta', 'ui'];

/** Symbols the phone composes at run time (04 §11): no-break space, minus sign, plus, the separators. */
export const EXTRA_CHARS = '0123456789 \u00A0\u2212+-.,:%°·±’()/';

const clone = (v) => JSON.parse(JSON.stringify(v));

/** Reads the sample data from a root. */
export function readSource(root) {
  return JSON.parse(fs.readFileSync(path.join(root, SOURCE), 'utf8'));
}

/**
 * One language without meta and without blocks whose gate is false (04 §3.1, §8.4). Option liveData off
 * removes the Live Data words, which no step shows.
 */
export function strip(block) {
  const d = clone(block);
  const g = d.gates ?? {};
  delete d.meta;
  if (!g.freezeFrame) delete d.freezeFrame;
  if (!g.readiness) delete d.readiness;
  if (!g.unknownCode) delete d.unknownCode;
  if (!g.adapterWords) delete d.adapterWords;
  if (!g.whenSet) for (const c of d.codes ?? []) delete c.whenSet;
  if (!g.classicPin && d.branches?.notFound) delete d.branches.notFound.pin;
  if (Array.isArray(d.systems)) d.systems = d.systems.filter((s) => !s.gate || g[s.gate]);
  if (!d.options?.liveData && d.screens) delete d.screens.live;
  return d;
}

// ---------------------------------------------------------------- Words module writer (07 §6.2)

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const quote = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}'`;
const keyOf = (k) => (IDENT.test(k) ? k : quote(k));

function literal(v, indent) {
  if (v === null) return 'null';
  if (typeof v === 'string') return quote(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`not a finite number: ${v}`);
    return String(v);
  }
  if (typeof v === 'boolean') return String(v);
  const pad = '  '.repeat(indent + 1);
  const end = '  '.repeat(indent);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    const flat = v.every((x) => x === null || typeof x !== 'object');
    const one = `[${v.map((x) => literal(x, indent + 1)).join(', ')}]`;
    if (flat && one.length + indent * 2 < 110) return one;
    return `[\n${v.map((x) => `${pad}${literal(x, indent + 1)},`).join('\n')}\n${end}]`;
  }
  const entries = Object.entries(v);
  if (!entries.length) return '{}';
  return `{\n${entries.map(([k, x]) => `${pad}${keyOf(k)}: ${literal(x, indent + 1)},`).join('\n')}\n${end}}`;
}

/** The words module text: a header, the hand-kept keys, then the generated data. */
export function wordsSource(lang, handKept, data) {
  const name = lang === 'en' ? 'English' : 'Malay';
  const head = [
    `// Words for /demo (${name}). Owner: the demo builder.`,
    '// meta and ui are kept by hand. Every other key is written by tools/demo/build-data.mjs from',
    '// src/demo/sample-data.json (without its meta and without the blocks whose gate is off, 04 §3.1): edit',
    '// the sample data, then run `node tools/demo/build-data.mjs`. npm run check fails while this file is out of date.',
    lang === 'ms' ? '// Malay lines are drafts for a native speaker [NR] (03b §8).' : null,
  ].filter(Boolean).join('\n');
  const body = {};
  for (const k of HAND_KEPT) if (handKept[k] !== undefined) body[k] = handKept[k];
  for (const [k, v] of Object.entries(data)) {
    if (HAND_KEPT.includes(k)) throw new Error(`the sample data has a key "${k}", which the words module keeps by hand`);
    body[k] = v;
  }
  return `${head}\nexport default ${literal(body, 0)};\n`;
}

// ---------------------------------------------------------------- Facts (the same fill as tools/vite/content.mjs)

/** Map of fact id to { en, ms, status } from a root's facts.js and site.config.js. */
export async function loadFacts(root) {
  const { resolveFacts } = await import(pathToFileURL(path.join(root, 'tools', 'vite', 'content.mjs')).href);
  const stamp = (f) => `${pathToFileURL(f).href}?t=${fs.statSync(f).mtimeMs}`;
  const { facts } = await import(stamp(path.join(root, 'src', 'content', 'facts.js')));
  const { site } = await import(stamp(path.join(root, 'src', 'site.config.js')));
  return resolveFacts(facts, site);
}

/** A copy of `data` with every {fact:id} filled for `lang` (an empty fact makes the string null). */
export async function fill(root, data, lang, factsMap) {
  const { fillFacts } = await import(pathToFileURL(path.join(root, 'tools', 'vite', 'content.mjs')).href);
  return fillFacts(data, lang, factsMap ?? await loadFacts(root), `${SOURCE} ${lang}`);
}

// ---------------------------------------------------------------- Home teaser extract (ruling C6; 04 §13)

const signedText = (n, plus) => (n < 0 ? `\u2212${Math.abs(n)}` : plus && n > 0 ? `+${n}` : String(n));

/** The kit rows of #scan and the code card of #understand, both languages, facts filled. */
export function teaserExtract(filled) {
  const out = {};
  for (const lang of LANGS) {
    const d = filled[lang];
    const other = filled[lang === 'en' ? 'ms' : 'en'];
    const sys = (id) => d.systems.find((s) => s.id === id);
    const reading = (id) => d.readings.find((r) => r.id === id);
    const row = (id) => {
      const s = sys(id);
      const r = reading(s.reading);
      return { title: s.name, value: `${signedText(r.value, id === 'fuel')}\u00A0${d.units[r.unit]}`, dot: s.dot === 'green' ? 'ok' : 'bad' };
    };
    const engine = sys('engine');
    const code = d.codes[0];
    out[lang] = {
      sample: d.label.phone,
      scan: {
        label: d.teaser.resultsLabel,
        rows: [{ title: d.words.faultCodes, value: engine.valueText, dot: 'bad' }, row('cooling'), row('battery'), row('fuel')],
        caption: d.teaser.caption,
      },
      understand: {
        label: d.teaser.codeLabel,
        code: code.code,
        say: code.rowTitle,
        other: other.codes[0].rowTitle,
        caption: d.teaser.codeCaption,
      },
      cta: d.teaser.cta,
      fullCheck: d.teaser.fullCheck,
    };
  }
  return out;
}

// ---------------------------------------------------------------- SAE J1979 (04 §8.2)

const bytes = (raw) => String(raw).trim().split(/\s+/).map((h) => parseInt(h, 16));

/** Mode 01 or 02 PID formulas used by the sample data. Returns a number, a word, or null if unknown. */
export function pidValue(pid, data) {
  const [A, B] = data;
  switch (pid) {
    case 0x03: return A === 2 ? 'closed loop' : A === 1 ? 'open loop' : `status ${A}`;
    case 0x04: return (A * 100) / 255;
    case 0x05: return A - 40;
    case 0x06:
    case 0x07: return ((A - 128) * 100) / 128;
    case 0x0B: return A;
    case 0x0C: return (256 * A + B) / 4;
    case 0x0D: return A;
    case 0x0E: return A / 2 - 64;
    case 0x0F: return A - 40;
    case 0x11: return (A * 100) / 255;
    case 0x31: return 256 * A + B;
    case 0x42: return (256 * A + B) / 1000;
    default: return null;
  }
}

/** Decodes "41 05 80" or "42 05 00 83" into { mode, pid, value }; DTC replies into { mode, codes }. */
export function decode(raw) {
  const b = bytes(raw);
  const mode = b[0];
  if (mode === 0x43 || mode === 0x47 || mode === 0x4A) {
    const count = b[1];
    const codes = [];
    for (let i = 0; i < count; i += 1) {
      const hi = b[2 + i * 2];
      const lo = b[3 + i * 2];
      codes.push(`${'PCBU'[hi >> 6]}${(hi >> 4) & 3}${(hi & 15).toString(16).toUpperCase()}${lo.toString(16).toUpperCase().padStart(2, '0')}`);
    }
    return { mode, count, codes };
  }
  if (mode === 0x41) return { mode, pid: b[1], data: b.slice(2), value: pidValue(b[1], b.slice(2)) };
  if (mode === 0x42) return { mode, pid: b[1], frame: b[2], data: b.slice(3), value: pidValue(b[1], b.slice(3)) };
  return { mode, data: b.slice(1) };
}

/** PIDs 01 to 20 a "41 00 ..." bitmap reports as supported. */
export function supportedPids(raw) {
  const b = bytes(raw).slice(2, 6);
  const out = [];
  for (let i = 0; i < 32; i += 1) if (b[i >> 3] & (0x80 >> (i & 7))) out.push(i + 1);
  return out;
}

/** Light, stored-code count and complete monitors out of supported, from a "41 01 A B C D" reply. */
export function monitorStatus(raw) {
  const [A, B, C, D] = bytes(raw).slice(2);
  const spark = (B & 0x08) === 0;
  const contSupported = [0, 1, 2].filter((i) => B & (1 << i)).length;
  const contIncomplete = [4, 5, 6].filter((i) => B & (1 << i)).length;
  const bits = [0, 1, 2, 3, 4, 5, 6, 7];
  const nonSupported = bits.filter((i) => C & (1 << i)).length;
  const nonIncomplete = bits.filter((i) => (C & (1 << i)) && (D & (1 << i))).length;
  const supported = contSupported + nonSupported;
  return { light: Boolean(A & 0x80), count: A & 0x7F, spark, supported, complete: supported - contIncomplete - nonIncomplete };
}

/** Rounds `exact` to the number of decimals `shown` has, then compares. */
export function sameAsShown(exact, shown) {
  if (typeof shown !== 'number') return false;
  const dec = (String(shown).split('.')[1] ?? '').length;
  return Number(exact.toFixed(dec)) === shown;
}

// ---------------------------------------------------------------- WOFF2: the characters a font maps (07 §8.3)

const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

/** The set of code points a WOFF2 font's cmap maps to a glyph other than 0. */
export function woff2CodePoints(buf) {
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a WOFF2 file');
  const numTables = buf.readUInt16BE(12);
  const compressed = buf.readUInt32BE(20);
  let p = 48;
  const base128 = () => {
    let v = 0;
    for (let i = 0; i < 5; i += 1) {
      const b = buf[p++];
      v = v * 128 + (b & 0x7F);
      if (!(b & 0x80)) return v;
    }
    throw new Error('bad UIntBase128');
  };
  const tables = [];
  for (let i = 0; i < numTables; i += 1) {
    const flags = buf[p++];
    let tag = TAGS[flags & 0x3F];
    if ((flags & 0x3F) === 63) { tag = buf.toString('latin1', p, p + 4); p += 4; }
    const version = flags >> 6;
    const orig = base128();
    const transformed = (tag === 'glyf' || tag === 'loca') ? version === 0 : version !== 0;
    const length = transformed ? base128() : orig;
    tables.push({ tag, length });
  }
  const data = brotliDecompressSync(buf.subarray(p, p + compressed));
  let off = 0;
  let cmap = null;
  for (const t of tables) {
    if (t.tag === 'cmap') cmap = data.subarray(off, off + t.length);
    off += t.length;
  }
  if (!cmap) throw new Error('no cmap table');
  const out = new Set();
  const n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i += 1) {
    const platform = cmap.readUInt16BE(4 + i * 8);
    const encoding = cmap.readUInt16BE(6 + i * 8);
    const at = cmap.readUInt32BE(8 + i * 8);
    const format = cmap.readUInt16BE(at);
    if (!((platform === 3 && (encoding === 1 || encoding === 10)) || platform === 0)) continue;
    if (format === 4) {
      const segX2 = cmap.readUInt16BE(at + 6);
      const seg = segX2 / 2;
      const ends = at + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let s = 0; s < seg; s += 1) {
        const end = cmap.readUInt16BE(ends + s * 2);
        const start = cmap.readUInt16BE(starts + s * 2);
        const delta = cmap.readInt16BE(deltas + s * 2);
        const ro = cmap.readUInt16BE(ranges + s * 2);
        for (let c = start; c <= end && c !== 0xFFFF; c += 1) {
          let g;
          if (ro === 0) g = (c + delta) & 0xFFFF;
          else {
            const gi = ranges + s * 2 + ro + (c - start) * 2;
            g = cmap.readUInt16BE(gi);
            if (g) g = (g + delta) & 0xFFFF;
          }
          if (g) out.add(c);
        }
      }
    } else if (format === 12) {
      const groups = cmap.readUInt32BE(at + 12);
      for (let k = 0; k < groups; k += 1) {
        const g0 = at + 16 + k * 12;
        const start = cmap.readUInt32BE(g0);
        const end = cmap.readUInt32BE(g0 + 4);
        const glyph = cmap.readUInt32BE(g0 + 8);
        for (let c = start; c <= end; c += 1) if (glyph + (c - start)) out.add(c);
      }
    }
  }
  return out;
}

/** Every string leaf of a value. */
export function stringsOf(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => stringsOf(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => stringsOf(x, out));
  return out;
}

/** The characters the phone can show: every string of the visitor's data in both languages, plus EXTRA_CHARS. */
export function phoneChars(filledByLang) {
  const set = new Set(EXTRA_CHARS);
  // What is drawn, as src/components/Text.jsx draws it: a [label](/path) link shows its label, **strong** its words
  // (the iPhone tester link in {fact:app.iphone}, the owner, 1 January 2027, item 11), and {name} tokens are filled.
  const shown = (s) => s.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\{[A-Za-z][A-Za-z0-9]*\}/g, '');
  for (const lang of LANGS) for (const s of stringsOf(filledByLang[lang])) for (const ch of shown(s)) set.add(ch);
  return [...set].filter((c) => c !== '\n').sort();
}
