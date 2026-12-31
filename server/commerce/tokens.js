// Identifiers, tokens and signatures (05-commerce-architecture.md §7.3).
//
// Every comparison of a secret or token goes through safeEqual, which calls
// crypto.timingSafeEqual on equal-length buffers. It is called through the module
// object so tests can spy on it (05 §14.1, tokens.test.js).

import crypto from 'node:crypto';
import { reveal } from '../lib/secret.js';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const ORDER_NO_RE = /^BYK-[0-9A-HJKMNP-TV-Z]{6}$/;
export const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{22}$/;
export const PAYMENT_REF_RE = /^BYK-[0-9A-HJKMNP-TV-Z]{6}-[1-5]$/;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** "BYK-7K3M9Q": random, so it reveals nothing about sales volume. */
export function newOrderNo() {
  const bytes = crypto.randomBytes(6);
  let out = 'BYK-';
  for (const b of bytes) out += CROCKFORD[b & 31];
  return out;
}

/** 16 random bytes, base64url: 22 characters. */
export function newPublicId() {
  return crypto.randomBytes(16).toString('base64url');
}

/** The transfer reference: the order number without the hyphen (some banking apps reject symbols). */
export function transferReference(orderNo) {
  return orderNo.replace('-', '');
}

/** Upper-cases and restores the hyphen: "byk7k3m9q" becomes "BYK-7K3M9Q". */
export function normalizeOrderNo(value) {
  if (typeof value !== 'string') return null;
  const compact = value.trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^BYK[0-9A-Z]{6}$/.test(compact)) return null;
  const candidate = `BYK-${compact.slice(3)}`;
  return ORDER_NO_RE.test(candidate) ? candidate : null;
}

export function isUuidV4(value) {
  return typeof value === 'string' && UUID_V4_RE.test(value);
}

function hmac(key, message) {
  return crypto.createHmac('sha256', key).update(message, 'utf8').digest();
}

/** First 16 bytes of HMAC-SHA256(ORDER_TOKEN_SECRET, "status:" + publicId), base64url. */
export function statusToken(secret, publicId) {
  return hmac(reveal(secret), `status:${publicId}`).subarray(0, 16).toString('base64url');
}

export function verifyStatusToken(secret, publicId, token) {
  if (typeof token !== 'string' || typeof publicId !== 'string') return false;
  return safeEqual(statusToken(secret, publicId), token);
}

/** First 16 bytes of HMAC-SHA256(CALLBACK_SECRET, "leanx-cb:" + paymentRef), base64url. */
export function callbackSignature(secret, paymentRef) {
  return hmac(reveal(secret), `leanx-cb:${paymentRef}`).subarray(0, 16).toString('base64url');
}

export function verifyCallbackSignature(secret, paymentRef, sig) {
  if (typeof sig !== 'string' || typeof paymentRef !== 'string') return false;
  return safeEqual(callbackSignature(secret, paymentRef), sig);
}

const ipKeys = new Map();

/** The 8 groups of an IPv6 address as numbers, or null when it is not one. */
function ipv6Groups(s) {
  if (!/^[0-9a-f:.]+$/.test(s)) return null;
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const side = (p) => (p === '' ? [] : p.split(':'));
  const head = side(halves[0]);
  const tail = halves.length === 2 ? side(halves[1]) : [];
  const last = halves.length === 2 ? tail : head;
  if (last.length && last[last.length - 1].includes('.')) { // an IPv4 ending (::ffff:192.0.2.1) is two groups
    const o = last.pop().split('.');
    if (o.length !== 4 || o.some((n) => !/^\d{1,3}$/.test(n) || Number(n) > 255)) return null;
    last.push(((Number(o[0]) << 8) | Number(o[1])).toString(16), ((Number(o[2]) << 8) | Number(o[3])).toString(16));
  }
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  return groups.every((g) => /^[0-9a-f]{1,4}$/.test(g)) ? groups.map((g) => parseInt(g, 16)) : null;
}

/**
 * The part of a client address that the limits count by (handover-early-access, security-2 should-fix 5): an IPv6
 * address by its /64 network, which one home or phone holds whole and can change the rest of at will; an
 * IPv4-mapped IPv6 address as its IPv4 address; anything else (IPv4, 'unknown') as given.
 */
export function addressKey(ip) {
  const given = String(ip ?? 'unknown').trim();
  const s = given.toLowerCase().replace(/^\[(.*)\]$/, '$1').replace(/%.*$/, '');
  if (!s.includes(':')) return given;
  const g = ipv6Groups(s);
  if (!g) return given;
  if (g.slice(0, 5).every((n) => n === 0) && g[5] === 0xffff) return [g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255].join('.');
  return `${g.slice(0, 4).map((n) => n.toString(16)).join(':')}::/64`;
}

/**
 * HMAC of the client address with a key derived from ORDER_TOKEN_SECRET (HKDF, label "ip-hash"). IPv6 addresses
 * are counted by their /64 network (addressKey).
 */
export function ipHash(secret, ip) {
  const raw = reveal(secret);
  let key = ipKeys.get(raw);
  if (!key) {
    key = Buffer.from(crypto.hkdfSync('sha256', raw, Buffer.alloc(0), 'ip-hash', 32));
    ipKeys.set(raw, key);
  }
  return hmac(key, addressKey(ip)).subarray(0, 16).toString('base64url');
}

/** Constant-time string comparison. Different lengths compare false without leaking where they differ. */
export function safeEqual(expected, actual) {
  const a = Buffer.from(String(expected), 'utf8');
  const b = Buffer.from(String(actual), 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(a, a);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * A bearer secret (ADMIN_TOKEN, CRON_SECRET) compared as SHA-256 digests, so both sides
 * always have the same length (05 §9.9).
 */
export function secretMatches(secret, presented) {
  if (typeof presented !== 'string' || !presented || !secret) return false;
  const a = crypto.createHash('sha256').update(reveal(secret), 'utf8').digest();
  const b = crypto.createHash('sha256').update(presented, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

/** The admin token check (05 §9.9). */
export function adminTokenMatches(secret, presented) {
  return secretMatches(secret, presented);
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** JSON with keys sorted at every level, so equal requests hash equally whatever their key order. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** SHA-256 of the canonical request body (orders.request_hash). */
export function requestHash(body) {
  return sha256Hex(canonicalJson(body));
}
