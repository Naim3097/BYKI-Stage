// The email layout (05-commerce-architecture.md §11.3): black text on white, the BYKI
// wordmark as text, no remote images or tracking pixels. Green (#09C771) appears only as
// the background of the single button, with black text on it, never as text on white
// (decision 3). Every value is escaped.
//
// A message is a list of blocks:
//   { p: 'text' }                    a paragraph
//   { h: 'text' }                    a section heading
//   { rows: [[label, value], ...] }  a two-column table (empty values are skipped)
//   { list: ['a', 'b'] }             a bulleted list
//   { ol: [['title', 'text'], ...] } a numbered list with a bold title per item
//   { links: [[label, href], ...] }  a line of links
//   { strong: 'text' }               a bold line

import { escapeHtml } from '../lib/text.js';

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const GREEN = '#09C771';

function blockHtml(b) {
  if (b.p != null) return `<p style="margin:0 0 16px;font:16px/1.5 ${FONT};color:#000">${escapeHtml(b.p)}</p>`;
  if (b.strong != null) return `<p style="margin:0 0 16px;font:700 16px/1.5 ${FONT};color:#000">${escapeHtml(b.strong)}</p>`;
  if (b.h != null) return `<h2 style="margin:24px 0 8px;font:700 18px/1.3 ${FONT};color:#000">${escapeHtml(b.h)}</h2>`;
  if (b.rows) {
    const rows = b.rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => (
      `<tr><td style="padding:6px 12px 6px 0;font:15px/1.4 ${FONT};color:#000;vertical-align:top">${escapeHtml(k)}</td>`
      + `<td style="padding:6px 0;font:600 15px/1.4 ${FONT};color:#000;text-align:right;vertical-align:top">${escapeHtml(v)}</td></tr>`));
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:0 0 16px;border-top:1px solid #000">${rows.join('')}</table>`;
  }
  if (b.list) {
    return `<ul style="margin:0 0 16px;padding-left:20px;font:16px/1.5 ${FONT};color:#000">${b.list.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;
  }
  if (b.ol) {
    return `<ol style="margin:0 0 16px;padding-left:20px;font:16px/1.5 ${FONT};color:#000">${b.ol
      .map(([t, d]) => `<li style="margin-bottom:8px"><strong>${escapeHtml(t)}</strong><br>${escapeHtml(d)}</li>`).join('')}</ol>`;
  }
  if (b.links) {
    return `<p style="margin:0 0 16px;font:15px/1.6 ${FONT};color:#000">${b.links
      .map(([label, href]) => `<a href="${escapeHtml(href)}" style="color:#000;text-decoration:underline">${escapeHtml(label)}</a>`)
      .join(' &middot; ')}</p>`;
  }
  return '';
}

function blockText(b) {
  if (b.p != null) return `${b.p}\n`;
  if (b.strong != null) return `${b.strong}\n`;
  if (b.h != null) return `\n${b.h.toUpperCase()}\n`;
  if (b.rows) return `${b.rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}: ${v}`).join('\n')}\n`;
  if (b.list) return `${b.list.map((i) => `* ${i}`).join('\n')}\n`;
  if (b.ol) return `${b.ol.map(([t, d], i) => `${i + 1}. ${t}\n   ${d}`).join('\n')}\n`;
  if (b.links) return `${b.links.map(([label, href]) => `${label}: ${href}`).join('\n')}\n`;
  return '';
}

/**
 * @param {{ lang: 'en'|'ms', subject: string, heading: string, blocks: Object[],
 *   button?: { label: string, href: string }|null, footer?: string[] }} m
 * @returns {{ subject: string, html: string, text: string }}
 */
export function renderEmail({ lang, subject, heading, blocks, button = null, footer = [] }) {
  const body = blocks.map(blockHtml).join('');
  const buttonHtml = button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:${GREEN};color:#000;`
      + `font:700 16px/1 ${FONT};text-decoration:none;padding:14px 24px;border-radius:999px">${escapeHtml(button.label)}</a></p>`
    : '';
  const footerHtml = footer.length
    ? `<div style="margin-top:32px;padding-top:16px;border-top:1px solid #000">${footer
      .map((f) => `<p style="margin:0 0 8px;font:13px/1.5 ${FONT};color:#000">${escapeHtml(f)}</p>`).join('')}</div>`
    : '';
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<title>${escapeHtml(subject)}</title></head><body style="margin:0;padding:0;background:#fff;color:#000">`
    + `<div style="max-width:560px;margin:0 auto;padding:24px 20px;background:#fff">`
    + `<p style="margin:0 0 24px;font:800 22px/1 ${FONT};letter-spacing:0.08em;color:#000">BYKI</p>`
    + `<h1 style="margin:0 0 16px;font:700 24px/1.25 ${FONT};color:#000">${escapeHtml(heading)}</h1>`
    + `${body}${buttonHtml}${footerHtml}</div></body></html>`;
  const text = [
    'BYKI',
    '',
    heading,
    '',
    blocks.map(blockText).join('\n'),
    button ? `${button.label}: ${button.href}\n` : '',
    footer.length ? `\n${footer.join('\n')}\n` : '',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
  return { subject, html, text };
}
