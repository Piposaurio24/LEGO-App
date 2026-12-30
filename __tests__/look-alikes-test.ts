import { readFileSync } from 'fs';
import { join } from 'path';

import { SHAPES } from '@/data/shapes';
import { nameBricks, shapeOf, shapesIn, type Guess } from '@/lib/look-alikes';

const PLATE_1X6 = 20;
const PLATE_1X8 = 47;
const TILE_1X2 = 7;

const at = (x: number, shape: number, score: number): Guess => ({
  box: { x, y: 10, width: 60, height: 20 },
  shape,
  score,
});
/** [[shape, answer], ...] for each brick */
const answers = (guesses: Guess[], ...possible: number[]) =>
  nameBricks(guesses, new Set(possible)).map((b) => [...b.shapes]);

describe('shapes', () => {
  // If this fails, run: node scripts/gen-shapes.mts
  it('knows the same part numbers as data/classes.csv', () => {
    const rows = readFileSync(join(__dirname, '..', 'data', 'classes.csv'), 'utf8').trim().split(/\r?\n/).slice(1);
    const expected = rows.flatMap((row) => {
      const [id, part, , variants] = row.replace(/"[^"]*"/g, 'name').split(',');
      return [part, ...variants.split(' ').filter(Boolean)].map((num) => [num, Number(id)]);
    });
    expect(SHAPES).toEqual(Object.fromEntries(expected));
  });

  it('gives a printed part the shape of the plain one', () => {
    expect(shapeOf('3069b')).toBe(TILE_1X2);
    expect(shapeOf('3069bpr0044')).toBe(TILE_1X2);
  });

  it('has no shape for a part the camera model does not know', () => {
    expect(shapeOf('973c01h01pr0001')).toBeNull();
    expect(shapesIn([{ partNum: '3666' }, { partNum: '3666' }, { partNum: '973' }])).toEqual(new Set([PLATE_1X6]));
  });
});

describe('nameBricks', () => {
  const doubtful = [at(0, PLATE_1X8, 0.7), at(0, PLATE_1X6, 0.45)];

  it('takes the next best guess when the first one is not in the set', () => {
    expect(answers(doubtful, PLATE_1X6)).toEqual([[[PLATE_1X6, 'yes']]]);
  });

  it('keeps both when the set has both, and is only sure of the better one', () => {
    expect(answers(doubtful, PLATE_1X6, PLATE_1X8)).toEqual([
      [
        [PLATE_1X8, 'yes'],
        [PLATE_1X6, 'maybe'],
      ],
    ]);
  });

  it('is sure of neither when they are equally likely and weak', () => {
    expect(answers([at(0, PLATE_1X8, 0.35), at(0, PLATE_1X6, 0.34)], PLATE_1X6, PLATE_1X8)).toEqual([
      [
        [PLATE_1X8, 'maybe'],
        [PLATE_1X6, 'maybe'],
      ],
    ]);
  });

  it('makes one brick of boxes that almost coincide, and two of boxes side by side', () => {
    expect(answers([at(0, PLATE_1X6, 0.9), at(3, PLATE_1X6, 0.5)], PLATE_1X6)).toHaveLength(1);
    expect(answers([at(0, PLATE_1X6, 0.9), at(70, PLATE_1X6, 0.5)], PLATE_1X6)).toHaveLength(2);
  });

  it('leaves out bricks that cannot be from the set, whatever the order of the guesses', () => {
    const stranger = [at(0, PLATE_1X6, 0.05), at(0, TILE_1X2, 0.95)];
    expect(answers(stranger, PLATE_1X6)).toEqual([]);
    expect(answers([], PLATE_1X6)).toEqual([]);
    expect(answers(doubtful)).toEqual([]);
  });
});
