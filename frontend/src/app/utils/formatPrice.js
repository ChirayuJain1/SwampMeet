/**
 * Formats a USD amount for display: whole dollars without fractional digits,
 * otherwise two decimal places (e.g. $12 and $12.50).
 */
export function formatUsdPrice(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '$—';
  const cents = Math.round(n * 100);
  if (cents % 100 === 0) {
    return `$${cents / 100}`;
  }
  return `$${(cents / 100).toFixed(2)}`;
}

/** Formats a USD amount for controlled price inputs without rounding. */
export function formatPriceForInput(amount) {
  const trimmed = String(amount ?? '').trim();
  if (!trimmed) return '';
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return '';
  return trimmed;
}

/** Inline validation messages for listing price fields. */
export function getPriceInputValidationMessage(rawPrice, maxPrice) {
  const trimmed = String(rawPrice ?? '').trim();
  if (!trimmed) return null;
  const decimalParts = trimmed.split('.');
  if (decimalParts[1] && decimalParts[1].length > 2) {
    return 'Price can only have up to 2 decimal places (e.g., 19.99).';
  }
  const n = parseFloat(trimmed);
  if (!Number.isNaN(n) && n <= 0) {
    return 'Price must be greater than $0.';
  }
  if (!Number.isNaN(n) && n > maxPrice) {
    return `Maximum price is $${maxPrice.toLocaleString('en-US')}.`;
  }
  return null;
}

/** Blur on wheel so price inputs do not change from scroll while focused. */
export function blurPriceInputOnWheel(e) {
  e.currentTarget.blur();
}

/** Parses a price input string without rounding. */
export function parsePriceInput(rawPrice) {
  const trimmed = String(rawPrice ?? '').trim();
  if (!trimmed) return NaN;
  const n = parseFloat(trimmed);
  if (!Number.isFinite(n)) return NaN;
  return n;
}
