// The demo check (04 §3.1, §8, §11, §14; 07 §6.5, §8.3; rulings C3, C4, C5). Owner: the demo builder.
// Part of npm run check. It reads src/demo/sample-data.json and fails on:
//   parity    T1: en and ms differ in keys, key order, array lengths, numbers, booleans, technical strings
//             (ids, PIDs, raw replies, codes, statuses, units) or {name} and {fact:} tokens;
//   j1979     T2: a raw reply that does not decode to the value shown (04 §8.2), DTC bytes that do not give
//             the codes, a 0100 bitmap without a PID the data uses (or with PID 10), a 0101 reply that does
//             not give the light, the count and 8 of 8, or a freeze frame without 11 rows and its total;
//   traces    a trace outside its normal band, not ending on the value, or a "Held between" line that does
//             not quote its minimum and maximum;
//   timing    the sped-up check not lasting demoCheckSeconds, or the "8 seconds" and "3 seconds" text not
//             matching the timing;
//   text      T3: an em dash, en dash, spaced hyphen, double hyphen or straight apostrophe;
//   banned    T4: RM amounts, score, health, probability, "detected your", STOP DRIVING, guarantee, car makes,
//             warranty, OBDII (and their Malay forms);
//   car       T5: a car name that names a make, or a caption that does not match car.named;
//   decoder   T19 (in part): a code readCode() (src/data/obd2.js) cannot read, or decoder rows whose
//             characters are not its system, second, third and last characters. The rows' words are compared
//             with the obd2 page's decoder words once that page has them;
//   units     a reading without a space before its unit ("12.4V");
//   rulings   C4 and C5: label.sticky or the picture's alt and caption back in the data, the scope's phone row
//             without {fact:app.phone} and {fact:app.iphone}, the Malay closing line not ruling 15's
//             sentence, the simulation label missing a part, or Ask a mechanic called free or a partner workshop;
//   generated the words modules or the teaser extract out of date (tools/demo/build-data.mjs);
//   size      the visitor's data over 8,000 B gzip in a language (04 §11);
//   font      a character of the data missing from src/demo/inter-demo.woff2 (07 §8.3);
//   bluetooth navigator.bluetooth anywhere in the demo's code (10 F9 rule 2).
// Warnings: exceptions for the demo's files in tools/check_content.allow.mjs (read here too, ruling C3)
// whose key no longer exists.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ROOT, isMain, walk, rel } from './lib/files.mjs';
import { readCode } from '../src/data/obd2.js';
import { dashes } from './check_content.rules.mjs';
import {
  readSource, strip, loadFacts, fill, LANGS, FONT, decode, supportedPids, monitorStatus, sameAsShown,
  woff2CodePoints, phoneChars,
} from './demo/lib.mjs';

