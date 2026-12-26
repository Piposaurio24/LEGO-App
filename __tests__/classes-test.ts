import { readFileSync } from 'fs';
import { join } from 'path';

/** Reads one of our small CSV files into rows. Handles quoted fields, not line breaks inside them. */
function readCsv(name: string): Record<string, string>[] {
  const lines = readFileSync(join(__dirname, '..', 'data', name), 'utf8').trim().split(/\r?\n/);
  const [header, ...rows] = lines.map((line) =>
    [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2]),
  );
  return rows.map((row) => Object.fromEntries(header.map((key, i) => [key, row[i]])));
}

const classes = readCsv('classes.csv');

describe('data/classes.csv', () => {
  it('numbers the classes 0, 1, 2… with no gaps, because a trained model only knows the numbers', () => {
    expect(classes.map((c) => c.class_id)).toEqual(classes.map((_, i) => String(i)));
  });

  // A trained model breaks silently if these move. Add new classes at the end instead.
  it('keeps the pilot classes first and in this order', () => {
    const pilot = classes.filter((c) => c.pilot === 'yes').map((c) => c.part_num);
    expect(pilot).toEqual(['3001', '3003', '3004', '3005', '3010', '3020', '3023', '3069b', '98138', '4032a']);
    expect(classes.slice(0, 10).map((c) => c.part_num)).toEqual(pilot);
  });

  it('covers exactly the top 50 parts', () => {
    const top = readCsv('top50_parts.csv').map((p) => p.part_num);
    expect(classes.map((c) => c.part_num).sort()).toEqual(top.sort());
  });

  it('gives each part number to one class only', () => {
    const all = classes.flatMap((c) => [c.part_num, ...c.variants.split(' ').filter(Boolean)]);
    expect(new Set(all).size).toBe(all.length);
  });

  it('has a name, a 3D model and a size for every class', () => {
    for (const c of classes) {
      expect(c.name).not.toBe('');
      expect(c.ldraw_file).toMatch(/^\w+\.dat$/);
      expect(c.size_mm).toMatch(/^[\d.]+ x [\d.]+ x [\d.]+$/);
    }
    expect(new Set(classes.map((c) => c.name)).size).toBe(classes.length);
  });

  it.each(['length_group', 'height_group', 'detail_group'])('has at least two shapes in every %s', (kind) => {
    const groups = classes.map((c) => c[kind]).filter(Boolean);
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) expect(groups.filter((x) => x === g).length).toBeGreaterThan(1);
  });
});

// These go into the training pictures without a box, so the model learns to ignore them.
describe('data/other_parts.csv', () => {
  const others = readCsv('other_parts.csv');

  it('has no part or 3D model that is in the class list', () => {
    const known = new Set(classes.flatMap((c) => [c.part_num, c.ldraw_file, ...c.variants.split(' ')]));
    expect(others.filter((p) => known.has(p.part_num) || known.has(p.ldraw_file))).toEqual([]);
  });

  it('has 150 different parts, each with a 3D model', () => {
    expect(new Set(others.map((p) => p.part_num)).size).toBe(150);
    expect(new Set(others.map((p) => p.ldraw_file)).size).toBe(150);
    for (const p of others) expect(p.ldraw_file).toMatch(/^\w+\.dat$/);
  });
});
