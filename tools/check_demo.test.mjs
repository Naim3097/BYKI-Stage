// Tests for tools/check_demo.mjs and tools/demo/lib.mjs: the repository passes, and every rule fails on a
// fixture made to break it (07 §11.5). Run with npm test.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/files.mjs';
import { checkData, checkDemo } from './check_demo.mjs';
import { readSource, strip, decode, supportedPids, monitorStatus, sameAsShown, woff2CodePoints, wordsSource, FONT } from './demo/lib.mjs';
import { parseWords } from './lib/words.mjs';

const base = () => readSource(ROOT);
const fails = (mutate, rule, text) => {
  const d = base();
  mutate(d);
  const out = checkData(d);
  const hit = out.filter((p) => p.startsWith(`[${rule}]`) && (!text || p.includes(text)));
  assert.ok(hit.length > 0, `expected a [${rule}] problem${text ? ` with "${text}"` : ''}, got:\n${out.join('\n') || '(none)'}`);
};

test('the repository passes the demo check', async () => {
  const { problems } = await checkDemo();
  assert.deepEqual(problems, []);
});

test('the sample data passes the data rules', () => {
  assert.deepEqual(checkData(base()), []);
});

test('parity: keys, order, lengths, numbers, tokens and technical strings', () => {
  fails((d) => { delete d.ms.page.lead; }, 'parity', 'keys differ');
  fails((d) => { const { lead, ...rest } = d.ms.page; d.ms.page = { lead, ...rest }; }, 'parity', 'different order');
  fails((d) => { d.ms.page.steps[0].items.push('Satu lagi'); }, 'parity', 'items');
  fails((d) => { d.ms.timing.tickMs = 900; }, 'parity', 'timing.tickMs');
  fails((d) => { const i = d.ms.page.steps[0].items.findIndex((t) => t.includes('{adapter}')); d.ms.page.steps[0].items[i] = d.ms.page.steps[0].items[i].replace('{adapter}', 'penyesuai'); }, 'parity', 'tokens differ');
  fails((d) => { d.ms.codes[0].raw = '43 01 01 72'; }, 'parity', 'technical string');
});

test('j1979: raw replies, codes and counts', () => {
  fails((d) => { d.en.readings[0].raw = ['41 05 81']; }, 'j1979', 'readings.coolant');
  fails((d) => { d.en.readings[2].raw = ['41 06 90', '41 07 8E']; }, 'j1979', 'fuelTrim');
  fails((d) => { d.en.codes[0].raw = '43 01 01 72'; }, 'j1979', 'P0171');
  fails((d) => { d.en.vehicle.confirmedCodes = 2; }, 'j1979', 'confirmedCodes');
  fails((d) => { d.en.adapterWords.groups[0].rows[4][1] = '41 00 BE 3F A8 13'; }, 'j1979', 'PID 10');
  fails((d) => { d.en.adapterWords.groups[1].rows[0][1] = '41 01 01 07 E5 00'; }, 'j1979', 'light');
  fails((d) => { d.en.freezeFrame.rows.pop(); }, 'j1979', '11');
});

test('traces end on the value, stay in band and match the line', () => {
  fails((d) => { d.en.traces.coolant[12] = 89; }, 'traces', 'ends on');
  fails((d) => { d.en.traces.coolant[3] = 120; }, 'traces', 'band');
  fails((d) => { d.en.systems[1].line = 'Held between 85 and 90 °C for the whole minute'; }, 'traces', 'quote');
});

test('timing matches the disclosures', () => {
  fails((d) => { d.en.timing.codesMs = 1500; }, 'timing', 'not 8 s');
  fails((d) => { d.en.page.steps[2].caption = 'Sped up for this demo: about a minute in the app, 9 seconds here.'; }, 'timing', 'caption');
  fails((d) => { d.en.teaser.speed = 'Sped up: 5 seconds here.'; }, 'timing', 'teaser.speed');
});

