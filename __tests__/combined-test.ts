import { makeT } from '@/i18n/strings';
import {
  combineManifests,
  combinedFound,
  neededByNote,
  parseSetList,
  planFound,
  shortSetNum,
  type FoundBySet,
} from '@/lib/combined';
import { parseManifest } from '@/lib/parts';

import { rawSet, row } from './fixtures';

const A = parseManifest(rawSet, [row('3023', 4, 2), row('3001', 1, 1), row('3024', 1, 3, false), row('3024', 1, 1, true)]);
const B = parseManifest({ ...rawSet, set_num: '31058-1', name: 'Mighty Dinosaurs' }, [
  row('3023', 4, 1),
  row('3020', 1, 2),
  row('3024', 1, 1, true),
]);
const m = combineManifests([A, B]);
const line = (key: string) => m.parts.find((l) => l.key === key)!;

describe('parseSetList', () => {
  it('normalizes, drops bad numbers and repeats, keeps order', () => {
    expect(parseSetList('31058, 42678-1,nope!,31058-1')).toEqual(['31058-1', '42678-1']);
  });
  it('handles nothing and arrays', () => {
    expect(parseSetList(undefined)).toEqual([]);
    expect(parseSetList(['31058', '42678'])).toEqual(['31058-1', '42678-1']);
  });
  it('short form drops only the -1', () => {
    expect(shortSetNum('31058-1')).toBe('31058');
    expect(shortSetNum('31058-2')).toBe('31058-2');
  });
});

describe('combineManifests', () => {
  it('adds up a part both sets need and remembers each share', () => {
    expect(line('3023:4').quantity).toBe(3);
    expect(line('3023:4').perSet).toEqual([
      { setNum: '42678-1', quantity: 2 },
      { setNum: '31058-1', quantity: 1 },
    ]);
  });

  it('keeps parts only one set has', () => {
    expect(line('3020:1').perSet).toEqual([{ setNum: '31058-1', quantity: 2 }]);
  });

  it('spares add up but a spare-only line in one set is not a need', () => {
    expect(line('3024:1').quantity).toBe(3);
    expect(line('3024:1').spares).toBe(1); // B's spare-only row was dropped by parseManifest
    expect(line('3024:1').perSet).toHaveLength(1);
  });

  it('totals and colours cover both sets', () => {
    expect(m.totalPieces).toBe(A.totalPieces + B.totalPieces);
    expect(m.parts).toHaveLength(4);
    expect(m.colorCount).toBe(2);
    expect(m.sets.map((s) => s.name)).toEqual(['Pet Accessories Van', 'Mighty Dinosaurs']);
  });

  it('does not change the original set lists', () => {
    expect(A.parts.find((l) => l.key === '3023:4')!.quantity).toBe(2);
  });
});

describe('combinedFound', () => {
  it('adds each set, counting each only up to what it needs', () => {
    const bySet: FoundBySet = { '42678-1': { '3023:4': 5 }, '31058-1': { '3023:4': 1, '3020:1': 1 } };
    expect(combinedFound(m, bySet)).toEqual({ '3023:4': 3, '3020:1': 1 });
  });
});

describe('planFound', () => {
  const l = line('3023:4');

  it('a found piece goes to the first set that still needs it', () => {
    expect(planFound(l, {}, 1)).toEqual([{ setNum: '42678-1', count: 1 }]);
    expect(planFound(l, { '42678-1': { '3023:4': 2 } }, 3)).toEqual([{ setNum: '31058-1', count: 1 }]);
  });

  it('filling everything at once spreads across sets', () => {
    expect(planFound(l, {}, 3)).toEqual([
      { setNum: '42678-1', count: 2 },
      { setNum: '31058-1', count: 1 },
    ]);
  });

  it('taking one back comes off the last set first', () => {
    const full = { '42678-1': { '3023:4': 2 }, '31058-1': { '3023:4': 1 } };
    expect(planFound(l, full, 2)).toEqual([{ setNum: '31058-1', count: 0 }]);
    expect(planFound(l, full, 0)).toEqual([
      { setNum: '42678-1', count: 0 },
      { setNum: '31058-1', count: 0 },
    ]);
  });

  it('counts found in one set alone are respected, not moved around', () => {
    // 1 found earlier in the second set's own checklist; the next find fills the first set
    expect(planFound(l, { '31058-1': { '3023:4': 1 } }, 2)).toEqual([{ setNum: '42678-1', count: 1 }]);
  });

  it('never goes below 0 or above the total, and does nothing when already there', () => {
    expect(planFound(l, {}, -2)).toEqual([]);
    expect(planFound(l, {}, 99)).toEqual(planFound(l, {}, 3));
    expect(planFound(l, { '42678-1': { '3023:4': 1 } }, 1)).toEqual([]);
  });
});

it('the needed-by note lists each set and its share', () => {
  expect(neededByNote(line('3023:4'), makeT('en'))).toBe('Needed by: 42678 ×2, 31058 ×1');
  expect(neededByNote(line('3023:4'), makeT('es'))).toBe('La necesitan: 42678 ×2, 31058 ×1');
});
