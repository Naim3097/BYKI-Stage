// Picks the email provider (05-commerce-architecture.md §11.2). Unconfigured means no
// provider: outbox rows stay queued and nothing is sent (a no-op, never an error).

import { createResendProvider } from './resend.js';
import { createLogProvider } from './log.js';

/** @returns {import('./types.js').EmailProvider|null} */
export function createEmailProvider(env, { fetch } = {}) {
  const e = env.email;
  if (e.provider === 'resend' && e.apiKey && e.from) return createResendProvider({ apiKey: e.apiKey, fetch });
  if (e.provider === 'log' && env.localOnly) return createLogProvider({ env });
  return null;
}
