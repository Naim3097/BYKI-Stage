// The Apps Script web app that saves iPhone tester sign-ups in the owner's Google Sheet
// (integrations/google-sheets/ios-testers.gs; the owner, 1 January 2027, item 11), run here in node:vm against a
// stand-in for Google's services: a sheet that reads text as Google Sheets does (a leading = is a formula, a number
// is a number, a leading apostrophe makes text and is hidden), Script Properties, the script lock and ContentService.
// What this cannot show is Google itself: the deployment, the redirect and the quotas are checked on the owner's sheet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseTester } from '../src/lib/tester.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'integrations/google-sheets/ios-testers.gs'), 'utf8');

/** A cell as Google Sheets stores typed text. */
function cell(v) {
  if (typeof v !== 'string') return { value: v };
  if (v.startsWith("'")) return { value: v.slice(1) };
  if (v.startsWith('=')) return { formula: v, value: '#FORMULA' };
  if (/^[+-]?\d+(\.\d+)?$/.test(v)) return { value: Number(v) };
  return { value: v };
}

function google({ lockFree = true, failAppend = false } = {}) {
  const props = new Map();
  const logs = [];
  const sheets = new Map();
  let flushed = 0;
  const makeSheet = (name) => {
    const rows = [];
    const sheet = {
      name, rows, frozen: 0, formats: {},
      getLastRow: () => rows.length,
      appendRow(values) {
        if (failAppend) throw new Error('Service Spreadsheets failed while accessing document');
        rows.push(Array.from(values, cell)); // a plain array of this realm, not the script's
      },
      setFrozenRows(n) { sheet.frozen = n; },
      getRange(a, b, c, d) {
        if (typeof a === 'string') return { setFontWeight() {}, setNumberFormat(f) { sheet.formats[a] = f; } };
        return {
          setFontWeight() {},
          setNumberFormat() {},
          getValues: () => rows.slice(a - 1, a - 1 + c).map((r) => r.slice(b - 1, b - 1 + d).map((x) => x.value)),
        };
      },
    };
    return sheet;
  };
  const ss = {
    timeZone: null,
    getId: () => 'SHEET-1',
    setSpreadsheetTimeZone(tz) { ss.timeZone = tz; },
    getSheetByName: (n) => sheets.get(n) ?? null,
    insertSheet(n) { const s = makeSheet(n); sheets.set(n, s); return s; },
  };
  const lock = { held: false, tries: 0 };
  const context = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById(id) { assert.equal(id, 'SHEET-1'); return ss; },
      flush() { flushed += 1; },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, String(v)) }) },
    LockService: {
      getScriptLock: () => ({
        tryLock() { lock.tries += 1; if (!lockFree) return false; lock.held = true; return true; },
        releaseLock() { lock.held = false; },
      }),
    },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (text) => ({ setMimeType: (mime) => ({ text, mime }) }) },
    Utilities: { getUuid: () => crypto.randomUUID() },
    Logger: { log: (m) => logs.push(String(m)) },
    console: { error: (m) => logs.push(`error: ${m}`), log: (m) => logs.push(String(m)) },
  };
  vm.createContext(context);
  vm.runInContext(SOURCE, context, { filename: 'ios-testers.gs' });
  const post = (body) => {
    const out = context.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body), type: 'application/json' } });
    assert.equal(out.mime, 'application/json');
    return JSON.parse(out.text);
  };
  return { context, ss, sheets, props, logs, lock, post, flushed: () => flushed, tab: () => sheets.get('iPhone testers') };
}

const SIGN_UP = { name: 'Aisyah binti Ali', email: 'aisyah@example.com', phone: '+60123456789', lang: 'ms' };

function ready(opts) {
  const g = google(opts);
  g.context.setup();
  return { ...g, secret: g.props.get('TESTERS_SECRET') };
}

test('setup: the tab with its headings, Malaysia time, the sheet id and a long random secret; a second run changes nothing', () => {
  const g = google();
  g.context.setup();
  const tab = g.tab();
  assert.deepEqual(tab.rows[0].map((c) => c.value), ['Submitted (Malaysia time)', 'Full name', 'Email', 'Phone', 'Language']);
  assert.equal(tab.frozen, 1);
  assert.equal(g.ss.timeZone, 'Asia/Kuala_Lumpur');
  assert.equal(g.props.get('SHEET_ID'), 'SHEET-1');
  const secret = g.props.get('TESTERS_SECRET');
  assert.match(secret, /^[0-9a-f]{64}$/);
  assert.ok(g.logs.some((l) => l.includes(secret)), 'the log shows the secret for the owner to copy');
  g.context.setup();
  assert.equal(g.props.get('TESTERS_SECRET'), secret);
  assert.equal(tab.rows.length, 1);
});

test('a sign-up: one row, date and time first, the phone kept as text, then "added"', () => {
  const g = ready();
  const before = Date.now();
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP }), { ok: true, status: 'added' });
  const row = g.tab().rows[1];
  assert.equal(Object.prototype.toString.call(row[0].value), '[object Date]'); // the script's own Date (another realm)
  assert.ok(row[0].value.getTime() >= before);
  assert.deepEqual(row.slice(1).map((c) => c.value), ['Aisyah binti Ali', 'aisyah@example.com', '+60123456789', 'ms']);
  assert.ok(g.flushed() >= 1);
  assert.equal(g.lock.held, false);
});

