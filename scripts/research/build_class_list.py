"""Write data/classes.csv, the shapes the camera model learns, and draw them.

    pip install -r docs/requirements.txt
    python -I scripts/research/build_class_list.py <rebrickable folder> <ldraw complete.zip>

The folder holds the *.csv.gz files from https://rebrickable.com/downloads/, and the zip is
https://library.ldraw.org/library/updates/complete.zip. The choices are in CLASSES and
VARIANTS below; everything else is worked out from the downloads. It stops with a message
if a choice doesn't match them.

Never renumber a class: a trained model only knows the numbers. Add new ones at the end.
"""

import collections
import csv
import gzip
import re
import sys
import zipfile
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "data" / "classes.csv"
FIGURE = ROOT / "docs" / "figures" / "class_list.png"
TEST_SETS = ("42678-1", "31392-1", "11045-1")
YEARS = range(2022, 2027)
PILOT = 10  # the first classes, for the first render and training runs

# Part number, short name, and the groups of shapes it is easily confused with:
#   length  same shape, different length
#   height  the same from straight above: only the height differs
#   detail  same outline: only studs, holes or the surface differ
CLASSES = [
    ("3001", "Brick 2 x 4", "brick 2xN", "2x4", ""),
    ("3003", "Brick 2 x 2", "brick 2xN", "2x2", ""),
    ("3004", "Brick 1 x 2", "brick 1xN", "1x2", ""),
    ("3005", "Brick 1 x 1", "brick 1xN", "1x1", ""),
    ("3010", "Brick 1 x 4", "brick 1xN", "1x4", ""),
    ("3020", "Plate 2 x 4", "plate 2xN", "2x4", "2x4"),
    ("3023", "Plate 1 x 2", "plate 1xN", "1x2", "1x2"),
    ("3069b", "Tile 1 x 2", "tile 1xN", "", "1x2"),
    ("98138", "Round tile 1 x 1", "", "", "round 1x1"),
    ("4032a", "Round plate 2 x 2", "", "", "round 2x2"),
    # The rest, commonest first
    ("3022", "Plate 2 x 2", "plate 2xN", "2x2", "2x2"),
    ("3710", "Plate 1 x 4", "plate 1xN", "1x4", "1x4"),
    ("6141", "Round plate 1 x 1, solid stud", "", "", "round 1x1"),
    ("15573", "Jumper plate 1 x 2", "", "", "1x2"),
    ("3021", "Plate 2 x 3", "plate 2xN", "", ""),
    ("3024", "Plate 1 x 1", "plate 1xN", "1x1", "1x1"),
    ("54200", "Cheese slope 1 x 1", "cheese slope", "", "1x1"),
    ("3795", "Plate 2 x 6", "plate 2xN", "", ""),
    ("11477", "Curved slope 2 x 1", "curved slope", "", ""),
    ("35480", "Plate 1 x 2, rounded ends", "", "", "1x2"),
    ("3666", "Plate 1 x 6", "plate 1xN", "", "1x6"),
    ("85984", "Cheese slope 1 x 2", "cheese slope", "", "1x2"),
    ("3623", "Plate 1 x 3", "plate 1xN", "", "1x3"),
    ("85861", "Round plate 1 x 1, open stud", "", "", "round 1x1"),
    ("15068", "Curved slope 2 x 2", "curved slope", "", "2x2"),
    ("3070b", "Tile 1 x 1", "tile 1xN", "", "1x1"),
    ("2431", "Tile 1 x 4", "tile 1xN", "", "1x4"),
    ("25269", "Quarter tile 1 x 1", "", "", ""),
    ("3068b", "Tile 2 x 2", "tile 2xN", "", "2x2"),
    ("2420", "Corner plate 2 x 2", "", "", ""),
    ("87079", "Tile 2 x 4", "tile 2xN", "", "2x4"),
    ("87580", "Jumper plate 2 x 2", "", "", "2x2"),
    ("3062b", "Round brick 1 x 1", "", "", "round 1x1"),
    ("11211", "Brick 1 x 2, 2 side studs", "", "1x2", "1x2 side studs"),
    ("20482", "Round tile 1 x 1 with bar", "", "", "round 1x1"),
    ("3034", "Plate 2 x 8", "plate 2xN", "", ""),
    ("33909", "Plate 2 x 2, 2 studs", "", "", "2x2"),
    ("18674", "Round jumper plate 2 x 2", "", "", "round 2x2"),
    ("99780", "Bracket 1 x 2 - 1 x 2 up", "", "", "1x2 side studs"),
    ("15712", "Tile 1 x 1 with clip", "", "", "1x1"),
    ("63864", "Tile 1 x 3", "tile 1xN", "", "1x3"),
    ("6636", "Tile 1 x 6", "tile 1xN", "", "1x6"),
    ("61332", "Technic pin", "", "", ""),
    ("59900", "Cone 1 x 1", "", "", "round 1x1"),
    ("41740", "Plate 1 x 4, 2 studs", "", "", "1x4"),
    ("87087", "Brick 1 x 1, 1 side stud", "", "1x1", ""),
    ("99207", "Bracket 1 x 2 - 2 x 2 up", "", "", "1x2 side studs"),
    ("3460", "Plate 1 x 8", "plate 1xN", "", ""),
    ("2412b", "Grille tile 1 x 2", "", "", "1x2"),
    ("3031", "Plate 4 x 4", "", "", ""),
]

