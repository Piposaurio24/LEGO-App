"""Measure the app's colour check on rendered pictures, or fit its numbers to them.

    python ml/colour/check.py <pictures> <Rebrickable tables> --fit      (writes src/lib/colour-model.ts)
    python ml/colour/check.py <pictures> <Rebrickable tables>
    python ml/colour/check.py <pictures> <Rebrickable tables> --model checkpoint_best_total.pth

<pictures> is a folder made by ml/render/run.py. The last third is only used for scoring.
<Rebrickable tables> holds colors, inventories, inventory_parts and sets, as .csv.gz files from
https://rebrickable.com/downloads/. Each brick gets the colour list of a real set: one that has
some of our 50 shapes in the brick's colour and in at least one other.

The colour check itself is src/lib/colour.ts. It needs Node.js 26.
"""

import argparse
import csv
import gzip
import json
import random
import subprocess
import sys
import threading
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
MODEL_FILE = ROOT / "src" / "lib" / "colour-model.ts"
YEARS = range(2022, 2027)
SCORING_SHARE = 1 / 3
FINISHES = ("solid", "transparent", "metallic")
FLOOR = 0.02  # keeps nearly black colours comparable
MIN_CONFIDENCE, MIN_OVERLAP = 0.4, 0.5  # for the boxes of the camera model


def real_lists(tables: Path) -> dict[tuple, list[list[dict]]]:
    """For each colour, the colour lists it appears in: one list per shape per set, with 2 colours or more."""

    def rows(name: str):
        with gzip.open(tables / f"{name}.csv.gz", "rt", encoding="utf-8") as f:
            yield from csv.DictReader(f)

    colours = {r["id"]: {"name": r["name"], "hex": f"#{r['rgb'].upper()}", "isTrans": r["is_trans"].lower().startswith("t")} for r in rows("colors")}
    recent = {r["set_num"] for r in rows("sets") if int(r["year"]) in YEARS}
    newest: dict[str, tuple[int, str]] = {}
    for r in rows("inventories"):
        if r["set_num"] in recent:
            newest[r["set_num"]] = max(newest.get(r["set_num"], (0, "")), (int(r["version"]), r["id"]))
    wanted = {inventory for _, inventory in newest.values()}
    shapes = {}
    with open(ROOT / "data" / "classes.csv", encoding="utf-8") as f:
        for c in csv.DictReader(f):
            shapes.update({p: c["class_id"] for p in (c["part_num"], *c["variants"].split())})
    found = defaultdict(set)
    for r in rows("inventory_parts"):
        if r["inventory_id"] in wanted and r["part_num"] in shapes:
            found[r["inventory_id"], shapes[r["part_num"]]].add(r["color_id"])
    lists = defaultdict(list)
    for _, ids in sorted(found.items()):
        if len(ids) > 1:
            one = [colours[i] for i in sorted(ids, key=int)]
            for c in one:
                lists[c["hex"], c["isTrans"]].append(one)
    return lists


def key(box: dict) -> tuple:
    return f"#{box['colour']}", box["finish"] == "transparent"


