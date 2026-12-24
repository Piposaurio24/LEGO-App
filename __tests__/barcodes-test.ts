import { normalizeBarcode } from '@/lib/barcodes';

import { toSetBarcodes, toSql } from '../scripts/barcode-rows.ts';

describe('normalizeBarcode', () => {
  it('keeps an EAN and gives a UPC its leading 0, so both formats of one code match', () => {
    expect(normalizeBarcode('5702018054895')).toBe('5702018054895');
    expect(normalizeBarcode('673419421683')).toBe('0673419421683');
    expect(normalizeBarcode('0673419421683')).toBe('0673419421683');
    expect(normalizeBarcode(' 5702018054895 ')).toBe('5702018054895');
  });

  it.each(['', '42678', '5702018054896', '57020180548955', '570201805489X', '0000000000000'])('rejects %p', (bad) => {
    expect(normalizeBarcode(bad)).toBeNull();
  });
});

describe('Brickset rows', () => {
  const van = { number: '42678', numberVariant: 1, barcode: { EAN: '5702018054895', UPC: '673419421683' } };

  it('takes both codes of a set', () => {
    expect(toSetBarcodes(van)).toEqual({ setNum: '42678-1', barcodes: ['5702018054895', '0673419421683'] });
  });

  it('drops missing, wrong and repeated codes', () => {
    expect(toSetBarcodes({ number: '1', numberVariant: 1 }).barcodes).toEqual([]);
    expect(toSetBarcodes({ ...van, barcode: { EAN: '5702018054896', UPC: '' } }).barcodes).toEqual([]);
    expect(toSetBarcodes({ ...van, barcode: { EAN: '0673419421683', UPC: '673419421683' } }).barcodes).toHaveLength(1);
  });

  it('replaces the old rows of each set, all or nothing', () => {
    const sql = toSql([toSetBarcodes(van), { setNum: '31058-1', barcodes: [] }]);
    expect(sql.split('\n')).toEqual([
      'begin;',
      "delete from public.set_barcodes where set_num in ('42678-1','31058-1');",
      "insert into public.set_barcodes (barcode, set_num) values ('5702018054895','42678-1'),('0673419421683','42678-1') on conflict do nothing;",
      'commit;',
    ]);
  });

  it('leaves out set numbers the app cannot open, and anything that could break the SQL', () => {
    const bad = ['ISBN9781797247335-1', "1'); drop table x;--"].map((setNum) => ({ setNum, barcodes: ['5702018054895'] }));
    expect(toSql(bad)).toBe('');
  });
});
