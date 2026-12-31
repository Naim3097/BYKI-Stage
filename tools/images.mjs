// npm run images (07 §9; 06 §4, §9 and A17; ruling 19). Turns masters into the site's responsive images.
//   Input   assets-src/<page>/<name>.<jpg|png|webp> and its sidecar <name>.json (required: kind, source)
//   Output  src/assets/img/<page>/<name>/<width>.avif and .webp, plus src/assets/img/<page>/<name>.js, a
//           module that imports each file (so Vite hashes it) and exports
//           { width, height, avif: [[w, url], ...], webp: [[w, url], ...], fallback }
//           With `narrow` (art direction), also <name>-narrow/ and <name>-narrow.js. With `output` (for
//           example "public/img/404/bykie-thinking"), files <output>-<size>.avif and .webp and no module.
//   Steps   crop, lift the black point to the stage (a lighten blend with a #070707 plate), feather the
//           edges that carry light into the stage, clear near-transparent alpha, then encode: AVIF quality
//           55 effort 4, WebP quality 75 effort 6, sRGB, metadata stripped. Never enlarged.
//   Rules   kind is device, photo, ui, screen, atmosphere, scene, device-scene or mascot. `source: generated`
//           is accepted only for atmosphere, scene and device-scene (the BYKI adapter in a scene), with the
//           provenance block of 06 §7.4 (ruling 19); never for the device cut-out, Bykie (mascot), app
//           screens or photos.
//   Skips   an image whose module records the same hash of master, sidecar and settings (--force rewrites).
//
// Sidecar fields: kind, source, widths or heights, quality { avif, webp }, narrow (a file name, or
// { source?, crop?, widths?, heights?, prep? }), prep { crop, lift, feather { top, right, bottom, left }
// as shares of the side, alphaClean }, output, provenance { tool, model, date, prompt, negativePrompt,
// seed, settings }.
// Usage: node tools/images.mjs [--force] [--check] [<page>/<name> ...]
// Needs sharp from tools/node_modules (npm --prefix tools install). Outputs are committed: Vercel never runs this.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, rel, walk, isMain } from './lib/files.mjs';

export const KINDS = ['device', 'photo', 'ui', 'screen', 'atmosphere', 'scene', 'device-scene', 'mascot'];
export const GENERATED_KINDS = ['atmosphere', 'scene', 'device-scene'];
export const DEFAULT_WIDTHS = [480, 768, 1080, 1440, 1920];
export const QUALITY = { avif: 55, webp: 75 };
export const EFFORT = { avif: 4, webp: 6 };
export const PROVENANCE_FIELDS = ['tool', 'model', 'date', 'prompt', 'negativePrompt', 'seed', 'settings'];
export const STAGE = '#070707';
const VERSION = 1; // bump when encoding changes, so every image is written again
const MASTER = /\.(?:jpe?g|png|webp)$/i;

const isPositiveInts = (a) => Array.isArray(a) && a.length > 0 && a.every((n) => Number.isInteger(n) && n > 0);
const isHex = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);