const RULE15_MS = 'Anda dan mekanik anda bermula dengan maklumat yang sama.';
const MAKES = ['Proton', 'Perodua', 'Saga', 'Myvi', 'Axia', 'Bezza', 'Persona', 'Honda', 'Toyota', 'Nissan', 'Mazda', 'Mitsubishi', 'Hyundai', 'Kia', 'BMW', 'Mercedes', 'Volkswagen', 'VW', 'Ford', 'Suzuki', 'Subaru', 'Isuzu', 'Lexus', 'Audi', 'Peugeot', 'Chery', 'Geely', 'BYD', 'Volvo', 'Renault', 'Chevrolet'];
const BANNED = [
  { re: /\bRM\s?\d/u, label: 'an RM amount' },
  { re: /\bscores?\b|\bskor\b/iu, label: 'a score' },
  { re: /\bhealth\b|\bkesihatan\b/iu, label: 'health' },
  { re: /\bprobabilit(?:y|ies)\b|\bkebarangkalian\b/iu, label: 'a probability' },
  { re: /\bdetected your\b|\bmengesan kereta anda\b/iu, label: '"detected your"' },
  { re: /\bstop driving\b|\bberhenti memandu\b/iu, label: 'STOP DRIVING' },
  { re: /\bguarantee[ds]?\b|\bdijamin\b|\bjaminan\b/iu, label: 'a guarantee' },
  { re: /\bwarrant(?:y|ies)\b|\bwaranti\b/iu, label: 'warranty' },
  { re: /\bOBD-?II\b/u, label: 'OBDII' },
  { re: new RegExp(`\\b(?:${MAKES.join('|')})\\b`, 'u'), label: 'a car make' },
];
const UNIT_GLUED = /\d(?:°C|V\b|%|rpm\b|kPa\b|km\/h|km\b)/u;
const TOKEN = /\{(?:fact:[a-z0-9.]+|[A-Za-z][A-Za-z0-9]*)\}/giu;
// Keys whose strings are technical: the same in both languages (T1).
const TECHNICAL = [
  /^adapter\.(name|link)$/, /^units\.(?!speed$)/, /^vehicle\.(fuel|protocol|protocolCode)$/, /^ranges\./,
  /^readings\[\d+\]\.(id|pid|unit|raw)/, /^codes\[\d+\]\.(code|status|dot|raw|standardTitle)$/,
  /^systems\[\d+\]\.(id|gate|reading|range|dot)$/, /^page\.steps\[\d+\]\.id$/, /^freezeFrame\.(code|rows\[\d+\]\.(unit|raw))/,
  /^readiness\.raw/, /^unknownCode\.code$/, /^adapterWords\.groups\[\d+\]\.rows\[\d+\]\[[01]\]$/,
  /^page\.carControl\.options\[\d+\]\[0\]$/, /^page\.compare\.options\[\d+\]\[0\]$/, /^page\.next\.actions\[\d+\]\[0\]$/,
];

