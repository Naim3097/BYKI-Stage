// The payment provider interface (05-commerce-architecture.md §8.1). JSDoc only.
//
// The core never imports a provider directly: it asks server/payments/index.js for the
// one named by PAYMENT_PROVIDER. Another gateway later means one new file and its tests.

/**
 * @typedef {'paid'|'pending'|'failed'|'not_found'|'unknown'} PayState
 *   'unknown' is never treated as paid or failed: the order stays as it is and the event is logged.
 *
 * @typedef {Object} CreateResult
 * @property {'redirect'|'instructions'} type
 * @property {string} [url]          redirect: the hosted payment page; its host was checked against an allow-list
 * @property {string|null} [billNo]  the provider's bill number, if any
 *
 * @typedef {Object} StatusResult
 * @property {PayState} state
 * @property {number|null} amountSen       parsed strictly from the provider's amount (never amount_with_fee)
 * @property {number|null} feeSen
 * @property {string|null} providerInvoiceNo
 * @property {string|null} method          'FPX', 'DUITNOW_QR', 'bank_transfer'
 * @property {string|null} bank
 * @property {string|null} bankRef
 * @property {boolean|null} feeByCustomer
 * @property {string} reported             the provider's own status value, kept in payment_events
 * @property {Object} raw                  trimmed response: customer details removed
 *
 * @typedef {Object} CallbackResult
 * @property {boolean} ok
 * @property {'not_found'|'unauthorized'|'bad_request'} [error]  how to answer when not ok (404, 401, 400)
 * @property {string} [providerRef]   our payment reference, from the signed callback URL
 * @property {Object} [claim]         the JWT's claims; a hint only, never a reason to mark anything paid
 * @property {string} [eventKey]      unique per JWT: 'leanx:cb:<sha256>'
 *
 * @typedef {Object} PaymentProvider
 * @property {'manual'|'leanx'} name
 * @property {(ctx: { order: Object, payment: Object, returnUrl: string, callbackUrl: string|null }) => Promise<CreateResult>} createPayment
 *   Throws ProviderError on any failure.
 * @property {(input: { url: URL, rawBody: string }) => CallbackResult} [verifyCallback]
 *   The manual provider has none: there is no manual callback route.
 * @property {(payment: Object, options?: { timeoutMs?: number }) => Promise<StatusResult>} queryStatus
 *   Throws ProviderError on network or protocol errors.
 * @property {(reported: string|number) => PayState} mapStatus
 * @property {() => Promise<{ ok: boolean, detail: string }>} [healthCheck]  admin health page only
 */

export {};
