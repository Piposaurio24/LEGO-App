# Finding the wanted part

[`src/lib/spotting.ts`](../../src/lib/spotting.ts) answers the question the app is about: which of these bricks is the blue 1 x 6 plate I'm looking for? It joins the guesses of the [camera model](../train/README.md), the [look-alike rule](../shapes/README.md) and the [colour check](../colour/README.md). It isn't connected to the camera yet.

## How it works

1. `readPile` works out what each brick in a photo can be: the shapes the model suggests, and the colours those shapes come in.
2. `spot` compares the wanted part with everything else in the parts list. **Shape and colour help each other:** if only the 1 x 8 plate comes in blue, a blue brick that may be a 1 x 6 or a 1 x 8 is the 1 x 8.
3. It answers "yes" for a solid box and "maybe" for a dashed one. Other bricks get nothing.

A printed part is never more than a "maybe", because nothing looks at the print. A part outside the 50 shapes is never marked, and the Find it screen says so.

## Results, 30 December 2026

Scored on 1,000 renders that neither the model nor the limits had seen: 18,064 searches, with 55 parts in the list on average.

| The wanted brick gets | |
|---|---|
| **a solid box** | **76.7%** |
| a dashed box | 13.4% |
| nothing | 9.8% |

| | Solid boxes | Dashed boxes |
|---|---|---|
| On the wanted part | **97.8%** | 61.5% |
| Searches with a wrong one | 1.7% | 7.9% |

- **Wrong solid boxes** are mostly the right shape in a similar colour (184 of 314), or a part the model doesn't know (103).
- **Harder test:** looking for a part that isn't there, while a look-alike in the same colour is. The look-alike gets a solid box 0.7% of the time and a dashed one 9.6%.
- **Weighing shape and colour together works better** than taking the weaker of the two answers. On the 500 tuning pictures it gave a solid box to 77% of the bricks instead of 69%, and about as many of those boxes were right (97.4% and 97.7%).

## How the test differs from real use

- **These are renders.** Score it again on the real test photos (step 29).
- **The parts lists are part real, part made up.** The bricks in a render have random colours, so no real set matches them. Each list has the shapes of a real set and about as many colours for each, with the colours in the picture swapped in. Look-alikes in the same colour are as common as in real sets.
- Bricks that show less than 30% aren't counted.
- The speed on a phone hasn't been measured. A picture with about 50 bricks takes 5 ms on the laptop, after the model.

## Run it

It takes the same pictures, tables and options as the [look-alike check](../shapes/README.md#run-it).

```bash
python ml/spotting/score.py colour tables models/full-640/checkpoint_best_total.pth
```
