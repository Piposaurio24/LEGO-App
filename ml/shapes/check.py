"""Measure how well the app tells look-alike shapes apart, on rendered pictures.

    python ml/shapes/check.py <pictures> <Rebrickable tables> <checkpoint_best_total.pth>

<pictures> is a folder made by ml/render/run.py that the model hasn't trained on. The last third
is used for scoring; --tune uses the first 500 instead, to choose the limits in look-alikes.ts.
The model's guesses are kept in <pictures>/guesses, so a second run takes seconds.
<Rebrickable tables> holds inventories, inventory_parts and sets, as .csv.gz files from
https://rebrickable.com/downloads/.

For each picture it takes three real sets, and asks for each shape of each set: which bricks
would the app mark? Bricks whose shape isn't in the set are left out, as they wouldn't be in
the pile. The rule itself is src/lib/look-alikes.ts. It needs Node.js 26.
"""

import argparse
import csv
import gzip
import json
import random
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
YEARS = range(2022, 2027)
MIN_SHAPES = 5  # sets with fewer of our shapes say little
SETS_PER_PICTURE = 3
MIN_SCORE = 0.03  # as in look-alikes.ts
FIRST_GUESS = 0.4  # the plain rule to compare with: the best guess, from this score up
MIN_OVERLAP = 0.5
KINDS = ("length_group", "height_group", "detail_group")

with open(ROOT / "data" / "classes.csv", encoding="utf-8") as f:
    CLASSES = list(csv.DictReader(f))


def real_sets(tables: Path) -> list[list[int]]:
    """The shapes in each recent set."""

    def rows(name: str):
        with gzip.open(tables / f"{name}.csv.gz", "rt", encoding="utf-8") as f:
            yield from csv.DictReader(f)

    shapes = {p: int(c["class_id"]) for c in CLASSES for p in (c["part_num"], *c["variants"].split())}
    recent = {r["set_num"] for r in rows("sets") if int(r["year"]) in YEARS}
    newest: dict[str, tuple[int, str]] = {}
    for r in rows("inventories"):
        if r["set_num"] in recent:
            newest[r["set_num"]] = max(newest.get(r["set_num"], (0, "")), (int(r["version"]), r["id"]))
    wanted = {inventory for _, inventory in newest.values()}
    found = defaultdict(set)
    for r in rows("inventory_parts"):
        if r["inventory_id"] in wanted:
            shape = shapes.get(re.sub(r"pr\d.*$", "", r["part_num"]))
            if shape is not None:
                found[r["inventory_id"]].add(shape)
    return [sorted(s) for _, s in sorted(found.items()) if len(s) >= MIN_SHAPES]


def add_guesses(pictures: list[dict], folder: Path, checkpoint: Path) -> None:
    """Every guess of the model for each picture, from the saved ones where possible."""
    saved = folder / "guesses" / checkpoint.resolve().parent.name  # the name of the training run
    saved.mkdir(parents=True, exist_ok=True)
    file = lambda p: saved / f"{p['image']['id']:06d}.json"  # noqa: E731
    todo = [p for p in pictures if not file(p).exists()]
    if todo:
        from PIL import Image
        from rfdetr import RFDETRNano

        model = RFDETRNano(resolution=640, pretrain_weights=str(checkpoint))
        for i in range(0, len(todo), 8):
            batch = todo[i : i + 8]
            answers = model.predict([Image.open(folder / p["image"]["file_name"]).convert("RGB") for p in batch], threshold=MIN_SCORE, include_source_image=False)
            for p, a in zip(batch, answers, strict=True):
                rows = [
                    {"box": dict(x=round(float(b[0]), 1), y=round(float(b[1]), 1), width=round(float(b[2] - b[0]), 1), height=round(float(b[3] - b[1]), 1)), "shape": int(c), "score": round(float(s), 4)}
                    for b, c, s in zip(a.xyxy, a.class_id, a.confidence, strict=True)
                ]
                file(p).write_text(json.dumps(rows))
    for p in pictures:
        p["guesses"] = json.loads(file(p).read_text())


def overlap(a: list, b: list) -> float:
    w = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])
    h = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1])
    return w * h / (a[2] * a[3] + b[2] * b[3] - w * h) if w > 0 and h > 0 else 0


def match(box: dict, truth: list[dict]) -> int | None:
    """The real brick in this box, if there is one."""
    one = [box["x"], box["y"], box["width"], box["height"]]
    best = max(range(len(truth)), key=lambda i: overlap(one, truth[i]["bbox"]), default=None)
    return best if best is not None and overlap(one, truth[best]["bbox"]) >= MIN_OVERLAP else None