# Other part numbers for the same shape: they differ underneath, or too little for a camera.
VARIANTS = {
    "3001": ["3001a", "3001c", "3001d", "3001e", "3556"],
    "3003": ["3003a", "3003b", "6223"],
    "3004": ["3065"],
    "3010": ["3010a", "3066"],
    "3020": ["3020a"],
    "3023": ["3023a"],
    "3034": ["3034a"],
    "3068b": ["3068a"],
    "3069b": ["3069a"],
    "3070b": ["3070a"],
    "2412b": ["2412a"],
    "4032a": ["4032b"],
    "15573": ["3794a", "3794b"],
    "15712": ["2555"],
    "41740": ["92593"],
    "59900": ["4589"],
    "61332": ["2780"],
}


def check(ok: bool, message: str) -> None:
    if not ok:
        sys.exit(f"Stopped: {message}")


# --- Rebrickable: how common each shape is ---------------------------------


def rows(folder: Path, name: str):
    with gzip.open(folder / f"{name}.csv.gz", "rt", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def count_parts(folder: Path) -> tuple[dict, dict, dict]:
    """Part -> recent sets that contain it; test set -> part -> pieces; test set -> all its pieces."""
    known = {r["part_num"] for r in rows(folder, "parts")}
    same = {
        frozenset((r["child_part_num"], r["parent_part_num"]))
        for r in rows(folder, "part_relationships")
        if r["rel_type"] in ("M", "A")  # another mould, or an alternative
    }
    for part, others in VARIANTS.items():
        for other in others:
            check(other in known, f"{other} isn't a Rebrickable part")
            check(frozenset((part, other)) in same, f"Rebrickable doesn't link {other} to {part}")

    year = {r["set_num"]: int(r["year"]) for r in rows(folder, "sets")}
    newest: dict[str, tuple[int, str]] = {}
    for r in rows(folder, "inventories"):
        s, version = r["set_num"], int(r["version"])
        if s in year and version > newest.get(s, (0, ""))[0]:
            newest[s] = (version, r["id"])
    set_of = {inventory: s for s, (_, inventory) in newest.items()}

    recent, pieces, total = collections.defaultdict(set), collections.defaultdict(collections.Counter), collections.Counter()
    for r in rows(folder, "inventory_parts"):
        s = set_of.get(r["inventory_id"])
        if not s or r["is_spare"].lower() in ("true", "t"):
            continue
        if year[s] in YEARS:
            recent[r["part_num"]].add(s)
        if s in TEST_SETS:
            pieces[s][r["part_num"]] += int(r["quantity"])
            total[s] += int(r["quantity"])
    return recent, pieces, total


# --- LDraw: size and drawing of each shape ---------------------------------

_zip, _names, _lines, _triangles = None, {}, {}, {}


def open_library(path: str) -> None:
    global _zip
    _zip = zipfile.ZipFile(path)
    _names.update({n.lower(): n for n in _zip.namelist()})


def source(file: str) -> list[str]:
    file = file.lower().replace("\\", "/")
    if file not in _lines:
        path = next((p for p in (f"ldraw/parts/{file}", f"ldraw/p/{file}") if p in _names), None)
        if path is None:
            raise FileNotFoundError(f"{file} isn't in the LDraw library")
        _lines[file] = _zip.read(_names[path]).decode("utf-8", "replace").splitlines()
    return _lines[file]


def triangles(file: str) -> np.ndarray:
    """Every triangle of a part, with the files it refers to."""
    file = file.lower().replace("\\", "/")
    if file not in _triangles:
        out = [np.zeros((0, 3, 3))]
        for line in source(file):
            t = line.split()
            if t[:1] == ["1"]:
                v = np.array(t[2:14], float)
                out.append(triangles(" ".join(t[14:])) @ v[3:].reshape(3, 3).T + v[:3])
            elif t[:1] == ["3"]:
                out.append(np.array(t[2:11], float).reshape(1, 3, 3))
            elif t[:1] == ["4"]:
                q = np.array(t[2:14], float).reshape(4, 3)
                out.append(np.stack([q[[0, 1, 2]], q[[0, 2, 3]]]))
        _triangles[file] = np.concatenate(out)
    return _triangles[file]


def draw(mesh: np.ndarray, px: int) -> np.ndarray:
    """A grey picture of the part from the side and above. Small parts are drawn a bit larger than true scale."""
    c, s, a, b = np.cos(0.5), np.sin(0.5), np.cos(-0.95), np.sin(-0.95)
    from_above = np.array([[1, 0, 0], [0, 0, -1], [0, -1, 0]], float)  # in LDraw, -Y is up
    turn = np.array([[1, 0, 0], [0, a, -b], [0, b, a]]) @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ from_above
    p = mesh @ turn.T
    flat = p.reshape(-1, 3)
    low, high = flat.min(0), flat.max(0)
    p = (p - (low + high) / 2) * (px * 0.92 / np.sqrt((high - low)[:2].max() * 175))
    normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    length = np.linalg.norm(normal, axis=1)
    p, normal = p[length > 1e-9], normal[length > 1e-9] / length[length > 1e-9][:, None]
    normal[normal[:, 2] < 0] *= -1
    shade = 60 + 175 * np.clip(normal @ np.array([-0.35, 0.45, 0.82]), 0, 1)
    image, depth = np.full((px, px), 255, np.uint8), np.full((px, px), -np.inf)
    for x, y, z, grey in zip(p[:, :, 0] + px / 2, px / 2 - p[:, :, 1], p[:, :, 2], shade, strict=True):
        x0, x1, y0, y1 = max(int(x.min()), 0), min(int(x.max()) + 2, px), max(int(y.min()), 0), min(int(y.max()) + 2, px)
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-9 or x0 >= x1 or y0 >= y1:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5 - x[2], np.arange(y0, y1) + 0.5 - y[2])
        u = ((y[1] - y[2]) * gx + (x[2] - x[1]) * gy) / d
        v = ((y[2] - y[0]) * gx + (x[0] - x[2]) * gy) / d
        height = u * z[0] + v * z[1] + (1 - u - v) * z[2]
        seen = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (height > depth[y0:y1, x0:x1])
        depth[y0:y1, x0:x1][seen] = height[seen]
        image[y0:y1, x0:x1][seen] = grey
    return image


