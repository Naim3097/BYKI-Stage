// The `leanx` provider (05-commerce-architecture.md §8.3).
//
// UNTESTED AGAINST LEANX. Written from LeanX's public documentation (docs.leanx.io),
// fetched on 29 December 2026, without credentials and without calling any LeanX API.
// Pages used: Credential, Quick start (via payment page; own page), Create bill (page),
// Callback, Transaction status, Get bill transaction status, Signature validation,
// Token validation, Error codes, FAQ. Every detail the pages do not settle is marked
// "UNCONFIRMED (Un)" below, with the question id from 05 §8.3; the sandbox procedure
// (05 §14.4) settles them. Production refuses this provider until LEANX_LIVE_ALLOWED=yes
// is set after that procedure passes (server/commerce/store-state.js, rule 5).
//
// Trust: a callback is only a reason to ask the status API now. Only the status API,
// called by us with our own reference, can report a payment as paid (05 §8.5).

import crypto from 'node:crypto';
import { ProviderError } from '../lib/errors.js';
import { reveal } from '../lib/secret.js';
import { callbackSignature, safeEqual, sha256Hex, PAYMENT_REF_RE } from '../commerce/tokens.js';
import { verifyHs256, hashKeyBytes } from './jwt.js';
import { parseAmountToSen, senToAmount } from './amount.js';

export const LEANX_BASE = { sandbox: 'https://api.leanx.dev', live: 'https://api.leanx.io' }; // Credential page

// The hosted payment page host. The sandbox host is in the Create bill sample response.
// UNCONFIRMED (U9): the production host is assumed to be payment.leanx.io.
// LEANX_PAYMENT_HOSTS overrides the list. Any other host fails closed.
const DEFAULT_PAYMENT_HOSTS = { sandbox: ['payment.leanx.dev'], live: ['payment.leanx.io'] };

const SUCCESS_CODE = 2000; // "response_code": 2000, "description": "SUCCESS" in every documented success
const MAX_CALLBACK_BYTES = 16 * 1024;

// UNCONFIRMED (U4): only "SUCCESS" and "PENDING" appear in the documentation; one page
// mentions "Active, Pending and Failed". Failure values are added here only once seen in
// the sandbox, in upper case. Until then a failed payment is `unknown`: the order stays
// open and expires.
const FAILED_VALUES = new Set([]);

/**
 * LeanX status value or response code to our payment state (§8.3, mapStatus).
 * Words are matched whole, ignoring case and surrounding spaces ("Success" is SUCCESS;
 * "SUCCESSFUL" is not). Anything else is `unknown`.
 * @param {string|number} reported
 * @returns {import('./types.js').PayState}
 */
export function mapLeanxStatus(reported) {
  const value = String(reported ?? '').trim();
  const word = value.toUpperCase();
  if (word === 'SUCCESS') return 'paid';
  if (word === 'PENDING' || value === '2011' || value === '2012') return 'pending'; // 2011 Pending Approval, 2012 Pending
  if (value === '2111') return 'not_found'; // Record Not Found
  if (FAILED_VALUES.has(word)) return 'failed';
  return 'unknown';
}

/**
 * The path as server/router.js routePath reads it: the URL path or, after vercel.json's
 * rewrite of /api/:path* to /api, the `path` query parameter(s). So the callback's path
 * form (/api/pay/leanx/callback/<ref>/<sig>) is read either way.
 */
function routedPath(url) {
  if (!['/api', '/api/', '/api/index', '/api/index.js'].includes(url.pathname)) return url.pathname;
  const parts = url.searchParams.getAll('path').flatMap((s) => s.split('/')).filter(Boolean);
  return `/api/${parts.join('/')}`;
}

/** The host of a payment page URL for the record: the host only, never the path or query (they carry personal data). */
function hostOf(url) {
  try {
    return new URL(url).hostname.slice(0, 100) || null;
  } catch {
    return null;
  }
}

/**
 * The X-Signature header value (Signature validation page): hex HMAC-SHA256, keyed with
 * the Hash Key, over METHOD|UUID|URL_PATH|TIMESTAMP|AUTH_TOKEN|NONCE.
 * UNCONFIRMED (U16): whether URL_PATH includes the query string. LeanX's Postman sample
 * uses the request path, so the query is left out here.
 */
export function leanxSignature({ method, uuid, path, timestamp, authToken, nonce, key }) {
  const message = `${method.toUpperCase()}|${uuid}|${path}|${timestamp}|${authToken}|${nonce}`;
  return crypto.createHmac('sha256', key).update(message, 'utf8').digest('hex');
}

/** True when the URL is https and its host is on the allow-list exactly (no suffix tricks). */
export function paymentUrlAllowed(url, hosts) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port
    && hosts.includes(parsed.hostname.toLowerCase());
}

/** "+60123456789" becomes "0123456789", the national form in LeanX's samples. */
function nationalPhone(e164) {
  return typeof e164 === 'string' && e164.startsWith('+60') ? `0${e164.slice(3)}` : '';
}

/**
 * @param {{ env: Object, fetch?: typeof fetch, now?: () => number, randomUUID?: () => string }} deps
 * @returns {import('./types.js').PaymentProvider}
 */