test('duplicates: the same email (any case) or the same phone (any format) adds nothing and answers "duplicate"', () => {
  const g = ready();
  g.post({ secret: g.secret, ...SIGN_UP });
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, email: 'AISYAH@example.com', phone: '+60199999999' }), { ok: true, status: 'duplicate' });
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, email: 'other@example.com' }), { ok: true, status: 'duplicate' });
  g.tab().rows.push([{ value: new Date() }, { value: 'Typed by hand' }, { value: 'hand@example.com' }, { value: '011-2345 6789' }, { value: 'en' }]);
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, email: 'new@example.com', phone: '+601123456789' }), { ok: true, status: 'duplicate' });
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, email: 'new@example.com', phone: '+60187654321' }), { ok: true, status: 'added' });
  assert.equal(g.tab().rows.length, 4);
});

test('the secret: missing, wrong or unset refuses, and nothing is written', () => {
  const g = ready();
  assert.deepEqual(g.post({ ...SIGN_UP }), { ok: false, error: 'unauthorized' });
  assert.deepEqual(g.post({ secret: 'x'.repeat(64), ...SIGN_UP }), { ok: false, error: 'unauthorized' });
  assert.deepEqual(g.post({ secret: g.secret.slice(0, 63), ...SIGN_UP }), { ok: false, error: 'unauthorized' });
  const fresh = google();
  assert.deepEqual(fresh.post({ secret: '', ...SIGN_UP }), { ok: false, error: 'unauthorized' });
  assert.equal(g.tab().rows.length, 1);
});

test('bad requests and bad details are refused before the lock', () => {
  const g = ready();
  assert.deepEqual(g.post('{not json'), { ok: false, error: 'bad_request' });
  assert.deepEqual(g.post('"text"'), { ok: false, error: 'bad_request' });
  for (const bad of [{ name: 'www.spam.example' }, { name: '' }, { name: '1234' }, { email: 'no-at-sign' }, { phone: '0123456789' },
    { phone: '+441234567890' }, { name: 'x'.repeat(81) }, { name: ['Ali'] }]) {
    assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, ...bad }), { ok: false, error: 'invalid' }, JSON.stringify(bad));
  }
  assert.equal(g.lock.tries, 0);
  assert.equal(g.tab().rows.length, 1);
});

test('text that could be a formula is written as text', () => {
  const g = ready();
  const name = '=HYPERLINK("https://evil.example","Click")';
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, name: '=IMPORTXML(A1,"x") Ali' }), { ok: true, status: 'added' });
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, name: '+Siti', email: '-x@example.com', phone: '+60111111111' }), { ok: true, status: 'added' });
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP, name, email: 'h@example.com', phone: '+60122222222' }), { ok: false, error: 'invalid' });
  const rows = g.tab().rows.slice(1);
  for (const row of rows) for (const c of row) assert.equal(c.formula, undefined, JSON.stringify(c));
  assert.equal(rows[0][1].value, '=IMPORTXML(A1,"x") Ali');
  assert.equal(rows[1][1].value, '+Siti');
  assert.equal(rows[1][2].value, '-x@example.com');
});

test('a busy sheet answers "busy"; a failing sheet answers "save_failed" and lets go of the lock', () => {
  const busy = ready({ lockFree: false });
  assert.deepEqual(busy.post({ secret: busy.secret, ...SIGN_UP }), { ok: false, error: 'busy' });
  assert.equal(busy.tab().rows.length, 1);
  const broken = google({ failAppend: false });
  broken.context.setup();
  const secret = broken.props.get('TESTERS_SECRET');
  const tab = broken.tab();
  tab.appendRow = () => { throw new Error('Service Spreadsheets failed'); };
  assert.deepEqual(broken.post({ secret, ...SIGN_UP }), { ok: false, error: 'save_failed' });
  assert.equal(broken.lock.held, false);
  assert.ok(broken.logs.some((l) => l.startsWith('error:') && !l.includes('aisyah')), 'the log names the failure, not the person');
});

test('a deleted tab is made again, with its headings, and the sign-up is kept', () => {
  const g = ready();
  g.sheets.delete('iPhone testers');
  assert.deepEqual(g.post({ secret: g.secret, ...SIGN_UP }), { ok: true, status: 'added' });
  assert.equal(g.tab().rows.length, 2);
  assert.equal(g.tab().rows[0][0].value, 'Submitted (Malaysia time)');
});

test('opening the address in a browser shows no sign-ups', () => {
  const g = ready();
  g.post({ secret: g.secret, ...SIGN_UP });
  const out = JSON.parse(g.context.doGet().text);
  assert.deepEqual(out, { ok: true, service: 'BYKI iPhone testers' });
});

test('every sign-up the website accepts, the script accepts too (src/lib/tester.js, then the script)', () => {
  const g = ready();
  const inputs = [
    { name: 'Ali', email: 'ali@example.com', phone: '012 345 6789' },
    { name: 'Tan Wei Ming', email: 'Tan.WM@Example.COM', phone: '+60 11-2345 6789' },
    { name: 'Siti @ Aminah', email: 's+test@mail.example.my', phone: '(019) 876-5432' },
    { name: 'Muthu a/l Rajan', email: 'muthu@example.com', phone: '60123456780' },
    { name: '  Nur   Aina  ', email: ' nur@example.com ', phone: '013.456.7890', lang: 'ms' },
    { name: 'Zoë O’Brien', email: 'zoe@example.ie', phone: '0145678901' },
    { name: '李明', email: 'li@example.cn', phone: '0161234567' },
  ];
  for (const input of inputs) {
    const parsed = parseTester(input);
    assert.ok(parsed.ok, JSON.stringify(input));
    assert.deepEqual(g.post({ secret: g.secret, ...parsed.tester }), { ok: true, status: 'added' }, JSON.stringify(input));
  }
});
