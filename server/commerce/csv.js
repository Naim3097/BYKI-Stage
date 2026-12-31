// The CSV of orders for the daily email and the admin export (05-commerce-architecture.md §11.4).
//
// Spreadsheet safety: a cell starting with =, +, -, @, a tab or a carriage return gets a
// leading apostrophe, so a name cannot run as a formula. Every cell is quoted. Times are
// Malaysia time. A UTF-8 byte order mark lets spreadsheet apps read Malay and Chinese names.

import { formatStampMY } from '../lib/time.js';
import { ringgit } from '../lib/money.js';
import { STATES } from './shipping.js';

export const CSV_COLUMNS = [
  'Order number', 'Paid at (Malaysia time)', 'Name', 'Phone', 'Address line 1', 'Address line 2', 'Postcode', 'City', 'State',
  'Quantity', 'Pemandu Perintis number', 'Total (RM)', 'Payment method', 'Payment reference',
];

export function neutralise(value) {
  const text = value == null ? '' : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function cell(value) {
  return `"${neutralise(value).replace(/"/g, '""')}"`;
}

function method(row) {
  if (row.provider === 'manual') return 'Bank transfer';
  return row.paidPayment?.method ? `${row.paidPayment.method} (LeanX)` : 'LeanX';
}

/** @param {Object[]} rows  order views with `paidPayment` (storage exportRows) */
export function ordersCsv(rows) {
  const lines = [CSV_COLUMNS.map(cell).join(',')];
  for (const r of rows) {
    lines.push([
      r.orderNo,
      r.paidAt ? formatStampMY(r.paidAt) : '',
      r.customerName,
      r.phoneE164,
      r.addressLine1,
      r.addressLine2,
      r.postcode,
      r.city,
      r.stateCode ? STATES[r.stateCode]?.en ?? r.stateCode : '',
      r.items.reduce((n, i) => n + i.quantity, 0),
      (r.pioneerNumbers ?? []).map((n) => `#${String(n).padStart(3, '0')}`).join(' '),
      ringgit(r.totalSen),
      method(r),
      r.paidPayment?.providerRef ?? '',
    ].map(cell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