export function createLeanxProvider({ env, fetch: fetchImpl = globalThis.fetch, now = () => Date.now(), randomUUID = () => crypto.randomUUID() }) {
  const lx = env.leanx;
  const base = LEANX_BASE[lx.env === 'live' ? 'live' : 'sandbox'];
  const hosts = lx.paymentHosts ?? DEFAULT_PAYMENT_HOSTS[lx.env === 'live' ? 'live' : 'sandbox'];
  const key = () => hashKeyBytes(reveal(lx.hashKey), lx.hashKeyEncoding);

  function headers(method, path) {
    const h = {
      'auth-token': reveal(lx.authToken), // Quick start: the static Auth Token in the auth-token header
      accept: 'application/json',
      'content-type': 'application/json',
    };
    if (lx.signRequests) {
      // Optional per API key (Signature validation page). UNCONFIRMED (U16): required in production?
      const timestamp = String(Math.floor(now() / 1000));
      const nonce = randomUUID();
      h['x-timestamp'] = timestamp;
      h['x-nonce'] = nonce;
      h['x-signature'] = leanxSignature({
        method, uuid: lx.uuid ?? '', path, timestamp, authToken: reveal(lx.authToken), nonce, key: key(),
      });
    }
    return h;
  }

  async function call(method, path, query, body, timeoutMs) {
    const url = `${base}${path}${query ? `?${query}` : ''}`;
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: headers(method, path),
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error',
      });
    } catch (err) {
      throw new ProviderError(err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 'timeout' : 'network');
    }
    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }
    return { status: response.status, json };
  }

  return {
    name: 'leanx',

    /**
     * Create bill page (05 §8.3): POST /api/v1/merchant/create-bill-page?invoice_no=<ref>.
     * Sends only what the API requires: no description, no address, no items (§8.4).
     * UNCONFIRMED (U2): whether ?invoice_no sets the bill number; our reference is sent as
     * both invoice_no and invoice_ref, and the bill_no that comes back is stored.
     * UNCONFIRMED (U6): amount as a number or a two-decimal string; a JSON number is sent.
     * UNCONFIRMED (U14): retrying with an existing invoice_no; every retry is a new attempt.
     */
    async createPayment({ order, payment, returnUrl, callbackUrl }) {
      const body = {
        collection_uuid: lx.collectionUuid,
        amount: senToAmount(payment.amountSen),
        invoice_ref: payment.providerRef,
        redirect_url: returnUrl,
        ...(callbackUrl ? { callback_url: callbackUrl } : {}),
        full_name: lx.customerFields === 'minimal' ? `BYKI order ${order.orderNo}` : order.customerName,
        email: order.email,
        phone_number: nationalPhone(order.phoneE164),
      };
      const query = `invoice_no=${encodeURIComponent(payment.providerRef)}`;
      const { status, json } = await call('POST', '/api/v1/merchant/create-bill-page', query, body, 8000);
      if (status < 200 || status >= 300) throw new ProviderError(`http_${status}`);
      if (!json || json.response_code !== SUCCESS_CODE) throw new ProviderError(`response_code_${json?.response_code ?? 'none'}`);
      const url = json.data?.redirect_url;
      if (typeof url !== 'string' || !paymentUrlAllowed(url, hosts)) {
        // The refused host goes into the order's events, so the owner knows what LEANX_PAYMENT_HOSTS needs.
        throw new ProviderError('bad_payment_host', { host: typeof url === 'string' ? hostOf(url) : null });
      }
      return { type: 'redirect', url, billNo: typeof json.data?.bill_no === 'string' ? json.data.bill_no.slice(0, 120) : null };
    },

    /**
     * Callback (05 §8.3, verifyCallback), in order; the first failure stops it:
     * 1. ref and sig from our own callback URL (query, or the path form for U12) must match.
     * 2. Body at most 16 KB, JSON, with a string `data`.
     * 3. `data` must be an HS256 JWT signed with the Hash Key (Callback page).
     * 4. The claim is extracted for the record. It never marks anything paid.
     * UNCONFIRMED (U1): which callback field carries our invoice_ref; matching uses our own
     * signed reference instead. UNCONFIRMED (U11): whether client_data.uuid is the account
     * UUID; it is recorded, not compared.
     */
    verifyCallback({ url, rawBody }) {
      let ref = url.searchParams.get('ref');
      let sig = url.searchParams.get('sig');
      const pathForm = /^\/api\/pay\/leanx\/callback\/([^/]+)\/([^/]+)\/?$/.exec(routedPath(url));
      if ((!ref || !sig) && pathForm) {
        ref = decodeURIComponent(pathForm[1]);
        sig = decodeURIComponent(pathForm[2]);
      }
      if (!ref || !sig || !PAYMENT_REF_RE.test(ref) || !env.secrets.callback) return { ok: false, error: 'not_found' };
      if (!safeEqual(callbackSignature(env.secrets.callback, ref), sig)) return { ok: false, error: 'not_found' };

      if (typeof rawBody !== 'string' || Buffer.byteLength(rawBody, 'utf8') > MAX_CALLBACK_BYTES) return { ok: false, error: 'bad_request' };
      let body;
      try {
        body = JSON.parse(rawBody);
      } catch {
        return { ok: false, error: 'bad_request' };
      }
      if (!body || typeof body !== 'object' || typeof body.data !== 'string') return { ok: false, error: 'bad_request' };

      const verified = verifyHs256(body.data, key());
      if (!verified.ok) return { ok: false, error: 'unauthorized', reason: verified.reason, eventKey: `leanx:bad:${sha256Hex(body.data)}` };

      const p = verified.payload;
      const claim = {
        invoiceStatus: typeof p.invoice_status === 'string' ? p.invoice_status.slice(0, 40) : null,
        invoiceNo: typeof p.invoice_no === 'string' ? p.invoice_no.slice(0, 120) : null,
        amountSen: parseAmountToSen(p.amount),
        uuid: typeof p.client_data?.uuid === 'string' ? p.client_data.uuid.slice(0, 80) : null,
        responseCode: Number.isInteger(body.response_code) ? body.response_code : null,
      };
      return { ok: true, providerRef: ref, claim, eventKey: `leanx:cb:${sha256Hex(body.data)}` };
    },

    /**
     * Status (05 §8.3, queryStatus): manual-checking-transaction?invoice_no=<our ref>.
     * UNCONFIRMED (U3): POST (Quick start, Transaction status) or GET (Get bill transaction
     * status). POST first; GET on 405.
     * customer_details is dropped before anything is returned or stored.
     */
    async queryStatus(payment, { timeoutMs = 5000 } = {}) {
      const query = `invoice_no=${encodeURIComponent(payment.providerRef)}`;
      const path = '/api/v1/merchant/manual-checking-transaction';
      let res = await call('POST', path, query, undefined, timeoutMs);
      let usedMethod = 'POST';
      if (res.status === 405) {
        res = await call('GET', path, query, undefined, timeoutMs);
        usedMethod = 'GET';
      }
      if (res.status >= 500) throw new ProviderError(`http_${res.status}`);
      const json = res.json;
      if (!json || typeof json !== 'object') throw new ProviderError(`http_${res.status}_no_json`);
      const code = json.response_code;
      const details = json.data?.transaction_details ?? null;
      let reported;
      if (code === SUCCESS_CODE && details && typeof details.invoice_status === 'string') reported = details.invoice_status;
      else if (Number.isInteger(code)) reported = String(code);
      else throw new ProviderError('no_response_code');

      const state = mapLeanxStatus(reported);
      if (state === 'unknown' && code !== SUCCESS_CODE && ![2011, 2012, 2111].includes(code)) {
        // An error answer (bad token, bad HMAC, service down): a protocol problem, not a payment state.
        throw new ProviderError(`response_code_${code}`);
      }
      const feeByCustomer = details?.fee_by_customer === true ? true : details?.fee_by_customer === false ? false : null;
      return {
        state,
        amountSen: details ? parseAmountToSen(details.amount) : null, // `amount`, never amount_with_fee
        feeSen: details ? parseAmountToSen(details.fee) : null,
        providerInvoiceNo: typeof details?.invoice_no === 'string' ? details.invoice_no.slice(0, 120) : null,
        method: typeof details?.providerTypeReference === 'string' ? details.providerTypeReference.slice(0, 40) : null,
        bank: typeof details?.bank_provider === 'string' ? details.bank_provider.slice(0, 80) : null,
        bankRef: typeof details?.fpx_invoice_no === 'string' ? details.fpx_invoice_no.slice(0, 120) : null,
        feeByCustomer,
        reported,
        raw: {
          method: usedMethod,
          response_code: code ?? null,
          transaction_details: details ? trimDetails(details) : null,
        },
      };
    },

    mapStatus: mapLeanxStatus,

    /** Token validation page: POST /api/v1/merchant/validate. Admin health page only. */
    async healthCheck() {
      try {
        const { status, json } = await call('POST', '/api/v1/merchant/validate', '', undefined, 5000);
        if (status === 200 && json?.response_code === SUCCESS_CODE) {
          const name = String(json.data?.['merchant-name'] ?? '').slice(0, 80);
          return { ok: true, detail: name ? `Connected to the LeanX account "${name}".` : 'Connected.' };
        }
        return { ok: false, detail: `LeanX answered ${json?.response_code ?? `HTTP ${status}`}.` };
      } catch (err) {
        return { ok: false, detail: `LeanX could not be reached (${err.code ?? 'error'}).` };
      }
    },
  };
}

const KEEP_DETAIL_FIELDS = [
  'invoice_no', 'fpx_invoice_no', 'amount', 'invoice_status', 'providerTypeReference', 'bank_provider',
  'category_code', 'amount_with_fee', 'fee', 'fee_by_customer',
];

/** Keeps the documented transaction fields; anything else (possible personal data) is dropped. */
function trimDetails(details) {
  const out = {};
  for (const k of KEEP_DETAIL_FIELDS) if (k in details) out[k] = details[k];
  return out;
}
