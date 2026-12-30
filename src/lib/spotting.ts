// Finds one wanted part in a photo of the pile: the right shape in the right colour.
// The camera model gives the shapes (look-alikes.ts) and the photo gives the colours (colour.ts).
// Neither is always sure, so this weighs them together against the parts list: if only the
// plate 1 x 8 comes in blue, a blue brick that may be a 1 x 6 or a 1 x 8 is the 1 x 8.
// Pure, no React. The limits below were chosen with ml/spotting/score.py.
import { colourOdds, sampleBox, type Box, type Match, type Pixels } from './colour.ts';
import { groupGuesses, isPrinted, shapeOf, shapesIn, type Guess } from './look-alikes.ts';
import type { PartLine } from './parts';

export type Part = Pick<PartLine, 'partNum' | 'color'>;

export type SeenBrick = {
  box: Box;
  /** Shape -> the model's score, for the shapes of the set it can be. */
  scores: Map<number, number>;
  /** Colour id -> how likely, for the colours those shapes come in. */
  odds: Map<number, number>;
};

/** Where to draw a box: solid for "yes", dashed for "maybe". */
export type Spot = { box: Box; match: Exclude<Match, 'no'> };

/** A sure answer needs all three: shape score, colour odds, and share among the parts it could be. */
const SURE = { score: 0.3, odds: 0.5, share: 0.6 };
const MAYBE = { odds: 0.1, share: 0.2 };

/** Whether the camera can learn to spot this part at all. */
export const canSpot = (partNum: string) => shapeOf(partNum) !== null;

/** What the bricks in a photo can be. `parts` is the parts list of all the chosen sets. */
export function readPile(guesses: Guess[], pixels: Pixels, parts: Part[]): SeenBrick[] {
  const seen = groupGuesses(guesses, shapesIn(parts)).flatMap(({ box, scores }) => {
    const rgb = sampleBox(pixels, box);
    const possible = parts.filter((p) => scores.has(shapeOf(p.partNum) ?? -1));
    const colours = new Map(possible.map((p) => [p.color.id, p.color]));
    return rgb ? [{ box, scores, rgb, colours }] : [];
  });
  // All at once, because the bricks show each other's light
  const odds = colourOdds(seen.map(({ rgb, colours }) => ({ rgb, candidates: [...colours.values()] })));
  return seen.map(({ box, scores, colours }, i) => ({
    box,
    scores,
    odds: new Map([...colours.keys()].map((id, j) => [id, odds[i][j]])),
  }));
}

/** The bricks that are, or may be, the wanted part. Empty if the camera doesn't know its shape. */
export function spot(pile: SeenBrick[], wanted: Part, parts: Part[]): Spot[] {
  const shape = shapeOf(wanted.partNum);
  if (shape === null) return [];
  // A printed part and the plain one look the same to the model, so they count once
  const different = [...new Map(parts.map((p) => [`${shapeOf(p.partNum)}:${p.color.id}`, p])).values()];

  return pile.flatMap(({ box, scores, odds }): Spot[] => {
    const weigh = (s: number | null, colourId: number) => (scores.get(s ?? -1) ?? 0) * (odds.get(colourId) ?? 0);
    const weight = weigh(shape, wanted.color.id);
    if (!weight) return [];
    const share = weight / different.reduce((sum, p) => sum + weigh(shapeOf(p.partNum), p.color.id), 0);
    const score = scores.get(shape) ?? 0;
    const colour = odds.get(wanted.color.id) ?? 0;
    // Nothing here looks at the print, so a printed part is never sure
    const sure = score >= SURE.score && colour >= SURE.odds && share >= SURE.share && !isPrinted(wanted.partNum);
    if (sure) return [{ box, match: 'yes' }];
    return colour >= MAYBE.odds && share >= MAYBE.share ? [{ box, match: 'maybe' }] : [];
  });
}
