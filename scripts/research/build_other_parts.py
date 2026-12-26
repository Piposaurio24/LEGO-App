"""Write data/other_parts.csv: common parts that are NOT in the class list.

    pip install -r docs/requirements.txt
    python scripts/research/build_other_parts.py <rebrickable folder> <ldraw complete.zip>

A real pile holds many of them. Mixed into the training pictures without a box, they teach
the model to ignore parts it doesn't know. The arguments are those of build_class_list.py.
"""

import csv
import re
import sys
from pathlib import Path

from build_class_list import CLASSES, ROOT, VARIANTS, count_parts, open_library, rows, source, triangles

OUT = ROOT / "data" / "other_parts.csv"
COUNT = 150
LONGEST = 97  # mm. Larger plates would cover the picture

# Leave out: a camera can't tell the first two from a class, and nothing may lie in the opening of the others
SKIP = {
    "3673": "Technic pin without ridges, like 61332",
    "47905": "brick 1 x 1 with studs on 2 sides, like 87087",
    "64799": "plate with a 2 x 2 opening",
    "60592": "window frame",
    "60596": "door frame",
}

# Rebrickable has a number for each printed face or shirt, so plain ones don't look common
MINIFIG = {"3626c": "Minifig head", "973": "Minifig torso", "970c00": "Minifig legs", "3901": "Minifig hair", "62810": "Minifig hair, short"}


def model(part: str) -> tuple[str, float] | None:
    """The part's 3D file and its longest side in mm, or None if LDraw has no free model."""
    file = f"{part}.dat"
    try:
        while moved := re.match(r"0 ~Moved to (\S+)", source(file)[0]):
            file = f"{moved[1]}.dat"
        corners = triangles(file).reshape(-1, 3)
    except FileNotFoundError:
        return None
    if not any(line.startswith("0 !LICENSE") and "CC BY 4.0" in line for line in source(file)):
        return None
    return file, float((corners.max(0) - corners.min(0)).max() * 0.4)


def main() -> None:
    folder = Path(sys.argv[1])
    open_library(sys.argv[2])
    names = {r["part_num"]: r["name"] for r in rows(folder, "parts")} | MINIFIG
    recent, _, _ = count_parts(folder)
    known = {c[0] for c in CLASSES} | {v for others in VARIANTS.values() for v in others}
    known_files = {found[0] for p in known if (found := model(p))}

    table, files = [], set()
    for part in [*MINIFIG, *sorted(recent, key=lambda p: (-len(recent[p]), p))]:
        if len(table) == COUNT:
            break
        if part in known or part in SKIP or not (found := model(part)):
            continue
        file, longest = found
        if longest > LONGEST or file in known_files or file in files:
            continue
        files.add(file)
        table.append({"part_num": part, "name": names[part], "ldraw_file": file, "longest_mm": round(longest, 1), "sets_2022_2026": len(recent.get(part, ()))})
    if len(table) < COUNT or not MINIFIG.keys() <= {r["part_num"] for r in table}:
        sys.exit("Stopped: some parts have no 3D model")

    with open(OUT, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, table[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(table)
    print(f"Wrote {OUT.relative_to(ROOT)}: {len(table)} parts, the rarest in {table[-1]['sets_2022_2026']} recent sets")


if __name__ == "__main__":
    main()
