# Study: Brickognize (board card "Study BrickRecognizer")

Researched 2026-12-05. No app called "BrickRecognizer" exists. The card means **Brickognize**, the main LEGO photo-recognition service. Two different projects share that name, and both matter to us.

## 1. Brickognize the service (brickognize.com, by Piotr Rybak)

You take a photo and get back the matching part, set or minifig, with links to BrickLink and BrickOwl.

**API** (`https://api.brickognize.com`, OpenAPI 3.1, spec at `/openapi.json`):

| Endpoint | Use |
|---|---|
| `POST /predict/parts/` | Identify **one** part per image |
| `POST /predict/` | Any item type (part, set, fig) |
| `POST /predict/sets/`, `/predict/figs/` | Sets, minifigs |
| `POST /feedback/`, `/feedback/color/` | Report whether a prediction was right |
| `GET /health/` | Status. Returned `{"success":true}` on 2026-12-05 |

- **Request:** multipart field `query_image` (repeat it to send several views of one item). Optional `top_k_items` (default 10), `min_similarity_items` (0.5), `predict_color` (false).
- **Response:** `items[]` (`id`, `name`, `img_url`, `category`, `type`, `score`, `external_sites`) plus **one** `bounding_box` (the single most prominent item in the first image).
- **No API key** in the spec. Rate limits and image limits aren't stated. Speed is about 0.4–1.0 s per call, measured by a third party.
- **Every endpoint is marked deprecated** ("legacy… will be replaced"). We would be building on an API that's already scheduled to change.
- **Terms of service:** not readable by fetch (https://brickognize.com/terms-of-service/). **Read them before any shipped app depends on this.** Commercial use is a real question for the planned $4.99 Pro unlock. Contact: piotr.rybak@brickognize.com.

## 2. "Brickognize" the paper (Vidal et al., *Sensors* 2023, CC BY 4.0)

https://pmc.ncbi.nlm.nih.gov/articles/PMC9967933/. This is close to our Phase 4–5 plan.

- **Model:** a single Mask R-CNN (ResNet-50 + FPN) that finds and classifies every brick in one pass. It covers 76 part+color classes.
- **Synthetic data:** Blender + BlenderProc. Bricks are dropped onto random floor textures under random lights and photographed from 20 camera angles. That gave about 20k renders and 1.1M labelled bricks.
- **Real data:** only **20** phone photos on a white background.

| Training | Accuracy on messy real photos (segm-AP50) |
|---|---|
| 20 real photos only | 4% (unusable) |
| Synthetic only | 83% |
| Synthetic + 5 real | 88% |
| Synthetic + 20 real | **91%** (plateaus here) |
| Synthetic + 20 real, controlled white background | **98.7%** |

- **What fails:** bricks that touch or overlap, especially same-color neighbours. Also look-alikes that differ only in length (no scale reference), and transparent or rubber parts. Training excluded overlapping bricks, so **deep piles are untested**.

## What this means for BrickFinder

1. **Brickognize can't do the core feature.** It returns one item per photo, but we need "find part X in a pile". It **is** a good fit for a "What is this piece?" helper (single loose part), with no ML work on our side. That depends on its terms allowing it.
2. **Our Phase 4–5 plan is right. Change the emphasis:** synthetic renders do most of the work, so make "Synthetic renders (LDraw)" the main data source. Then "Shoot pile photos" only needs about 20 well-labelled real photos per batch, not hundreds.
3. **Start narrow:** the paper's 76 classes are about our "top 50 parts" scale, so that card's size is realistic.
4. **Overlapping piles are the known weak spot.** This confirms the Emergency card "Overlapping pile accuracy". A cheap UX fix: tell users to "spread pieces out in one layer" (onboarding + low-light card).
5. **Look-alike lengths** (1x6 vs 1x8): the "Fix look-alike parts" card should use the set's own parts list. If the set contains only one of the look-alikes, there's no ambiguity.

## Open questions for the user
- Do we want a "What is this piece?" feature using Brickognize? That's a new card, and it needs the ToS checked first.
- Model choice: the paper used Mask R-CNN (accurate, heavy). The board says YOLOv8n (fast, phone-friendly). Keep YOLO for live camera; the paper's data recipe still applies.
