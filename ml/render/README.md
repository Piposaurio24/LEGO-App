# Practice pictures for the camera model

The camera model learns from pictures in which every brick is already boxed and named. Drawing those boxes by hand would take months, so these scripts make the pictures in Blender, where the position of every brick is known.

![Four pilot pictures with their boxes and part numbers](../../docs/figures/render_pilot.jpg)

## Run it

You need Python 3.13 and the [complete LDraw library](https://library.ldraw.org/library/updates/complete.zip) as a zip file. Keep the output folder outside the repository.

```bash
pip install -r ml/render/requirements.txt
python ml/render/render.py complete.zip out --count 200
python ml/render/check.py out --count 20
```

For the full set, `run.py` works in batches, two at a time, with all 50 shapes:

```bash
python ml/render/run.py complete.zip full --count 20000
```

- The first picture can take a few minutes, while Blender prepares the graphics card. Don't stop it.
- Ctrl+C stops a run. The same command carries on where it was.
- `run.py` runs at low priority and stops if the drive has less than 3 GB free. Its messages are in `full/logs/`.
- Each picture's boxes are in `labels/`, and all of them together in `_annotations.coco.json`.
- `render.py` makes the 10 pilot shapes, or all 50 with `--all-classes`.
- `check.py` tests that every box is valid, and draws the boxes of 20 pictures in `out/check/`.

## What varies

| | |
|---|---|
| Bricks | 30 to 80 in each picture, half of the pictures with bricks on top of each other |
| Other parts | 0 to 45% of the bricks come from [other_parts.csv](../../data/other_parts.csv) and get no box |
| Colours | 88% solid, 8% transparent, 4% metallic |
| Surface | plain (often white card), wood, carpet or stone |
| Light | 1 to 3 lamps, warm to cool, with soft or hard shadows |
| Camera | 20 to 50 cm away, tilted 0 to 30° |
| Phone faults | blur in half of the pictures, noise in 60%, and exposure, colour cast, sharpening and JPEG damage |

## Full set, 26 December 2026

20,000 pictures of all 50 shapes, seed 2, with everything in the table above. The pictures take up 1 GB and aren't in this repository.

| | |
|---|---|
| Boxes | 744,208, between 14,393 and 15,264 for each shape |
| Pictures with each shape | 9,973 to 10,503 |
| Bricks with a box | 7 to 79 in each picture, 37 on average |
| Other parts, without a box | 12 in each picture on average |
| Layout | 10,171 pictures in one layer, 9,829 with bricks on top of each other |
| Surfaces | carpet 5,023, stone 4,997, plain 4,994, wood 4,986 |
| Partly hidden bricks | 144,360 boxes show less than 90% of the brick |
| Smallest box | 4 pixels on its short side; half of them are 28 or more, and 7,866 are under 10 |
| Time | about 0.8 seconds per picture, with two runs sharing one laptop RTX 4050 |

**Checked**

- No picture is missing, and every box lies inside its picture.
- The boxes and names in 20 random pictures looked right.
- None of the other parts is one of the 50 shapes. Some look much like one, such as a 2 x 2 slope lying upside down.

## Pilot, 25 December 2026

200 pictures of the 10 pilot shapes, seed 1, made before the other parts, the transparent and metallic colours and the phone faults were added.

| | |
|---|---|
| Boxes | 9,263, between 879 and 978 for each shape |
| Layout | 100 pictures in one layer, 100 with bricks on top of each other |
| Surfaces | wood 56, stone 52, plain 52, carpet 40 |
| Partly hidden bricks | 1,195 boxes show less than 90% of the brick |
| Smallest box | 5 pixels on its short side; half of them are over 31 |
| Time | about 3.4 seconds per picture, with two runs sharing one laptop RTX 4050 |

Moving Blender's noise remover from the processor to the graphics card has since cut this to about 1 second per picture. The boxes stay the same.

**Checked**

- Every box lies inside its picture, and the boxes and names in 20 sample pictures looked right.
- In 80 scenes with 4,097 bricks, none floated and none sank into the floor by more than 0.5 mm.
- Making a picture again gives the same boxes. The pixels differ by at most 2 levels out of 255 (one picture tested).

**Different from real photos**

- No brick has a print, a sticker, scratches or dust.
- A brick under a transparent one can be visible but have no box.
- About 1 box in 1,000 is around a brick that blends into the background.
- Some pictures have a strong glare spot, or white bricks that are a little too bright.

Only real photos can show how much these matter.

## Credit

The 3D models come from the [LDraw Parts Library](https://library.ldraw.org), by its authors, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scripts change their colours, material and scale.