/** Problems with a sidecar (an empty list when it is valid). */
export function validateSidecar(side, where = 'sidecar') {
  const out = [];
  if (!side || typeof side !== 'object' || Array.isArray(side)) return [`${where}: a sidecar is a JSON object with at least kind and source`];
  if (!KINDS.includes(side.kind)) out.push(`${where}: kind must be one of ${KINDS.join(', ')} (got ${JSON.stringify(side.kind)})`);
  if (typeof side.source !== 'string' || !side.source.trim()) out.push(`${where}: source is required (a kit page and row, a photo shoot, or "generated")`);
  const generated = typeof side.source === 'string' && side.source.trim().toLowerCase() === 'generated';
  if (generated && KINDS.includes(side.kind) && !GENERATED_KINDS.includes(side.kind)) {
    out.push(`${where}: a ${side.kind} image cannot come from a generated source (ruling 19: generated images are only atmosphere plates, scenes and device scenes, the BYKI adapter in a scene; never the device cut-out, Bykie, app screens or photos)`);
  }
  if (generated) {
    const p = side.provenance;
    if (!p || typeof p !== 'object') out.push(`${where}: a generated image needs a provenance block (${PROVENANCE_FIELDS.join(', ')}; 06 §7.4)`);
    else for (const f of PROVENANCE_FIELDS) if (p[f] === undefined || p[f] === null || String(p[f]).trim() === '') out.push(`${where}: provenance.${f} is missing (06 §7.4)`);
  }
  if (side.widths !== undefined && !isPositiveInts(side.widths)) out.push(`${where}: widths must be a list of whole pixel widths`);
  if (side.heights !== undefined && !isPositiveInts(side.heights)) out.push(`${where}: heights must be a list of whole pixel heights`);
  if (side.widths !== undefined && side.heights !== undefined) out.push(`${where}: give widths or heights, not both`);
  if (side.quality !== undefined) {
    for (const [k, v] of Object.entries(side.quality ?? {})) if (!['avif', 'webp'].includes(k) || !(Number.isInteger(v) && v >= 1 && v <= 100)) out.push(`${where}: quality.${k} must be a whole number from 1 to 100 for avif or webp`);
  }
  if (side.output !== undefined && (typeof side.output !== 'string' || !/^public\/[a-z0-9/_-]+$/i.test(side.output))) out.push(`${where}: output must be a path under public/ without an extension, such as "public/img/404/bykie-thinking"`);
  if (side.output !== undefined && side.narrow !== undefined) out.push(`${where}: output and narrow cannot be combined`);
  out.push(...validatePrep(side.prep, `${where}: prep`));
  if (side.narrow !== undefined) {
    const n = side.narrow;
    if (typeof n === 'string') {
      if (!MASTER.test(n)) out.push(`${where}: narrow names a master file in the same folder (.jpg, .png or .webp)`);
    } else if (n && typeof n === 'object') {
      if (n.source !== undefined && (typeof n.source !== 'string' || !MASTER.test(n.source))) out.push(`${where}: narrow.source names a master file in the same folder`);
      if (n.widths !== undefined && !isPositiveInts(n.widths)) out.push(`${where}: narrow.widths must be a list of whole pixel widths`);
      if (n.heights !== undefined && !isPositiveInts(n.heights)) out.push(`${where}: narrow.heights must be a list of whole pixel heights`);
      if (n.crop !== undefined) out.push(...validateCrop(n.crop, `${where}: narrow.crop`));
      out.push(...validatePrep(n.prep, `${where}: narrow.prep`));
    } else out.push(`${where}: narrow is a file name or an object`);
  }
  return out;
}

function validateCrop(crop, where) {
  if (crop === null || crop === undefined) return [];
  if (Array.isArray(crop) && crop.length === 4 && crop.every((n) => Number.isInteger(n) && n >= 0) && crop[2] > crop[0] && crop[3] > crop[1]) return [];
  if (crop && typeof crop === 'object' && ['left', 'top', 'width', 'height'].every((k) => Number.isInteger(crop[k]) && crop[k] >= 0) && crop.width > 0 && crop.height > 0) return [];
  return [`${where} is [x1, y1, x2, y2] in source pixels (06 §4.2) or { left, top, width, height }`];
}

function validatePrep(prep, where) {
  if (prep === undefined || prep === null) return [];
  if (typeof prep !== 'object' || Array.isArray(prep)) return [`${where} must be an object`];
  const out = [...validateCrop(prep.crop, `${where}.crop`)];
  if (prep.lift !== undefined && prep.lift !== null && prep.lift !== false && !isHex(prep.lift)) out.push(`${where}.lift is a colour such as "${STAGE}", or null`);
  if (prep.feather !== undefined && prep.feather !== null) {
    const f = prep.feather;
    if (typeof f !== 'object') out.push(`${where}.feather is { top, right, bottom, left } as shares of the side (0.1 is 10%)`);
    else for (const [k, v] of Object.entries(f)) {
      if (!['top', 'right', 'bottom', 'left'].includes(k)) out.push(`${where}.feather.${k} is not a side`);
      else if (typeof v !== 'number' || v < 0 || v > 0.5) out.push(`${where}.feather.${k} is a share from 0 to 0.5`);
    }
  }
  if (prep.alphaClean !== undefined && !(Number.isInteger(prep.alphaClean) && prep.alphaClean >= 0 && prep.alphaClean < 255)) out.push(`${where}.alphaClean is a whole number from 0 to 254 (alpha values up to it become 0)`);
  return out;
}

/** A crop as sharp's extract box, checked against the image size. */
export function cropBox(crop, width, height) {
  if (!crop) return null;
  const box = Array.isArray(crop) ? { left: crop[0], top: crop[1], width: crop[2] - crop[0], height: crop[3] - crop[1] } : { ...crop };
  if (box.left + box.width > width || box.top + box.height > height) throw new Error(`the crop ${JSON.stringify(crop)} goes outside the ${width} x ${height} image`);
  return box;
}

