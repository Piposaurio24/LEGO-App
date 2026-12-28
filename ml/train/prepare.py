"""Split the practice pictures into a training part and a scoring part, as RF-DETR wants them.

    python ml/train/prepare.py <full set> <output folder> --pictures 2000 --pilot

Makes <output>/train and <output>/valid, each with its pictures and _annotations.coco.json.
The last tenth of the full set is only ever used for scoring, whatever the size of the split,
so no run is scored on a picture that it or another run has trained on.
"""

import argparse
import csv
import json
import shutil
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
VALID_SHARE = 0.1


def pick(images: list[dict], pictures: int) -> dict[str, list[dict]]:
    """The first pictures for training, and a tenth as many from the reserved end for scoring."""
    images = sorted(images, key=lambda i: i["id"])
    reserved = round(len(images) * VALID_SHARE)
    if not 10 <= pictures <= len(images) - reserved:
        sys.exit(f"--pictures must be between 10 and {len(images) - reserved}")
    scoring = min(round(pictures * VALID_SHARE), reserved)
    return {"train": images[:pictures], "valid": images[len(images) - reserved :][:scoring]}


def main() -> None:
    ask = argparse.ArgumentParser(description="Split the practice pictures for training.")
    ask.add_argument("full", type=Path, help="folder made by ml/render/run.py")
    ask.add_argument("out", type=Path)
    ask.add_argument("--pictures", type=int, default=18000, help="pictures to train on")
    ask.add_argument("--pilot", action="store_true", help="only the 10 pilot shapes; the others keep no box")
    a = ask.parse_args()
    if a.out.exists() and any(a.out.iterdir()):
        sys.exit(f"Stopped: {a.out} isn't empty")

    with open(ROOT / "data" / "classes.csv", encoding="utf-8") as f:
        classes = {int(c["class_id"]): c["name"] for c in csv.DictReader(f) if c["pilot"] == "yes" or not a.pilot}
    coco = json.loads((a.full / "_annotations.coco.json").read_text())

    for part, images in pick(coco["images"], a.pictures).items():
        folder = a.out / part
        folder.mkdir(parents=True)
        ids = {i["id"] for i in images}
        boxes = [b for b in coco["annotations"] if b["image_id"] in ids and b["category_id"] in classes]
        each = Counter(b["category_id"] for b in boxes)
        if missing := [name for i, name in classes.items() if not each[i]]:
            sys.exit(f"Stopped: no boxes in {part} for {', '.join(missing)}")
        for image in images:
            shutil.copyfile(a.full / image["file_name"], folder / image["file_name"])
        (folder / "_annotations.coco.json").write_text(
            json.dumps(
                {
                    "info": coco["info"],
                    "images": images,
                    "annotations": boxes,
                    "categories": [c for c in coco["categories"] if c["id"] in classes],
                }
            )
        )
        print(f"{part}: {len(images)} pictures, {len(boxes)} boxes, {min(each.values())} to {max(each.values())} for each of {len(classes)} shapes")


if __name__ == "__main__":
    main()
