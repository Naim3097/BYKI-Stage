// Small HTTP helpers for the web-standard handlers (Request in, Response out).
// Every JSON answer has Cache-Control: no-store unless a route sets its own, and no
// CORS headers are ever sent, so other sites cannot read responses (05 §9.1).

import crypto from 'node:crypto';
import { HttpError } from './lib/errors.js';

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
  'referrer-policy': 'no-referrer',
};

export function newRequestId() {
  return crypto.randomBytes(8).toString('hex');
}

/** A JSON response. `headers` may override Cache-Control. */
export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, 'cache-control': 'no-store', ...headers },
  });
}

export function errorResponse(err) {
  const headers = { ...(err.headers ?? {}) };
  return json(err.status, { error: err.code, ...(err.extra ?? {}) }, headers);
}

/**
 * Reads the body as text, refusing more than maxBytes (413 too_large).
 * The Content-Length header is checked first; the stream is counted as well.
 */
export async function readBody(request, maxBytes) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new HttpError(413, 'too_large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // ignore
      }
      throw new HttpError(413, 'too_large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

/** Parses a JSON body; 400 invalid when it is not JSON. */
export function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'invalid', { fields: { body: 'json' } });
  }
}

/** Requires Content-Type: application/json (415 unsupported_type). */
export function requireJson(request) {
  const type = (request.headers.get('content-type') ?? '').toLowerCase();
  if (!type.startsWith('application/json')) throw new HttpError(415, 'unsupported_type');
}

/**
 * The client IP: on Vercel, the first entry of x-forwarded-for (05 §9.10). The development
 * middleware sets x-forwarded-for from the socket address.
 */
export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

/** android, ios, desktop or other. Never the full user agent (05 §7.1). */
export function deviceClass(userAgent) {
  const ua = String(userAgent ?? '');
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Windows NT|Macintosh|X11|CrOS|Linux x86_64/i.test(ua)) return 'desktop';
  return 'other';
}

export function methodNotAllowed(allow) {
  return new HttpError(405, 'method', {}, { allow });
}