/** The output sizes for a source size: widths (default 480 to 1920) or heights, never larger than the source. */
export function planSizes(srcW, srcH, { widths, heights } = {}) {
  if (heights) {
    const fit = heights.filter((h) => h <= srcH);
    const list = fit.length ? fit : [srcH];
    return [...new Set(list)].sort((a, b) => a - b).map((h) => ({ width: Math.round((srcW * h) / srcH), height: h, label: h }));
  }
  const want = widths ?? DEFAULT_WIDTHS;
  const fit = want.filter((w) => w <= srcW);
  const list = fit.length ? fit : [srcW];
  return [...new Set(list)].sort((a, b) => a - b).map((w) => ({ width: w, height: Math.round((srcH * w) / srcW), label: w }));
}

/**
 * The feather overlay's alpha at a pixel: 1 at an edge that carries light, easing to 0 over the share of the
 * side (smoothstep), the strongest side winning.
 */
export function featherAlpha(x, y, width, height, feather) {
  let a = 0;
  const side = (d, size) => {
    if (!size) return 0;
    const t = Math.min(1, d / size);
    return 1 - t * t * (3 - 2 * t);
  };
  if (feather.top) a = Math.max(a, side(y + 0.5, feather.top * height));
  if (feather.bottom) a = Math.max(a, side(height - y - 0.5, feather.bottom * height));
  if (feather.left) a = Math.max(a, side(x + 0.5, feather.left * width));
  if (feather.right) a = Math.max(a, side(width - x - 0.5, feather.right * width));
  return a;
}

const hexRgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));

/** Crop, lift, feather and alpha clean (06 §4.1), returning raw pixels for encoding. */
export async function prepare(sharp, file, prep = {}, crop = undefined) {
  // read into memory first: libvips keeps a file it opened by path locked on Windows
  const input = fs.readFileSync(file);
  let img = sharp(input).rotate().toColourspace('srgb');
  const meta = await sharp(input).metadata();
  const box = cropBox(crop ?? prep.crop, meta.width, meta.height);
  if (box) img = img.extract(box);
  let { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const hasAlpha = info.channels === 4;
  const lift = prep.lift || null;
  if (lift && hasAlpha) throw new Error('lift is for stage stills: this master has transparency (06 §4.2 lifts only opaque stills)');
  if (prep.alphaClean && !hasAlpha) throw new Error('alphaClean needs a master with transparency');
  const stage = hexRgb(lift || STAGE);
  if (lift) {
    // lighten blend with a stage plate: every channel at least the stage value
    for (let i = 0; i < data.length; i += info.channels) for (let c = 0; c < 3; c += 1) if (data[i + c] < stage[c]) data[i + c] = stage[c];
  }
  const f = prep.feather;
  if (f && (f.top || f.right || f.bottom || f.left)) {
    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const a = featherAlpha(x, y, info.width, info.height, f);
        if (!a) continue;
        const i = (y * info.width + x) * info.channels;
        for (let c = 0; c < 3; c += 1) data[i + c] = Math.round(data[i + c] * (1 - a) + stage[c] * a);
      }
    }
  }
  if (prep.alphaClean) {
    for (let i = 3; i < data.length; i += 4) if (data[i] <= prep.alphaClean) data[i] = 0;
  }
  return { data, info };
}

/** The module for one image: imports every file so Vite hashes it, and the shape <Picture> reads. */
export function moduleSource({ name, files, sizes, hash, from, side }) {
  const id = (fmt, w) => `${fmt}${w}`;
  const largest = sizes[sizes.length - 1];
  const fallbackSize = [...sizes].reverse().find((s) => s.width <= 1080) ?? sizes[0];
  const lines = [
    `// Written by tools/images.mjs from ${from} (kind ${side.kind}; source ${String(side.source).replace(/\n/g, ' ')}).`,
    '// Do not edit: change the master or its sidecar, then run npm run images.',
    `// hash: ${hash}`,
    ...sizes.flatMap((s) => [`import ${id('avif', s.width)} from './${name}/${files.avif(s)}';`, `import ${id('webp', s.width)} from './${name}/${files.webp(s)}';`]),
    '',
    'export default {',
    `  width: ${largest.width},`,
    `  height: ${largest.height},`,
    `  avif: [${sizes.map((s) => `[${s.width}, ${id('avif', s.width)}]`).join(', ')}],`,
    `  webp: [${sizes.map((s) => `[${s.width}, ${id('webp', s.width)}]`).join(', ')}],`,
    `  fallback: ${id('webp', fallbackSize.width)},`,
    '};',
    '',
  ];
  return lines.join('\n');
}

