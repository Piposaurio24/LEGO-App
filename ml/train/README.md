# Training the camera model

These scripts teach [RF-DETR Nano](../../docs/decisions.md) to find the bricks, using the [practice pictures](../render/README.md). You need an NVIDIA graphics card with 6 GB of memory or more.

## Run it

Install PyTorch as described in [requirements.txt](requirements.txt), and then:

```bash
pip install -r ml/train/requirements.txt
python ml/train/prepare.py full small --pictures 2000 --pilot
python ml/train/train.py small models --name small-384 --epochs 20
```

- `prepare.py` makes the training and scoring parts. The last tenth of the full set is only ever used for scoring, so no run is scored on a picture that any run has trained on.
- `train.py` trains, scores and adds a line to [runs.csv](../runs.csv). The model to use is `checkpoint_best_total.pth` in the folder of the run.
- Leave out `--pilot` for all 50 shapes, and `--pictures` for all 18,000 training pictures.
- Keep the pictures and models outside the repository. A run of 20 passes takes up about 2 GB.

## Small test, 26 December 2026

This run was meant to prove that training works: 10 shapes, 2,000 pictures, 20 passes, 384 pixels. It took 34 minutes on a laptop RTX 4050 and used 3.7 GB of its memory.

**mAP50 0.656, mAP50-95 0.551**, on 200 renders it had never seen. mAP50 runs from 0 to 1 and measures how many bricks are found and named right, and how few boxes are wrong. The score had almost stopped rising by the last passes.

Of the 1,481 bricks in those pictures, counting boxes with a confidence of 0.4 or more:

| Short side of the brick, at 384 pixels | Bricks | Found and named right |
|---|---|---|
| under 8 pixels | 95 | 37% |
| 8 to 12 | 219 | 52% |
| 12 to 20 | 576 | 57% |
| 20 or more | 591 | 77% |
| **All** | **1,481** | **63%** |

- **Most errors are misses.** 34% of the bricks were missed, and 3% got the name of another of the 10 shapes.
- **Small shapes are the hardest:** 41% of the 1 x 2 plates were right, and 87% of the 2 x 4 bricks.
- **Look-alikes outside the 10 shapes cause many of the wrong boxes,** such as a 1 x 1 brick with a stud on its side taken for a plain one. With all 50 shapes, most of them have a name of their own.
- **Overlapping bricks** were right in 61% of cases, against 66% in one layer.

These scores are for renders. Only real photos can show how well the model finds real bricks.
