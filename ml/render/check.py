"""Draw the boxes and names on a random sample of labelled pictures, to check them by eye.

    python ml/render/check.py <folder with _annotations.coco.json> --count 20

Writes them, twice as large, to the "check" folder next to the pictures. Also stops with a
message if a label can't be right: a box outside its picture, or a picture that is missing.
"""

import argparse
import colorsys
import csv
import json
import random
import sys
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent.parent
ZOOM = 2


def main() -> None:
    ask = argparse.ArgumentParser()
    ask.add_argument("folder", type=Path)
    ask.add_argument("--count", type=int, default=20)
    ask.add_argument("--seed", type=int, default=0)
    a = ask.parse_args()

    coco = json.loads((a.folder / "_annotations.coco.json").read_text())
    with open(ROOT / "data" / "classes.csv", encoding="utf-8") as f:
        names = {int(c["class_id"]): c["name"] for c in csv.DictReader(f)}
    boxes = defaultdict(list)
    for b in coco["annotations"]:
        boxes[b["image_id"]].append(b)

    known = {c["id"] for c in coco["categories"]}
    for image in coco["images"]:
        if not (a.folder / image["file_name"]).exists():
            sys.exit(f"Stopped: {image['file_name']} is missing")
        for b in boxes[image["id"]]:
            x, y, w, h = b["bbox"]
            if x < 0 or y < 0 or w < 1 or h < 1 or x + w > image["width"] or y + h > image["height"] or b["category_id"] not in known:
                sys.exit(f"Stopped: bad box in {image['file_name']}: {b}")

    out = a.folder / "check"
    out.mkdir(exist_ok=True)
    font = ImageFont.load_default(13)
    for image in random.Random(a.seed).sample(coco["images"], min(a.count, len(coco["images"]))):
        picture = Image.open(a.folder / image["file_name"])
        picture = picture.resize((picture.width * ZOOM, picture.height * ZOOM), Image.LANCZOS)
        pen = ImageDraw.Draw(picture)
        for b in boxes[image["id"]]:
            x, y, w, h = (v * ZOOM for v in b["bbox"])
            colour = tuple(int(v * 255) for v in colorsys.hsv_to_rgb(b["category_id"] * 0.38 % 1, 0.9, 1))
            pen.rectangle((x, y, x + w - 1, y + h - 1), outline=colour, width=2)
            spot = pen.textbbox((x, max(y - 15, 0)), names[b["category_id"]], font=font)
            pen.rectangle(spot, fill="black")
            pen.text((x, max(y - 15, 0)), names[b["category_id"]], colour, font)
        picture.save(out / image["file_name"], quality=90)

    each = Counter(b["category_id"] for b in coco["annotations"])
    print(f"{len(coco['images'])} pictures, {len(coco['annotations'])} boxes; every box is inside its picture")
    print("boxes for each shape:", ", ".join(f"{names[i]} {n}" for i, n in sorted(each.items())))
    print(f"Look at the pictures in {out}")


if __name__ == "__main__":
    main()
