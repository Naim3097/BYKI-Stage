// Keeps the coolant ruler on /how-it-works in step with the demo's sample data (src/demo/sample-data.json):
// the scale drawn in Ruler.jsx, the band, needle and figure positions in how-it-works.css, the figure and caption
// in the words, and the normal range in the fact live.coolant must all describe the same reading. The drawing
// uses CSS percentages (no style attributes under the CSP), so a change to the sample data, the scale or the
// fact would otherwise leave the drawing and its caption disagreeing without a sound.
// Owner: the how-it-works page builder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { facts } from '../../content/facts.js';
import en from '../../content/en/how-it-works.js';
import ms from '../../content/ms/how-it-works.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const data = JSON.parse(read('../../demo/sample-data.json'));
const ruler = read('./Ruler.jsx');
const css = read('../../styles/pages/how-it-works.css');

/** The declarations of the first rule whose selector is exactly `selector` (the page CSS has no nesting). */
function rule(selector) {
  const at = css.indexOf(`${selector} {`);
  assert.notEqual(at, -1, `how-it-works.css has a rule for ${selector}`);
  return css.slice(at, css.indexOf('}', at));
}
/** A percentage property of a rule, as a number (a unitless 0 counts as 0%). */
function percent(selector, prop) {
  const m = rule(selector).match(new RegExp(`(?:^|[\\s;{])${prop}:\\s*([\\d.]+)(%?)`));
  assert.ok(m && (m[2] === '%' || Number(m[1]) === 0), `${selector} sets ${prop} in %`);
  return Number(m[1]);
}
const close = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 0.01, `${what}: ${actual}, expected ${expected}`);

// The scale as Ruler.jsx draws it: the major figures, and ticks every `step` over `length` marks.
const numbers = ruler.match(/const NUMBERS = \[([^\]]+)\]/)[1].split(',').map(Number);
const ticks = ruler.match(/Array\.from\(\{ length: (\d+) \}, \(_, i\) => i \* (\d+)\)/);
const span = (Number(ticks[1]) - 1) * Number(ticks[2]);

for (const lang of ['en', 'ms']) {
  const range = data[lang].ranges.coolant;
  const value = data[lang].readings.find((r) => r.id === 'coolant').value;
  const at = (c) => ((c - range.scaleMin) / (range.scaleMax - range.scaleMin)) * 100;

  test(`ruler (${lang}): the drawn scale is the sample data's scale`, () => {
    assert.equal(numbers[0], range.scaleMin);
    assert.equal(numbers.at(-1), range.scaleMax);
    assert.equal(span, range.scaleMax - range.scaleMin, 'the ticks cover the scale');
    numbers.forEach((n, i) => close(percent(`.p-how-it-works .scale__nums span:nth-child(${i + 1})`, 'inset-inline-start'), at(n), `figure ${n}`));
  });

  test(`ruler (${lang}): the band is the normal range and the needle is the reading`, () => {
    close(percent('.p-how-it-works .scale__band', 'inset-inline-start'), at(range.normalMin), 'band start');
    close(percent('.p-how-it-works .scale__band', 'inline-size'), at(range.normalMax) - at(range.normalMin), 'band width');
    close(percent('.p-how-it-works .scale__needle', 'inline-size'), at(value), 'needle');
    assert.ok(value >= range.normalMin && value <= range.normalMax, 'the reading is Normal, as the ruler says');
  });

  test(`ruler (${lang}): the words and the fact say the same reading`, () => {
    const words = lang === 'en' ? en : ms;
    assert.equal(words.results.ruler.figure, String(value));
    assert.match(words.results.ruler.caption, new RegExp(`\\b${value}\\u00A0°C`));
    assert.ok(words.results.ruler.caption.includes('{fact:live.coolant}'), 'the caption gives the range from the fact');
    const joiner = lang === 'en' ? 'to' : 'hingga';
    assert.ok(facts['live.coolant'][lang].startsWith(`${range.normalMin} ${joiner} ${range.normalMax} °C`), `live.coolant (${lang}) is the sample range`);
  });
}
