// The email interface (05-commerce-architecture.md §11.1). JSDoc only.

/**
 * @typedef {Object} EmailMessage
 * @property {string[]} to
 * @property {string} from                 EMAIL_FROM, for example "BYKI <orders@{BYKI domain}>"
 * @property {string|null} [replyTo]       EMAIL_REPLY_TO, or the support email in src/site.config.js
 * @property {string} subject
 * @property {string} html
 * @property {string} text                 always sent; some readers show only text
 * @property {{ filename: string, content: string, contentType: string }[]} [attachments]  content in base64
 * @property {string} idempotencyKey       the outbox dedupe_key
 *
 * @typedef {Object} EmailProvider
 * @property {'resend'|'log'|string} name
 * @property {(msg: EmailMessage, options?: { timeoutMs?: number }) => Promise<{ id: string|null }>} send
 *   Throws EmailError { retryable, code }.
 */

export {};
