"""Measure how well the app finds one wanted part, shape and colour together, on rendered pictures.

    python ml/spotting/score.py <pictures> <Rebrickable tables> <checkpoint_best_total.pth>

Takes the same pictures, tables and options as ml/shapes/check.py, plus the colors table. The
pictures need colours in their labels.

For each picture it takes a real set, and looks for every part of it that is in the picture. The
bricks in a render have random colours, so the set keeps its shapes and about as many colours of
each, but its colours are swapped where needed for those in the picture. Look-alikes in the same
colour, such as a black plate and a black tile, are as common as in real sets. It also looks for
those look-alikes when they aren't in the picture. The rule itself is src/lib/spotting.ts. It
needs Node.js 26.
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

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "shapes"))
from check import CLASSES, KINDS, MIN_SHAPES, YEARS, add_guesses, match  # noqa: E402


def real_sets(tables: Path) -> tuple[list[dict[int, list[dict]]], dict[tuple, dict]]:
    """For each recent set, the colours each of its shapes comes in. Also every colour by its value."""

    def rows(name: str):
        with gzip.open(tables / f"{name}.csv.gz", "rt", encoding="utf-8") as f:
            yield from csv.DictReader(f)

    colours = {r["id"]: {"id": int(r["id"]), "name": r["name"], "hex": f"#{r['rgb'].upper()}", "isTrans": r["is_trans"].lower().startswith("t")} for r in rows("colors")}
    shapes = {p: int(c["class_id"]) for c in CLASSES for p in (c["part_num"], *c["variants"].split())}
    recent = {r["set_num"] for r in rows("sets") if int(r["year"]) in YEARS}
    newest: dict[str, tuple[int, str]] = {}
    for r in rows("inventories"):
        if r["set_num"] in recent:
            newest[r["set_num"]] = max(newest.get(r["set_num"], (0, "")), (int(r["version"]), r["id"]))
    wanted = {inventory for _, inventory in newest.values()}
    found: dict[str, dict[int, set[str]]] = defaultdict(lambda: defaultdict(set))
    for r in rows("inventory_parts"):
        if r["inventory_id"] in wanted and r["part_num"] in shapes:
            found[r["inventory_id"]][shapes[r["part_num"]]].add(r["color_id"])
    sets = [{s: [colours[i] for i in sorted(ids, key=int)] for s, ids in sorted(one.items())} for _, one in sorted(found.items()) if len(one) >= MIN_SHAPES]
    return sets, {(c["hex"], c["isTrans"]): c for c in colours.values()}


def key(brick: dict) -> tuple:
    return f"#{brick['colour']}", brick["finish"] == "transparent"


def kind(a: int, b: int) -> str | None:
    """How two shapes look alike, if they do."""
    return next((k for k in KINDS if CLASSES[a][k] and CLASSES[a][k] == CLASSES[b][k]), None) if a != b else None


def same_colour_rates(sets: list[dict[int, list[dict]]]) -> dict[str, float]:
    """If a set has two look-alikes, how often the second comes in a given colour of the first."""
    both, same = Counter(), Counter()
    for one in sets:
        for a, colours in one.items():
            for b, others in one.items():
                if k := kind(a, b):
                    ids = {c["id"] for c in others}
                    both[k] += len(colours)
                    same[k] += sum(c["id"] in ids for c in colours)
    return {k: same[k] / both[k] for k in both}


def parts_list(one: dict[int, list[dict]], bricks: list[dict], by_value: dict, rates: dict[str, float], dice: random.Random) -> list[dict]:
    """The set's parts, with the colours of the bricks in the picture. "there" is the number of such bricks."""
    pile = Counter((b["category_id"], key(b)) for b in bricks if b["category_id"] in one)
    twins = set()  # look-alikes of those bricks in the same colour, which aren't in the picture
    for shape, colour in sorted(pile):
        for other in one:
            if (k := kind(shape, other)) and (other, colour) not in pile and dice.random() < rates[k]:
                twins.add((other, colour))
    taken = {colour for _, colour in pile}
    parts = []
    for shape, colours in one.items():
        ours = sorted(c for s, c in {*pile, *twins} if s == shape)
        rest = [c for c in colours if (c["hex"], c["isTrans"]) not in taken]
        for c in (*(by_value[c] for c in ours), *rest[: max(len(colours) - len(ours), 0)]):
            value = c["hex"], c["isTrans"]
            parts.append({"shape": shape, "partNum": CLASSES[shape]["part_num"], "color": c, "there": pile[shape, value], "twin": (shape, value) in twins})
    return parts


