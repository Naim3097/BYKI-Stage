// tools/og.mjs: the card list, the gradient geometry and the line rules (06 §8). Rendering needs Chrome
// and playwright-core, so it is tried by hand with npm run og, not here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARDS, gradientPoint, gradientY, lineFor, lineProblems } from './og.mjs';
import { ROOT } from './lib/files.mjs';
import { table, notFoundEntry } from '../src/route-table.js';

test('11 cards (06 §8.2), and every route names one of them', () => {
  assert.equal(CARDS.length, 11);
  const ids = new Set(CARDS.map((c) => c.id));
  for (const r of [...table, notFoundEntry]) assert.ok(ids.has(r.og), `route ${r.id} names og "${r.og}"`);
  for (const c of CARDS) if (c.still) assert.ok(fs.existsSync(path.join(ROOT, c.still.file)), c.still.file);
});

test('the gradient card: the logo at t = 0.457 and the headline box at t = 0.37 (06 §8.2)', () => {
  const logo = gradientPoint(0.457, 56);
  assert.ok(Math.abs(logo.x - 990) <= 2, `logo x ${logo.x}`);
  const y = gradientY(0.37, 60);
  assert.ok(Math.abs(y - 435) <= 2, `headline top ${y}`);
  // the two functions agree
  assert.ok(Math.abs(gradientPoint(0.37, y).x - 60) <= 1);
});

test('line rules: no tokens, dashes, prices, dates or banned words; the lit phrase is part of the line', () => {
  const black = CARDS.find((c) => c.id === 'home');
  const gradient = CARDS.find((c) => c.id === 'demo');
  const obd2 = CARDS.find((c) => c.id === 'obd2');
  assert.deepEqual(lineProblems(black, { line: 'Kereta anda ada suara.', lit: 'ada suara.' }), []);
  assert.ok(lineProblems(black, { line: 'Now {price}' }).length);
  assert.ok(lineProblems(black, { line: 'Plug in \u2014 read' }).length);
  assert.ok(lineProblems(black, { line: 'Only RM89' }).length);
  assert.ok(lineProblems(black, { line: 'Launch on 1 January' }).length);
  assert.ok(lineProblems(black, { line: 'Scan now' }).length);
  assert.ok(lineProblems(black, { line: 'Your car', lit: 'a voice' }).length);
  assert.ok(lineProblems(gradient, { line: 'Try BYKI', lit: 'BYKI' }).length, 'the gradient card is all white');
  assert.ok(lineProblems(obd2, { line: 'What is OBD2?' }).length, 'the obd2 card needs its label');
});

test('lineFor reads meta.ogLine from the words, or reports it missing', () => {
  const card = CARDS.find((c) => c.id === 'guide');
  const fromWords = lineFor(card, 'en');
  assert.ok(fromWords === null || typeof fromWords.line === 'string');
  assert.deepEqual(lineFor(card, 'ms', { lines: { ms: { guide: { line: 'Panduan pengguna BYKI', lit: 'Panduan pengguna' } } } }), { line: 'Panduan pengguna BYKI', lit: 'Panduan pengguna', label: null });
  assert.equal(lineFor(card, 'en', { lines: {} }), null);
});