def first_guess(guesses: list[dict], possible: set[int]) -> list[dict]:
    """The plain rule: the best guess for each box, whether the set has it or not."""
    kept: list[dict] = []
    for g in sorted(guesses, key=lambda g: -g["score"]):
        box = [*g["box"].values()]
        if g["score"] >= FIRST_GUESS and all(overlap(box, [*k["box"].values()]) < 0.7 for k in kept):
            kept.append(g)
    return [{"box": g["box"], "shapes": [[g["shape"], "yes"]]} for g in kept if g["shape"] in possible]


def tally(p: dict, possible: set[int], bricks: list[dict], count: Counter) -> None:
    truth = p["boxes"]
    marks: dict[int, dict[int, str]] = defaultdict(dict)
    for b in bricks:
        i = match(b["box"], truth)
        for shape, answer in b["shapes"]:
            if i is None:
                count["wrong", answer] += 1
            elif truth[i]["category_id"] in possible and marks[i].get(shape) != "yes":
                marks[i][shape] = answer
    for i, t in enumerate(truth):
        shape = t["category_id"]
        if shape not in possible:
            continue
        count["bricks"] += 1
        count["right", marks[i].get(shape, "no")] += 1
        for other, answer in marks[i].items():
            if other != shape:
                count["wrong", answer] += 1
                same = next((k for k in KINDS if CLASSES[shape][k] and CLASSES[shape][k] == CLASSES[other][k]), "other")
                count[same, answer] += 1
                count[(CLASSES[shape]["name"], CLASSES[other]["name"]), answer] += 1


def show(name: str, c: Counter) -> None:
    n, share = c["bricks"], lambda part, whole: f"{part / max(whole, 1):.1%}"
    print(f"{name}, {n} bricks")
    print("  the wanted brick gets: " + ", ".join(f"{text} {share(c['right', a], n)}" for a, text in (("yes", "a solid box"), ("maybe", "a dashed box"), ("no", "nothing"))))
    for a, text in (("yes", "solid"), ("maybe", "dashed")):
        if drawn := c["right", a] + c["wrong", a]:
            print(f"  {text} boxes on the wanted shape: {share(c['right', a], drawn)}")
    print("  solid boxes on a look-alike, per 100 bricks: " + ", ".join(f"{k.split('_')[0]} {100 * c[k, 'yes'] / max(n, 1):.1f}" for k in (*KINDS, "other")))


def main() -> None:
    ask = argparse.ArgumentParser(description="Measure the look-alike rule.")
    ask.add_argument("pictures", type=Path)
    ask.add_argument("tables", type=Path)
    ask.add_argument("model", type=Path)
    ask.add_argument("--tune", action="store_true", help="use the first 500 pictures instead of the last third")
    a = ask.parse_args()

    files = sorted((a.pictures / "labels").glob("??????.json"))
    pictures = [json.loads(f.read_text()) for f in (files[:500] if a.tune else files[round(len(files) * 2 / 3) :])]
    add_guesses(pictures, a.pictures, a.model)
    sets, dice = real_sets(a.tables), random.Random(0)
    for p in pictures:
        p["sets"] = dice.sample(sets, SETS_PER_PICTURE)

    jobs = "\n".join(json.dumps({"guesses": p["guesses"], "sets": p["sets"]}) for p in pictures)
    node = subprocess.run(["node", "--no-warnings", str(Path(__file__).with_name("worker.mts"))], input=jobs, stdout=subprocess.PIPE, text=True, encoding="utf-8")
    answers = [json.loads(line) for line in node.stdout.splitlines()]
    if node.returncode or len(answers) != len(pictures):
        sys.exit("Stopped: the look-alike rule failed, see above")

    before, after, layouts = Counter(), Counter(), defaultdict(Counter)
    for p, answer in zip(pictures, answers, strict=True):
        for shapes, bricks in zip(p["sets"], answer, strict=True):
            tally(p, set(shapes), first_guess(p["guesses"], set(shapes)), before)
            tally(p, set(shapes), bricks, after)
            tally(p, set(shapes), bricks, layouts[p["image"]["layout"]])
    print(f"{len(pictures)} pictures, {SETS_PER_PICTURE} of {len(sets)} real sets for each")
    show("First guess only", before)
    show("With the set's list", after)
    for layout, c in sorted(layouts.items()):
        show(f"With the set's list, {layout}", c)
    pairs = Counter({k[0]: n for k, n in after.items() if isinstance(k[0], tuple) and k[1] == "yes"})
    print("Commonest wrong solid boxes: " + ", ".join(f"{a} marked as {b} {n}" for (a, b), n in pairs.most_common(12)))


if __name__ == "__main__":
    main()
