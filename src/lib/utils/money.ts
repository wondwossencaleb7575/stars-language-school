/**
 * Money helpers. Amounts are integers in minor units (santim for ETB) everywhere
 * in the database and the code. Decimal strings exist only at the edge: provider
 * APIs (e.g. Chapa expects "150.00") and display.
 */

const MAX_MINOR = Number.MAX_SAFE_INTEGER;

/** "150", "150.5", "150.50" -> 15050. Rejects anything that is not a plain non-negative decimal. */
export function toMinorUnits(decimal: string, fractionDigits = 2): number {
  const match = /^(\d{1,15})(?:\.(\d+))?$/.exec(decimal.trim());
  if (!match) throw new RangeError(`Not a valid amount: "${decimal}"`);
  const [, whole = '0', fraction = ''] = match;
  if (fraction.length > fractionDigits) throw new RangeError(`Too many decimal places: "${decimal}"`);
  const minor = Number(whole) * 10 ** fractionDigits + Number(fraction.padEnd(fractionDigits, '0') || '0');
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) throw new RangeError(`Amount too large: "${decimal}"`);
  return minor;
}

/** 15050 -> "150.50" */
export function fromMinorUnits(minor: number, fractionDigits = 2): string {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new RangeError(`Not a valid minor-unit amount: ${minor}`);
  const factor = 10 ** fractionDigits;
  const whole = Math.floor(minor / factor);
  const fraction = String(minor % factor).padStart(fractionDigits, '0');
  return fractionDigits > 0 ? `${whole}.${fraction}` : String(whole);
}

/** Amounts must match exactly (same currency, same minor units) before access is granted. */
export function sameAmount(
  a: { amountMinor: number; currency: string },
  b: { amountMinor: number; currency: string },
): boolean {
  return a.amountMinor === b.amountMinor && a.currency.toUpperCase() === b.currency.toUpperCase();
}

export function formatMoney(minor: number, currency: string, locale = 'en'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}
