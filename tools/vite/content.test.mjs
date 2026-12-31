// node --test tools/vite/content.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveFacts, factValue, fillFacts, wordsFileInfo } from './content.mjs';

const facts = {
  'adapter.cars': { en: 'For petrol cars', ms: 'Untuk kereta petrol', status: 'confirmed' },
  'company.email': { site: 'email', status: 'owner' },
  'company.name': { site: 'company', status: 'confirmed' },
  'company.origin': { en: 'x', ms: 'x', status: 'never' },
};

test('resolveFacts reads company facts from the site config', () => {
  const map = resolveFacts(facts, { email: '', company: 'BYKI Auto Tech Sdn Bhd' });
  assert.equal(map.get('company.name').en, 'BYKI Auto Tech Sdn Bhd');
  assert.equal(map.get('company.name').ms, 'BYKI Auto Tech Sdn Bhd');
  assert.equal(map.get('company.email').en, '');
});

test('factValue: unknown ids and never-stated facts stop the build', () => {
  const map = resolveFacts(facts, {});
  assert.equal(factValue(map, 'adapter.cars', 'ms'), 'Untuk kereta petrol');
  assert.throws(() => factValue(map, 'adapter.nope', 'en', 'home.js meta'), /home\.js meta: unknown fact "adapter\.nope"/);
  assert.throws(() => factValue(map, 'company.origin', 'en'), /never stated/);
});

test('fillFacts fills every string, nulls a string whose fact is empty, keeps {name}', () => {
  const map = resolveFacts(facts, { email: '', company: 'BYKI Auto Tech Sdn Bhd' });
  const out = fillFacts({
    a: '{fact:adapter.cars}. Ask {name}.',
    list: ['© {fact:company.name}', 'Email {fact:company.email}'],
    deep: { n: 3, t: 'plain' },
  }, 'en', map, 'test.js');
  assert.equal(out.a, 'For petrol cars. Ask {name}.');
  assert.equal(out.list[0], '© BYKI Auto Tech Sdn Bhd');
  assert.equal(out.list[1], null);
  assert.deepEqual(out.deep, { n: 3, t: 'plain' });
  assert.throws(() => fillFacts({ x: '{fact:}' }, 'en', map, 'bad.js'), /bad\.js x: a \{fact:\} token is malformed/);
});

test('wordsFileInfo recognises src/content/<lang>/<name>.js only', () => {
  const dir = path.resolve('/r/src/content');
  assert.deepEqual(wordsFileInfo(path.join(dir, 'en', 'home.js'), dir), { lang: 'en', name: 'home' });
  assert.deepEqual(wordsFileInfo(path.join(dir, 'ms', 'checkout-status.js'), dir), { lang: 'ms', name: 'checkout-status' });
  assert.equal(wordsFileInfo(path.join(dir, 'facts.js'), dir), null);
  assert.equal(wordsFileInfo(path.join(dir, 'fr', 'home.js'), dir), null);
  assert.equal(wordsFileInfo(path.join(dir, 'en', 'deep', 'x.js'), dir), null);
});

test('every words file in the site fills in both languages, and both languages have the same files', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const { facts: siteFacts } = await import(pathToFileURL(path.join(root, 'src', 'content', 'facts.js')).href);
  const { site } = await import(pathToFileURL(path.join(root, 'src', 'site.config.js')).href);
  const map = resolveFacts(siteFacts, site);
  const files = (lang) => fs.readdirSync(path.join(root, 'src', 'content', lang)).filter((f) => f.endsWith('.js')).sort();
  assert.deepEqual(files('en'), files('ms'));
  for (const lang of ['en', 'ms']) {
    for (const f of files(lang)) {
      const mod = await import(pathToFileURL(path.join(root, 'src', 'content', lang, f)).href);
      assert.doesNotThrow(() => fillFacts(mod.default, lang, map, `${lang}/${f}`), `${lang}/${f}`);
    }
  }
});
