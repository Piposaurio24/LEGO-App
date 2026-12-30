# Decisions

Choices that would be expensive to undo, with the reasons and the sources. Newest first.

## 1. Camera model: RF-DETR Nano

**Status: approved on 2026-12-25** (step 21).

**Decision:** train RF-DETR Nano to find the bricks, and run it on the phone with `react-native-executorch`.

### Why

- **Its licence leaves every option open.** The code and the Nano weights are Apache 2.0, so the app can be free or paid, open or closed, at no cost.
- **It is fast enough on iPhones.** The target is under 200 ms a picture. The makers of `react-native-executorch` measured 8 ms on an iPhone 17 and 14 ms on an iPhone SE from 2022.
- **It learns well from small datasets.** On RF100-VL, a benchmark of 100 specialised datasets, Roboflow reports 57.7 for RF-DETR Nano and 52.0 for YOLO26 Nano. Roboflow makes RF-DETR, so treat that as a claim to check on our own photos.

### Options compared

| | RF-DETR Nano | YOLO26 Nano | SSDLite320 |
|---|---|---|---|
| Licence | Apache 2.0 | AGPL-3.0, or a paid licence | BSD 3-clause |
| Download, iPhone / Android CPU | 52 MB / 106 MB | 5 MB / 9 MB | 8 MB / 13 MB |
| iPhone 17 | 8 ms | 3 ms | 5 ms |
| iPhone SE (2022) | 14 ms | 5 ms | 6 ms |
| Galaxy S26 Ultra, CPU | 153 ms | 76 ms | 22 ms |
| Pixel 10, CPU | 436 ms | 193 ms | 64 ms |
| Accuracy on RF100-VL | 57.7 | 52.0 | not found |
| Picture size | 384 × 384 | 640 × 640 | 320 × 320 |

Times are medians for one picture with the standard 80-class models, from the library's published benchmarks.

**Why not YOLO26 Nano?** It is about ten times smaller, and faster on every phone tested. But Ultralytics applies the AGPL to any model trained with its code, even on our own pictures. The whole project would have to move from MIT to AGPL, or we would need a paid licence, whose price is only given on request. This repository is already public, so that is possible, but it would rule out a closed version later.

**Why not SSDLite320?** It is an older, simpler model that sees the smallest picture, a poor match for small bricks.

### Licence check

| Part | Licence | Source |
|---|---|---|
| `rfdetr` package: training and export | Apache 2.0 | [LICENSE](https://github.com/roboflow/rf-detr/blob/develop/LICENSE) |
| Nano, Small, Medium and Large detection weights | Apache 2.0 | [README, License section](https://github.com/roboflow/rf-detr#license) |
| Atto, Femto, Pico, XL and 2XL detection weights | **PML 1.0: not free to ship ourselves** | [Same section](https://github.com/roboflow/rf-detr#license) |
| `react-native-executorch` | MIT | [LICENSE](https://github.com/software-mansion/react-native-executorch/blob/main/LICENSE) |

What we must do:

- Install `rfdetr`, never `rfdetr[plus]`. The second one adds the PML models.
- Include the Apache 2.0 text and Roboflow's copyright line in the app's credits, and say that we retrained the model.
- Save the package version and a copy of its licence with every training run.

This is our reading of the licences, not legal advice.

### What this choice costs us

1. **Android may be too slow.** Of the three Android phones tested on the CPU, only the newest beat 200 ms. The Galaxy S20+ took 567 ms. Versions for Android graphics and AI chips exist, but no published times were found. iPhone comes first; measure Android before promising it.
2. **Small bricks may be too small at 384 × 384.** If the picture covers 40 cm of table, a 1x1 brick is about 8 pixels wide. At 640 × 640 it is about 13. RF-DETR accepts any size divisible by 32, and iPhones have time to spare, so try 384 and 640 in step 28. *Done: [640 was clearly better](../ml/train/README.md).*
3. **At most 300 pieces per picture** by default. The limit can be raised by retraining, which makes the model slower.
4. **A 52 MB download on iPhone, 106 MB on Android.** The app should fetch it on first use, with a progress bar. A 37 MB Android version exists, with almost the same accuracy in its makers' test.

### Notes for later steps

- **Step 33, export:** `rfdetr`'s own export returns two raw outputs, but the library's ready-made detector expects three: boxes, scores and classes. Add a small conversion layer, or write our own decoding in the app. Software Mansion publishes an [export recipe](https://github.com/software-mansion-labs/executorch-export-recipes/tree/HEAD/exporter_models/rfdetr_nano_detector) to start from, but it is set up for a Mac.
- **Step 33, scores:** the app needs the model's runner-up guesses, with scores down to 3%, to tell [look-alikes](../ml/shapes/README.md) apart. Check that the detector on the phone returns them, and not only the best shape for each box.
- **Step 33, versions:** `react-native-executorch` 1.0.0 runs ExecuTorch 1.6, but the released `rfdetr` 1.14.0 exports with 1.5. Its development version already allows 1.6, so check for a newer release first. If there is none, test that a 1.5 file loads on the phone before relying on it.
- **Step 33, where to export:** use Google Colab, which runs Linux. The iPhone export is supported on Linux and Mac, not on Windows.
- **Step 36, development build:** the library doesn't run in Expo Go, and needs iOS 17 or Android 8 at least. The app's current Expo and React Native versions are supported.

### When to reconsider

- RF-DETR Nano misses the accuracy target in step 29, or 200 ms on a real iPhone in step 33.
- Android becomes a priority and its faster versions are still over 200 ms.

Changing model later means retraining and exporting again. The pictures and labels from steps 22 to 27 can be reused.

### Sources

- [RF-DETR README](https://github.com/roboflow/rf-detr): licences, accuracy, model sizes
- [RF-DETR questions and answers](https://github.com/roboflow/rf-detr/blob/develop/docs/faq.md): picture sizes and the 300-piece limit
- [RF-DETR ExecuTorch export](https://github.com/roboflow/rf-detr/blob/develop/docs/exports/executorch.md)
- [Ultralytics licensing](https://www.ultralytics.com/license)
- [`react-native-executorch` benchmarks](https://docs.swmansion.com/react-native-executorch/docs/benchmarks) and [object detection](https://docs.swmansion.com/react-native-executorch/docs/extensions/object-detection)
- [RF-DETR Nano files for phones](https://huggingface.co/software-mansion/rf-detr-nano-ExecuTorch)