def through_app(folder: Path, jobs: list[dict], tint=(1, 1, 1)) -> list[dict]:
    """Send the pictures through src/lib/colour.ts."""
    node = subprocess.Popen(["node", "--no-warnings", str(Path(__file__).with_name("worker.mts"))], stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    def send() -> None:
        for job in jobs:
            pixels = np.asarray(Image.open(folder / job["file"]).convert("RGB"))
            if tuple(tint) != (1, 1, 1):
                pixels = (pixels * np.array(tint, np.float32)).clip(0, 255).astype(np.uint8)
            boxes = [dict(zip(("x", "y", "width", "height"), b, strict=True)) for b in job["boxes"]]
            text = json.dumps({"width": pixels.shape[1], "height": pixels.shape[0], "boxes": boxes, "candidates": job.get("candidates")}).encode()
            try:
                node.stdin.write(len(text).to_bytes(4, "little") + text + pixels.tobytes())
            except OSError:  # it stopped, and has said why
                return
        node.stdin.close()

    sender = threading.Thread(target=send, daemon=True)
    sender.start()
    answers = [json.loads(line) for line in node.stdout]
    if node.wait() or len(answers) != len(jobs):
        sys.exit("Stopped: the colour check failed, see above")
    return answers


# --- fitting ------------------------------------------------------------------


def light(value: np.ndarray) -> np.ndarray:
    v = np.asarray(value, float) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def fit(pictures: list[dict], folder: Path) -> None:
    """How much each finish is darkened and washed out, and how much that varies."""
    answers = through_app(folder, [{"file": p["image"]["file_name"], "boxes": [b["bbox"] for b in p["boxes"]]} for p in pictures])
    seen = {f: [] for f in FINISHES}  # picture number, what the photo shows, catalogue colour
    for n, (p, a) in enumerate(zip(pictures, answers, strict=True)):
        for b, rgb in zip(p["boxes"], a["samples"], strict=True):
            seen[b["finish"]].append((n, np.log(light(rgb) + FLOOR), light([int(b["colour"][i : i + 2], 16) for i in (0, 2, 4)])))

    model, rest = {}, {}
    for f in FINISHES:
        photo, catalogue = (np.array([s[i] for s in seen[f]]) for i in (1, 2))

        def error(gloss: float) -> float:
            gap = photo - np.log(catalogue + gloss + FLOOR)
            return float(np.abs(gap - np.median(gap, 0)).mean())

        gloss = min((g / 200 for g in range(61)), key=error)
        gap = photo - np.log(catalogue + gloss + FLOOR)
        loss = np.median(gap, 0)
        model[f] = {"gloss": gloss, "loss": loss}
        rest[f] = gap - loss

    # The light of each picture is what its solid bricks have in common
    number = {f: np.array([s[0] for s in seen[f]]) for f in FINISHES}
    lights = {n: np.median(rest["solid"][number["solid"] == n], 0) for n in np.unique(number["solid"]) if (number["solid"] == n).sum() >= 5}
    for f in FINISHES:
        left = np.array([r - lights[n] for r, n in zip(rest[f], number[f], strict=True) if n in lights])
        size = np.linalg.norm(left, axis=1)
        # Covered bricks show another colour. Leave out the worst tenth, and widen the rest to make up for it
        model[f]["noise"] = np.cov(left[size < np.percentile(size, 90)].T) * 1.5
    model["light"] = np.cov(np.array(list(lights.values())).T)
    # A brick 4 times further off than usual is as likely to be something else, or covered
    model["other"] = float(np.exp(-8) / np.sqrt(np.linalg.det(model["solid"]["noise"])))
    model["floor"] = FLOOR

    def text(v, indent="  ") -> str:
        if isinstance(v, dict):
            return "{\n" + "".join(f"{indent}{k}: {text(x, indent + '  ')},\n" for k, x in v.items()) + indent[2:] + "}"
        if isinstance(v, np.ndarray) and v.ndim == 2:
            return "[\n" + "".join(f"{indent}{text(row)},\n" for row in v) + indent[2:] + "]"
        return "[" + ", ".join(f"{x:.4f}" for x in v) + "]" if isinstance(v, np.ndarray) else f"{v:.4g}"

    MODEL_FILE.write_text(
        "// Written by ml/colour/check.py --fit. Don't edit by hand.\n"
        f"// Measured on {sum(map(len, seen.values()))} bricks in {len(pictures)} rendered pictures. What the names mean is in colour.ts.\n"
        "type Triple = [number, number, number];\n"
        "type Finish = { gloss: number; loss: Triple; noise: [Triple, Triple, Triple] };\n"
        "type Model = Record<'solid' | 'transparent' | 'metallic', Finish> & {\n"
        "  light: [Triple, Triple, Triple];\n  other: number;\n  floor: number;\n};\n\n"
        f"export const COLOUR_MODEL: Model = {text(model)};\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"Wrote {MODEL_FILE}")


# --- scoring ------------------------------------------------------------------


def model_boxes(checkpoint: Path, pictures: list[dict], folder: Path) -> None:
    """Replace the exact boxes by those of the camera model. Bricks it doesn't find are left out."""
    from rfdetr import RFDETRNano

    model = RFDETRNano(resolution=640, pretrain_weights=str(checkpoint))
    before, after = 0, 0
    for p in pictures:
        seen = model.predict(Image.open(folder / p["image"]["file_name"]).convert("RGB"), threshold=MIN_CONFIDENCE)
        truth = np.array([b["bbox"] for b in p["boxes"]], float).reshape(-1, 4)
        truth[:, 2:] += truth[:, :2]
        best: dict[int, np.ndarray] = {}
        for i in np.argsort(-seen.confidence):
            box = seen.xyxy[i]
            sides = (np.minimum(truth[:, 2:], box[2:]) - np.maximum(truth[:, :2], box[:2])).clip(0)
            shared = sides.prod(1)
            overlap = shared / ((truth[:, 2:] - truth[:, :2]).prod(1) + (box[2:] - box[:2]).prod() - shared)
            if len(overlap) and overlap.max() >= MIN_OVERLAP:
                best.setdefault(int(overlap.argmax()), box)  # the most confident box of each brick
        before += len(p["boxes"])
        p["boxes"] = [{**p["boxes"][i], "bbox": [float(v) for v in (*box[:2], *(box[2:] - box[:2]))]} for i, box in best.items()]
        after += len(p["boxes"])
    print(f"The camera model found {after} of {before} bricks")


def share(part: int, whole: int) -> str:
    return f"{part / max(whole, 1):.1%}"


def score(pictures: list[dict], folder: Path, lists: dict, strangers: float, tint) -> None:
    dice = random.Random(0)
    every = [one for c in sorted(lists) for one in lists[c]]
    jobs = []
    for p in pictures:
        job = {"file": p["image"]["file_name"], "boxes": [], "candidates": [], "truth": [], "bricks": []}
        for b in p["boxes"]:
            if key(b) not in lists:
                continue
            stranger = dice.random() < strangers
            while True:
                candidates = dice.choice(every if stranger else lists[key(b)])
                right = [i for i, c in enumerate(candidates) if (c["hex"], c["isTrans"]) == key(b)]
                if bool(right) != stranger:
                    break
            job["boxes"].append(b["bbox"])
            job["candidates"].append(candidates)
            job["truth"].append(right[0] if right else None)
            job["bricks"].append(b)
        jobs.append(job)

    first, first_alone, total = 0, 0, 0
    shown = {"right": Counter(), "wrong": Counter(), "stranger": Counter()}
    groups, mistakes = defaultdict(Counter), Counter()
    for job, a in zip(jobs, through_app(folder, jobs, tint), strict=True):
        for candidates, truth, b, odds, alone, match in zip(job["candidates"], job["truth"], job["bricks"], a["odds"], a["alone"], a["match"], strict=True):
            for i, m in enumerate(match):
                shown["stranger" if truth is None else "right" if i == truth else "wrong"][m] += 1
            if truth is None:
                continue
            guess = int(np.argmax(odds))
            total += 1
            first += guess == truth
            first_alone += int(np.argmax(alone)) == truth
            n = len(candidates)
            for group in (b["finish"], f"{n} colours" if n < 6 else "6 or more colours", "mostly covered" if b["visible"] < 0.7 else "in view"):
                groups[group].update([guess == truth])
            if guess != truth:
                mistakes[candidates[truth]["name"], candidates[guess]["name"]] += 1

    print(f"{total} bricks in {len(jobs)} pictures, {np.mean([len(c) for j in jobs for c in j['candidates']]):.1f} colours to choose from on average")
    print(f"Right colour first: {share(first, total)}. Judging each brick on its own: {share(first_alone, total)}")
    for name, c in shown.items():
        if c.total():
            print(f"  {name} colour wanted ({c.total()}): " + ", ".join(f"{m} {share(c[m], c.total())}" for m in ("yes", "maybe", "no")))
    for name, c in sorted(groups.items()):
        print(f"  {name}: {share(c[True], c.total())} of {c.total()}")
    print("Commonest mistakes: " + ", ".join(f"{a} taken for {b} {n}" for (a, b), n in mistakes.most_common(12)))


def main() -> None:
    ask = argparse.ArgumentParser(description="Fit or measure the colour check.")
    ask.add_argument("pictures", type=Path)
    ask.add_argument("tables", type=Path)
    ask.add_argument("--fit", action="store_true", help="fit the numbers instead of scoring")
    ask.add_argument("--model", type=Path, help="use the boxes of this camera model instead of the exact ones")
    ask.add_argument("--strangers", type=float, default=0, help="share of bricks whose colour isn't in their list")
    ask.add_argument("--tint", type=float, nargs=3, default=(1, 1, 1), metavar=("R", "G", "B"), help="tint the pictures, to test other light")
    a = ask.parse_args()

    pictures = [json.loads(p.read_text()) for p in sorted((a.pictures / "labels").glob("??????.json"))]
    if not pictures or "colour" not in next(b for p in pictures for b in p["boxes"]):
        sys.exit("Stopped: these pictures have no colours in their labels. Make them again with ml/render/run.py")
    split = round(len(pictures) * (1 - SCORING_SHARE))
    if a.fit:
        fit(pictures[:split], a.pictures)
        return
    pictures = pictures[split:]
    if a.model:
        model_boxes(a.model, pictures, a.pictures)
    score(pictures, a.pictures, real_lists(a.tables), a.strangers, a.tint)


if __name__ == "__main__":
    main()
