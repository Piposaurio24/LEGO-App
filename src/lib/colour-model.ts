// Written by ml/colour/check.py --fit. Don't edit by hand.
// Measured on 73528 bricks in 2000 rendered pictures. What the names mean is in colour.ts.
type Triple = [number, number, number];
type Finish = { gloss: number; loss: Triple; noise: [Triple, Triple, Triple] };
type Model = Record<'solid' | 'transparent' | 'metallic', Finish> & {
  light: [Triple, Triple, Triple];
  other: number;
  floor: number;
};

export const COLOUR_MODEL: Model = {
  solid: {
    gloss: 0.045,
    loss: [-0.7144, -0.8592, -0.9790],
    noise: [
      [0.0780, 0.0534, 0.0378],
      [0.0534, 0.0658, 0.0483],
      [0.0378, 0.0483, 0.0794],
    ],
  },
  transparent: {
    gloss: 0.14,
    loss: [-1.5167, -1.8081, -1.9327],
    noise: [
      [0.4355, 0.1993, 0.1592],
      [0.1993, 0.3423, 0.1773],
      [0.1592, 0.1773, 0.3042],
    ],
  },
  metallic: {
    gloss: 0.065,
    loss: [-1.1406, -1.2772, -1.3838],
    noise: [
      [0.1503, 0.1365, 0.0997],
      [0.1365, 0.1351, 0.1019],
      [0.0997, 0.1019, 0.1172],
    ],
  },
  light: [
    [0.0645, 0.0578, 0.0485],
    [0.0578, 0.0630, 0.0536],
    [0.0485, 0.0536, 0.0590],
  ],
  other: 0.03351,
  floor: 0.02,
};
