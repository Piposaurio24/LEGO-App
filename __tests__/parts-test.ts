import { normalizeSetNum, parseManifest } from '@/lib/parts';

import { rawSet, row } from './fixtures';

describe('normalizeSetNum', () => {
  it.each([
    ['31058', '31058-1'],
    ['31058-1', '31058-1'],
    ['31058-2', '31058-2'],
    [' 31058 ', '31058-1'],
    ['31058 - 2', '31058-2'],
    ['10294', '10294-1'],
    ['fig-012345', null], // minifigs are not sets
    ['', null],
    ['   ', null],
    ['ab', null],
    ['31058/1', null],
    ['31058-', null],
    ['31058-123', null],
  ])('%j -> %j', (input, expected) => {
    expect(normalizeSetNum(input)).toBe(expected);
  });
});

describe('parseManifest', () => {
  it('makes one line per part+colour and counts spares separately', () => {
    const m = parseManifest(rawSet, [row('3023', 4, 2), row('3023', 4, 1, true), row('3023', 1, 3)]);
    expect(m.parts.map((l) => [l.key, l.quantity, l.spares])).toEqual([
      ['3023:1', 3, 0], // Blue sorts before Red
      ['3023:4', 2, 1],
    ]);
    expect(m.totalPieces).toBe(5);
    expect(m.colorCount).toBe(2);
  });

  it('merges a part listed twice (e.g. once in a minifig) into one line', () => {
    const m = parseManifest(rawSet, [row('973', 4, 1), row('973', 4, 1)]);
    expect(m.parts).toHaveLength(1);
    expect(m.parts[0].quantity).toBe(2);
  });

  it('drops lines that only exist as spares', () => {
    const m = parseManifest(rawSet, [row('3023', 4, 1), row('4073', 4, 2, true)]);
    expect(m.parts.map((l) => l.partNum)).toEqual(['3023']);
    expect(m.totalPieces).toBe(1);
  });

  it('keeps a missing image as null and fills it from a later row', () => {
    const m = parseManifest(rawSet, [
      row('3001', 4, 1, false, { part_img_url: null }),
      row('3001', 4, 1, true),
      row('3002', 4, 1, false, { part_img_url: null }),
    ]);
    expect(m.parts.find((l) => l.partNum === '3001')?.imageUrl).toBe('https://img.example/3001.png');
    expect(m.parts.find((l) => l.partNum === '3002')?.imageUrl).toBeNull();
  });

  it('formats colours as #RRGGBB and copies set details', () => {
    const m = parseManifest(rawSet, [row('3023', 4, 1)], new Date('2026-12-06T10:00:00Z'));
    expect(m.parts[0].color.hex).toBe('#C91A09');
    expect(m).toMatchObject({ setNum: '42678-1', name: 'Pet Accessories Van', year: 2026, fetchedAt: '2026-12-06T10:00:00.000Z' });
  });

  it('handles a set with no parts', () => {
    const m = parseManifest(rawSet, []);
    expect(m.parts).toEqual([]);
    expect(m.totalPieces).toBe(0);
  });
});
