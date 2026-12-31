import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitPath, pathIn, otherLang, languages } from './index.js';

test('splitPath separates the language from the English path', () => {
  assert.deepEqual(splitPath('/ms/adapter'), { lang: 'ms', path: '/adapter' });
  assert.deepEqual(splitPath('/ms'), { lang: 'ms', path: '/' });
  assert.deepEqual(splitPath('/'), { lang: 'en', path: '/' });
  assert.deepEqual(splitPath('/adapter'), { lang: 'en', path: '/adapter' });
  assert.deepEqual(splitPath('/msx'), { lang: 'en', path: '/msx' });
  assert.deepEqual(splitPath('/ms/checkout/status'), { lang: 'ms', path: '/checkout/status' });
});

test('pathIn puts an English path into a language', () => {
  assert.equal(pathIn('ms', '/adapter'), '/ms/adapter');
  assert.equal(pathIn('ms', '/'), '/ms');
  assert.equal(pathIn('en', '/adapter'), '/adapter');
  assert.equal(pathIn('en', '/'), '/');
});

test('the two languages and their Open Graph locales', () => {
  assert.equal(otherLang('en'), 'ms');
  assert.equal(otherLang('ms'), 'en');
  assert.equal(languages.en.og, 'en_MY');
  assert.equal(languages.ms.og, 'ms_MY');
});
