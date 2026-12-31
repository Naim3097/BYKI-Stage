// HS256 JWT verification without a dependency (09-payments-recon.md F8.6;
// 05-commerce-architecture.md §8.3, step 3). It never throws.
//
// Accepted: exactly three unpadded base64url segments, a header whose `alg` is exactly
// "HS256", a 32-byte signature equal (in constant time) to HMAC-SHA256 over
// "header.payload", and a payload that parses to a JSON object. Everything else fails:
// "none", HS512, RS256, altered or truncated tokens, two or four segments, bad base64url.

import crypto from 'node:crypto';

const SEGMENT = /^[A-Za-z0-9_-]+$/;
const MAX_TOKEN_LENGTH = 16 * 1024;

function decodeSegment(segment) {
  if (!SEGMENT.test(segment) || segment.length % 4 === 1) return null;
  return Buffer.from(segment, 'base64url');
}

function parseJsonObject(buffer) {
  try {
    const value = JSON.parse(buffer.toString('utf8'));
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * @param {string} token
 * @param {Buffer} key  the HMAC key as bytes (see hashKeyBytes)
 * @returns {{ ok: true, header: Object, payload: Object } | { ok: false, reason: string }}
 */
export function verifyHs256(token, key) {
  try {
    if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) return { ok: false, reason: 'format' };
    if (!Buffer.isBuffer(key) || key.length === 0) return { ok: false, reason: 'no_key' };
    const parts = token.split('.');
    if (parts.length !== 3) return { ok: false, reason: 'segments' };
    const [h, p, s] = parts;
    const headerBytes = decodeSegment(h);
    const payloadBytes = decodeSegment(p);
    const signature = decodeSegment(s);
    if (!headerBytes || !payloadBytes || !signature) return { ok: false, reason: 'base64url' };
    const header = parseJsonObject(headerBytes);
    if (!header) return { ok: false, reason: 'header' };
    if (header.alg !== 'HS256') return { ok: false, reason: 'alg' };
    if (signature.length !== 32) return { ok: false, reason: 'signature' };
    const expected = crypto.createHmac('sha256', key).update(`${h}.${p}`, 'ascii').digest();
    if (!crypto.timingSafeEqual(expected, signature)) return { ok: false, reason: 'signature' };
    const payload = parseJsonObject(payloadBytes);
    if (!payload) return { ok: false, reason: 'payload' };
    return { ok: true, header, payload };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

/**
 * The LeanX Hash Key as HMAC key bytes. LeanX's samples use the key as text; whether it
 * is meant as text or as decoded hex or base64 is unconfirmed (U10). The sandbox test
 * settles it; LEANX_HASH_KEY_ENCODING selects the form (default text).
 * @param {string} key
 * @param {'text'|'hex'|'base64'} encoding
 */
export function hashKeyBytes(key, encoding = 'text') {
  if (typeof key !== 'string' || !key) return Buffer.alloc(0);
  if (encoding === 'hex') return /^([0-9a-fA-F]{2})+$/.test(key) ? Buffer.from(key, 'hex') : Buffer.alloc(0);
  if (encoding === 'base64') return Buffer.from(key, 'base64');
  return Buffer.from(key, 'utf8');
}

/** Signs a payload as HS256. Used by tests and by the development callback helper only. */
export function signHs256(payload, key, header = { alg: 'HS256', typ: 'JWT' }) {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const s = crypto.createHmac('sha256', key).update(`${h}.${p}`, 'ascii').digest('base64url');
  return `${h}.${p}.${s}`;
}
