// Reads a words file (src/content/<lang>/<id>.js) the strict way of 07 §6.2 rule 1: a default export of
// objects, arrays, single-quoted strings, numbers, booleans and null, with comments. No imports, functions,
// template literals, double quotes, spreads, computed keys, identifiers as values or JSX. Anything else is
// an error naming the line, so a words file can never run code.
//
//   parseWords(source, file) -> { value, lines }   lines: Map of key path ('meta.title', 'links[2].label') to line
//   strings(value)            -> [[path, text], ...] every string leaf, in order

export class WordsError extends Error {}

const ID_START = /[A-Za-z_$]/;
const ID_PART = /[A-Za-z0-9_$]/;

export function parseWords(source, file = 'words file') {
  const src = String(source);
  let i = 0;
  let line = 1;
  let col = 1;
  const lines = new Map();

  const fail = (msg) => {
    throw new WordsError(`${file}:${line}:${col}: ${msg}`);
  };
  const advance = (n = 1) => {
    for (let k = 0; k < n; k += 1) {
      if (src[i] === '\n') {
        line += 1;
        col = 1;
      } else col += 1;
      i += 1;
    }
  };
  const skip = () => {
    for (;;) {
      if (i >= src.length) return;
      const c = src[i];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n' || c === '\uFEFF') advance();
      else if (c === '/' && src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') advance();
      } else if (c === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2);
        if (end === -1) fail('a /* comment is never closed');
        advance(end + 2 - i);
      } else return;
    }
  };
  const word = () => {
    let s = '';
    let j = i;
    while (j < src.length && ID_PART.test(src[j])) s += src[j++];
    return s;
  };
  const describe = () => {
    if (i >= src.length) return 'the end of the file';
    const c = src[i];
    if (ID_START.test(c)) return `"${word()}"`;
    return `"${c}"`;
  };
  const refuse = () => {
    const c = src[i];
    if (c === '`') fail('template literals are not allowed in words files: use a single-quoted string, and {name} for run-time values');
    if (c === '"') fail('use single quotes for words strings');
    if (c === '<') fail('JSX and HTML are not allowed in words files');
    if (c === '.' && src.startsWith('...', i)) fail('spreads are not allowed in words files: write every key');
    if (c === '[' ) fail('computed keys are not allowed in words files');
    if (ID_START.test(c ?? '')) {
      const w = word();
      if (w === 'import' || w === 'require') fail('imports are not allowed in words files: a words file holds plain data only');
      if (w === 'function' || src.slice(i).match(/^[A-Za-z_$][\w$]*\s*=>/)) fail('functions are not allowed in words files');
      fail(`"${w}" is not a plain value: words files hold only strings, numbers, booleans, null, objects and arrays`);
    }
    if (c === '(') fail('functions and expressions are not allowed in words files');
    fail(`unexpected ${describe()}`);
  };

  const parseString = () => {
    advance(); // opening quote
    let out = '';
    for (;;) {
      if (i >= src.length || src[i] === '\n') fail('a string is not closed on its line');
      const c = src[i];
      if (c === "'") {
        advance();
        return out;
      }
      if (c === '\\') {
        const e = src[i + 1];
        const simple = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0', "'": "'", '"': '"', '\\': '\\' };
        if (e in simple && !(e === '0' && /[0-9]/.test(src[i + 2] ?? ''))) {
          out += simple[e];
          advance(2);
        } else if (e === 'x' && /^[0-9a-fA-F]{2}$/.test(src.slice(i + 2, i + 4))) {
          out += String.fromCharCode(parseInt(src.slice(i + 2, i + 4), 16));
          advance(4);
        } else if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) {
          out += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16));
          advance(6);
        } else if (e === 'u' && src[i + 2] === '{') {
          const end = src.indexOf('}', i + 3);
          const hex = src.slice(i + 3, end);
          if (end === -1 || !/^[0-9a-fA-F]{1,6}$/.test(hex)) fail('a \\u{...} escape is malformed');
          out += String.fromCodePoint(parseInt(hex, 16));
          advance(end + 1 - i);
        } else {
          fail(`the escape \\${e ?? ''} is not allowed in a words string`);
        }
        continue;
      }
      out += c;
      advance();
    }
  };

  const parseNumber = () => {
    const m = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(src.slice(i));
    if (!m) fail(`unexpected ${describe()}`);
    advance(m[0].length);
    if (ID_PART.test(src[i] ?? '')) fail('a number is followed by letters');
    return Number(m[0]);
  };

  const parseValue = (path) => {
    skip();
    const c = src[i];
    lines.set(path, line);
    if (c === '{') return parseObject(path);
    if (c === '[') return parseArray(path);
    if (c === "'") return parseString();
    if (c === '-' || (c >= '0' && c <= '9')) return parseNumber();
    if (ID_START.test(c ?? '')) {
      const w = word();
      if (w === 'true' || w === 'false' || w === 'null') {
        advance(w.length);
        if (src.slice(i).match(/^\s*(=>|\()/)) refuse();
        return w === 'true' ? true : w === 'false' ? false : null;
      }
    }
    return refuse();
  };

  const parseObject = (path) => {
    advance(); // {
    const obj = {};
    for (;;) {
      skip();
      if (src[i] === '}') {
        advance();
        return obj;
      }
      let key;
      if (src[i] === "'") key = parseString();
      else if (ID_START.test(src[i] ?? '')) {
        key = word();
        advance(key.length);
      } else refuse();
      skip();
      if (src[i] === '(') fail('methods are not allowed in words files');
      if (src[i] !== ':') fail(`expected ":" after the key "${key}", found ${describe()}`);
      advance();
      if (Object.prototype.hasOwnProperty.call(obj, key)) fail(`the key "${key}" appears twice in one object`);
      const childPath = path ? `${path}.${key}` : key;
      obj[key] = parseValue(childPath);
      skip();
      if (src[i] === ',') {
        advance();
        continue;
      }
      if (src[i] === '}') continue;
      fail(`expected "," or "}" after the value of "${key}", found ${describe()}`);
    }
  };

  const parseArray = (path) => {
    advance(); // [
    const arr = [];
    for (;;) {
      skip();
      if (src[i] === ']') {
        advance();
        return arr;
      }
      if (src[i] === ',') fail('an array has an empty slot');
      arr.push(parseValue(`${path}[${arr.length}]`));
      skip();
      if (src[i] === ',') {
        advance();
        continue;
      }
      if (src[i] === ']') continue;
      fail(`expected "," or "]" in an array, found ${describe()}`);
    }
  };

  skip();
  if (word() !== 'export') {
    if (word() === 'import') refuse();
    fail('a words file starts with "export default" (after its comments)');
  }
  advance(6);
  skip();
  if (word() !== 'default') fail('a words file has one default export: "export default { ... }"');
  advance(7);
  const value = parseValue('');
  skip();
  if (src[i] === ';') advance();
  skip();
  if (i < src.length) fail(`nothing may follow the default export, found ${describe()}`);
  return { value, lines };
}

/** Every string leaf with its key path, in document order. */
export function strings(value, path = '', out = []) {
  if (typeof value === 'string') out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, k) => strings(v, `${path}[${k}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, path ? `${path}.${k}` : k, out);
  return out;
}

/** The kind of a value for the parity check: string, number, boolean, null, list or object. */
export const kindOf = (v) => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
