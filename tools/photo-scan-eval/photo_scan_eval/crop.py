"""Tight crop helpers for pin/catalog images (no ML)."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image


def _border_color(rgb: np.ndarray, margin_frac: float = 0.08) -> np.ndarray:
    h, w, _ = rgb.shape
    m = max(1, int(min(h, w) * margin_frac))
    strips = [
        rgb[:m, :, :].reshape(-1, 3),
        rgb[-m:, :, :].reshape(-1, 3),
        rgb[:, :m, :].reshape(-1, 3),
        rgb[:, -m:, :].reshape(-1, 3),
    ]
    return np.median(np.concatenate(strips, axis=0), axis=0)


def tight_content_bbox(
    rgb: np.ndarray,
    *,
    threshold: float = 28.0,
    min_run: int = 2,
) -> tuple[int, int, int, int]:
    """
    Return (left, top, right, bottom) inclusive-exclusive bbox of content
    that differs from the estimated border color.
    """
    bg = _border_color(rgb)
    diff = np.linalg.norm(rgb.astype(np.float32) - bg.astype(np.float32), axis=2)
    mask = diff > threshold
    if not mask.any():
        h, w = rgb.shape[:2]
        return 0, 0, w, h

    rows = np.where(mask.any(axis=1))[0]
    cols = np.where(mask.any(axis=0))[0]
    top, bottom = int(rows[0]), int(rows[-1]) + 1
    left, right = int(cols[0]), int(cols[-1]) + 1

    # pad slightly inward if bbox touches edge noise
    pad = min_run
    top = max(0, top - pad)
    left = max(0, left - pad)
    bottom = min(rgb.shape[0], bottom + pad)
    right = min(rgb.shape[1], right + pad)
    return left, top, right, bottom


def crop_to_square(
    image: Image.Image,
    bbox: tuple[int, int, int, int],
    *,
    pad_frac: float = 0.04,
) -> Image.Image:
    """Crop bbox, pad to square with edge median color."""
    left, top, right, bottom = bbox
    w = right - left
    h = bottom - top
    pad_x = int(w * pad_frac)
    pad_y = int(h * pad_frac)
    left = max(0, left - pad_x)
    top = max(0, top - pad_y)
    right = min(image.width, right + pad_x)
    bottom = min(image.height, bottom + pad_y)
    cropped = image.crop((left, top, right, bottom))
    w, h = cropped.size
    side = max(w, h)
    arr = np.array(cropped.convert("RGB"))
    fill = tuple(int(x) for x in np.median(arr.reshape(-1, 3), axis=0))
    canvas = Image.new("RGB", (side, side), fill)
    ox = (side - w) // 2
    oy = (side - h) // 2
    canvas.paste(cropped, (ox, oy))
    return canvas


def tight_square_crop_image(image: Image.Image) -> Image.Image:
    rgb = np.array(image.convert("RGB"))
    bbox = tight_content_bbox(rgb)
    return crop_to_square(image, bbox)


def tight_square_crop_file(src: Path, dest: Path, *, size: int | None = 512) -> None:
    """Load image, tight crop, optionally resize, write JPEG."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        im = im.convert("RGB")
        out = tight_square_crop_image(im)
        if size is not None:
            out = out.resize((size, size), Image.Resampling.LANCZOS)
        out.save(dest, format="JPEG", quality=92)