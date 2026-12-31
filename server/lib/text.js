// Small text helpers shared by validation, emails and views.

// C0 and C1 control characters, plus DEL. Tabs and new lines are folded into spaces
// by normalizeText before this check runs, so they never reach it.
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

/** NFC-normalises, trims and collapses inner whitespace (05 §9.5). */
export function normalizeText(value) {
  return String(value).normalize('NFC').replace(/\s+/gu, ' ').trim();
}

/** True when the text holds a control character, "<" or ">" (05 §9.5). */
export function hasForbiddenChars(value) {
  return CONTROL.test(value) || /[<>]/.test(value);
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for HTML element content and attribute values. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/** "aisyah@example.com" becomes "a*****@example.com" (05 §9.7). */
export function maskEmail(email) {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const local = email.slice(0, at);
  return `${local[0]}${'*'.repeat(Math.max(local.length - 1, 1))}${email.slice(at)}`;
}

/** The address inside "Name <addr@example.com>", or the value itself. Lower-cases nothing. */
export function addressOf(mailbox) {
  const m = /<([^<>]+)>\s*$/.exec(mailbox);
  return (m ? m[1] : mailbox).trim();
}

/** A single email address in the shape §9.5 accepts: one @, a dot in the domain, no spaces. */
export function isEmailAddress(value) {
  if (typeof value !== 'string' || value.length > 254 || /\s/.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || !domain.includes('.')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;
  return !hasForbiddenChars(value);
}

// Spaces and hyphens in an access code, with the look-alikes a phone or a chat app can put in a
// copied code: Unicode spaces, invisible zero-width characters and soft hyphens, and dashes.
const CODE_SEPARATORS = /[\s\u00ad\u200b-\u200d\u2060\u2010-\u2015\u2212\ufe58\ufe63\uff0d-]/gu;

/**
 * An access code in its normal form (ruling C30): NFKC (so full-width letters and digits become
 * plain ones), spaces and hyphens removed, upper case. " testcode-42" becomes "TESTCODE42".
 * Anything that is not a string gives ''.
 */
export function normalizeAccessCode(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKC').replace(CODE_SEPARATORS, '').toUpperCase();
}
