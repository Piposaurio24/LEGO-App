// The rules of sync-barcodes.mts, kept apart so they can be tested without the network.
import { normalizeBarcode } from '../src/lib/barcodes.ts';
import { normalizeSetNum } from '../src/lib/parts.ts';

/** The fields we read from Brickset's getSets. */
export type BricksetSet = {
  number: string;
  numberVariant: number;
  barcode?: { EAN?: string; UPC?: string };
};

export type SetBarcodes = { setNum: string; barcodes: string[] };

/** A set can have an EAN, a UPC, both or neither. Codes with a typo are dropped. */
export function toSetBarcodes(s: BricksetSet): SetBarcodes {
  const codes = [s.barcode?.EAN, s.barcode?.UPC].map((c) => (c ? normalizeBarcode(c) : null));
  return { setNum: `${s.number}-${s.numberVariant}`, barcodes: [...new Set(codes.filter((c) => c !== null))] };
}

/**
 * SQL that makes the table match these sets, all or nothing. Old rows of the sets go
 * first, so a corrected barcode replaces the wrong one. Set numbers the app can't open
 * (books, furniture) are left out; that check also keeps anything unsafe out of the SQL.
 */
export function toSql(sets: SetBarcodes[]): string {
  const safe = sets.filter((s) => normalizeSetNum(s.setNum) === s.setNum);
  const rows = safe.flatMap((s) => s.barcodes.map((b) => `('${b}','${s.setNum}')`));
  if (!safe.length) return '';
  return [
    'begin;',
    `delete from public.set_barcodes where set_num in (${safe.map((s) => `'${s.setNum}'`).join(',')});`,
    ...(rows.length ? [`insert into public.set_barcodes (barcode, set_num) values ${rows.join(',')} on conflict do nothing;`] : []),
    'commit;',
  ].join('\n');
}
