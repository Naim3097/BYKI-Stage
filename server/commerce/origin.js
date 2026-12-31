// Origin checks for browser requests that change state (05-commerce-architecture.md §9.10).
//
// - Production: Origin must equal SITE_URL.
// - Preview: https:// + VERCEL_BRANCH_URL or VERCEL_URL (or SITE_URL if set).
// - Local development: http://localhost:<port> or http://127.0.0.1:<port> (or SITE_URL).
// - Sec-Fetch-Site, when present, must be same-origin.
// The callback from LeanX is server to server and has no Origin check.

import { HttpError } from '../lib/errors.js';

export function allowedOrigins(env) {
  const list = [];
  if (env.siteUrl) list.push(env.siteUrl);
  if (env.deployment === 'preview') {
    if (env.vercelBranchUrl) list.push(`https://${env.vercelBranchUrl}`);
    if (env.vercelUrl) list.push(`https://${env.vercelUrl}`);
  }
  return list;
}

export function originAllowed(env, origin) {
  if (!origin) return false;
  if (allowedOrigins(env).includes(origin)) return true;
  if (env.deployment === 'development') {
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
  }
  return false;
}

/**
 * @param {Request} request
 * @param {Object} env
 * @param {{ required: boolean }} options  required: the Origin header must be present
 */
export function checkOrigin(request, env, { required }) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') throw new HttpError(403, 'origin');
  if (!origin) {
    if (required) throw new HttpError(403, 'origin');
    return;
  }
  if (!originAllowed(env, origin)) throw new HttpError(403, 'origin');
}

/**
 * The public origin for links in emails, return URLs and callback URLs: SITE_URL, then the
 * Preview URL, then (local development only) the origin the request came to.
 */
export function publicOrigin(env, requestOrigin = null) {
  if (env.siteUrl) return env.siteUrl;
  if (env.deployment === 'preview') {
    const host = env.vercelBranchUrl ?? env.vercelUrl;
    if (host) return `https://${host}`;
  }
  if (env.deployment === 'development' && requestOrigin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(requestOrigin)) {
    return requestOrigin;
  }
  return null;
}
