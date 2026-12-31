// The legal Markdown converter (07 §6.4). Each content/legal/{en,ms}/<page>.md import becomes
// `export default { html, headings }`. It accepts only:
// - ## and ### headings, each with an explicit id: "## How to claim {#claim}";
// - paragraphs;
// - "-" and "1." lists, one level deep (a line indented by two or more spaces continues the item);
// - **strong**;
// - links to site paths ("/warranty#claim") or to https:// addresses.
// Anything else (raw HTML, images, code, tables, quotes, other headings, nested lists) stops the build,
// naming the file and the line. English and Malay must have the same heading ids in the same order.
// All text is escaped, and only the tags written here are emitted, so Legal.jsx can render the html.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { deploymentOf } from './env.mjs';

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SITE_PATH = /^\/[a-z0-9\-/]*(?:#[a-z0-9-]+)?$/;

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Inline formatting: **strong** and [label](target). Throws on anything that looks like other Markdown. */
export function inline(text, where) {
  if (/<[a-z/!]/i.test(text)) throw new Error(`${where}: raw HTML is not allowed`);
  if (/!\[/.test(text)) throw new Error(`${where}: images are not allowed`);
  if (/`/.test(text)) throw new Error(`${where}: code is not allowed`);
  const parts = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    parts.push(escapeHtml(text.slice(last, m.index)));
    if (m[1] !== undefined) {
      parts.push(`<strong>${escapeHtml(m[1])}</strong>`);
    } else {
      const target = m[3];
      const ok = SITE_PATH.test(target) || /^https:\/\/[^\s"'<>]+$/.test(target);
      if (!ok) throw new Error(`${where}: link target "${target}" must be a site path such as /warranty#claim or an https:// address`);
      parts.push(`<a href="${escapeHtml(target)}">${escapeHtml(m[2])}</a>`);
    }
    last = re.lastIndex;
  }
  parts.push(escapeHtml(text.slice(last)));
  const out = parts.join('');
  if (/\*\*|\[[^\]]*\]\(/.test(out)) throw new Error(`${where}: unmatched ** or a malformed link`);
  return out;
}

/** Converts one legal Markdown file. `file` is used in error messages only. */
export function convertLegal(source, file = 'legal.md') {
  const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  const headings = [];
  const ids = new Set();
  let para = null; // { lines: [], at }
  let list = null; // { tag, items: [ { text, at } ] }

  const flushPara = () => {
    if (!para) return;
    html.push(`<p>${inline(para.lines.join(' '), `${file}:${para.at}`)}</p>`);
    para = null;
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it) => `<li>${inline(it.text, `${file}:${it.at}`)}</li>`).join('');
    html.push(`<${list.tag}>${items}</${list.tag}>`);
    list = null;
  };

  lines.forEach((raw, i) => {
    const at = i + 1;
    const where = `${file}:${at}`;
    const line = raw.replace(/\s+$/, '');
    if (line.trim() === '') {
      flushPara();
      flushList();
      return;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      flushList();
      const level = heading[1].length;
      if (level !== 2 && level !== 3) throw new Error(`${where}: only ## and ### headings are allowed`);
      const hm = /^(.*?)\s*\{#([^}]+)\}$/.exec(heading[2]);
      if (!hm) throw new Error(`${where}: a heading needs an explicit id, for example "## How to claim {#claim}"`);
      const [, text, id] = hm;
      if (!ID.test(id)) throw new Error(`${where}: heading id "${id}" must be lower case letters, digits and hyphens`);
      if (ids.has(id)) throw new Error(`${where}: heading id "${id}" is used twice`);
      ids.add(id);
      headings.push({ level, id, text });
      html.push(`<h${level} id="${id}">${inline(text, where)}</h${level}>`);
      return;
    }
    if (/^\s*(>|```|~~~|\||<|!\[|[*+]\s)/.test(line) || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      throw new Error(`${where}: this Markdown is not allowed in legal pages (quotes, code, tables, HTML, images, rules, "*" or "+" lists)`);
    }
    const bullet = /^- (.*)$/.exec(line);
    const numbered = /^\d+\. (.*)$/.exec(line);
    if (bullet || numbered) {
      flushPara();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      if (!list) list = { tag, items: [] };
      list.items.push({ text: (bullet || numbered)[1], at });
      return;
    }
    if (/^\s+(- |\d+\. )/.test(line)) throw new Error(`${where}: lists may be one level deep only`);
    if (/^\s{2,}\S/.test(line) && list) {
      list.items[list.items.length - 1].text += ` ${line.trim()}`;
      return;
    }
    flushList();
    if (!para) para = { lines: [], at };
    para.lines.push(line.trim());
  });
  flushPara();
  flushList();
  return { html: html.join('\n'), headings };
}

/** Throws when the English and Malay heading ids differ in content or order. */
export function compareHeadings(a, b, fileA, fileB) {
  const ia = a.map((h) => h.id).join(',');
  const ib = b.map((h) => h.id).join(',');
  if (ia !== ib) throw new Error(`${fileA} and ${fileB} must have the same heading ids in the same order.\n  ${fileA}: ${ia}\n  ${fileB}: ${ib}`);
}

export function legal() {
  let root = process.cwd();
  let legalDir = '';
  let registry = null; // production builds only: content/legal/registry.js, read once per build
  return {
    name: 'byki-legal',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
      legalDir = path.join(root, 'content', 'legal');
    },
    async buildStart() {
      registry = null;
      if (deploymentOf(process.env) !== 'production') return;
      const file = path.join(root, 'content', 'legal', 'registry.js');
      registry = (await import(`${pathToFileURL(file).href}?t=${Date.now()}`)).legal ?? {};
    },
    load(id) {
      if (id.startsWith('\0')) return null;
      const file = path.resolve(id.split('?')[0]);
      const rel = path.relative(legalDir, file);
      if (!file.endsWith('.md') || rel.startsWith('..') || path.isAbsolute(rel)) return null;
      const [lang, name] = rel.split(path.sep);
      if (!['en', 'ms'].includes(lang) || !name) this.error(`${rel}: legal pages live in content/legal/en/ and content/legal/ms/`);
      const shown = path.relative(root, file).split(path.sep).join('/');
      // Production ships only the texts of published pages (request legal-001, part 3): an unpublished draft
      // becomes an empty text, so it is not a fetchable chunk before the lawyer and the owner approve it.
      // Production never routes to an unpublished page, and Legal.jsx reads an empty text as "no text yet".
      if (registry && !registry[name.replace(/\.md$/, '')]?.published) {
        return { code: 'export default { html: "", headings: [] };\n', map: null };
      }
      let out;
      try {
        out = convertLegal(fs.readFileSync(file, 'utf8'), shown);
        const twin = path.join(legalDir, lang === 'en' ? 'ms' : 'en', name);
        if (fs.existsSync(twin)) {
          this.addWatchFile(twin);
          const other = convertLegal(fs.readFileSync(twin, 'utf8'), path.relative(root, twin).split(path.sep).join('/'));
          compareHeadings(out.headings, other.headings, shown, path.relative(root, twin).split(path.sep).join('/'));
        }
      } catch (err) {
        this.error(err.message);
      }
      return { code: `export default ${JSON.stringify(out)};\n`, map: null };
    },
  };
}