test('text: dashes and straight apostrophes', () => {
  fails((d) => { d.en.page.lead = 'A simulation \u2014 with sample data.'; }, 'text', 'em dash');
  fails((d) => { d.en.page.lead = 'It\'s a simulation.'; }, 'text', 'apostrophe');
});

test('banned content, units and the car name', () => {
  fails((d) => { d.en.page.lead = 'Works on a Proton.'; }, 'banned', 'make');
  fails((d) => { d.en.page.lead = 'Covered by the warranty.'; }, 'banned', 'warranty');
  fails((d) => { d.ms.page.lead = 'Harga RM 99.'; }, 'banned', 'RM');
  fails((d) => { d.en.page.lead = 'Your engine health is fine.'; }, 'banned', 'health');
  fails((d) => { d.en.page.lead = 'It reads 12.4V.'; }, 'units');
  fails((d) => { d.en.car.modelName = 'Sample car: Honda City, 2019'; }, 'car', 'make');
});

test('decoder rows follow readCode() (T19, in part)', () => {
  fails((d) => { d.en.codes[0].decoder[2][0] = '2'; d.ms.codes[0].decoder[2][0] = '2'; }, 'decoder', 'should be "1"');
  fails((d) => { d.en.codes[1].decoder.pop(); d.ms.codes[1].decoder.pop(); }, 'decoder', 'needs 4 rows');
  fails((d) => { d.en.codes[0].code = 'X0171'; d.ms.codes[0].code = 'X0171'; }, 'decoder', 'cannot read');
});

test('rulings C4 and C5', () => {
  fails((d) => { d.en.label.sticky = 'Simulation · Sample data'; }, 'rulings', 'sticky');
  fails((d) => { d.en.page.picture = { alt: 'x', caption: 'y' }; }, 'rulings', 'picture');
  fails((d) => { d.en.page.scope[2][1] = 'Android phones. {fact:app.iphone}'; }, 'rulings', 'phone row');
  fails((d) => { d.ms.page.closing.line = 'Anda dan mekanik anda kini melihat maklumat yang sama.'; }, 'rulings', 'ruling 15');
  fails((d) => { d.en.label.stage = 'Simulation · Sample data'; }, 'rulings', 'Not your car');
  fails((d) => { d.en.screens.ask.toValue = 'A partner workshop'; }, 'rulings', 'C5');
  fails((d) => { d.ms.page.next.askPoints[0] = 'Perkhidmatan ini percuma.'; }, 'rulings', 'C5');
});

test('J1979 helpers decode the 04 §8.2 table', () => {
  assert.equal(decode('41 05 80').value, 88);
  assert.equal(decode('41 42 37 14').value, 14.1);
  assert.equal(decode('41 0C 0B A4').value, 745);
  assert.deepEqual(decode('43 01 01 71').codes, ['P0171']);
  assert.deepEqual(decode('47 01 03 00').codes, ['P0300']);
  assert.ok(sameAsShown(decode('41 06 84').value, 3.1));
  assert.ok(!supportedPids('41 00 BE 3E A8 13').includes(0x10));
  assert.deepEqual(monitorStatus('41 01 81 07 E5 00'), { light: true, count: 1, spark: true, supported: 8, complete: 8 });
});

test('the font reader sees the subset\'s characters, and the words writer round-trips', () => {
  const cps = woff2CodePoints(fs.readFileSync(path.join(ROOT, FONT)));
  for (const ch of 'P0171 °C·’\u2212') assert.ok(cps.has(ch.codePointAt(0)), `missing ${ch}`);
  const data = strip(base().en);
  const text = wordsSource('en', { meta: { title: 'T | BYKI' } }, data);
  const { value } = parseWords(text, 'x.js');
  assert.deepEqual(value.page, data.page);
  assert.equal(value.freezeFrame, undefined);
  assert.ok(!value.systems.some((s) => s.id === 'warmUp'));
});