def measure(part: str) -> tuple[str, str, str, tuple[float, float, float], np.ndarray]:
    file = f"{part}.dat"
    while moved := re.match(r"0 ~Moved to (\S+)", source(file)[0]):
        file = f"{moved[1]}.dat"
    licence = next((line for line in source(file) if line.startswith("0 !LICENSE")), "")
    mesh = triangles(file)
    corners = mesh.reshape(-1, 3)
    x, y, z = (corners.max(0) - corners.min(0)) * 0.4  # 20 LDraw units = one stud = 8 mm
    size = (round(max(x, z), 1), round(min(x, z), 1), round(y, 1))
    return file, source(file)[0][2:], licence, size, draw(mesh, 360)


def draw_figure(table: list[dict], pictures: list[np.ndarray]) -> None:
    columns, w, h = 10, 200, 232
    sheet = Image.new("RGB", (w * columns, h * -(-len(table) // columns)), "white")
    pen = ImageDraw.Draw(sheet)
    bold, small = (ImageFont.truetype(f"C:/Windows/Fonts/{f}.ttf", s) for f, s in (("segoeuib", 17), ("segoeui", 13)))
    for i, (row, picture) in enumerate(zip(table, pictures, strict=True)):
        x, y = i % columns * w, i // columns * h
        sheet.paste(Image.fromarray(picture).resize((180, 180), Image.LANCZOS).crop((0, 12, 180, 168)), (x + 10, y + 30))
        colour = "#257de0" if row["pilot"] == "yes" else "#191919"
        pen.text((x + 10, y + 8), f"{row['class_id']} · {row['part_num']}", colour, bold)
        pen.text((x + 10, y + 188), row["name"], "#191919", small)
        pen.text((x + 10, y + 205), f"{row['size_mm']} mm", "#666666", small)
        pen.rectangle((x + 3, y + 3, x + w - 4, y + h - 4), outline=colour if row["pilot"] == "yes" else "#e7e7e7", width=2)
    sheet.save(FIGURE, optimize=True)


def main() -> None:
    folder, library = Path(sys.argv[1]), sys.argv[2]
    with open(ROOT / "data" / "top50_parts.csv", encoding="utf-8") as f:
        top50 = {r["part_num"] for r in csv.DictReader(f)}
    numbers = [c[0] for c in CLASSES]
    covered = numbers + [v for others in VARIANTS.values() for v in others]
    check(len(covered) == len(set(covered)), "a part number is used twice")
    check(set(numbers) == top50, f"the classes aren't the top 50: {set(numbers) ^ top50}")

    recent, pieces, total = count_parts(folder)
    with Pool(6, open_library, (library,)) as pool:
        shapes = pool.map(measure, numbers, chunksize=1)

    table = []
    for i, ((part, name, length, height, detail), (file, title, licence, size, _)) in enumerate(zip(CLASSES, shapes, strict=True)):
        check("CC BY 4.0" in licence, f"{file} has another licence: {licence}")
        # The studs in our name (1 x 2) must match the 3D model's title and its size
        studs = re.search(r"(\d) x (\d)", name)
        if studs:
            a, b = sorted(map(int, studs.groups()), reverse=True)
            found = re.search(r"(\d) *x *(\d)", title)
            check(found and sorted(map(int, found.groups()), reverse=True) == [a, b], f"{part} is “{title}”, not “{name}”")
            # Side studs and brackets stick out by up to 3.2 mm
            check(all(-0.2 < mm - 8 * n < 3.3 for mm, n in zip(size[:2], (a, b), strict=True)), f"{part} measures {size} mm")
        same_shape = [part, *VARIANTS.get(part, [])]
        table.append(
            {
                "class_id": i,
                "part_num": part,
                "name": name,
                "variants": " ".join(VARIANTS.get(part, [])),
                "ldraw_file": file,
                "size_mm": " x ".join(f"{v:g}" for v in size),
                "pilot": "yes" if i < PILOT else "",
                "length_group": length,
                "height_group": height,
                "detail_group": detail,
                "sets_2022_2026": len(set().union(*(recent.get(p, set()) for p in same_shape))),
                **{f"in_{s[:-2]}": sum(pieces[s][p] for p in same_shape) for s in TEST_SETS},
            }
        )
    for kind in ("length_group", "height_group", "detail_group"):
        groups = collections.Counter(r[kind] for r in table if r[kind])
        check(all(n > 1 for n in groups.values()), f"a {kind} has one member: {groups}")

    with open(OUT, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, table[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(table)
    draw_figure(table, [s[4] for s in shapes])

    print(f"Wrote {OUT.relative_to(ROOT)} and {FIGURE.relative_to(ROOT)}: {len(table)} classes, {len(covered)} part numbers")
    for title, chosen in (("all", table), ("pilot", table[:PILOT])):
        print(f"{title}:")
        for s in TEST_SETS:
            have = [r[f"in_{s[:-2]}"] for r in chosen]
            print(f"  {s}: {sum(n > 0 for n in have)} classes, {sum(have)} of {total[s]} pieces ({sum(have) / total[s]:.0%})")
        print("  in no test set:", ", ".join(r["part_num"] for r in chosen if not any(r[f"in_{s[:-2]}"] for s in TEST_SETS)) or "none")


if __name__ == "__main__":
    main()
