// A small JavaScript lexer for the checks: it separates comments, string literals and code, so a rule can
// look only at what a file says (its strings) or only at what it does (its code). Plain .js and .mjs files;
// JSX text is not understood (check_code reads .jsx files line by line instead).
//
//   lex(source) -> { code, bare, strings: [{ text, line, quote }] }
//     code     the source with comments, string contents and template text blanked (newlines kept)
//     bare     the source with only the comments blanked
//     strings  every string literal and every template literal's text part, in order

const REGEX_BEFORE = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
const REGEX_KEYWORDS = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;

const blank = (s) => s.replace(/[^\n]/g, ' ');

export function lex(source) {
  const src = String(source);
  let code = '';
  let bare = '';
  const strings = [];
  let line = 1;
  let i = 0;
  let last = ''; // the last significant code character, for telling a regex from a division
  const templateDepth = []; // for each open template, the brace depth of its ${ } expression

  const emit = (codePart, barePart) => {
    code += codePart;
    bare += barePart;
  };

  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];

    if (c === '/' && next === '/') {
      const end = src.indexOf('\n', i);
      const stop = end === -1 ? src.length : end;
      const b = blank(src.slice(i, stop));
      emit(b, b);
      i = stop;
      continue;
    }
    if (c === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? src.length : end + 2;
      const chunk = src.slice(i, stop);
      const b = blank(chunk);
      emit(b, b);
      line += (chunk.match(/\n/g) || []).length;
      i = stop;
      continue;
    }
    if (c === "'" || c === '"') {
      const start = line;
      let j = i + 1;
      let text = '';
      while (j < src.length && src[j] !== c && src[j] !== '\n') {
        if (src[j] === '\\' && j + 1 < src.length) {
          text += src.slice(j, j + 2);
          j += 2;
        } else {
          text += src[j];
          j += 1;
        }
      }
      strings.push({ text, line: start, quote: c });
      const end = src[j] === c ? j + 1 : j;
      emit(c + blank(src.slice(i + 1, j)) + (src[j] === c ? c : ''), src.slice(i, end));
      i = end;
      last = c;
      continue;
    }
    if (c === '`' || (c === '}' && templateDepth.length && templateDepth[templateDepth.length - 1] === 0)) {
      // the start of a template, or the end of a ${ } expression inside one
      if (c === '}') templateDepth.pop();
      const start = line;
      let j = i + 1;
      let text = '';
      let closed = false;
      while (j < src.length) {
        if (src[j] === '\\' && j + 1 < src.length) {
          text += src.slice(j, j + 2);
          j += 2;
          continue;
        }
        if (src[j] === '`') {
          closed = true;
          break;
        }
        if (src[j] === '$' && src[j + 1] === '{') break;
        if (src[j] === '\n') line += 1;
        text += src[j];
        j += 1;
      }
      strings.push({ text, line: start, quote: '`' });
      if (closed) {
        emit(c + blank(src.slice(i + 1, j)) + '`', src.slice(i, j + 1));
        i = j + 1;
        last = '`';
      } else if (j < src.length) {
        emit(c + blank(src.slice(i + 1, j)) + '${', src.slice(i, j + 2));
        templateDepth.push(0);
        i = j + 2;
        last = '{';
      } else {
        emit(c + blank(src.slice(i + 1, j)), src.slice(i, j));
        i = j;
      }
      continue;
    }
    if (c === '/' && (last === '' || REGEX_BEFORE.has(last) || REGEX_KEYWORDS.test(code.trimEnd()))) {
      // a regular expression literal
      let j = i + 1;
      let inClass = false;
      while (j < src.length && src[j] !== '\n') {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src[j] === '[') inClass = true;
        else if (src[j] === ']') inClass = false;
        else if (src[j] === '/' && !inClass) break;
        j += 1;
      }
      j = Math.min(j + 1, src.length);
      while (j < src.length && /[a-z]/i.test(src[j])) j += 1;
      emit(src.slice(i, j), src.slice(i, j));
      i = j;
      last = ')';
      continue;
    }
    if (templateDepth.length) {
      if (c === '{') templateDepth[templateDepth.length - 1] += 1;
      else if (c === '}') templateDepth[templateDepth.length - 1] -= 1;
    }
    if (c === '\n') line += 1;
    if (!/\s/.test(c)) last = c;
    emit(c, c);
    i += 1;
  }
  return { code, bare, strings };
}

/** The source with comments blanked (strings kept), for rules about code. Lines keep their numbers. */
export const stripComments = (source) => lex(source).bare;

/**
 * For .jsx files, which the lexer cannot read: each line without its // comment (when the // is not inside
 * quotes) and without block comments, so rules ignore commented-out code. Returns an array of lines.
 */
export function jsxLines(source) {
  const lines = String(source).split('\n');
  let inBlock = false;
  return lines.map((raw) => {
    let out = '';
    let quote = '';
    for (let i = 0; i < raw.length; i += 1) {
      const c = raw[i];
      if (inBlock) {
        if (c === '*' && raw[i + 1] === '/') {
          inBlock = false;
          i += 1;
        }
        continue;
      }
      if (quote) {
        out += c;
        if (c === '\\') {
          out += raw[i + 1] ?? '';
          i += 1;
        } else if (c === quote) quote = '';
        continue;
      }
      if (c === '/' && raw[i + 1] === '/') break;
      if (c === '/' && raw[i + 1] === '*') {
        inBlock = true;
        i += 1;
        continue;
      }
      if (c === "'" || c === '"' || c === '`') quote = c;
      out += c;
    }
    return out;
  });
}
