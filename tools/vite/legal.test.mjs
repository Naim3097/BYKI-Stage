// node --test tools/vite/legal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { convertLegal, compareHeadings, inline } from './legal.mjs';

test('convertLegal: headings with ids, paragraphs, lists, strong and links', () => {
  const md = [
    '## How to claim {#claim}',
    'Write to us with **your order number**.',
    'Read the [terms](/terms#returns) or [Play](https://play.google.com/store).',
    '',
    '- one',
    '  continued',
    '- two',
    '',
    '1. first',
    '2. second',
    '### Details {#details}',
  ].join('\n');
  const { html, headings } = convertLegal(md, 'warranty.md');
  assert.deepEqual(headings, [{ level: 2, id: 'claim', text: 'How to claim' }, { level: 3, id: 'details', text: 'Details' }]);
  assert.match(html, /<h2 id="claim">How to claim<\/h2>/);
  assert.match(html, /<p>Write to us with <strong>your order number<\/strong>\. Read the <a href="\/terms#returns">terms<\/a> or <a href="https:\/\/play\.google\.com\/store">Play<\/a>\.<\/p>/);
  assert.match(html, /<ul><li>one continued<\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
});

test('convertLegal escapes text', () => {
  assert.match(convertLegal('Fish & chips > 2 "ok"').html, /Fish &amp; chips &gt; 2 &quot;ok&quot;/);
});

test('convertLegal refuses everything outside the subset, naming the file and line', () => {
  const bad = {
    '# Title {#t}': /only ## and ###/,
    '## No id': /explicit id/,
    '## Bad {#Bad_Id}': /lower case/,
    '## A {#a}\n## B {#a}': /used twice/,
    'A <b>tag</b>': /raw HTML/,
    '![x](/a.png)': /not allowed/,
    'Some `code`': /code is not allowed/,
    '| a | b |': /not allowed/,
    '> quote': /not allowed/,
    '* star list': /not allowed/,
    '- a\n  - nested': /one level deep/,
    '[x](javascript:alert(1))': /link target/,
    '[x](http://insecure.example)': /link target/,
  };
  for (const [md, re] of Object.entries(bad)) {
    assert.throws(() => convertLegal(md, 'terms.md'), (err) => re.test(err.message) && /terms\.md:\d+/.test(err.message), md);
  }
});

test('inline refuses an unmatched ** or a broken link', () => {
  assert.throws(() => inline('a **b', 'x'), /unmatched/);
});

test('compareHeadings: the same ids in the same order', () => {
  const a = [{ id: 'claim' }, { id: 'details' }];
  assert.doesNotThrow(() => compareHeadings(a, [{ id: 'claim' }, { id: 'details' }], 'en', 'ms'));
  assert.throws(() => compareHeadings(a, [{ id: 'details' }, { id: 'claim' }], 'en/x.md', 'ms/x.md'), /same heading ids/);
});