const hashOf = (...parts) => crypto.createHash('sha256').update(`v${VERSION}`).update(parts.map((p) => (Buffer.isBuffer(p) ? p : Buffer.from(JSON.stringify(p)))).reduce((a, b) => Buffer.concat([a, b]), Buffer.alloc(0))).digest('hex').slice(0, 16);

/** Every master with its sidecar under assetsDir, with validation problems. */
export function findMasters(assetsDir, root = ROOT) {
  const masters = [];
  const problems = [];
  for (const file of walk(assetsDir, (f) => MASTER.test(f))) {
    const page = path.basename(path.dirname(file));
    const name = path.basename(file).replace(MASTER, '');
    const sideFile = file.replace(MASTER, '.json');
    if (!fs.existsSync(sideFile)) {
      // a master used only as another image's narrow source has no sidecar of its own
      masters.push({ file, page, name, side: null, sideFile });
      continue;
    }
    let side;
    try {
      side = JSON.parse(fs.readFileSync(sideFile, 'utf8'));
    } catch (err) {
      problems.push(`${rel(sideFile, root)}: not valid JSON (${err.message})`);
      continue;
    }
    problems.push(...validateSidecar(side, rel(sideFile, root)));
    masters.push({ file, page, name, side, sideFile });
  }
  const narrowSources = new Set(masters.filter((m) => m.side?.narrow).map((m) => path.join(path.dirname(m.file), typeof m.side.narrow === 'string' ? m.side.narrow : m.side.narrow.source ?? path.basename(m.file))));
  for (const m of masters) if (!m.side && !narrowSources.has(m.file)) problems.push(`${rel(m.file, root)}: no sidecar ${path.basename(m.sideFile)} (kind and source are required, 07 §9.1)`);
  return { masters: masters.filter((m) => m.side), problems };
}

