// The content check (07 §6.5): the first step of npm run build, about a second. It reads the words in
// src/content/{en,ms}/, the legal Markdown and registry in content/legal/, the demo data in src/demo/ and the
// email templates in server/email/templates/, and fails on:
//    1. metadata: every route has words in both languages with meta.title (at most 60 characters, ending
//       "| BYKI" except Home), meta.description (70 to 155), meta.ogAlt and meta.updated (a real date, not in
//       the future);
//    2. language parity: the same keys, array lengths, {fact:} and {name} tokens and digits per string;
//    3. dashes: em dash, en dash, spaced hyphen or double hyphen (words, legal, demo data, email templates);
//    4. banned phrases (03b §2.5) and 5. banned glossary variants (03b §2.4);
//    6. typed facts: voltages, frequencies, Android versions, OBDBLE, OBDII, RM and a digit;
//    7. placeholders in square brackets (words, published legal pages);
//    8. HTML, emoji or arrow characters in words;
//    9. the words file format (07 §6.2): plain data, **strong** and [label](/path) only, known link targets
//       and hosts, known tokens;
//   10. legal pages: each registry entry in both languages, matching heading ids, a version on published
//       pages and an effective date once approved;
//   11. the commerce gate: a production build with the hint open needs Terms, Shipping, Returns, Warranty
//       and Privacy published, approved and dated (07 §4.5).
//   12. the store and social links in src/site.config.js (appStore, playStore, social[].url): each one set is
//       an https:// address on a host in externalHosts, like a link in words (9).
// Warnings (printed, never failing): 03b §2.5's context rules, long strings repeated across pages,
// provisional facts in use (the owner's go-live list) and owner facts still empty.
// Rules: tools/check_content.rules.mjs. Exceptions: tools/check_content.allow.mjs, each with a reason.
// Node built-ins and Vite only (Vercel runs it during the build).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, rel, walk, read, isMain, report, todayInMalaysia, isRealDate } from './lib/files.mjs';
import { lex } from './lib/jslex.mjs';
import { parseWords, strings, kindOf, WordsError } from './lib/words.mjs';
import { convertLegal, compareHeadings } from './vite/legal.mjs';
import { deploymentOf, commerceHintOf } from './vite/env.mjs';
import * as defaultRules from './check_content.rules.mjs';

const LANGS = ['en', 'ms'];
const FACT_TOKEN = /\{fact:([a-z0-9]+(?:\.[a-z0-9]+)*)\}/giu;
const NAME_TOKEN = /\{([a-zA-Z][a-zA-Z0-9]*)\}/gu;
const ANY_BRACE = /\{[^{}]*\}?/gu;
const LINK = /\[([^\]\n]*)\]\(([^)\s]*)\)/gu;
const COMMERCE_PAGES = ['terms', 'shipping', 'returns', 'warranty', 'privacy'];

