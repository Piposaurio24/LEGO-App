// Box barcodes. Pure functions, no React Native imports, so scripts can use them too.

/**
 * One form for every barcode: 13 digits. A 12-digit UPC is the same code as the
 * EAN with a 0 in front. Returns null for anything that isn't a valid barcode.
 */
export function normalizeBarcode(input: string): string | null {
  const s = input.trim();
  if (!/^\d{12,13}$/.test(s)) return null;
  const code = s.padStart(13, '0');
  // The last digit is a check on the others: weights 1, 3, 1, 3… must add up to a multiple of 10.
  const sum = [...code].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0 && Number(code) > 0 ? code : null;
}
