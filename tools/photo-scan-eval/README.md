# Photo scan eval (Plan 11, Phase 0)

Offline harness to compare **DINOv2-small** and **SigLIP 2** embeddings on collectible photo retrieval. It does not touch app code or public pin assets except as read-only inputs for the catalog re-crop step.

## Setup

```bash
cd tools/photo-scan-eval
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
# Optional: embedding models + HEIC decode (~1–2 GB download on first eval)
pip install -e ".[dev,ml]"
```

## Photo layout

Drop Bryan’s Phase 0 shots under `data/photos/` (gitignored), mirroring Drive folders:

- `data/photos/pins/`
- `data/photos/cards/`
- `data/photos/binder/` (+ sidecar `PAGE-01.csv`, etc.)
- `data/photos/unknown/`

**Filename pattern** (from the shot list):

```text
{SKU}__{ref|test}__{nn}[__sleeve|__glare|__binder].jpg
```

Examples: `PIN-KROG-05__ref__01.jpg`, `LT24-ELS-01-FOIL__test__02__sleeve.jpg`, `PAGE-01__test__01__binder.jpg`.

**Binder CSV** (same directory as page photos):

```csv
pocket,sku
1,LT24-ELS-01-FOIL
2,EMPTY
```

Use `EMPTY`, `UNKNOWN`, or a catalog SKU in the second column.

## Re-crop existing catalog pin images

Reads `frontend/public/pin-images/*-800.webp` only; writes square crops to `data/recropped/`:

```bash
photo-scan-recrop-pins --repo-root ../..
# or: python -m photo_scan_eval.cli recrop-pins --repo-root ../..
```

Outputs use reference naming: `PIN-CPS1-01__ref__01.jpg`.

## Run evaluation

```bash
photo-scan-eval --photos-dir data/photos --models dinov2-small,siglip2-base
```

With mock embeddings (no torch, quick pipeline check):

```bash
photo-scan-eval --photos-dir data/photos --models mock
```

Reports top-1 and top-3 SKU retrieval accuracy on `test` shots (references index the gallery). Results print to stdout and optionally `--report-json data/eval-output/report.json`.

## Tests (CI-safe, no model download)

```bash
pytest
```

From repo root: `npm run test:photo-scan-eval`.