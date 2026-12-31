// The `log` email provider: development only (05-commerce-architecture.md §11.2).
// Writes each message as an .eml file in the temp folder and prints its path. It refuses
// to run on Vercel or with NODE_ENV=production, like the file store.

import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export const MAIL_DIR = path.join(os.tmpdir(), 'byki-commerce-dev', 'mail');

function encodeHeader(value) {
  return /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function wrap76(base64) {
  return base64.replace(/.{1,76}/g, '$&\r\n');
}

/** A small, valid multipart MIME message. */
export function toEml(msg, date = new Date()) {
  const boundary = `byki-${crypto.randomBytes(8).toString('hex')}`;
  const alt = `alt-${crypto.randomBytes(8).toString('hex')}`;
  const lines = [
    `From: ${encodeHeader(msg.from)}`,
    `To: ${msg.to.join(', ')}`,
    ...(msg.replyTo ? [`Reply-To: ${msg.replyTo}`] : []),
    `Subject: ${encodeHeader(msg.subject)}`,
    `Date: ${date.toUTCString()}`,
    `X-Idempotency-Key: ${msg.idempotencyKey}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    '',
    `--${alt}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(Buffer.from(msg.text, 'utf8').toString('base64')),
    `--${alt}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(Buffer.from(msg.html, 'utf8').toString('base64')),
    `--${alt}--`,
  ];
  for (const a of msg.attachments ?? []) {
    lines.push(`--${boundary}`, `Content-Type: ${a.contentType}; name="${a.filename}"`, 'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${a.filename}"`, '', wrap76(a.content));
  }
  lines.push(`--${boundary}--`, '');
  return lines.join('\r\n');
}

/** @returns {import('./types.js').EmailProvider} */
export function createLogProvider({ env, dir = MAIL_DIR, log = console }) {
  if (!env?.localOnly) throw new Error('The log email provider is for local development only');
  return {
    name: 'log',
    async send(msg) {
      mkdirSync(dir, { recursive: true });
      const safeKey = msg.idempotencyKey.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 80);
      const file = path.join(dir, `${Date.now()}-${safeKey}.eml`);
      writeFileSync(file, toEml(msg));
      log.log?.(JSON.stringify({ level: 'info', msg: 'email_written', file }));
      return { id: `log:${path.basename(file)}` };
    },
  };
}
