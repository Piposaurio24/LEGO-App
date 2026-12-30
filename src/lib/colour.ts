// The colour check: which of a few known colours is the brick inside each box?
// A photo never shows a brick's catalogue colour. The lamp tints it, shade darkens it and
// gloss washes it out. So this expects every colour to look darker and paler than in the
// catalogue, and works out the light of the photo from all of its bricks together.
// Pure, no React. The numbers in colour-model.ts are measured by ml/colour/check.py.
import { COLOUR_MODEL as MODEL } from './colour-model.ts';
import type { PartColor } from './parts';

export type Finish = 'solid' | 'transparent' | 'metallic';
/** Red, green and blue. */
export type Rgb = [number, number, number];
type Matrix = [Rgb, Rgb, Rgb];

/** Pixels row by row, 3 (RGB) or 4 (RGBA) numbers each. */
export type Pixels = { data: Uint8Array; width: number; height: number; channels: 3 | 4 };
export type Box = { x: number; y: number; width: number; height: number };

export type Catalogued = Pick<PartColor, 'name' | 'hex' | 'isTrans'>;
export type Sighting = {
  /** From sampleBox. */
  rgb: Rgb;
  /** The colours this shape comes in, in the chosen sets. */
  candidates: Catalogued[];
};

export type ColourMatch = 'yes' | 'maybe' | 'no';

/** Only the middle of a box is sure to be brick: the corners show the table. */
const MIDDLE = 0.35;
/** Rounds of guessing the colours, then the light, then the colours again. It settles in about 5. */
const ROUNDS = 8;
/** From these odds on, a brick has the wanted colour, or may have it. */
const YES = 0.6;
const MAYBE = 0.1;

/** Rebrickable marks transparent colours itself, but metallic ones only by name. */
export function finishOf(color: Catalogued): Finish {
  if (color.isTrans) return 'transparent';
  return /pearl|metallic|chrome|flat silver/i.test(color.name) ? 'metallic' : 'solid';
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  const mid = values.length >> 1;
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

/** The typical colour in the middle of a box, 0 to 255. Null if the box lies outside the picture. */
export function sampleBox({ data, width, height, channels }: Pixels, box: Box): Rgb | null {
  const range = (start: number, size: number, limit: number) => {
    const half = Math.max(size * MIDDLE, 2) / 2;
    return [Math.max(Math.floor(start + size / 2 - half), 0), Math.min(Math.ceil(start + size / 2 + half), limit)];
  };
  const [left, right] = range(box.x, box.width, width);
  const [top, bottom] = range(box.y, box.height, height);
  const seen: [number[], number[], number[]] = [[], [], []];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const at = (y * width + x) * channels;
      for (let c = 0; c < 3; c++) seen[c].push(data[at + c]);
    }
  }
  return seen[0].length ? (seen.map(median) as Rgb) : null;
}

/** Screen value (0 to 255) to amount of light (0 to 1). */
function light(value: number): number {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

const triple = (value: (c: number) => number): Rgb => [value(0), value(1), value(2)];
const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const times = (m: Matrix, v: Rgb): Rgb => triple((c) => dot(m[c], v));
const plus = (a: Matrix, b: Matrix, share = 1) =>
  a.map((row, r) => triple((c) => row[c] + share * b[r][c])) as Matrix;

function determinant([a, b, c]: Matrix): number {
  return dot(a, [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]);
}

/** The inverse of a symmetric matrix, as all of ours are. */
function inverse(m: Matrix): Matrix {
  const [[a, b, c], [, d, e], [, , f]] = m;
  const k = 1 / determinant(m);
  return [
    [k * (d * f - e * e), k * (c * e - b * f), k * (b * e - c * d)],
    [k * (c * e - b * f), k * (a * f - c * c), k * (b * c - a * e)],
    [k * (b * e - c * d), k * (b * c - a * e), k * (a * d - b * b)],
  ];
}

type Spread = { inverse: Matrix; height: number };
const spread = (m: Matrix): Spread => ({ inverse: inverse(m), height: 1 / Math.sqrt(determinant(m)) });
const density = (v: Rgb, s: Spread) => s.height * Math.exp(-0.5 * dot(v, times(s.inverse, v)));

const perFinish = (value: (f: Finish) => Matrix): Record<Finish, Spread> => ({
  solid: spread(value('solid')),
  transparent: spread(value('transparent')),
  metallic: spread(value('metallic')),
});
/** How much one brick differs from what we expect when the light is known, and when it isn't. */
const KNOWN_LIGHT = perFinish((f) => MODEL[f].noise);
const ANY_LIGHT = perFinish((f) => plus(MODEL[f].noise, MODEL.light));
const LIGHT = inverse(MODEL.light);

/** How far a sighting is from what a colour looks like in ordinary light. 0 is a perfect fit. */
function gap(rgb: Rgb, color: Catalogued, finish: Finish): Rgb {
  const { gloss, loss } = MODEL[finish];
  return triple((c) => {
    const catalogue = light(parseInt(color.hex.slice(1 + 2 * c, 3 + 2 * c), 16));
    return Math.log(light(rgb[c]) + MODEL.floor) - Math.log(catalogue + gloss + MODEL.floor) - loss[c];
  });
}

/**
 * For each brick of one photo, how likely each of its candidate colours is, from 0 to 1.
 * They add up to less than 1 when no candidate fits well. Give it all the bricks of the
 * photo at once: the more there are, the better it knows the light.
 */
export function colourOdds(sightings: Sighting[]): number[][] {
  const options = sightings.map(({ rgb, candidates }) =>
    candidates.map((color) => {
      const finish = finishOf(color);
      return { finish, gap: gap(rgb, color, finish) };
    }),
  );
  const judge = (tint: Rgb, noise: Record<Finish, Spread>) =>
    options.map((colours) => {
      const fits = colours.map((o) => density(triple((c) => o.gap[c] - tint[c]), noise[o.finish]));
      const total = fits.reduce((sum, f) => sum + f, MODEL.other);
      return fits.map((f) => f / total);
    });

  let odds = judge([0, 0, 0], ANY_LIGHT);
  for (let round = 0; round < ROUNDS; round++) {
    // The light that explains the bricks best, if their colours are as likely as we think now
    let certainty = LIGHT;
    let pull: Rgb = [0, 0, 0];
    options.forEach((colours, i) =>
      colours.forEach((o, j) => {
        const { inverse: weight } = KNOWN_LIGHT[o.finish];
        const push = times(weight, o.gap);
        certainty = plus(certainty, weight, odds[i][j]);
        pull = triple((c) => pull[c] + odds[i][j] * push[c]);
      }),
    );
    odds = judge(times(inverse(certainty), pull), KNOWN_LIGHT);
  }
  return odds;
}

/** Turns the odds of the wanted colour into what to show: a box, a dashed box or nothing. */
export function colourMatch(odds: number): ColourMatch {
  if (odds >= YES) return 'yes';
  return odds >= MAYBE ? 'maybe' : 'no';
}
