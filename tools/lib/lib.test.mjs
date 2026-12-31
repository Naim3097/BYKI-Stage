// tools/lib: the strict words parser (07 §6.2 rule 1), the lexer the checks use, and the date helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseWords, strings, kindOf, WordsError } from './words.mjs';
import { lex, stripComments, jsxLines } from './jslex.mjs';
import { todayInMalaysia, isRealDate, ROOT, walk } from './files.mjs';

test('parseWords reads plain data with comments, escapes and line numbers', () => {
  const { value, lines } = parseWords("// header\nexport default {\n  meta: { title: 'It\\'s here | BYKI' },\n  list: ['a', 'b\\nc'],\n  n: 3, ok: true, none: null,\n  'quoted-key': 'x',\n};\n");
  assert.deepEqual(value, { meta: { title: "It's here | BYKI" }, list: ['a', 'b\nc'], n: 3, ok: true, none: null, 'quoted-key': 'x' });
  assert.equal(lines.get('meta.title'), 3);
  assert.equal(lines.get('list[1]'), 4);
  assert.deepEqual(strings(value).map(([k]) => k), ['meta.title', 'list[0]', 'list[1]', 'quoted-key']);
  assert.equal(kindOf([]), 'list');
  assert.equal(kindOf(null), 'null');
});

test('parseWords refuses anything that could run code or hide a key', () => {
  const bad = [
    ["import x from './x.js';\nexport default {};", /import/i],
    ['export default { a: `template` };', /template/i],
    ['export default { a: "double" };', /double|quote/i],
    ['export default { a: <b>x</b> };', /./],
    ['export default { ...other };', /spread|\.\.\./i],
    ["export default { [key]: 'x' };", /computed|\[/i],
    ['export default { a: () => 1 };', /./],
    ['export default { a: someName };', /./],
    ["export default { a: 'x', a: 'y' };", /twice/i],
    ["export default { a: '\\q' };", /escape/i],
  ];
  for (const [src, re] of bad) {
    assert.throws(() => parseWords(src, 'x.js'), (err) => err instanceof WordsError && re.test(err.message), src);
  }
});

test('parseWords agrees with Node on every words file in the repository', async () => {
  for (const file of walk(path.join(ROOT, 'src', 'content'), (f) => /[\\/](en|ms)[\\/][^\\/]+\.js$/.test(f))) {
    const parsed = parseWords(fs.readFileSync(file, 'utf8'), file).value;
    const imported = (await import(pathToFileURL(file).href)).default;
    assert.deepEqual(parsed, imported, file);
  }
});

test('lex separates code, comments and strings, keeping every position', () => {
  const src = "const a = 'x // not a comment'; // first note\nconst b = `t ${a + '}'} u`; /* second note */ const r = /'/g;\n";
  const { code, bare, strings: lits } = lex(src);
  assert.equal(code.length, src.length);
  assert.equal(bare.length, src.length);
  assert.ok(!bare.includes('first note') && !bare.includes('second note'));
  assert.ok(bare.includes("'x // not a comment'"));
  assert.ok(!code.includes('not a comment'));
  assert.deepEqual(lits.map((s) => s.text), ['x // not a comment', 't ', '}', ' u']);
  assert.equal(stripComments('a /* b */ c'), 'a         c');
  // jsxLines drops comments line by line (check_code needs only line numbers)
  assert.deepEqual(jsxLines('const a = 1; // x\n<p>{/* y */}text</p>'), ['const a = 1; ', '<p>{}text</p>']);
});

test('dates: today in Malaysia and real calendar dates', () => {
  assert.equal(todayInMalaysia(new Date('2026-12-31T16:30:00Z')), '2027-01-01', '00:30 on 1 January in Kuala Lumpur');
  assert.equal(todayInMalaysia(new Date('2026-12-31T15:30:00Z')), '2026-12-31');
  assert.equal(isRealDate('2028-02-29'), true);
  assert.equal(isRealDate('2027-02-29'), false);
  assert.equal(isRealDate('2027-1-5'), false);
  assert.equal(isRealDate(null), false);
});
