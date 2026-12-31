// Alerts to OWNER_EMAIL (05 §11.3). What happened, when, and which page to check.
// No personal data and no secret values.
import { renderEmail } from '../layout.js';
import { formatStampMY } from '../../lib/time.js';

const REASONS = {
  rules_failing: {
    short: 'the store is set open but cannot sell',
    text: (p) => `COMMERCE_MODE is open, but these checks fail, so the store shows as closed: ${(p.rules ?? []).join(', ')}.`,
  },
  bad_callbacks: {
    short: 'many payment callbacks with a bad signature',
    text: (p) => `${p.count ?? 20} or more payment callbacks with a bad signature arrived within one hour. Someone may be sending forged payment notices. No order changes on a forged callback.`,
  },
  email_failed: {
    short: 'an email could not be sent',
    text: (p) => `The ${p.kind ?? ''} email for order ${p.orderNo ?? ''} failed ${p.attempts ?? 10} times and will not be retried. Resend it from the admin page.`,
  },
  admin_lockout: {
    short: 'admin sign-in locked after failed attempts',
    text: () => 'Five failed admin sign-ins came from one connection within 15 minutes. That connection is blocked for 15 minutes. If this was not you, rotate ADMIN_TOKEN in Vercel.',
  },
};

export function en(d) {
  const r = REASONS[d.payload?.reason] ?? { short: 'check the store', text: () => 'Something needs a look.' };
  const prefix = d.environment === 'test' ? '[TEST] ' : '';
  return renderEmail({
    lang: 'en',
    subject: `${prefix}BYKI store alert: ${r.short}`,
    heading: 'BYKI store alert',
    blocks: [
      { p: r.text(d.payload ?? {}) },
      { p: `When: ${formatStampMY(d.payload?.at ?? d.now)} (Malaysia time).` },
      { links: [['Open the admin page', d.adminUrl], ['Check the store health', `${d.adminUrl}#health`]] },
    ],
  });
}
