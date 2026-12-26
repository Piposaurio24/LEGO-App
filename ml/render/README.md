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

- The first picture can take a few minutes, while Blender prepares the graphics card. Don't stop it.
- A stopped run carries on where it was when you give the same command again.
- `--start` lets two runs share the work, for example `--count 100` and `--start 100 --count 100`.
- `--all-classes` uses all 50 shapes instead of the 10 pilot shapes.
- `check.py` tests that every box is valid, and draws the boxes of 20 pictures in `out/check/`.

## Pilot, 25 December 2026

200 pictures of the 10 pilot shapes, seed 1.

| | |
|---|---|
| Boxes | 9,263, between 879 and 978 for each shape |
| Layout | 100 pictures in one layer, 100 with bricks on top of each other |
| Surfaces | wood 56, stone 52, plain 52, carpet 40 |
| Partly hidden bricks | 1,195 boxes show less than 90% of the brick |
| Smallest box | 5 pixels on its short side; half of them are over 31 |
| Time | about 3.4 seconds per picture, with two runs sharing one laptop RTX 4050 |

At that speed, 20,000 pictures take 17 to 20 hours.

**Checked**

- Every box lies inside its picture, and the boxes and names in 20 sample pictures looked right.
- In 80 scenes with 4,097 bricks, none floated and none sank into the floor by more than 0.5 mm.
- Making a picture again gives the same boxes. The pixels differ by at most 2 levels out of 255 (one picture tested).

**Different from real photos**

- Only the 10 pilot shapes appear, so nothing teaches the model to ignore other parts yet.
- Colours are all solid: no transparent, metallic or printed bricks.
- There is no motion blur, camera noise or poor focus.
- Some pictures have a strong glare spot, or white bricks that are a little too bright.

Only real photos can show how much these matter.

## Credit

The 3D models come from the [LDraw Parts Library](https://library.ldraw.org), by its authors, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scripts change their colours, material and scale.
