// The words plugin (07 §6.3). Every words module in src/content/en/ and src/content/ms/ is loaded in
// Node, each {fact:<id>} token is replaced with that fact's value in the file's language, and Vite gets
// `export default <JSON>`. The browser therefore never downloads src/content/facts.js.
//
// Rules:
// - an unknown fact id stops the build, naming the file and the key;
// - an empty fact (an owner fact not supplied yet) turns the whole string into null, and components
//   hide null ("empty hides", 03b §4.1 rule 2);
// - company facts read their values from src/site.config.js (a `site` key in facts.js);
// - a fact with status 'never' (company.origin, features.never) stops the build if a words file uses it;
// - {name} tokens are left for the page to fill at run time.
import fs from 'node:fs';
import path from 'node:path';
import { normalizePath } from 'vite';
import { importFresh } from './env.mjs';

const FACT = /\{fact:([a-z0-9]+(?:\.[a-z0-9]+)*)\}/gi;
const LANGS = ['en', 'ms'];

/** Map of fact id to { en, ms, status }, with site-backed facts filled from the site config. */
export function resolveFacts(facts, site = {}) {
  const out = new Map();
  for (const [id, f] of Object.entries(facts ?? {})) {
    let en = f.en;
    let ms = f.ms;
    if (f.site) {
      const v = site?.[f.site];
      en = typeof v === 'object' && v !== null ? v.en : v;
      ms = typeof v === 'object' && v !== null ? v.ms : v;
    }
    out.set(id, { en: en ?? '', ms: ms ?? '', status: f.status });
  }
  return out;
}

/** The value of one fact in one language, '' when empty. Throws on an unknown id. */
export function factValue(factsMap, id, lang, where = '') {
  const f = factsMap.get(id);
  if (!f) throw new Error(`${where}: unknown fact "${id}". Add it to src/content/facts.js with its source, or fix the id.`);
  if (f.status === 'never') throw new Error(`${where}: fact "${id}" is never stated on the site (status never in src/content/facts.js).`);
  const v = f[lang];
  return v === undefined || v === null ? '' : String(v);
}

/**
 * Returns a copy of `data` with every {fact:id} filled for `lang`. A string whose fact is empty becomes
 * null. `file` names the words file in error messages.
 */
export function fillFacts(data, lang, factsMap, file = 'words') {
  const walk = (value, key) => {
    if (typeof value === 'string') {
      if (!value.includes('{fact:')) return value;
      let empty = false;
      const filled = value.replace(FACT, (_, id) => {
        const v = factValue(factsMap, id, lang, `${file} ${key}`);
        if (v.trim() === '') empty = true;
        return v;
      });
      if (/\{fact:/i.test(filled)) throw new Error(`${file} ${key}: a {fact:} token is malformed in "${value}"`);
      return empty ? null : filled;
    }
    if (Array.isArray(value)) return value.map((v, i) => walk(v, `${key}[${i}]`));
    if (value && typeof value === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(value)) out[k] = walk(v, key ? `${key}.${k}` : k);
      return out;
    }
    return value;
  };
  return walk(data, '');
}

/** { lang, name } when `file` is a words module, else null. */
export function wordsFileInfo(file, contentDir) {
  const rel = path.relative(contentDir, file);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const parts = rel.split(path.sep);
  if (parts.length !== 2 || !LANGS.includes(parts[0]) || !parts[1].endsWith('.js')) return null;
  return { lang: parts[0], name: parts[1].slice(0, -3) };
}

const clean = (id) => path.resolve(id.split('?')[0]);

export function content() {
  let root = process.cwd();
  let contentDir = '';
  let factsFile = '';
  let siteFile = '';
  let factsMap = null;

  async function facts() {
    if (!factsMap) {
      const [{ facts: list }, { site }] = await Promise.all([importFresh(factsFile), importFresh(siteFile)]);
      factsMap = resolveFacts(list, site);
    }
    return factsMap;
  }

  return {
    name: 'byki-content',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
      contentDir = path.join(root, 'src', 'content');
      factsFile = path.join(contentDir, 'facts.js');
      siteFile = path.join(root, 'src', 'site.config.js');
    },
    async load(id) {
      if (id.startsWith('\0')) return null;
      const file = clean(id);
      const info = wordsFileInfo(file, contentDir);
      if (!info) return null;
      this.addWatchFile(factsFile);
      this.addWatchFile(siteFile);
      const rel = path.relative(root, file).split(path.sep).join('/');
      let data;
      try {
        data = (await importFresh(file)).default;
      } catch (err) {
        this.error(`${rel}: could not be read as a words module (${err.message})`);
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) this.error(`${rel}: the default export must be an object of words`);
      let filled;
      try {
        filled = fillFacts(data, info.lang, await facts(), rel);
      } catch (err) {
        this.error(err.message);
      }
      return { code: `export default ${JSON.stringify(filled)};\n`, map: null };
    },
    configureServer(server) {
      server.watcher.add([factsFile, siteFile]);
    },
    handleHotUpdate({ file, server }) {
      const f = path.resolve(file);
      if (f !== factsFile && f !== siteFile) return undefined;
      factsMap = null;
      // Every words module depends on facts.js: drop them all, then reload the page.
      for (const lang of LANGS) {
        const dir = path.join(contentDir, lang);
        const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.endsWith('.js')) : [];
        for (const name of names) {
          for (const mod of server.moduleGraph.getModulesByFile(normalizePath(path.join(dir, name))) ?? []) server.moduleGraph.invalidateModule(mod);
        }
      }
      if (f === factsFile) {
        server.ws.send({ type: 'full-reload' });
        return [];
      }
      return undefined; // site.config.js is also imported by the app: let Vite update its importers.
    },
  };
}
