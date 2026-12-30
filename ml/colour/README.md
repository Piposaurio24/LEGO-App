# The colour check

The camera model only knows shapes. [`src/lib/colour.ts`](../../src/lib/colour.ts) then decides which colour each brick has, so the app can show only the ones you want. It isn't connected to the camera yet.

## How it works

1. **Only a few colours are possible.** The parts list says which colours a shape comes in. In real sets from 2022 to 2026 that is 2.2 on average, and only one for half of the shapes.
2. **It reads the middle of the box**, because the corners often show the table. It takes the median, so a small glare spot doesn't matter.
3. **It expects a photo to look different from the catalogue:** darker, and washed out by gloss. Transparent and metallic bricks have their own numbers.
4. **It works out the light from all the bricks in the photo together.** A white brick under a warm lamp looks tan, until the bricks around it show that everything is too yellow.
5. **It answers yes, maybe or no** for the wanted colour. "Maybe" is meant for a dashed box.

## Results, 30 December 2026

The numbers were fitted on 2,000 new renders, and scored on 1,000 others with 35,795 bricks. Each brick got the colour list of a shape from a real set, always with two colours or more: 4.9 on average.

| | Right colour first |
|---|---|
| **All bricks together, as the app does it** | **91.5%** |
| Each brick on its own | 89.2% |
| With the boxes of the [trained camera model](../train/README.md) instead of the exact ones | 91.7%, of the bricks it found |

What the app would show:

| The brick has | Yes | Maybe | No |
|---|---|---|---|
| the wanted colour | 87.4% | 5.6% | 7.0% |
| another colour from its list | 1.5% | 3.3% | 95.2% |
| a colour that isn't in its list (separate test) | 8.3% | 4.6% | 87.1% |

- **Fewer colours are easier:** 96% right with 2 to choose from, and 86% with 6 or more.
- **Solid colours are easier** (92%) than metallic (89%) and transparent ones (82%).
- **Common mistakes are close colours:** Dark Brown taken for Black, Dark Red for Reddish Brown, Bright Light Yellow for Yellow. Bricks with a hole in the middle, and thin ones lying diagonally in their box, also go wrong.

**In harsh light, using all the bricks matters much more.** The same 1,000 pictures, changed afterwards:

| | All together | Each on its own |
|---|---|---|
| Strong warm tint | 83.8% | 70.0% |
| Much darker | 80.1% | 65.0% |

## What this doesn't show

- **These are renders.** Real plastic may not match Rebrickable's colour values, which the renders use exactly. Fit and score again when there are real photos.
- Three of the render colours are left out of the scores (Pink, Trans-Neon Orange and Pearl Light Gray), because no list from these sets has them.
- The speed on a phone hasn't been measured. 80 bricks take about 7 ms on the laptop.

## Run it

You need Node.js 26, the Python packages for [training](../train/README.md), and four tables from [Rebrickable](https://rebrickable.com/downloads/) in one folder: `colors`, `inventories`, `inventory_parts` and `sets`, as `.csv.gz`.

```bash
python ml/render/run.py complete.zip colour --count 3000 --seed 3
python ml/colour/check.py colour tables --fit
python ml/colour/check.py colour tables
python ml/colour/check.py colour tables --model models/full-640/checkpoint_best_total.pth
```

- `--fit` writes [`src/lib/colour-model.ts`](../../src/lib/colour-model.ts). Without it, `check.py` prints the scores.
- `--tint 1 0.8 0.55` is the warm tint, `--tint 0.6 0.6 0.6` the darker one, and `--strangers 0.2` gives a fifth of the bricks a list without their colour.
- `check.py` runs the app's own code through `worker.mts`, so the scores are for what the phone will run.
- The pictures need colours in their labels. `render.py` saves them since 30 December, so the full set of 20,000 has none.
