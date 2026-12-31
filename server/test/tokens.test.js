// Identifiers and tokens (05 §7.3).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  statusToken, verifyStatusToken, callbackSignature, verifyCallbackSignature, newOrderNo, newPublicId, normalizeOrderNo,
  transferReference, ORDER_NO_RE, PUBLIC_ID_RE, adminTokenMatches, ipHash, requestHash, addressKey,
} from '../commerce/tokens.js';

const SECRET = 'a'.repeat(32) + 'secret-one';
const OTHER = 'b'.repeat(32) + 'secret-two';

function flipOne(token) {
  const c = token[5] === 'A' ? 'B' : 'A';
  return token.slice(0, 5) + c + token.slice(6);
}

test('status token: right order passes; another order, one changed character and a rotated secret fail', () => {
  const a = newPublicId();
  const b = newPublicId();
  const token = statusToken(SECRET, a);
  assert.equal(token.length, 22);
  assert.equal(verifyStatusToken(SECRET, a, token), true);
  assert.equal(verifyStatusToken(SECRET, b, token), false);
  assert.equal(verifyStatusToken(SECRET, a, flipOne(token)), false);
  assert.equal(verifyStatusToken(OTHER, a, token), false);
  assert.equal(verifyStatusToken(SECRET, a, ''), false);
  assert.equal(verifyStatusToken(SECRET, a, undefined), false);
});

test('callback signature likewise', () => {
  const sig = callbackSignature(SECRET, 'BYK-7K3M9Q-1');
  assert.equal(verifyCallbackSignature(SECRET, 'BYK-7K3M9Q-1', sig), true);
  assert.equal(verifyCallbackSignature(SECRET, 'BYK-7K3M9Q-2', sig), false);
  assert.equal(verifyCallbackSignature(SECRET, 'BYK-7K3M9Q-1', flipOne(sig)), false);
  assert.equal(verifyCallbackSignature(OTHER, 'BYK-7K3M9Q-1', sig), false);
});

test('comparisons go through crypto.timingSafeEqual', () => {
  const spy = mock.method(crypto, 'timingSafeEqual');
  try {
    const id = newPublicId();
    verifyStatusToken(SECRET, id, statusToken(SECRET, id));
    verifyStatusToken(SECRET, id, 'short');
    verifyCallbackSignature(SECRET, 'BYK-7K3M9Q-1', 'x');
    adminTokenMatches(SECRET, 'wrong');
    assert.ok(spy.mock.callCount() >= 4, `called ${spy.mock.callCount()} times`);
  } finally {
    spy.mock.restore();
  }
});

test('order numbers: BYK- plus 6 Crockford characters; normalising and the transfer reference', () => {
  for (let i = 0; i < 200; i += 1) assert.match(newOrderNo(), ORDER_NO_RE);
  assert.equal(normalizeOrderNo('byk7k3m9q'), 'BYK-7K3M9Q');
  assert.equal(normalizeOrderNo(' BYK-7K3M9Q '), 'BYK-7K3M9Q');
  assert.equal(normalizeOrderNo('BYK-7K3M9I'), null, 'I is not Crockford');
  assert.equal(transferReference('BYK-7K3M9Q'), 'BYK7K3M9Q');
  assert.match(newPublicId(), PUBLIC_ID_RE);
});

test('admin token compared as digests; IP hashes are stable and secret-bound; request hash ignores key order', () => {
  assert.equal(adminTokenMatches(SECRET, SECRET), true);
  assert.equal(adminTokenMatches(SECRET, `${SECRET}x`), false);
  assert.equal(adminTokenMatches(SECRET, ''), false);
  assert.equal(ipHash(SECRET, '203.0.113.5'), ipHash(SECRET, '203.0.113.5'));
  assert.notEqual(ipHash(SECRET, '203.0.113.5'), ipHash(OTHER, '203.0.113.5'));
  assert.equal(ipHash(SECRET, '203.0.113.5').includes('203'), false);
  assert.equal(requestHash({ a: 1, b: { c: 2, d: 3 } }), requestHash({ b: { d: 3, c: 2 }, a: 1 }));
  assert.notEqual(requestHash({ a: 1 }), requestHash({ a: 2 }));
});

test('addressKey: IPv6 counts by its /64 network, IPv4-mapped as IPv4, everything else as given', () => {
  assert.equal(addressKey('203.0.113.5'), '203.0.113.5');
  assert.equal(addressKey('unknown'), 'unknown');
  assert.equal(addressKey(null), 'unknown');
  assert.equal(addressKey('2001:db8:abcd:12:1:2:3:4'), '2001:db8:abcd:12::/64');
  assert.equal(addressKey('2001:DB8:ABCD:0012:ffff:ffff:ffff:ffff'), '2001:db8:abcd:12::/64');
  assert.equal(addressKey('2001:db8::1'), '2001:db8:0:0::/64');
  assert.equal(addressKey('[2001:db8:abcd:12::9]'), '2001:db8:abcd:12::/64');
  assert.equal(addressKey('fe80::1%eth0'), 'fe80:0:0:0::/64');
  assert.equal(addressKey('::ffff:203.0.113.5'), '203.0.113.5');
  assert.equal(addressKey('::ffff:cb00:7105'), '203.0.113.5');
  assert.equal(addressKey('::1'), '0:0:0:0::/64');
  for (const odd of ['2001:db8::1::2', '2001:db8:1:2:3:4:5:6:7', 'not:an:address', '::ffff:999.0.0.1']) assert.equal(addressKey(odd), odd);
  // One phone changing the low half of its address stays one bucket; another /64 is another.
  assert.equal(ipHash(SECRET, '2001:db8:abcd:12::1'), ipHash(SECRET, '2001:db8:abcd:12:9:8:7:6'));
  assert.notEqual(ipHash(SECRET, '2001:db8:abcd:12::1'), ipHash(SECRET, '2001:db8:abcd:13::1'));
  assert.equal(ipHash(SECRET, '::ffff:203.0.113.5'), ipHash(SECRET, '203.0.113.5'));
});
