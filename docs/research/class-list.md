# The shapes the camera model learns (step 22)

Written 2026-12-25. The list is [`data/classes.csv`](../../data/classes.csv): 50 shapes, whatever their colour. The first 10, in blue, are for the pilot.

![The 50 shapes](../figures/class_list.png)

*Drawn from the 3D models of the [LDraw](https://www.ldraw.org) Parts Library, by its authors, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Small parts are drawn larger than true scale.*

## What was decided

- **The class number never changes.** A trained model only knows the numbers. New shapes go at the end.
- **Part numbers with the same shape share a class.** The 50 classes cover 75 part numbers. This matters most for older sets: the 1 x 2 jumper plate goes from 3,900 sets to 5,957.
- **Not merged:** plates with holes, magnets, and round 1 x 1 plates with a solid or an open stud. A camera can see those differences.
- **Printed parts aren't in the list yet.** They have their own part numbers. *Decided in step 38:* a printed part counts as the plain shape, but the app only ever says “maybe”, because [nothing looks at the print](../../ml/spotting/README.md).

## Three kinds of look-alikes

| Column | The shapes differ only in | Example | What can help |
|---|---|---|---|
| `length_group` | Length | Plates 1 x 6 and 1 x 8 | The set's own list; the size of a known brick in the same picture |
| `height_group` | Height, invisible from straight above | Brick 2 x 4 and plate 2 x 4 | Tilting the phone; shadows |
| `detail_group` | Studs, holes or surface | Tile 1 x 2 and jumper plate 1 x 2 | A larger picture size |

**The height group is new.** The plan only had the first and third kinds. A brick and a plate of the same size have the same outline and the same studs, so a photo from straight above can't tell them apart. The app should ask people to tilt the phone, and the renders need tilted views. The plan has 0–30°.

## The pilot

Bricks 2 x 4, 2 x 2, 1 x 2, 1 x 1 and 1 x 4; plates 2 x 4 and 1 x 2; tile 1 x 2; round tile 1 x 1; round plate 2 x 2.

They are common, and all ten are in the test sets. They include two brick and plate pairs, 2 x 4 and 1 x 2, so the height problem shows up early.

## Set 11045 isn't enough for the photos

The plan was to photograph set 11045, because 94% of its pieces are top-50 parts. But they are only **5 of the 50 shapes**, all plain bricks.

| Set | Shapes from the list | Pieces from the list | Pilot shapes |
|---|---|---|---|
| 42678 Pet Accessories Van | 30 | 122 of 229 (53%) | 10 of 10 |
| 31392 Music Decor Piano | 35 | 291 of 485 (60%) | 9 of 10 |
| 11045 Creative Colorful Bricks | 5 | 788 of 820 (96%) | 5 of 10 |
| All three | 41 | | 10 of 10 |

Nine shapes are in none of them, so they need loose bricks or another set: 54200, 2420, 3062b, 3034, 33909, 15712, 3460, 2412b and 3031.

## How it was made

`scripts/research/build_class_list.py` holds the choices and writes the table and the picture. It checks every shape against its 3D model: the name, the size and the licence. It also checks that Rebrickable links each merged part number to its shape.

Sources: [Rebrickable downloads](https://rebrickable.com/downloads/) · [LDraw library](https://library.ldraw.org/library/updates/complete.zip), both downloaded on 2026-12-25.