const importFile = (file) => import(`${pathToFileURL(file).href}?t=${fs.statSync(file).mtimeMs}`);
const snippet = (s, n = 80) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}\u2026` : t;
};
const sortedMatches = (s, re) => [...String(s).matchAll(re)].map((m) => m[0]).sort();
const sameList = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);

/** Digit runs in a string, ignoring tokens and link targets (the label's digits still count). */
export function digitsOf(s) {
  const text = String(s).replace(FACT_TOKEN, ' ').replace(NAME_TOKEN, ' ').replace(LINK, (m, label) => ` ${label} `);
  return (text.match(/\d+/g) || []).sort();
}

/** True when a link target is one of the site's paths (any language, any route, a fragment allowed). */
export function knownTarget(target, table) {
  const [pathPart] = target.split('#');
  const p = pathPart === '' ? null : pathPart;
  if (p === null) return target.startsWith('#');
  const english = p === '/ms' ? '/' : p.startsWith('/ms/') ? p.slice(3) : p;
  return table.some((r) => {
    if (!r.path) return false;
    if (!r.path.includes(':')) return r.path === english;
    const re = new RegExp(`^${r.path.replace(/:[a-z]+/g, '[a-z0-9-]+')}$`);
    return re.test(english);
  });
}

/** Loads everything the check reads from a root (the repository, or a test fixture). */
export async function loadProject(root) {
  const contentDir = path.join(root, 'src', 'content');
  const words = { en: new Map(), ms: new Map() };
  const formatProblems = [];
  for (const lang of LANGS) {
    for (const file of walk(path.join(contentDir, lang), (f) => f.endsWith('.js'))) {
      const id = path.basename(file, '.js');
      try {
        const parsed = parseWords(read(file), rel(file, root));
        words[lang].set(id, { id, lang, file, ...parsed });
      } catch (err) {
        if (!(err instanceof WordsError)) throw err;
        formatProblems.push({ rule: 'format', file: rel(file, root), message: err.message.replace(`${rel(file, root)}:`, 'line ') });
      }
    }
  }
  const mod = async (p, fallback) => (fs.existsSync(path.join(root, p)) ? importFile(path.join(root, p)) : fallback);
  const { facts = {} } = await mod('src/content/facts.js', {});
  const { glossary = [] } = await mod('src/content/glossary.js', {});
  const { site = {}, externalHosts = [] } = await mod('src/site.config.js', {});
  const { table = [], notFoundEntry = null } = await mod('src/route-table.js', {});
  const registryFile = path.join(root, 'content', 'legal', 'registry.js');
  const { legal = null } = fs.existsSync(registryFile) ? await importFile(registryFile) : { legal: null };
  return { root, words, formatProblems, facts, glossary, site, externalHosts, table, notFoundEntry, legal };
}

/** Runs every rule. Returns { problems, warnings, stats }; problems already have the allow list applied. */
export async function checkContent({ root = ROOT, env = process.env, today = todayInMalaysia(), rules = defaultRules, allow } = {}) {
  const project = await loadProject(root);
  const allowList = allow ?? (await importFile(path.join(root, 'tools', 'check_content.allow.mjs')).catch(() => ({ allow: [] }))).allow ?? [];
  const { words, facts, glossary, site, externalHosts, table, notFoundEntry, legal } = project;
  const found = [...project.formatProblems];
  const warnings = [];
  const add = (p) => found.push(p);
  const routes = [...table, ...(notFoundEntry ? [notFoundEntry] : [])];
  const glossaryRules = rules.glossaryRules(glossary);
  let stringCount = 0;

  // ---- 1. Metadata, and every route's words in both languages
  for (const r of routes) {
    for (const id of r.words ?? []) {
      for (const lang of LANGS) {
        if (!words[lang].has(id)) add({ rule: 'meta', file: `src/content/${lang}/${id}.js`, message: `missing: route "${r.id}" uses the words "${id}" in both languages` });
      }
    }
    const own = r.words?.[0];
    for (const lang of LANGS) {
      const w = words[lang].get(own);
      if (!w) continue;
      const file = rel(w.file, root);
      const meta = w.value?.meta;
      const line = (k) => w.lines.get(k);
      if (!meta || typeof meta !== 'object') {
        add({ rule: 'meta', file, message: `route "${r.id}" needs meta (title, description, ogAlt, updated)` });
        continue;
      }
      const { title, description, ogAlt, updated } = meta;
      if (typeof title !== 'string' || !title.trim()) add({ rule: 'meta', file, key: 'meta.title', line: line('meta'), message: 'meta.title is missing' });
      else {
        if (title.length > 60) add({ rule: 'meta', file, key: 'meta.title', line: line('meta.title'), text: title, message: `meta.title has ${title.length} characters (at most 60)` });
        if (r.id !== 'home' && !title.endsWith('| BYKI')) add({ rule: 'meta', file, key: 'meta.title', line: line('meta.title'), text: title, message: 'meta.title must end with "| BYKI"' });
      }
      if (typeof description !== 'string' || !description.trim()) add({ rule: 'meta', file, key: 'meta.description', line: line('meta'), message: 'meta.description is missing' });
      else if (description.length < 70 || description.length > 155) add({ rule: 'meta', file, key: 'meta.description', line: line('meta.description'), text: description, message: `meta.description has ${description.length} characters (70 to 155)` });
      if (typeof ogAlt !== 'string' || !ogAlt.trim()) add({ rule: 'meta', file, key: 'meta.ogAlt', line: line('meta'), message: 'meta.ogAlt is missing' });
      if (!isRealDate(updated)) add({ rule: 'meta', file, key: 'meta.updated', line: line('meta.updated') ?? line('meta'), text: String(updated ?? ''), message: 'meta.updated must be a real date, YYYY-MM-DD' });
      else if (updated > today) add({ rule: 'meta', file, key: 'meta.updated', line: line('meta.updated'), text: updated, message: `meta.updated (${updated}) is in the future (today is ${today} in Malaysia)` });
    }
  }

  // ---- 2. Parity, module by module
  for (const id of new Set([...words.en.keys(), ...words.ms.keys()])) {
    const en = words.en.get(id);
    const ms = words.ms.get(id);
    if (!en || !ms) {
      const missing = en ? 'ms' : 'en';
      add({ rule: 'parity', file: `src/content/${missing}/${id}.js`, message: `missing: src/content/${missing === 'en' ? 'ms' : 'en'}/${id}.js has no ${missing === 'en' ? 'English' : 'Malay'} twin` });
      continue;
    }
    const file = rel(ms.file, root);
    const compare = (a, b, key) => {
      if (kindOf(a) !== kindOf(b)) return add({ rule: 'parity', file, key, line: ms.lines.get(key), message: `${kindOf(a)} in English, ${kindOf(b)} in Malay` });
      if (kindOf(a) === 'list') {
        if (a.length !== b.length) add({ rule: 'parity', file, key, line: ms.lines.get(key), message: `${a.length} items in English, ${b.length} in Malay` });
        return a.slice(0, b.length).forEach((v, k) => compare(v, b[k], `${key}[${k}]`));
      }
      if (kindOf(a) === 'object') {
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
          const child = key ? `${key}.${k}` : k;
          if (!(k in a)) add({ rule: 'parity', file, key: child, line: ms.lines.get(child), message: 'only in Malay' });
          else if (!(k in b)) add({ rule: 'parity', file, key: child, line: en.lines.get(child), message: 'only in English' });
          else compare(a[k], b[k], child);
        }
        return undefined;
      }
      if (kindOf(a) === 'string') {
        const ta = [...sortedMatches(a, FACT_TOKEN), ...sortedMatches(a, NAME_TOKEN)];
        const tb = [...sortedMatches(b, FACT_TOKEN), ...sortedMatches(b, NAME_TOKEN)];
        if (!sameList(ta, tb)) add({ rule: 'parity-tokens', file, key, line: ms.lines.get(key), text: b, message: `tokens differ: English ${ta.join(' ') || 'none'}, Malay ${tb.join(' ') || 'none'}` });
        const da = digitsOf(a);
        const db = digitsOf(b);
        if (!sameList(da, db)) add({ rule: 'parity-digits', file, key, line: ms.lines.get(key), text: b, message: `digits differ: English ${da.join(' ') || 'none'}, Malay ${db.join(' ') || 'none'}` });
      }
      return undefined;
    };
    compare(en.value, ms.value, '');
  }

  // ---- Per-string rules on words (3 to 9)
  const internalTable = table;
  const textRules = (text, lang, where, { module, words: isWords }) => {
    for (const d of rules.dashes) if (d.pattern.test(text)) add({ ...where, rule: 'dash', text, message: `${d.id} (use a comma, full stop, colon or "·")` });
    const plain = text.replace(FACT_TOKEN, ' ');
    for (const b of [...rules.banned[lang], ...rules.banned.both]) {
      const re = b.pattern ?? rules.phrasePattern(b.phrase, b.caseSensitive);
      if (re.test(plain)) add({ ...where, rule: 'banned', text, message: `"${b.label ?? b.phrase}": ${b.why}` });
    }
    for (const g of glossaryRules) {
      if (g.lang !== lang || g.allowIn.includes(module)) continue;
      if (g.pattern.test(plain)) add({ ...where, rule: 'glossary', text, message: `"${g.phrase}": ${g.why}` });
    }
    for (const t of rules.typedFacts) {
      if (t.pattern.test(plain)) add({ ...where, rule: 'typed-fact', text, message: `typed ${t.why}` });
    }
    if (isWords) {
      if (rules.placeholder.test(text)) add({ ...where, rule: 'placeholder', text, message: 'a placeholder in square brackets: write the real words, or leave the key out until they exist' });
      for (const c of rules.characters) if (c.pattern.test(text)) add({ ...where, rule: 'characters', text, message: `${c.id} in words (decision 2)` });
    }
  };

  const seen = { en: new Map(), ms: new Map() };
  for (const lang of LANGS) {
    for (const w of words[lang].values()) {
      const file = rel(w.file, root);
      for (const [key, text] of strings(w.value)) {
        stringCount += 1;
        const where = { file, key, line: w.lines.get(key) };
        textRules(text, lang, where, { module: w.id, words: true });

        // 9. inline formatting, links and tokens
        if ((text.match(/\*\*/g) || []).length % 2) add({ ...where, rule: 'format', text, message: 'an unclosed **strong**' });
        for (const m of text.matchAll(LINK)) {
          const target = m[2];
          if (!m[1].trim()) add({ ...where, rule: 'link', text, message: 'a link with no label' });
          if (target.startsWith('/')) {
            if (target.startsWith('//') || !knownTarget(target, internalTable)) add({ ...where, rule: 'link', text, message: `"${target}" is not a page of the site (src/route-table.js)` });
          } else if (/^https:\/\//i.test(target)) {
            let host = '';
            try { host = new URL(target).hostname; } catch { host = ''; }
            if (!externalHosts.includes(host)) add({ ...where, rule: 'link', text, message: `"${host || target}" is not in externalHosts (src/site.config.js)` });
          } else {
            add({ ...where, rule: 'link', text, message: `"${target}": links go to a site path or an https:// address in externalHosts` });
          }
        }
        for (const m of text.matchAll(ANY_BRACE)) {
          const tok = m[0];
          const fact = /^\{fact:([a-z0-9]+(?:\.[a-z0-9]+)*)\}$/iu.exec(tok);
          if (fact) {
            const f = facts[fact[1]];
            if (!f) add({ ...where, rule: 'token', text, message: `unknown fact "${fact[1]}" (src/content/facts.js)` });
            else if (f.status === 'never') add({ ...where, rule: 'token', text, message: `the fact "${fact[1]}" is never stated on the site` });
          } else if (!/^\{[a-zA-Z][a-zA-Z0-9]*\}$/u.test(tok)) {
            add({ ...where, rule: 'token', text, message: `"${tok}" is not a token: write {fact:id} or {name}` });
          }
        }

        // warnings: context rules and repetition
        for (const c of rules.contextRules) {
          const re = c.pattern[lang];
          if (!re || !re.test(text)) continue;
          if (c.exceptKeys && c.exceptKeys.test(key)) continue;
          if (c.near && !c.near[lang]?.test(text)) continue;
          if (c.unless && c.unless.test(text)) continue;
          warnings.push(`${file}:${where.line ?? '?'} ${key}: ${c.message} ("${snippet(text)}")`);
        }
        // meta.ogAlt describes the share card, which several pages share by design (06 §8.3)
        if (text.length >= rules.repeatedMinLength && key !== 'meta.ogAlt') {
          const list = seen[lang].get(text) ?? new Set();
          list.add(w.id);
          seen[lang].set(text, list);
        }
      }
    }
  }
  for (const lang of LANGS) {
    for (const [text, mods] of seen[lang]) {
      if (mods.size > 1) warnings.push(`${lang}: the same long string in ${[...mods].sort().join(', ')} ("${snippet(text)}"): say it once, or link to it`);
    }
  }

  // ---- 12. The store and social links of src/site.config.js (request CHROME-to-SYS, 31 December 2026). The go-live
  // lane sets them; each one set must be an https:// address on a host in externalHosts, as a link in words must be
  // (9), so a badge or social link can never point anywhere else. An empty value is fine: it hides its link.
  if (site?.social !== undefined && !Array.isArray(site.social)) add({ rule: 'link', file: 'src/site.config.js', key: 'social', message: 'social is a list of { id, name, url } entries (docs/revamp/build/contracts.md 14.2)' });
  const configLinks = [
    ['appStore', site?.appStore],
    ['playStore', site?.playStore],
    ...(Array.isArray(site?.social) ? site.social : []).map((n, k) => [`social[${k}].url`, n?.url]),
  ];
  for (const [key, href] of configLinks) {
    if (!href) continue;
    let url = null;
    try { url = new URL(String(href)); } catch { url = null; }
    const where = { file: 'src/site.config.js', key, text: String(href) };
    if (!url || url.protocol !== 'https:') add({ ...where, rule: 'link', message: 'a store or social link must be an https:// address' });
    else if (!externalHosts.includes(url.hostname)) add({ ...where, rule: 'link', message: `"${url.hostname}" is not in externalHosts (src/site.config.js): add it (with and without www., contracts.md 14.2) together with the link` });
  }

  // ---- Legal Markdown (3 to 7, 10)
  const legalDir = path.join(root, 'content', 'legal');
  const published = (k) => Boolean(legal?.[k]?.published);
  for (const lang of LANGS) {
    for (const file of walk(path.join(legalDir, lang), (f) => f.endsWith('.md'))) {
      const key = path.basename(file, '.md');
      const text = read(file);
      text.split('\n').forEach((raw, k) => {
        const lineText = raw.replace(/^\s*(?:-|\d+\.)\s+/, '');
        if (!lineText.trim()) return;
        const where = { file: rel(file, root), line: k + 1 };
        textRules(lineText, lang, where, { module: key, words: false });
        if (published(key) && rules.placeholder.test(lineText.replace(/^#{2,3}\s.*\{#[a-z0-9-]+\}\s*$/u, ''))) {
          add({ ...where, rule: 'placeholder', text: lineText, message: 'a placeholder in a published legal page' });
        }
      });
    }
  }
  if (!legal) {
    add({ rule: 'legal', file: 'content/legal/registry.js', message: 'missing: the legal registry (07 §6.4)' });
  } else {
    for (const r of table.filter((x) => x.publishFlag)) {
      if (!legal[r.publishFlag]) add({ rule: 'legal', file: 'content/legal/registry.js', message: `no entry for "${r.publishFlag}" (route ${r.path})` });
    }
    const deployment = deploymentOf(env);
    for (const [k, entry] of Object.entries(legal)) {
      const files = LANGS.map((lang) => path.join(legalDir, lang, `${k}.md`));
      const missing = files.filter((f) => !fs.existsSync(f));
      for (const f of missing) add({ rule: 'legal', file: rel(f, root), message: `missing: the registry lists "${k}", so it needs its text in both languages (it may be empty until written)` });
      if (!missing.length) {
        try {
          const [a, b] = files.map((f) => convertLegal(read(f), rel(f, root)));
          compareHeadings(a.headings, b.headings, rel(files[0], root), rel(files[1], root));
        } catch (err) {
          add({ rule: 'legal', file: `content/legal/*/${k}.md`, message: err.message });
        }
      }
      if (!entry?.published) continue;
      if (typeof entry.version !== 'string' || !entry.version.trim()) add({ rule: 'legal', file: 'content/legal/registry.js', key: k, message: `"${k}" is published without a version` });
      if (entry.approval === 'approved' && !isRealDate(entry.effective)) add({ rule: 'legal', file: 'content/legal/registry.js', key: k, message: `"${k}" is approved and published without an effective date (YYYY-MM-DD)` });
      else if (entry.approval !== 'approved' && !isRealDate(entry.effective)) warnings.push(`content/legal/registry.js ${k}: published with approval "${entry.approval ?? 'unset'}" and no effective date (ruling C2: the owner approves the text and sets the date)`);
      if (entry.effective && !isRealDate(entry.effective)) add({ rule: 'legal', file: 'content/legal/registry.js', key: k, message: `"${k}" effective date "${entry.effective}" is not a real date` });
      const empty = files.filter((f) => fs.existsSync(f) && !read(f).trim());
      if (empty.length) {
        const msg = `"${k}" is published but ${empty.map((f) => rel(f, root)).join(' and ')} ${empty.length > 1 ? 'are' : 'is'} empty`;
        if (deployment === 'production') add({ rule: 'legal', file: 'content/legal/registry.js', key: k, message: `${msg}: a production build cannot publish an empty legal page` });
        else warnings.push(`${msg} (the legal builder writes it; a production build fails until then)`);
      }
    }

    // ---- 11. The commerce gate
    if (deployment === 'production' && commerceHintOf(env) === 'open') {
      for (const k of COMMERCE_PAGES) {
        const e = legal[k];
        if (!(e?.published && e.version && e.approval === 'approved' && isRealDate(e.effective))) {
          add({ rule: 'commerce-gate', file: 'content/legal/registry.js', key: k, message: `the commerce hint is open on a production build, but "${k}" is not published, approved and dated (07 §4.5; 03 §1.2)` });
        }
      }
    }
  }

  // ---- Demo data (3 to 6)
  for (const file of walk(path.join(root, 'src', 'demo'), (f) => f.endsWith('.json'))) {
    let data;
    try {
      data = JSON.parse(read(file));
    } catch (err) {
      add({ rule: 'format', file: rel(file, root), message: `not valid JSON: ${err.message}` });
      continue;
    }
    for (const [key, text] of strings(data)) {
      const lang = key.startsWith('ms.') || key.startsWith('ms[') ? 'ms' : 'en';
      textRules(text, lang, { file: rel(file, root), key }, { module: 'demo', words: false });
    }
  }

  // ---- Email templates (3 and 6): the text of their string literals
  for (const file of walk(path.join(root, 'server', 'email', 'templates'), (f) => /\.m?js$/.test(f) && !/\.test\.m?js$/.test(f))) {
    const { strings: lits } = lex(read(file));
    for (const s of lits) {
      const text = s.text;
      if (!/[A-Za-z]/.test(text)) continue;
      const where = { file: rel(file, root), line: s.line };
      for (const d of rules.dashes) if (d.pattern.test(text)) add({ ...where, rule: 'dash', text, message: `${d.id} in an email template (05 §11.3)` });
      for (const t of rules.typedFacts) if (t.pattern.test(text)) add({ ...where, rule: 'typed-fact', text, message: `typed ${t.why}` });
    }
  }

  // ---- Facts: provisional facts in use, owner facts still empty (warnings)
  const used = new Map();
  for (const lang of LANGS) {
    for (const w of words[lang].values()) {
      for (const [, text] of strings(w.value)) for (const m of text.matchAll(FACT_TOKEN)) {
        const list = used.get(m[1]) ?? new Set();
        list.add(w.id);
        used.set(m[1], list);
      }
    }
  }
  const provisional = [...used.keys()].filter((id) => facts[id]?.status === 'provisional').sort();
  if (provisional.length) warnings.push(`provisional facts in use (the owner's go-live list, 03b §4.1 rule 3): ${provisional.map((id) => `${id} (${[...used.get(id)].sort().join(', ')})`).join('; ')}`);
  const emptyOwner = Object.entries(facts).filter(([, f]) => {
    if (f.status !== 'owner') return false;
    const v = f.site ? site?.[f.site] : f.en;
    const text = v && typeof v === 'object' ? v.en : v;
    return !String(text ?? '').trim();
  }).map(([id]) => id).sort();
  if (emptyOwner.length) warnings.push(`owner facts still empty (every line that uses one stays hidden): ${emptyOwner.join(', ')}`);

  // ---- The allow list
  const problems = [];
  const usedAllow = new Set();
  for (const entry of allowList) {
    if (!entry || typeof entry.reason !== 'string' || !entry.reason.trim()) found.push({ rule: 'allow', file: 'tools/check_content.allow.mjs', message: `an entry without a reason: ${JSON.stringify(entry)}` });
  }
  for (const p of found) {
    const entry = allowList.find((e) => e?.reason?.trim() && e.file === p.file && e.rule === p.rule
      && (!e.key || (p.key !== undefined && (p.key === e.key || p.key.startsWith(`${e.key}.`) || p.key.startsWith(`${e.key}[`))))
      && (!e.match || String(p.text ?? '').includes(e.match)));
    if (entry) usedAllow.add(entry);
    else problems.push(p);
  }
  for (const entry of allowList) {
    if (entry?.reason && !usedAllow.has(entry) && fs.existsSync(path.join(root, entry.file))) {
      warnings.push(`tools/check_content.allow.mjs: the exception for ${entry.file}${entry.key ? ` ${entry.key}` : ''} [${entry.rule}] matches nothing: remove it`);
    }
  }

  const format = (p) => `${p.file}${p.line ? `:${p.line}` : ''}${p.key ? ` ${p.key}` : ''} [${p.rule}] ${p.message}${p.text !== undefined ? ` ("${snippet(p.text)}")` : ''}`;
  return {
    problems: problems.map(format),
    warnings,
    raw: problems,
    stats: { files: words.en.size + words.ms.size, strings: stringCount, allowed: found.length - problems.length },
  };
}

if (isMain(import.meta.url)) {
  const started = Date.now();
  const result = await checkContent();
  const { files, strings: n, allowed } = result.stats;
  process.exitCode = report('check_content', {
    ...result,
    summary: `${files} words files, ${n} strings${allowed ? `, ${allowed} line${allowed === 1 ? '' : 's'} let through by tools/check_content.allow.mjs` : ''} (${Date.now() - started} ms).`,
  });
}
