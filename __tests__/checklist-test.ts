import { colorsInSet, filterLines, foundOf, groupLines, isComplete, progress } from '@/lib/checklist';
import { parseManifest } from '@/lib/parts';

import { rawSet, row } from './fixtures';

// Red (4) and Blue (1); Plates (14) and Bricks (11)
const m = parseManifest(rawSet, [
  row('3023', 4, 4, false, { part_cat_id: 14, name: 'Plate 1 x 2' }),
  row('3001', 4, 1, false, { part_cat_id: 11, name: 'Brick 2 x 4' }),
  row('3001', 1, 2, false, { part_cat_id: 11, name: 'Brick 2 x 4' }),
  row('3024', 1, 1, false, { part_cat_id: 14, name: 'Plate 1 x 1' }),
]);
const key = (l: { key: string }) => l.key;

it('found never counts above what is needed', () => {
  const line = m.parts.find((l) => l.key === '3023:4')!;
  expect(foundOf(line, { '3023:4': 9 })).toBe(4);
  expect(foundOf(line, {})).toBe(0);
  expect(isComplete(line, { '3023:4': 4 })).toBe(true);
  expect(isComplete(line, { '3023:4': 3 })).toBe(false);
});

it('progress adds up found pieces, capped per line', () => {
  expect(progress(m, {})).toEqual({ found: 0, total: 8, fraction: 0 });
  expect(progress(m, { '3023:4': 99, '3001:1': 1 })).toEqual({ found: 5, total: 8, fraction: 5 / 8 });
});

it('"missing" hides finished lines; "all" keeps them', () => {
  const found = { '3023:4': 4, '3001:1': 1 };
  expect(filterLines(m.parts, found, { show: 'missing', colorId: null }).map(key).sort()).toEqual(['3001:1', '3001:4', '3024:1']); // blue bricks: 1 of 2
  expect(filterLines(m.parts, found, { show: 'all', colorId: null })).toHaveLength(4);
});

it('colour filter keeps one colour', () => {
  expect(filterLines(m.parts, {}, { show: 'all', colorId: 1 }).map(key).sort()).toEqual(['3001:1', '3024:1']);
});

it('groups by colour, biggest group first', () => {
  const s = groupLines(m.parts, 'color');
  expect(s.map((x) => x.title)).toEqual(['Red', 'Blue']); // 5 red pieces vs 3 blue
  expect(s[0].data.map((l) => l.name)).toEqual(['Brick 2 x 4', 'Plate 1 x 2']);
});

it('groups by part type using Rebrickable category names', () => {
  const s = groupLines(m.parts, 'category');
  expect(s.map((x) => x.title)).toEqual(['Plates', 'Bricks']); // 5 plates vs 3 bricks
  expect(s[1].data.map((l) => l.color.name)).toEqual(['Blue', 'Red']);
});

it('an unknown category is shown as Other', () => {
  const odd = parseManifest(rawSet, [row('x', 4, 1, false, { part_cat_id: 99999 })]);
  expect(groupLines(odd.parts, 'category')[0].title).toBe('Other');
});

it('colours list counts missing pieces, most pieces first', () => {
  expect(colorsInSet(m, { '3023:4': 2 }).map((c) => [c.name, c.missing, c.total])).toEqual([
    ['Red', 3, 5],
    ['Blue', 3, 3],
  ]);
});
