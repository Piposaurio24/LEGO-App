# Test sets and top 50 parts (board cards "Pick 3 test sets", "Pick top 50 parts")

Done 2026-12-05 with Rebrickable's free public data downloads (https://rebrickable.com/downloads/, no API key needed). The analysis covers the **4,089 sets released 2022–2026** that have part inventories. Spare parts are skipped. Minifig parts, stickers, printed parts, Duplo and electronics are left out because they aren't sorting targets.

Re-run: download the CSVs, then `python -I scripts/research/analyze_rebrickable.py <folder with *.csv.gz>`.

## Top 50 parts → `data/top50_parts.csv`

These are ranked by **how many recent sets contain the part**, by shape only. Colour is handled later by the "Color check stage" card, so one shape = one model class. That keeps the model at 50 classes instead of thousands of shape+colour combinations.

- **Plates and tiles dominate:** 30 of the 50 are plates/tiles. Plate 1x2 (3023) is in 2,490 of 4,089 sets.
- **Look-alikes to watch** (for "Fix look-alike parts"): Plate 1x2 / 1x3 / 1x4 / 1x6 / 1x8, Tile 1x2 / 1x3 / 1x4 / 1x6, and the three 1x1 rounds (6141 solid stud vs 85861 open stud vs 98138 tile). These differ only in length or stud, which is exactly the failure mode in the Brickognize paper.
- **Covers 52–96% of the pieces** in a typical recent set (see below). So the top 50 already lets the camera find most of what people dig for.

## The 3 test sets

These are chosen as an easy → hard ladder, all from 2025–2026 so they're likely still in stores.

| # | Set | Pieces | Colours | Unique part+colour | Top-50 coverage | Why |
|---|---|---|---|---|---|---|
| 1 | **42678 Pet Accessories Van** (Friends, 2026) | 229 | 20 | 105 | 53% | Small: a full checklist run takes minutes. Lots of colours, a realistic "kid's set" |
| 2 | **31392 Music Decor Piano with Cat** (Creator, 2026) | 485 | 13 | 154 | 60% | Medium, typical Creator build, fewer colours |
| 3 | **11045 Creative Colorful Bricks** (Classic, 2026) | 820 | 11 | 54 | **94%** | Large but almost entirely top-50 parts: best set for the camera and model tests |

- **Set 3 doubles as the photo-shoot set** for "Shoot pile photos": 94% of its pieces are model classes, so nearly every photo is fully useful.
  **Corrected 2026-12-25:** those pieces are only 5 of the 50 shapes, all plain bricks. Photos need sets 1 and 2 as well. See [class-list.md](class-list.md).
## API check (board card "Test a set's parts call")

`node --env-file=.env scripts/research/test-parts-call.mjs <set_num>` works for all 3 sets, with the key in `.env`. Findings for the Phase 2–3 cards:
- **Speed:** 2 calls (set + parts) take about 2 s per set. That supports the "Cache set locally" card: fetch once, then work offline.
- **Fields we need are all there:** quantity, part name, part number, colour name + RGB, image URL, element ID, and spare flag.
- **Piece count gap:** the box/`num_parts` can differ from the parts list (Van: 237 vs 229). The likely cause is minifigs, which come from a separate `/sets/{set}/minifigs/` call. The checklist should show the parts-list total, or fetch minifigs too.
- **Missing images:** 1 part in the Piano set has no image, so the checklist needs a placeholder thumbnail.
- **Key safety:** `EXPO_PUBLIC_` variables get built into the app. That's fine for development. Before release, route the calls through our backend (Supabase) so the key isn't inside the app.

## Notes
- **If you already own sets, use those instead.** Same ladder idea: one small, one medium, one big bucket of basic bricks. Runner-ups: 11043 Cool Creative Box (510 pcs, 58%), 11030 Lots of Bricks (1,000 pcs, 96%), 60415 Police Car Chase (211 pcs).
