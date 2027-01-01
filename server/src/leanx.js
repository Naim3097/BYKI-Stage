// Lean.x, the payment gateway: the list of banks, a bill for one order, and what became of it.
// Every call goes out from this server, whose address Lean.x has on its allow list.
import { createHmac, randomUUID } from 'node:crypto';

/** Lean.x codes for a missing x-timestamp, x-signature and x-nonce header. */
const MISSING_SIGNING_HEADER = new Set([4001, 4002, 4004]);
const TIMEOUT = 15000;

/**
 * The three signing headers for one request, or null when the token cannot sign.
 * An Auth Token has the shape `LP-XXXXXXXX-MM|<uuid>|<hash key>`, so it carries what signing needs:
 *   message   = METHOD|UUID|URL_PATH|TIMESTAMP|AUTH_TOKEN|NONCE
 *   signature = hex(HMAC-SHA256(message, hash key))
 * The path has no host and no query string.
 */
export function signingHeaders(method, url, authToken, now = Date.now(), nonce = randomUUID()) {
  const parts = authToken.split('|');
  if (parts.length !== 3 || !parts[1] || !parts[2]) return null;
  const timestamp = Math.floor(now / 1000).toString();
  const message = [method.toUpperCase(), parts[1], new URL(url).pathname, timestamp, authToken, nonce].join('|');
  return {
    'x-signature': createHmac('sha256', parts[2]).update(message).digest('hex'),
    'x-timestamp': timestamp,
    'x-nonce': nonce,
  };
}

/** The services in a list-payment-services answer. Lean.x has answered in three shapes. */
function servicesIn(data) {
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.payment_services)) return data.data.payment_services;
  if (Array.isArray(data?.data?.list?.data)) {
    return data.data.list.data.flatMap((group) => Object.values(group ?? {}).filter(Array.isArray).flat());
  }
  return [];
}

function isActive(service) {
  const status = service.status ?? service.payment_status ?? service.payment_service_status ?? '';
  return status === '' || status === true || status === '1' || String(status).toLowerCase() === 'active';
}

/**
 * The fields of a callback, from a JSON, form or JWT-wrapped body.
 * Lean.x sends `{ data: "<JWT>" }`, where client_data.invoice_ref is our reference.
 * A callback is not signed, so nothing in it is believed: it only says which order to look up.
 */
export function parseCallback(body, contentType = '') {
  let data;
  try {
    data = contentType.includes('application/x-www-form-urlencoded')
      ? Object.fromEntries(new URLSearchParams(body))
      : JSON.parse(body);
  } catch {
    data = Object.fromEntries(new URLSearchParams(body));
  }
  if (!data || typeof data !== 'object') return {};

  if (typeof data.data === 'string' && data.data.split('.').length === 3) {
    try {
      const claims = JSON.parse(Buffer.from(data.data.split('.')[1], 'base64url').toString('utf8'));
      if (claims && typeof claims === 'object') data = { ...data, ...claims };
    } catch {
      // Not a token we can read: the outer fields are all there is.
    }
  } else if (data.data && typeof data.data === 'object') {
    data = { ...data, ...data.data };
  }

  const client = data.client_data && typeof data.client_data === 'object' ? data.client_data : {};
  const ref = [data.invoice_ref, client.invoice_ref, data.order_id].find((v) => typeof v === 'string' && v);
  return { ref: ref ?? null };
}