const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'list' : typeof v);
const leaves = (v, p = '', out = []) => {
  if (v !== null && typeof v === 'object') {
    if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${p}[${i}]`, out));
    else for (const [k, x] of Object.entries(v)) leaves(x, p ? `${p}.${k}` : k, out);
  } else out.push([p, v]);
  return out;
};
const nums = (s) => (String(s).replace(/\u2212/g, '-').match(/[+-]?\d+(?:\.\d+)?/g) || []).map(Number);

/** T1: the two languages side by side. */
export function checkParity(en, ms) {
  const out = [];
  const walkBoth = (a, b, p) => {
    if (kind(a) !== kind(b)) return out.push(`[parity] ${p || '(root)'}: ${kind(a)} in English, ${kind(b)} in Malay`);
    if (kind(a) === 'list') {
      if (a.length !== b.length) out.push(`[parity] ${p}: ${a.length} items in English, ${b.length} in Malay`);
      return a.slice(0, b.length).forEach((x, i) => walkBoth(x, b[i], `${p}[${i}]`));
    }
    if (kind(a) === 'object') {
      const ka = Object.keys(a);
      const kb = Object.keys(b);
      if (ka.join('|') !== kb.join('|')) {
        const only = (x, y) => x.filter((k) => !y.includes(k));
        if (only(ka, kb).length || only(kb, ka).length) out.push(`[parity] ${p || '(root)'}: keys differ (only in English: ${only(ka, kb).join(', ') || 'none'}; only in Malay: ${only(kb, ka).join(', ') || 'none'})`);
        else out.push(`[parity] ${p || '(root)'}: the keys are in a different order`);
      }
      return ka.filter((k) => k in b).forEach((k) => walkBoth(a[k], b[k], p ? `${p}.${k}` : k));
    }
    if (kind(a) === 'string') {
      const ta = (a.match(TOKEN) || []).sort().join(' ');
      const tb = (b.match(TOKEN) || []).sort().join(' ');
      if (ta !== tb) out.push(`[parity] ${p}: tokens differ (English ${ta || 'none'}, Malay ${tb || 'none'})`);
      if (TECHNICAL.some((re) => re.test(p)) && a !== b) out.push(`[parity] ${p}: a technical string differs ("${a}" and "${b}")`);
      return undefined;
    }
    if (a !== b) out.push(`[parity] ${p}: ${JSON.stringify(a)} in English, ${JSON.stringify(b)} in Malay`);
    return undefined;
  };
  walkBoth(en, ms, '');
  return out;
}

/** T2 and the traces, timing, text, banned, car, units and ruling checks for one language. */
export function checkLanguage(d, lang) {
  const out = [];
  const where = (k) => `${lang}.${k}`;
  const reading = (id) => d.readings?.find((r) => r.id === id);

  // ---- J1979 (04 §8.2)
  for (const r of d.readings ?? []) {
    const parts = (r.raw ?? []).map(decode);
    if (!parts.length || parts.some((x) => x.mode !== 0x41)) { out.push(`[j1979] ${where(`readings.${r.id}`)}: raw ${JSON.stringify(r.raw)} is not a mode 01 reply`); continue; }
    const pids = r.pid.split('+').map((x) => parseInt(x, 16));
    parts.forEach((x, i) => { if (x.pid !== pids[i]) out.push(`[j1979] ${where(`readings.${r.id}`)}: raw ${r.raw[i]} answers PID ${x.pid.toString(16)}, not ${r.pid}`); });
    if (parts.length === 2) {
      if (!sameAsShown(parts[0].value, r.short)) out.push(`[j1979] ${where(`readings.${r.id}.short`)}: ${r.raw[0]} gives ${parts[0].value.toFixed(3)}, shown ${r.short}`);
      if (!sameAsShown(parts[1].value, r.long)) out.push(`[j1979] ${where(`readings.${r.id}.long`)}: ${r.raw[1]} gives ${parts[1].value.toFixed(3)}, shown ${r.long}`);
      if (!sameAsShown(parts[0].value + parts[1].value, r.value)) out.push(`[j1979] ${where(`readings.${r.id}.value`)}: the trims add up to ${(parts[0].value + parts[1].value).toFixed(3)}, shown ${r.value}`);
    } else if (typeof parts[0].value !== 'number' || !sameAsShown(parts[0].value, r.value)) {
      out.push(`[j1979] ${where(`readings.${r.id}.value`)}: ${r.raw[0]} gives ${parts[0].value}, shown ${r.value}`);
    }
  }
  const byStatus = { confirmed: 0x43, pending: 0x47, permanent: 0x4A };
  for (const c of d.codes ?? []) {
    const x = decode(c.raw);
    if (x.mode !== byStatus[c.status]) out.push(`[j1979] ${where(`codes.${c.code}.raw`)}: mode ${x.mode?.toString(16)} does not fit status "${c.status}"`);
    if (!x.codes?.includes(c.code)) out.push(`[j1979] ${where(`codes.${c.code}.raw`)}: ${c.raw} gives ${x.codes?.join(', ') || 'no code'}, not ${c.code}`);
  }
  const v = d.vehicle ?? {};
  const count = (s) => (d.codes ?? []).filter((c) => c.status === s).length;
  if (v.confirmedCodes !== count('confirmed')) out.push(`[j1979] ${where('vehicle.confirmedCodes')}: ${v.confirmedCodes}, but the data has ${count('confirmed')} confirmed codes`);
  if (v.pendingCodes !== count('pending')) out.push(`[j1979] ${where('vehicle.pendingCodes')}: ${v.pendingCodes}, but the data has ${count('pending')} pending codes`);
  if (v.voltsRunning !== reading('voltage')?.value) out.push(`[j1979] ${where('vehicle.voltsRunning')}: ${v.voltsRunning}, but the voltage reading is ${reading('voltage')?.value}`);
  const rows = (d.adapterWords?.groups ?? []).flatMap((g) => g.rows);
  const reply = (req) => rows.find((r) => r[0] === req)?.[1];
  if (rows.length) {
    const bitmap = reply('0100');
    if (bitmap) {
      const sup = supportedPids(bitmap);
      const used = [...new Set([1, 3, ...(d.readings ?? []).flatMap((r) => r.pid.split('+').map((x) => parseInt(x, 16))), ...(d.freezeFrame?.rows ?? []).map((r) => decode(r.raw).pid)])].filter((p) => p <= 0x20);
      for (const p of used) if (!sup.includes(p)) out.push(`[j1979] ${where('adapterWords')}: the 0100 bitmap does not include PID ${p.toString(16).padStart(2, '0').toUpperCase()}, which the data uses`);
      if (sup.includes(0x10)) out.push(`[j1979] ${where('adapterWords')}: the 0100 bitmap includes PID 10 (MAF), which the car does not have`);
    }
    const mon = reply('0101');
    if (mon) {
      const s = monitorStatus(mon);
      if (s.light !== Boolean(v.checkEngineLight)) out.push(`[j1979] ${where('adapterWords')}: 0101 gives the light ${s.light ? 'on' : 'off'}`);
      if (s.count !== v.confirmedCodes) out.push(`[j1979] ${where('adapterWords')}: 0101 gives ${s.count} stored codes, the vehicle ${v.confirmedCodes}`);
      if (!s.spark) out.push(`[j1979] ${where('adapterWords')}: 0101 says compression ignition, but the car is petrol`);
      if (d.readiness && !String(d.readiness.count).includes(String(s.complete))) out.push(`[j1979] ${where('readiness.count')}: 0101 gives ${s.complete} of ${s.supported} complete`);
    }
    if (reply('ATDPN') && reply('ATDPN') !== v.protocolCode) out.push(`[j1979] ${where('adapterWords')}: ATDPN replies ${reply('ATDPN')}, the vehicle's protocol code is ${v.protocolCode}`);
    for (const req of ['03', '07', '0A']) {
      const r = reply(req);
      if (!r) continue;
      const x = decode(r);
      const want = (d.codes ?? []).filter((c) => byStatus[c.status] === x.mode).map((c) => c.code).join(',');
      if (x.codes.join(',') !== want) out.push(`[j1979] ${where('adapterWords')}: ${req} replies ${x.codes.join(',') || 'no code'}, the data has ${want || 'none'}`);
    }
    for (const r of rows) {
      if (!/^01[0-9A-F]{2}$/.test(r[0]) || ['0100', '0101'].includes(r[0])) continue;
      const x = decode(r[1]);
      const shown = (d.readings ?? []).find((rd) => rd.raw.includes(r[1]));
      if (!shown) out.push(`[j1979] ${where('adapterWords')}: ${r[0]} replies ${r[1]}, which no reading shows`);
      else if (x.pid !== parseInt(r[0].slice(2), 16)) out.push(`[j1979] ${where('adapterWords')}: ${r[0]} is answered by PID ${x.pid}`);
    }
  }
  if (d.readiness?.raw) {
    for (const r of d.readiness.raw) {
      const x = decode(r);
      if (x.pid === 0x31 && x.value !== v.distanceSinceClearedKm) out.push(`[j1979] ${where('readiness.raw')}: ${r} gives ${x.value} km, the vehicle ${v.distanceSinceClearedKm}`);
    }
  }
  if (d.freezeFrame) {
    const ff = d.freezeFrame.rows ?? [];
    if (ff.length !== 11) out.push(`[j1979] ${where('freezeFrame.rows')}: ${ff.length} rows, not 11`);
    let trim = 0;
    for (const r of ff) {
      const x = decode(r.raw);
      if (x.mode !== 0x42) { out.push(`[j1979] ${where('freezeFrame')}: ${r.raw} is not a mode 02 reply`); continue; }
      if (typeof r.value === 'number' && !sameAsShown(x.value, r.value)) out.push(`[j1979] ${where('freezeFrame')}: ${r.raw} gives ${x.value}, shown ${r.value}`);
      if (x.pid === 0x06 || x.pid === 0x07) trim += x.value;
    }
    const total = Math.round(trim);
    if (!nums(d.freezeFrame.thenAndNow).includes(total)) out.push(`[j1979] ${where('freezeFrame.thenAndNow')}: the stored trims add up to ${total} %, which the line does not say`);
  }

  // ---- Traces (04 §8.3)
  const traces = d.traces ?? {};
  for (const id of Object.keys(traces).filter((k) => Array.isArray(traces[k]))) {
    const t = traces[id];
    const r = reading(id);
    const sys = (d.systems ?? []).find((s) => s.reading === id);
    const band = d.ranges?.[sys?.range ?? id];
    if (!r || !band) { out.push(`[traces] ${where(`traces.${id}`)}: no reading or range for this trace`); continue; }
    if (t[t.length - 1] !== r.value) out.push(`[traces] ${where(`traces.${id}`)}: ends on ${t[t.length - 1]}, the reading shows ${r.value}`);
    if (t.some((x) => x < band.normalMin || x > band.normalMax)) out.push(`[traces] ${where(`traces.${id}`)}: leaves the normal band ${band.normalMin} to ${band.normalMax}`);
    if (sys?.line) {
      const n = nums(sys.line);
      const min = Math.min(...t);
      const max = Math.max(...t);
      if (!n.includes(min) || !n.includes(max)) out.push(`[traces] ${where(`systems.${sys.id}.line`)}: "${sys.line}" does not quote the trace's ${min} and ${max}`);
    }
  }

  // ---- Timing (04 §5.6; T2)
  const tm = d.timing ?? {};
  if (tm.codesMs + 7 * tm.tickMs !== tm.demoCheckSeconds * 1000) out.push(`[timing] ${where('timing')}: codes ${tm.codesMs} ms plus 7 ticks of ${tm.tickMs} ms is not ${tm.demoCheckSeconds} s`);
  if (tm.watchMs !== 7 * tm.tickMs) out.push(`[timing] ${where('timing.watchMs')}: ${tm.watchMs} ms is not 7 ticks of ${tm.tickMs} ms`);
  const cap = d.page?.steps?.[2]?.caption ?? '';
  if (!nums(cap).includes(tm.demoCheckSeconds)) out.push(`[timing] ${where('page.steps[2].caption')}: "${cap}" does not say ${tm.demoCheckSeconds} seconds`);
  if (d.teaser?.speed && !nums(d.teaser.speed).includes(tm.teaserCheckMs / 1000)) out.push(`[timing] ${where('teaser.speed')}: "${d.teaser.speed}" does not say ${tm.teaserCheckMs / 1000} seconds`);

  // ---- Text, banned content and units (T3, T4)
  for (const [k, s] of leaves(d)) {
    if (typeof s !== 'string') continue;
    for (const dsh of dashes) if (dsh.pattern.test(s)) out.push(`[text] ${where(k)}: ${dsh.id} ("${s}")`);
    if (s.includes("'")) out.push(`[text] ${where(k)}: a straight apostrophe; write \u2019 ("${s}")`);
    const plain = s.replace(TOKEN, ' ');
    for (const b of BANNED) if (b.re.test(plain)) out.push(`[banned] ${where(k)}: ${b.label} ("${s}")`);
    if (UNIT_GLUED.test(plain)) out.push(`[units] ${where(k)}: a reading without a space before its unit ("${s}")`);
  }

  // ---- The car (T5)
  const car = d.car ?? {};
  if (new RegExp(`\\b(?:${MAKES.join('|')})\\b`, 'iu').test(car.modelName ?? '')) out.push(`[car] ${where('car.modelName')}: names a make ("${car.modelName}")`);
  if (car.named !== false && car.named !== true) out.push(`[car] ${where('car.named')}: must be true or false`);
  if (!car.caption || !car.captionNamed) out.push(`[car] ${where('car')}: needs caption and captionNamed`);

  // ---- The decoder beside the open code (T19, in part)
  for (const [i, c] of (d.codes ?? []).entries()) {
    const r = readCode(c.code);
    if (!r) { out.push(`[decoder] ${where(`codes[${i}].code`)}: readCode() cannot read "${c.code}"`); continue; }
    const chars = [r.system, r.second, r.third, r.last];
    const rows = c.decoder ?? [];
    if (rows.length !== 4) out.push(`[decoder] ${where(`codes[${i}].decoder`)}: needs 4 rows (system, standard, area, fault), not ${rows.length}`);
    rows.slice(0, 4).forEach((row, j) => {
      if (row?.[0] !== chars[j]) out.push(`[decoder] ${where(`codes[${i}].decoder[${j}]`)}: "${row?.[0]}" should be "${chars[j]}", from readCode("${c.code}")`);
    });
    if (!r.standard) out.push(`[decoder] ${where(`codes[${i}].code`)}: ${c.code} is a maker code; the demo's decoder words say it is standard`);
  }

  // ---- Rulings C4 and C5
  const label = d.label ?? {};
  if ('sticky' in label) out.push(`[rulings] ${where('label.sticky')}: deleted by ruling C4, so the full label shows everywhere`);
  if (d.page && 'picture' in d.page) out.push(`[rulings] ${where('page.picture')}: the picture's alt and caption come from src/data/media.js (rulings C4, 18)`);
  const parts = lang === 'en' ? ['Simulation', 'Sample data', 'Not your car'] : ['Simulasi', 'Data contoh', 'Bukan kereta anda'];
  for (const p of parts) if (!String(label.stage ?? '').includes(p)) out.push(`[rulings] ${where('label.stage')}: the simulation label lacks "${p}" (04 §3.3; gate 12)`);
  const phoneRow = (d.page?.scope ?? []).find((r) => /\{fact:app\.phone\}/.test(r[1] ?? ''));
  if (!phoneRow || !/\{fact:app\.iphone\}/.test(phoneRow[1])) out.push(`[rulings] ${where('page.scope')}: the phone row takes {fact:app.phone} and {fact:app.iphone} (rulings C3, C4)`);
  if (lang === 'ms' && d.page?.closing?.line !== RULE15_MS) out.push(`[rulings] ms.page.closing.line: ruling 15's sentence is "${RULE15_MS}"`);
  for (const [k, s] of leaves({ ask: d.screens?.ask, askPoints: d.page?.next?.askPoints })) {
    if (typeof s === 'string' && /\bfree\b|\bpercuma\b|\bpartner\b|rakan kongsi/iu.test(s)) out.push(`[rulings] ${where(k)}: Ask a mechanic is not called free or a partner workshop until the owner confirms (ruling C5) ("${s}")`);
  }
  return out;
}

