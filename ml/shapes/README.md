# Look-alike shapes

Some shapes differ only in length, height or one detail, and the [camera model](../train/README.md) mixes them up. [`src/lib/look-alikes.ts`](../../src/lib/look-alikes.ts) uses the set's own parts list to settle many of those cases. It isn't connected to the camera yet.

## How it works

1. **The model gives several guesses for a brick**, such as "plate 1 x 8, 70%" and "plate 1 x 6, 45%". The app asks for all of them, down to 3%.
2. **Only shapes in the set can be the answer.** If the set has no 1 x 8, the brick can only be the 1 x 6.
3. **It answers yes, maybe or no** for the wanted shape. It says yes when the shape scores 40% or more and has at least half of the total for the set's shapes, and maybe when it has a fifth or more. "Maybe" is meant for a dashed box.

Printed parts count as the plain shape, because they have the same outline.

## Results, 30 December 2026

Scored on 1,000 renders the model had never seen, with three real sets from 2022 to 2026 for each picture. The limits were chosen on 500 other pictures. "First guess" is the plain rule: the model's best guess, from 40% up.

| For the brick you want | First guess | With the set's list |
|---|---|---|
| Solid box | 82.5% | 76.4% |
| Dashed box | – | 17.1% |
| **Nothing** | **17.5%** | **6.5%** |

| Boxes | First guess | With the set's list |
|---|---|---|
| Solid boxes that are on the wanted shape | 86.5% | **91.4%** |
| Dashed boxes that are on the wanted shape | – | 29.1% |
| Solid boxes on a look-alike, per 100 bricks | 7.2 | **2.8** |

- **The app misses far fewer bricks**, and its solid boxes are right more often. The price is that about 7 in 10 dashed boxes are on something else, so the app must show clearly that they are only a "maybe".
- **What is left is mostly details:** 1.7 of those 2.8. The commonest are 1 x 1 and 1 x 2 bricks with and without side studs, and cheese slopes taken for tiles. Length causes 0.2 and height 0.5.
- **Piles do almost as well as single layers:** 90.6% of solid boxes are right, against 92.3%. Bricks that show less than 30% aren't counted.

## Not done yet

- **These are renders.** Score it again on the real test photos (step 29).
- Comparing a box with a known brick in the same photo wasn't needed, because length now causes few mix-ups.
- Tilting the phone should help with height and with side studs. That belongs to the tips on the camera screen (step 41).

## Run it

You need Node.js 26, the Python packages for [training](../train/README.md), and the pictures and tables described in the [colour check](../colour/README.md).

```bash
python ml/shapes/check.py colour tables models/full-640/checkpoint_best_total.pth
```

- The first run asks the model about every picture, which takes a few minutes. The guesses are kept next to the pictures.
- `--tune` uses the first 500 pictures, the ones for choosing the limits.
- After changing `data/classes.csv`, run `node scripts/gen-shapes.mts`. A test fails if you forget.
