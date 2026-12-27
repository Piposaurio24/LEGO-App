# Training the camera model

These scripts teach [RF-DETR Nano](../../docs/decisions.md) to find the bricks, using the [practice pictures](../render/README.md). You need an NVIDIA graphics card with 6 GB of memory or more.

## Run it

Install PyTorch as described in [requirements.txt](requirements.txt), and then:

```bash
pip install -r ml/train/requirements.txt
python ml/train/prepare.py full small --pictures 2000 --pilot
python ml/train/train.py small models --name small-640 --epochs 20 --size 640 --batch 2 --accumulate 8
```

- `prepare.py` makes the training and scoring parts. The last tenth of the full set is only ever used for scoring, so no run is scored on a picture that any run has trained on.
- `train.py` trains, scores and adds a line to [runs.csv](../runs.csv). The model to use is `checkpoint_best_total.pth` in the folder of the run. If a run is stopped, the same command with `--resume` goes on from its last finished pass; the minutes in runs.csv then only count the last part.
- Leave out `--pilot` for all 50 shapes, and `--pictures` for all 18,000 training pictures.
- Keep the pictures and models outside the repository. A run of 20 passes takes up about 2 GB.

## Small tests, 26 December 2026

Two runs, meant to prove that training works and to choose the picture size: 10 shapes, 2,000 pictures, 20 passes, on a laptop RTX 4050.

| | 384 pixels | 640 pixels |
|---|---|---|
| **mAP50** | 0.656 | **0.735** |
| **mAP50-95** | 0.551 | **0.644** |
| Training time | 34 minutes | 56 minutes |
| Pictures at a time | 4 | 2 |

Both were scored on the same 200 renders, which neither had ever seen. mAP50 runs from 0 to 1 and measures how many bricks are found and named right, and how few boxes are wrong. In both runs the score had almost stopped rising by the last passes.

Share of the 1,481 bricks in those pictures that were found and named right, counting boxes with a confidence of 0.4 or more:

| Short side of the brick, measured at 384 pixels | Bricks | 384 pixels | 640 pixels |
|---|---|---|---|
| under 8 pixels | 95 | 37% | 52% |
| 8 to 12 | 219 | 52% | 55% |
| 12 to 20 | 576 | 57% | 66% |
| 20 or more | 591 | 77% | 84% |
| **All** | **1,481** | **63%** | **71%** |

**We use 640 pixels from here on.** Every size and every one of the 10 shapes got better. What is still wrong at 640:

- **Most errors are misses.** 27% of the bricks were missed, and 2% got the name of another of the 10 shapes.
- **Small shapes are the hardest:** 51% of the 1 x 2 bricks were right, and 90% of the 2 x 4 bricks.
- **Look-alikes outside the 10 shapes cause many of the wrong boxes** (551 in all, against 569 at 384 pixels), such as a 1 x 1 brick with a stud on its side taken for a plain one. With all 50 shapes, most of them have a name of their own.

These scores are for renders. Only real photos can show how well the model finds real bricks.
