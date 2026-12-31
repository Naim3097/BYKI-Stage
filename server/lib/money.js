// Amounts are integers in sen (RM1 = 100 sen). These format them for people.

/** 8900 becomes "RM89.00" (checkout, receipts and status pages; 05 §3). */
export function rm(sen) {
  const sign = sen < 0 ? '-' : '';
  const abs = Math.abs(sen);
  const whole = Math.trunc(abs / 100);
  const part = String(abs % 100).padStart(2, '0');
  return `${sign}RM${whole}.${part}`;
}

/** 8900 becomes "89.00", for the CSV. */
export function ringgit(sen) {
  return rm(sen).replace('RM', '');
}

/** True for a whole number of sen inside a sane range. */
export function isSen(value, { min = 0, max = 100_000_000 } = {}) {
  return Number.isInteger(value) && value >= min && value <= max;
}