async function encodeSet(sharp, { data, info }, sizes, quality, alphaClean = 0) {
  const out = [];
  for (const s of sizes) {
    let resized = await sharp(data, { raw: info }).resize(s.width, s.height, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
    // resizing blends edges again, so near-transparent pixels are cleared once more at each size
    if (alphaClean && resized.info.channels === 4) for (let i = 3; i < resized.data.length; i += 4) if (resized.data[i] <= alphaClean) resized.data[i] = 0;
    const base = () => sharp(resized.data, { raw: resized.info });
    const avif = await base().avif({ quality: quality.avif, effort: EFFORT.avif }).toBuffer();
    const webp = await base().webp({ quality: quality.webp, effort: EFFORT.webp }).toBuffer();
    out.push({ size: s, avif, webp });
    resized = null;
  }
  return out;
}

/** Processes every master. Returns { written, skipped, problems }. */
export async function run({ root = ROOT, assetsDir = path.join(root, 'assets-src'), outDir = path.join(root, 'src', 'assets', 'img'), force = false, check = false, only = [], log = console } = {}) {
  const { masters, problems } = findMasters(assetsDir, root);
  if (problems.length) return { written: [], skipped: [], stale: [], problems };
  const list = only.length ? masters.filter((m) => only.some((o) => `${m.page}/${m.name}`.includes(o))) : masters;
  let sharp = null;
  const loadSharp = async () => {
    if (!sharp) {
      try {
        sharp = (await import('sharp')).default;
      } catch {
        throw new Error('sharp is not installed: run npm --prefix tools install');
      }
    }
    return sharp;
  };
  const written = [];
  const skipped = [];
  const stale = [];
  for (const m of list) {
    const side = m.side;
    const quality = { ...QUALITY, ...(side.quality ?? {}) };
    const narrowFile = side.narrow ? path.join(path.dirname(m.file), typeof side.narrow === 'string' ? side.narrow : side.narrow.source ?? path.basename(m.file)) : null;
    const hash = hashOf(fs.readFileSync(m.file), side, narrowFile && fs.existsSync(narrowFile) ? fs.readFileSync(narrowFile) : '');
    const from = rel(m.file, root);

    if (side.output) {
      // Files in public/ are served as they are, so no hash file sits beside them: these outputs count as
      // current when they are newer than the master and its sidecar (07 §9.1).
      const base = path.join(root, side.output);
      const prefix = `${path.basename(base)}-`;
      const existing = fs.existsSync(path.dirname(base)) ? fs.readdirSync(path.dirname(base)).filter((f) => f.startsWith(prefix) && /^\d+\.(?:avif|webp)$/.test(f.slice(prefix.length))) : [];
      const newest = Math.max(fs.statSync(m.file).mtimeMs, fs.statSync(m.sideFile).mtimeMs);
      const current = existing.length >= 2 && existing.every((f) => fs.statSync(path.join(path.dirname(base), f)).mtimeMs >= newest);
      if (current && !force) {
        skipped.push(from);
        continue;
      }
      if (check) {
        stale.push(from);
        continue;
      }
      const s = await loadSharp();
      const prepared = await prepare(s, m.file, side.prep ?? {});
      const sizes = planSizes(prepared.info.width, prepared.info.height, side);
      fs.mkdirSync(path.dirname(base), { recursive: true });
      for (const f of existing) fs.rmSync(path.join(path.dirname(base), f));
      for (const { size, avif, webp } of await encodeSet(s, prepared, sizes, quality, side.prep?.alphaClean)) {
        fs.writeFileSync(`${base}-${size.label}.avif`, avif);
        fs.writeFileSync(`${base}-${size.label}.webp`, webp);
      }
      written.push(`${from} -> ${side.output}-{${sizes.map((x) => x.label).join(',')}}.avif/.webp`);
      continue;
    }

    const jobs = [{ name: m.name, crop: undefined, prep: side.prep ?? {}, sizesFrom: side, file: m.file }];
    if (narrowFile) {
      const n = typeof side.narrow === 'string' ? {} : side.narrow;
      jobs.push({ name: `${m.name}-narrow`, crop: n.crop, prep: { ...(side.prep ?? {}), crop: undefined, ...(n.prep ?? {}) }, sizesFrom: { widths: n.widths, heights: n.heights }, file: narrowFile });
    }
    for (const job of jobs) {
      const dir = path.join(outDir, m.page);
      const moduleFile = path.join(dir, `${job.name}.js`);
      const current = fs.existsSync(moduleFile) && fs.readFileSync(moduleFile, 'utf8').includes(`// hash: ${hash}`);
      if (current && !force) {
        skipped.push(`${from}${job.name.endsWith('-narrow') ? ' (narrow)' : ''}`);
        continue;
      }
      if (check) {
        stale.push(`${from}${job.name.endsWith('-narrow') ? ' (narrow)' : ''}`);
        continue;
      }
      const s = await loadSharp();
      const prepared = await prepare(s, job.file, job.prep, job.crop);
      const sizes = planSizes(prepared.info.width, prepared.info.height, job.sizesFrom.widths || job.sizesFrom.heights ? job.sizesFrom : {});
      const folder = path.join(dir, job.name);
      fs.rmSync(folder, { recursive: true, force: true });
      fs.mkdirSync(folder, { recursive: true });
      for (const { size, avif, webp } of await encodeSet(s, prepared, sizes, quality, job.prep?.alphaClean)) {
        fs.writeFileSync(path.join(folder, `${size.width}.avif`), avif);
        fs.writeFileSync(path.join(folder, `${size.width}.webp`), webp);
      }
      fs.writeFileSync(moduleFile, moduleSource({ name: job.name, files: { avif: (x) => `${x.width}.avif`, webp: (x) => `${x.width}.webp` }, sizes, hash, from: job.file === m.file ? from : rel(job.file, root), side }));
      written.push(`${rel(job.file, root)} -> ${rel(moduleFile, root)} (${sizes.map((x) => x.width).join(', ')})`);
    }
  }
  if (log && !check) for (const w of written) log.log(`  wrote  ${w}`);
  return { written, skipped, stale, problems: [] };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const check = args.includes('--check');
  const only = args.filter((a) => !a.startsWith('--'));
  try {
    const started = Date.now();
    const r = await run({ force, check, only });
    if (r.problems.length) {
      for (const p of r.problems) console.error(`  problem  ${p}`);
      console.error(`images: ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}; nothing written.`);
      process.exitCode = 1;
    } else if (check) {
      for (const s of r.stale) console.error(`  stale  ${s}`);
      console.log(`images: ${r.stale.length ? `${r.stale.length} image(s) need npm run images` : 'every image is up to date'} (${r.skipped.length} current).`);
      process.exitCode = r.stale.length ? 1 : 0;
    } else {
      console.log(`images: wrote ${r.written.length}, ${r.skipped.length} unchanged (${Date.now() - started} ms).`);
    }
  } catch (err) {
    console.error(`images: ${err.message}`);
    process.exitCode = 1;
  }
}
