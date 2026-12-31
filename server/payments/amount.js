// Strict parsing of provider amounts into integer sen (05-commerce-architecture.md §8.3,
// U6; 09-payments-recon.md F8.5). LeanX returns amounts as strings ("456.20") in some
// responses and as numbers (15.00) in others, so both are accepted, but only in the
// plain decimal form: up to 7 whole digits and at most 2 decimals. "89.505", "1e2",
// "-1", " 89", "89." and float artifacts such as 0.30000000000000004 are refused.

const AMOUNT = /^(\d{1,7})(?:\.(\d{1,2}))?$/;

/** @returns {number|null} sen */
export function parseAmountToSen(value) {
  let text;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return null;
    text = String(value);
  } else if (typeof value === 'string') {
    text = value;
  } else {
    return null;
  }
  const m = AMOUNT.exec(text);
  if (!m) return null;
  const whole = Number(m[1]);
  const frac = m[2] ? Number(m[2].padEnd(2, '0')) : 0;
  return whole * 100 + frac;
}

/** 8900 becomes 89 and 9750 becomes 97.5: the JSON number sent to LeanX (U6). */
export function senToAmount(sen) {
  return Math.round(sen) / 100;
}
