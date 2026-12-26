/** Lengths of the retail barcodes the catalogue accepts (EAN-8, UPC-A, EAN-13, GTIN-14). */
const GTIN_LENGTHS = new Set([8, 12, 13, 14]);

function hasValidCheckDigit(digits: string): boolean {
  let sum = 0;

  // Weights run 3, 1, 3, 1… from the digit next to the check digit.
  for (let i = digits.length - 2, weight = 3; i >= 0; i -= 1, weight = 4 - weight) {
    sum += Number(digits[i]) * weight;
  }

  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

/**
 * What is wrong with a hand-typed barcode, or null when it can be looked up.
 * One mistyped digit used to pass silently and send the person off to
 * photograph a product the catalogue already knew under the right number.
 */
export function barcodeProblem(value: string): string | null {
  const digits = value.trim();

  if (!/^\d+$/.test(digits) || !GTIN_LENGTHS.has(digits.length)) {
    return `Το barcode έχει συνήθως 13 ψηφία (ή 8, 12, 14). Έγραψες ${digits.length}.`;
  }

  // An 8-digit code starting with 0 or 1 may be a UPC-E, whose check digit
  // belongs to the expanded number, so it cannot be judged here.
  if (digits.length === 8 && /^[01]/.test(digits)) {
    return null;
  }

  return hasValidCheckDigit(digits)
    ? null
    : "Κάποιο ψηφίο δεν είναι σωστό. Σύγκρινέ το ξανά με τη συσκευασία.";
}
