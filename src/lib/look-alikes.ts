// Tells look-alike shapes apart with the help of the set's own parts list.
// The camera model often gives several guesses for one brick, such as "plate 1 x 8, or maybe
// 1 x 6". If the set has no 1 x 8, it can only be the 1 x 6. If the set has both, this says
// "maybe" for the less likely one, instead of hiding it. Pure, no React.
// The limits below were chosen with ml/shapes/check.py.
import { SHAPES } from '../data/shapes.ts';
import type { Box, Match } from './colour.ts';
import type { PartLine } from './parts';

/** One row of the camera model's answer. The same brick often has several, with different shapes. */
export type Guess = {
  box: Box;
  /** Number of the shape in data/classes.csv. */
  shape: number;
  /** 0 to 1 */
  score: number;
};

export type Brick = {
  box: Box;
  /** The shapes of the set it is, or may be. A shape that is missing here is a "no". */
  shapes: Map<number, Exclude<Match, 'no'>>;
};

/** Ask the model for every guess from this score up: the runners-up matter here. */
export const MIN_SCORE = 0.03;
/** Boxes that overlap this much are on the same brick (shared area / total area). */
const SAME_BRICK = 0.7;
/** With no guess above this, it is probably not one of the set's bricks. */
const IS_BRICK = 0.2;
/** A sure answer needs this score, and this share of the scores of all the set's shapes. */
const SURE = { score: 0.4, share: 0.5 };
const MAYBE_SHARE = 0.2;

/** Rebrickable adds "pr" and a number to the number of the plain part. */
const PRINT = /pr\d.*$/;
export const isPrinted = (partNum: string) => PRINT.test(partNum);

/** The shape the camera model knows this part by, or null. A printed part has the shape of the plain one. */
export function shapeOf(partNum: string): number | null {
  return SHAPES[partNum] ?? SHAPES[partNum.replace(PRINT, '')] ?? null;
}

/** All the shapes in the chosen sets that the camera model knows. */
export function shapesIn(parts: Pick<PartLine, 'partNum'>[]): Set<number> {
  return new Set(parts.map((p) => shapeOf(p.partNum)).filter((s) => s !== null));
}

function overlap(a: Box, b: Box): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return 0;
  const shared = width * height;
  return shared / (a.width * a.height + b.width * b.height - shared);
}

/** The model's guesses, brought together per brick: the best score of each shape the set has. */
export function groupGuesses(guesses: Guess[], possible: Set<number>): { box: Box; scores: Map<number, number> }[] {
  // Every guess helps to group the boxes, but only shapes of the set can be the answer
  const bricks: { box: Box; scores: Map<number, number> }[] = [];
  for (const guess of [...guesses].sort((a, b) => b.score - a.score)) {
    let brick = bricks.find((b) => overlap(b.box, guess.box) >= SAME_BRICK);
    if (!brick) bricks.push((brick = { box: guess.box, scores: new Map() }));
    // The guesses come best first, so a shape's first score is its best
    if (possible.has(guess.shape) && !brick.scores.has(guess.shape)) brick.scores.set(guess.shape, guess.score);
  }
  return bricks.filter(({ scores }) => Math.max(0, ...scores.values()) >= IS_BRICK);
}

/**
 * Turns the model's guesses for one picture into bricks, each with the shapes of the set it can be.
 * By shape alone: spotting.ts also looks at the colour, and ml/shapes/check.py measures this one.
 */
export function nameBricks(guesses: Guess[], possible: Set<number>): Brick[] {
  return groupGuesses(guesses, possible).map(({ box, scores }) => {
    const total = [...scores.values()].reduce((sum, score) => sum + score, 0);
    const shapes: Brick['shapes'] = new Map();
    for (const [shape, score] of scores) {
      if (score >= SURE.score && score / total >= SURE.share) shapes.set(shape, 'yes');
      else if (score / total >= MAYBE_SHARE) shapes.set(shape, 'maybe');
    }
    return { box, shapes };
  });
}
