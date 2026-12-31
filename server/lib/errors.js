// Typed errors. Each carries a short code that maps to one API answer
// (05-commerce-architecture.md §9.6). Messages never contain personal data or secrets.

/** An error the API answers with a fixed status and JSON body. */
export class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} code      the "error" field of the JSON body
   * @param {Object} [extra]   more fields for the body
   * @param {Object} [headers] extra response headers
   */
  constructor(status, code, extra = {}, headers = {}) {
    super(code);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.extra = extra;
    this.headers = headers;
  }
}

/** An error raised by a store for a business rule checked inside a transaction. */
export class StoreError extends Error {
  /**
   * @param {'idempotency_conflict'|'sold_out'|'qty_unavailable'|'customer_limit'|'live_check_used'|
   *   'order_no_collision'|'no_stock'|'attempts_exhausted'|'not_allowed'} code
   * @param {Object} [detail]
   */
  constructor(code, detail = {}) {
    super(code);
    this.name = 'StoreError';
    this.code = code;
    this.detail = detail;
  }
}

/** The database or the file store could not be reached or read. Answered as 503. */
export class StoreUnavailable extends Error {
  constructor(cause) {
    super('store_unavailable');
    this.name = 'StoreUnavailable';
    if (cause) this.cause = cause;
  }
}

/** A payment provider call failed or answered something we cannot use. */
export class ProviderError extends Error {
  /**
   * @param {string} code    e.g. 'timeout', 'http_502', 'response_code_8411', 'bad_host'
   * @param {Object} [detail] safe values only: never URLs with personal data, never keys
   */
  constructor(code, detail = {}) {
    super(`provider_error:${code}`);
    this.name = 'ProviderError';
    this.code = code;
    this.detail = detail;
  }
}

/** An email provider call failed. retryable tells the outbox whether to try again later. */
export class EmailError extends Error {
  constructor(code, retryable) {
    super(`email_error:${code}`);
    this.name = 'EmailError';
    this.code = code;
    this.retryable = Boolean(retryable);
  }
}

/** The commerce configuration in server/config/commerce.js is not valid. */
export class ConfigError extends Error {
  constructor(problems) {
    super(`commerce config invalid: ${problems.join('; ')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}
