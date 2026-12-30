import type { Pixels, Rgb } from '@/lib/colour';
import type { Guess } from '@/lib/look-alikes';
import { canSpot, readPile, spot, type Part } from '@/lib/spotting';

const RED = { id: 4, name: 'Red', hex: '#C91A09', isTrans: false };
const BLUE = { id: 1, name: 'Blue', hex: '#0055BF', isTrans: false };
const part = (partNum: string, color = RED): Part => ({ partNum, color });
const PLATE_1X6 = { num: '3666', shape: 20 };
const PLATE_1X8 = { num: '3460', shape: 47 };

/** Red and blue bricks as a photo shows them: darker and paler than in the catalogue. */
const LOOKS: Record<string, Rgb> = { red: [150, 45, 40], blue: [30, 65, 125] };
type Brick = { looks: 'red' | 'blue'; scores: [shape: number, score: number][] };

/** A photo with the bricks side by side, and the model's guesses for them. */
function photo(...bricks: Brick[]): [Guess[], Pixels] {
  const [width, height] = [50 * bricks.length, 40];
  const data = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) data.set(LOOKS[bricks[Math.floor((i % width) / 50)].looks], i * 3);
  const guesses = bricks.flatMap(({ scores }, n) =>
    scores.map(([shape, score]) => ({ box: { x: 50 * n + 5, y: 5, width: 40, height: 30 }, shape, score })),
  );
  return [guesses, { data, width, height, channels: 3 }];
}

/** The answer for each brick of the photo, from left to right. */
function answers(bricks: Brick[], wanted: Part, parts: Part[]) {
  const spots = spot(readPile(...photo(...bricks), parts), wanted, parts);
  return bricks.map((_, n) => spots.find((s) => s.box.x === 50 * n + 5)?.match ?? 'no');
}

describe('spot', () => {
  const sure = (looks: Brick['looks'], shape: number): Brick => ({ looks, scores: [[shape, 0.9]] });

  it('marks only the bricks with the right shape and the right colour', () => {
    const parts = [part('3666', RED), part('3666', BLUE), part('3460', RED)];
    const pile = [sure('red', PLATE_1X6.shape), sure('blue', PLATE_1X6.shape), sure('red', PLATE_1X8.shape)];
    expect(answers(pile, parts[0], parts)).toEqual(['yes', 'no', 'no']);
    expect(answers(pile, parts[1], parts)).toEqual(['no', 'yes', 'no']);
  });

  const doubtful = (looks: Brick['looks']): Brick => ({
    looks,
    scores: [
      [PLATE_1X6.shape, 0.5],
      [PLATE_1X8.shape, 0.45],
    ],
  });

  it('says maybe when two shapes come in that colour', () => {
    const parts = [part('3666', BLUE), part('3460', BLUE)];
    expect(answers([doubtful('blue')], parts[0], parts)).toEqual(['maybe']);
    expect(answers([doubtful('blue')], parts[1], parts)).toEqual(['maybe']);
  });

  it('lets the colour settle the shape when only one of them comes in it', () => {
    const parts = [part('3666', RED), part('3460', BLUE)];
    expect(answers([doubtful('blue')], parts[1], parts)).toEqual(['yes']);
    expect(answers([doubtful('blue')], parts[0], parts)).toEqual(['no']);
  });

  it('is never sure of a printed part, because it does not look at the print', () => {
    const parts = [part('3069bpr0044'), part('3069b')];
    expect(answers([sure('red', 7)], parts[0], parts)).toEqual(['maybe']);
    expect(answers([sure('red', 7)], parts[1], parts)).toEqual(['yes']);
  });

  it('finds nothing for a part the camera does not know, or in an empty photo', () => {
    const parts = [part('973'), part('3666')];
    expect(canSpot('973')).toBe(false);
    expect(answers([sure('red', PLATE_1X6.shape)], parts[0], parts)).toEqual(['no']);
    const [, pixels] = photo(sure('red', PLATE_1X6.shape));
    expect(spot(readPile([], pixels, parts), parts[1], parts)).toEqual([]);
  });
});
