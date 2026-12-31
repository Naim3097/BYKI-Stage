// The `resend` email provider (05-commerce-architecture.md §11.2).
// POST https://api.resend.com/emails with Authorization: Bearer <EMAIL_API_KEY> and
// Idempotency-Key: <outbox dedupe_key>. Resend keeps an idempotency key for 24 hours and
// accepts up to 256 characters (Resend docs, checked 29 December 2026), so a resend after
// a timeout does not deliver twice. Open and click tracking are account settings in
// Resend and stay off; nothing in the message adds tracking.

import { EmailError } from '../lib/errors.js';
import { reveal } from '../lib/secret.js';

const ENDPOINT = 'https://api.resend.com/emails';

/** @returns {import('./types.js').EmailProvider} */
export function createResendProvider({ apiKey, fetch: fetchImpl = globalThis.fetch }) {
  return {
    name: 'resend',
    async send(msg, { timeoutMs = 3000 } = {}) {
      const body = {
        from: msg.from,
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
        ...(msg.attachments?.length
          ? { attachments: msg.attachments.map((a) => ({ filename: a.filename, content: a.content, content_type: a.contentType })) }
          : {}),
      };
      let res;
      try {
        res = await fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${reveal(apiKey)}`,
            'content-type': 'application/json',
            'idempotency-key': msg.idempotencyKey.slice(0, 256),
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        throw new EmailError(err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 'timeout' : 'network', true);
      }
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        return { id: typeof data?.id === 'string' ? data.id : null };
      }
      // 429 and 5xx are worth retrying; 409 covers a concurrent request with the same key.
      const retryable = res.status === 429 || res.status === 409 || res.status >= 500;
      throw new EmailError(`http_${res.status}`, retryable);
    },
  };
}