/** Every data rule on a parsed sample-data file: { en, ms }. */
export function checkData(source) {
  if (!source || typeof source !== 'object' || !source.en || !source.ms) return ['[parse] the data needs an "en" and an "ms" block'];
  return [...checkParity(source.en, source.ms), ...LANGS.flatMap((l) => checkLanguage(source[l], l))];
}

export async function checkDemo({ root = ROOT } = {}) {
  const problems = [];
  const warnings = [];
  let source;
  try {
    source = readSource(root);
  } catch (err) {
    return { problems: [`[parse] src/demo/sample-data.json: ${err.message}`], warnings, stats: {} };
  }
  problems.push(...checkData(source));

  // Generated files (07 §8.3)
  const { stale } = await import(pathToFileURL(path.join(root, 'tools', 'demo', 'build-data.mjs')).href);
  for (const f of await stale(root)) problems.push(`[generated] ${f} is out of date: run node tools/demo/build-data.mjs`);

  // What the visitor downloads, per language (04 §11), and the phone font (07 §8.3)
  const facts = await loadFacts(root);
  const filled = {};
  const stats = {};
  for (const lang of LANGS) {
    filled[lang] = await fill(root, strip(source[lang]), lang, facts);
    const gz = gzipSync(JSON.stringify(filled[lang]), { level: 6 }).length;
    stats[`data_${lang}`] = gz;
    if (gz > 8000) problems.push(`[size] the ${lang} data is ${gz.toLocaleString('en-US')} B gzip, over 8,000 B (04 §11)`);
  }
  const fontFile = path.join(root, FONT);
  if (!fs.existsSync(fontFile)) problems.push(`[font] ${FONT} is missing: run node tools/demo/subset-inter.mjs`);
  else {
    const have = woff2CodePoints(fs.readFileSync(fontFile));
    stats.font = fs.statSync(fontFile).size;
    const missing = phoneChars(filled).filter((c) => !have.has(c.codePointAt(0)));
    if (missing.length) problems.push(`[font] ${FONT} lacks ${missing.map((c) => `"${c}" U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(', ')}: run node tools/demo/subset-inter.mjs`);
  }

  // No Bluetooth code (10 F9 rule 2)
  const code = [...walk(path.join(root, 'src', 'demo'), (f) => /\.(?:jsx?|mjs)$/.test(f)), path.join(root, 'src', 'pages', 'Demo.jsx')].filter((f) => fs.existsSync(f));
  for (const f of code) if (/navigator\s*\.\s*bluetooth/.test(fs.readFileSync(f, 'utf8'))) problems.push(`[bluetooth] ${rel(f, root)}: navigator.bluetooth`);

  // The shared exceptions (ruling C3): entries for the demo's files whose key no longer exists
  const allowFile = path.join(root, 'tools', 'check_content.allow.mjs');
  const { allow = [] } = fs.existsSync(allowFile) ? await import(pathToFileURL(allowFile).href) : {};
  const keysOf = (v) => new Set(leaves(v).flatMap(([k]) => k.split(/(?=[.[])/).map((_, i, a) => a.slice(0, i + 1).join(''))));
  const known = {
    'src/demo/sample-data.json': keysOf(source),
    'src/content/en/demo.js': keysOf(strip(source.en)),
    'src/content/ms/demo.js': keysOf(strip(source.ms)),
  };
  for (const e of allow) {
    const set = known[e?.file];
    if (set && e.key && !set.has(e.key)) warnings.push(`tools/check_content.allow.mjs: the demo exception ${e.file} ${e.key} names a key the data no longer has`);
  }
  stats.exceptions = allow.filter((e) => /^src\/(demo\/|content\/(en|ms)\/demo\.js)/.test(String(e?.file ?? ''))).length;
  return { problems, warnings, stats };
}

if (isMain(import.meta.url)) {
  const t0 = Date.now();
  try {
    const { problems, warnings, stats } = await checkDemo();
    for (const w of warnings) console.warn(`  warning  ${w}`);
    for (const p of problems) console.error(`  problem  ${p}`);
    const summary = `data ${stats.data_en?.toLocaleString('en-US')} B (en) and ${stats.data_ms?.toLocaleString('en-US')} B (ms) gzip, font ${stats.font?.toLocaleString('en-US')} B, ${stats.exceptions} demo exceptions`;
    if (problems.length) {
      console.error(`check_demo: ${problems.length} problems. ${summary} (${Date.now() - t0} ms).`);
      process.exitCode = 1;
    } else console.log(`check_demo: passed${warnings.length ? ` with ${warnings.length} warnings` : ''}. ${summary} (${Date.now() - t0} ms).`);
  } catch (err) {
    console.error(`check_demo: ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}
