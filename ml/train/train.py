"""Train RF-DETR Nano on a split made by prepare.py, score it, and add a line to ml/runs.csv.

    python ml/train/train.py <split> <output folder> --name small-384 --epochs 10

The scores come from the pictures in <split>/valid. Those are renders too, so they say how well
the model learned the renders, not how well it finds real bricks.
"""

import argparse
import csv
import json
import os
import shutil
import sys
import time
from datetime import date
from importlib.metadata import distribution, version
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
RUNS = ROOT / "ml" / "runs.csv"
FIELDS = ["date", "run", "shapes", "pictures", "scored_on", "picture_size", "epochs", "batch", "minutes", "map50", "map50_95", "rfdetr"]


def add_run(row: dict) -> None:
    new = not RUNS.exists()
    with open(RUNS, "a", newline="", encoding="utf-8") as f:
        out = csv.DictWriter(f, FIELDS, lineterminator="\n")
        if new:
            out.writeheader()
        out.writerow(row)


def main() -> None:
    ask = argparse.ArgumentParser(description="Train the camera model.")
    ask.add_argument("split", type=Path, help="folder made by prepare.py")
    ask.add_argument("out", type=Path, help="folder for the models of all runs")
    ask.add_argument("--name", required=True)
    ask.add_argument("--epochs", type=int, default=10, help="times the model sees every picture")
    ask.add_argument("--size", type=int, default=384, help="picture size for the model, divisible by 32")
    ask.add_argument("--batch", type=int, default=4, help="pictures at a time; 8 nearly fills a 6 GB graphics card")
    ask.add_argument("--accumulate", type=int, default=4, help="batches for each step of learning")
    ask.add_argument("--workers", type=int, default=2)
    ask.add_argument("--seed", type=int, default=0)
    ask.add_argument("--resume", action="store_true", help="go on with a stopped run, from its last finished pass")
    ask.add_argument("--no-log", action="store_true", help="don't add a line to ml/runs.csv")
    a = ask.parse_args()

    # Windows can't write RF-DETR's tables to a log file in its old encoding, and stops the run
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")

    split = a.split.resolve()
    out = (a.out / a.name).resolve()
    last = out / "last.ckpt"  # written after every pass
    if a.resume and not last.exists():
        sys.exit(f"Stopped: there is no {last} to go on from")
    if not a.resume and out.exists() and any(out.iterdir()):
        sys.exit(f"Stopped: {out} isn't empty. Choose another --name, or use --resume")
    out.mkdir(parents=True, exist_ok=True)
    parts = {p: json.loads((split / p / "_annotations.coco.json").read_text()) for p in ("train", "valid")}
    with open(ROOT / "data" / "classes.csv", encoding="utf-8") as f:
        names = {c["part_num"]: c["name"] for c in csv.DictReader(f)}

    # The licence asks us to keep its text with every model
    for file in distribution("rfdetr").files or []:
        if file.name.upper().startswith("LICEN"):
            shutil.copyfile(file.locate(), out / "RF-DETR-LICENSE.txt")

    os.environ.setdefault("RF_HOME", str(out.parent / "starting-weights"))
    from rfdetr import RFDETRNano  # slow to load, so only once the folders are known to be right

    began = time.time()
    model = RFDETRNano(resolution=a.size)
    model.train(
        dataset_dir=str(split),
        output_dir=str(out),
        epochs=a.epochs,
        batch_size=a.batch,
        grad_accum_steps=a.accumulate,
        num_workers=a.workers,
        seed=a.seed,
        resume=str(last) if a.resume else None,
        tensorboard=False,
        progress_bar=None,
    )
    minutes = (time.time() - began) / 60

    scores = model.evaluate(dataset_dir=str(split), split="val", batch_size=a.batch, num_workers=0, log_per_class_metrics=True)
    scores = {k: float(v) for k, v in scores.items()}
    (out / "scores.json").write_text(json.dumps(scores, indent=1))

    print(f"\nTrained for {minutes:.0f} minutes. Scores on {len(parts['valid']['images'])} pictures it never saw:")
    print(f"  mAP50 {scores['val/mAP_50']:.3f}, mAP50-95 {scores['val/mAP_50_95']:.3f}")
    for key, value in sorted(scores.items(), key=lambda s: s[1]):
        if key.startswith("val/AP/"):
            print(f"  {names.get(key[7:], key[7:])}: {value:.3f}")
    if not a.no_log:
        add_run(
            {
                "date": date.today().isoformat(),
                "run": a.name,
                "shapes": len(parts["train"]["categories"]),
                "pictures": len(parts["train"]["images"]),
                "scored_on": f"{len(parts['valid']['images'])} renders",
                "picture_size": a.size,
                "epochs": a.epochs,
                "batch": f"{a.batch} x {a.accumulate}",
                "minutes": round(minutes),
                "map50": round(scores["val/mAP_50"], 3),
                "map50_95": round(scores["val/mAP_50_95"], 3),
                "rfdetr": version("rfdetr"),
            }
        )


if __name__ == "__main__":
    main()
