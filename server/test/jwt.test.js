// HS256 verification without a dependency (05 §8.3 step 3; 09 F8.6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyHs256, signHs256, hashKeyBytes } from '../payments/jwt.js';

const KEY = Buffer.from('test-hash-key-0123456789abcdef', 'utf8');
const payload = { invoice_status: 'SUCCESS', amount: '99.00' };
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

function sign(headerObj, payloadObj, key = KEY) {
  const h = b64(headerObj);
  const p = b64(payloadObj);
  const s = crypto.createHmac('sha256', key).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}

test('a valid token passes', () => {
  const r = verifyHs256(signHs256(payload, KEY), KEY);
  assert.equal(r.ok, true);
  assert.deepEqual(r.payload, payload);
});

test('every malformed or forged token fails without throwing', () => {
  const good = signHs256(payload, KEY);
  const [h, p, s] = good.split('.');
  const cases = {
    wrongKey: signHs256(payload, Buffer.from('another-key')),
    algNone: `${b64({ alg: 'none', typ: 'JWT' })}.${p}.`,
    algNoneSigned: sign({ alg: 'none' }, payload),
    hs512: sign({ alg: 'HS512', typ: 'JWT' }, payload),
    rs256: sign({ alg: 'RS256', typ: 'JWT' }, payload),
    alteredPayload: `${h}.${b64({ ...payload, amount: '1.00' })}.${s}`,
    alteredHeader: `${b64({ alg: 'HS256', typ: 'JWT', kid: 'x' })}.${p}.${s}`,
    truncatedSignature: `${h}.${p}.${s.slice(0, -4)}`,
    twoSegments: `${h}.${p}`,
    fourSegments: `${good}.x`,
    badBase64: `${h}.${p}.${s.slice(0, -1)}*`,
    nonJsonPayload: sign({ alg: 'HS256' }, 'not json'),
    arrayPayload: sign({ alg: 'HS256' }, [1, 2]),
    empty: '',
    notString: 42,
    huge: 'a'.repeat(20000),
  };
  for (const [name, token] of Object.entries(cases)) {
    let r;
    assert.doesNotThrow(() => {
      r = verifyHs256(token, KEY);
    }, name);
    assert.equal(r.ok, false, name);
  }
  assert.equal(verifyHs256(good, Buffer.alloc(0)).ok, false, 'no key');
});

test('the hash key as text or as decoded hex (U10): each verifies only its own form', () => {
  const hexKey = crypto.randomBytes(16).toString('hex');
  const asText = hashKeyBytes(hexKey, 'text');
  const asHex = hashKeyBytes(hexKey, 'hex');
  const tokenText = signHs256(payload, asText);
  const tokenHex = signHs256(payload, asHex);
  assert.equal(verifyHs256(tokenText, asText).ok, true);
  assert.equal(verifyHs256(tokenHex, asHex).ok, true);
  assert.equal(verifyHs256(tokenText, asHex).ok, false);
  assert.equal(verifyHs256(tokenHex, asText).ok, false);
  assert.equal(hashKeyBytes('zz', 'hex').length, 0, 'bad hex gives no key');
});