def through_app(folder: Path, pictures: list[dict]) -> list:
    node = subprocess.Popen(["node", "--no-warnings", str(Path(__file__).with_name("worker.mts"))], stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    def send() -> None:
        for p in pictures:
            pixels = np.asarray(Image.open(folder / p["image"]["file_name"]).convert("RGB"))
            job = {"width": pixels.shape[1], "height": pixels.shape[0], "guesses": p["guesses"], "lists": [{"parts": p["parts"], "wanted": p["wanted"]}]}
            text = json.dumps(job).encode()
            try:
                node.stdin.write(len(text).to_bytes(4, "little") + text + pixels.tobytes())
            except OSError:  # it stopped, and has said why
                return
        node.stdin.close()

    threading.Thread(target=send, daemon=True).start()
    answers = [json.loads(line)[0] for line in node.stdout]
    if node.wait() or len(answers) != len(pictures):
        sys.exit("Stopped: the spotting failed, see above")
    return answers


def main() -> None:
    ask = argparse.ArgumentParser(description="Measure the spotting of one part.")
    ask.add_argument("pictures", type=Path)
    ask.add_argument("tables", type=Path)
    ask.add_argument("model", type=Path)
    ask.add_argument("--tune", action="store_true", help="use the first 500 pictures instead of the last third")
    a = ask.parse_args()

    files = sorted((a.pictures / "labels").glob("??????.json"))
    pictures = [json.loads(f.read_text()) for f in (files[:500] if a.tune else files[round(len(files) * 2 / 3) :])]
    add_guesses(pictures, a.pictures, a.model)
    sets, by_value = real_sets(a.tables)
    rates, dice = same_colour_rates(sets), random.Random(0)
    for p in pictures:
        one = dice.choice(sets)
        p["parts"] = parts_list(one, p["boxes"], by_value, rates, dice)
        p["wanted"] = [i for i, part in enumerate(p["parts"]) if part["there"] or part["twin"]]
        p["shapes"] = set(one)

    marked, wrong_in, why = Counter(), Counter(), Counter()
    searches = twins = 0
    for p, answer in zip(pictures, through_app(a.pictures, pictures), strict=True):
        where: dict[tuple, int | None] = {}  # which brick is in each box
        for i, spots in zip(p["wanted"], answer, strict=True):
            part = p["parts"][i]
            want = part["shape"], (part["color"]["hex"], part["color"]["isTrans"])
            seen: dict[int, str] = {}
            wrong, on_twin = Counter(), set()
            for s in spots:
                box = tuple(s["box"].values())
                if box not in where:
                    where[box] = match(s["box"], p["boxes"])
                brick = None if where[box] is None else p["boxes"][where[box]]
                if brick is None:
                    reason = "a part the model doesn't know, or the table"
                elif (brick["category_id"], key(brick)) == want:
                    seen[where[box]] = "yes" if "yes" in (s["match"], seen.get(where[box])) else "maybe"
                    continue
                elif brick["category_id"] not in p["shapes"]:
                    continue  # it wouldn't be in the pile
                else:
                    reason = "right colour, wrong shape" if key(brick) == want[1] else "right shape, wrong colour" if brick["category_id"] == want[0] else "both wrong"
                    if key(brick) == want[1]:
                        on_twin.add(s["match"])
                wrong[s["match"]] += 1
                if part["there"]:
                    why[reason, s["match"]] += 1
            if part["twin"]:
                twins += 1
                marked["twin", "yes" if "yes" in on_twin else "maybe" if on_twin else "no"] += 1
                continue
            searches += 1
            for n, brick in enumerate(p["boxes"]):
                if (brick["category_id"], key(brick)) == want:
                    marked["right", seen.get(n, "no")] += 1
            for m in ("yes", "maybe"):
                marked["wrong", m] += wrong[m]
                wrong_in[m] += wrong[m] > 0

    total = sum(marked["right", m] for m in ("yes", "maybe", "no"))
    percent = lambda part, whole: f"{part / max(whole, 1):.1%}"  # noqa: E731
    answers = (("yes", "a solid box"), ("maybe", "a dashed box"), ("no", "nothing"))
    print(f"{searches} searches in {len(pictures)} pictures, {total} bricks to find, {np.mean([len(p['parts']) for p in pictures]):.0f} parts in each list on average")
    print("The wanted brick gets: " + ", ".join(f"{t} {percent(marked['right', m], total)}" for m, t in answers))
    for m, t in (("yes", "solid"), ("maybe", "dashed")):
        print(f"Searches with a wrong {t} box: {percent(wrong_in[m], searches)}. Of all {t} boxes, {percent(marked['right', m], marked['right', m] + marked['wrong', m])} are on the wanted part")
    print("Wrong solid boxes: " + ", ".join(f"{k} {n}" for (k, m), n in why.most_common() if m == "yes"))
    print(f"{twins} searches for a part that isn't there, with a look-alike in the same colour that is. The look-alike gets: " + ", ".join(f"{t} {percent(marked['twin', m], twins)}" for m, t in answers))


if __name__ == "__main__":
    main()
