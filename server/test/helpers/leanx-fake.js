// A fake LeanX API for tests: a fetch function that answers the three endpoints the
// provider calls, from the fixtures in server/test/fixtures/leanx/. Those fixtures copy
// the shapes in LeanX's public documentation (docs.leanx.io, read on 29 December 2026:
// Create bill page, Quick start, Transaction status, Callback, Token validation) with
// invented values. They are not recorded sandbox traffic: after the sandbox procedure
// (05 §14.4), replace them with redacted real bodies and rerun the tests.
//
// This lives in server/test only. Nothing the site serves can reach it.

import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { signHs256, hashKeyBytes } from '../../payments/jwt.js';

const FIXTURES = new URL('../fixtures/leanx/', import.meta.url);

export function fixture(name, vars = {}) {
  let text = readFileSync(new URL(name, FIXTURES), 'utf8');
  for (const [k, v] of Object.entries(vars)) text = text.split(`__${k}__`).join(String(v));
  const json = JSON.parse(text);
  delete json._note;
  return json;
}

export const LEANX_HASH_KEY = crypto.randomBytes(24).toString('hex');

/** Variables for an app that uses the LeanX sandbox (test values, random per run). */
export const LEANX_ENV = {
  PAYMENT_PROVIDER: 'leanx',
  LEANX_ENV: 'sandbox',
  LEANX_AUTH_TOKEN: `LP-TEST-MM|${crypto.randomUUID()}|${crypto.randomBytes(16).toString('hex')}`,
  LEANX_HASH_KEY,
  LEANX_COLLECTION_UUID: 'CL-TEST-COLLECTION-LNP',
};

function respond(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function timeoutError() {
  const err = new Error('The operation was aborted due to timeout');
  err.name = 'TimeoutError';
  return err;
}

export function fakeLeanx({ hashKey = LEANX_HASH_KEY } = {}) {
  const bills = new Map(); // payment reference -> { amount: "99.00", status: null|'PENDING'|'SUCCESS'|..., reportAmount, feeByCustomer }
  const calls = [];
  const mode = { create: 'ok', status: 'ok', statusMethod: 'POST' };

  async function fetch(url, init = {}) {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method, path: u.pathname, search: u.search, headers: { ...init.headers }, body });

    if (u.pathname === '/api/v1/merchant/create-bill-page') {
      if (mode.create === 'timeout') throw timeoutError();
      if (mode.create === 'http_500') return respond(500, { message: 'error' });
      if (mode.create === 'code') return respond(200, { response_code: 8411, description: 'Invalid token' });
      const ref = u.searchParams.get('invoice_no');
      const amount = Number(body.amount).toFixed(2);
      bills.set(ref, { amount, status: null });
      const f = fixture('create-bill.success.json', { REF: ref, AMOUNT: amount });
      if (mode.create === 'bad_host') f.data.redirect_url = 'https://payment.leanx.dev.evil.example/collection?id=x';
      if (mode.create === 'http_url') f.data.redirect_url = 'http://payment.leanx.dev/collection?id=x';
      return respond(200, f);
    }

    if (u.pathname === '/api/v1/merchant/manual-checking-transaction') {
      if (mode.statusMethod === 'GET' && init.method !== 'GET') return respond(405, { message: 'Method Not Allowed' });
      if (mode.status === 'timeout') throw timeoutError();
      if (mode.status === 'http_500') return respond(502, { message: 'bad gateway' });
      if (mode.status === 'code') return respond(200, { response_code: 8411, description: 'Invalid token' });
      const ref = u.searchParams.get('invoice_no');
      const bill = bills.get(ref);
      if (!bill || !bill.status) return respond(200, fixture('status.not-found.json'));
      const file = bill.status === 'SUCCESS' ? 'status.success.json' : 'status.pending.json';
      const f = fixture(file, { REF: ref, AMOUNT: bill.reportAmount ?? bill.amount });
      f.data.transaction_details.invoice_status = bill.status;
      if (bill.feeByCustomer) f.data.transaction_details.fee_by_customer = true;
      return respond(200, f);
    }

    if (u.pathname === '/api/v1/merchant/validate') return respond(200, fixture('validate.success.json'));
    return respond(404, { message: 'not found' });
  }

  return {
    fetch,
    calls,
    bills,
    mode,
    /** The buyer paid at the bank: the status API now says SUCCESS (optionally another amount). */
    pay(ref, { amount = null, feeByCustomer = false } = {}) {
      const bill = bills.get(ref);
      bill.status = 'SUCCESS';
      if (amount) bill.reportAmount = amount;
      bill.feeByCustomer = feeByCustomer;
    },
    setStatus(ref, status) {
      bills.get(ref).status = status;
    },
    statusCalls() {
      return calls.filter((c) => c.path.endsWith('/manual-checking-transaction'));
    },
    createCalls() {
      return calls.filter((c) => c.path.endsWith('/create-bill-page'));
    },
    /** A callback body as LeanX documents it: { data: <HS256 JWT>, response_code: 2100 }. */
    callbackBody(ref, { status = 'SUCCESS', amount = null, key = hashKey, alg = 'HS256' } = {}) {
      const payload = fixture('callback.payload.json', { REF: ref, AMOUNT: amount ?? bills.get(ref)?.amount ?? '0.00' });
      payload.invoice_status = status;
      const token = signHs256(payload, hashKeyBytes(key, 'text'), { alg, typ: 'JWT' });
      return JSON.stringify({ data: token, response_code: 2100 });
    },
  };
}