export function createLeanx({ host, authToken, collectionUuid, fetch: send = fetch, log = console }) {
  // Set once Lean.x says this account wants signed requests (Merchant Portal, API Key, X-Signature).
  let signed = false;

  async function call(path, { body, query = '' } = {}) {
    const url = `${host}${path}${query}`;
    const once = (sign) => {
      const headers = { 'auth-token': authToken };
      if (body) headers['Content-Type'] = 'application/json';
      if (sign) Object.assign(headers, signingHeaders('POST', url, authToken) ?? {});
      return send(url, {
        method: 'POST',
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT),
      });
    };
    const first = signed;
    let res = await once(first);
    let data = await res.json().catch(() => null);
    // Sent unsigned and told a signing header is missing: send it again signed, and sign from now on.
    if (!first && MISSING_SIGNING_HEADER.has(Number(data?.response_code)) && signingHeaders('POST', url, authToken)) {
      if (!signed) log.info('[leanx] this account wants signed requests');
      signed = true;
      res = await once(true);
      data = await res.json().catch(() => null);
    }
    return { http: res.status, data };
  }

  const why = ({ http, data }) => ({
    http,
    code: data?.response_code,
    reason: data?.breakdown_errors ?? data?.description ?? data?.error,
  });

  return {
    /** The banks and e-wallets a buyer can pay with: [{ id, name, type: 'bank' | 'wallet' }]. Throws when none can be read. */
    async banks() {
      const kinds = [['WEB_PAYMENT', 'bank'], ['DIGITAL_PAYMENT', 'wallet']];
      const found = await Promise.all(kinds.map(async ([paymentType, type]) => {
        try {
          const answer = await call('/api/v1/merchant/list-payment-services', {
            // 1 is a person paying (B2C); 2 is a business.
            body: { payment_type: paymentType, payment_status: 'active', payment_model_reference_id: 1 },
          });
          if (answer.data?.response_code !== 2000) {
            log.error('[leanx] list of payment services refused', paymentType, why(answer));
            return [];
          }
          return servicesIn(answer.data)
            .filter((s) => s && s.payment_service_id && isActive(s))
            .map((s) => ({ id: String(s.payment_service_id), name: String(s.name || s.payment_service_name || '').trim(), type }))
            .filter((s) => s.name);
        } catch (err) {
          log.error('[leanx] list of payment services failed', paymentType, err?.message);
          return [];
        }
      }));
      const seen = new Set();
      const banks = found.flat().filter((b) => !seen.has(b.id) && seen.add(b.id));
      if (banks.length === 0) throw new Error('no payment services');
      return banks.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'bank' ? -1 : 1));
    },

    /** A bill for one order. Gives { ok: true, billNo, payUrl } or { ok: false }. */
    async createBill({ ref, amount, name, email, phone, bank, redirectUrl, callbackUrl }) {
      try {
        const answer = await call('/api/v1/merchant/create-bill-silent', {
          body: {
            collection_uuid: collectionUuid,
            amount, // a string with two decimals, '96.30'
            invoice_ref: ref,
            full_name: name,
            email,
            phone_number: phone,
            redirect_url: redirectUrl,
            callback_url: callbackUrl,
            payment_service_id: bank,
          },
        });
        const bill = answer.data?.data;
        if (answer.data?.response_code === 2000 && bill?.redirect_url && bill?.bill_no) {
          return { ok: true, billNo: String(bill.bill_no), payUrl: String(bill.redirect_url) };
        }
        log.error('[leanx] bill refused', ref, why(answer));
        return { ok: false };
      } catch (err) {
        log.error('[leanx] bill failed', ref, err?.message);
        return { ok: false };
      }
    },

    /**
     * What became of a bill, by its Lean.x bill number.
     * Gives { ok: true, status: 'paid' | 'failed' | 'pending', amount } (amount in ringgit) or { ok: false }.
     */
    async checkBill(billNo) {
      try {
        const answer = await call('/api/v1/merchant/manual-checking-transaction', {
          query: `?invoice_no=${encodeURIComponent(billNo)}`,
        });
        const details = answer.data?.data?.transaction_details;
        if (answer.data?.response_code !== 2000 || !details) {
          log.error('[leanx] bill check refused', billNo, why(answer));
          return { ok: false };
        }
        const raw = String(details.invoice_status || '').toUpperCase();
        const status = raw === 'SUCCESS' ? 'paid'
          : ['FAILED', 'FAIL', 'CANCELLED', 'CANCELED', 'EXPIRED', 'DECLINED'].includes(raw) ? 'failed'
            : 'pending';
        return { ok: true, status, amount: Number(details.amount), raw };
      } catch (err) {
        log.error('[leanx] bill check failed', billNo, err?.message);
        return { ok: false };
      }
    },
  };
}
