"""Load collector photos (JPEG / HEIC) as RGB PIL images."""

from __future__ import annotations

from pathlib import Path

from PIL import Image

_HEIF_REGISTERED = False


def _ensure_heif_opener() -> None:
    global _HEIF_REGISTERED
    if _HEIF_REGISTERED:
        return
    try:
        import pillow_heif
    except ImportError as e:
        raise ImportError(
            "HEIC/HEIF photos need the optional decoder: pip install 'photo-scan-eval[ml]' "
            "(includes pillow-heif) or pip install pillow-heif"
        ) from e
    pillow_heif.register_heif_opener()
    _HEIF_REGISTERED = True


def open_rgb(path: Path) -> Image.Image:
    ext = path.suffix.lower()
    if ext in {".heic", ".heif"}:
        _ensure_heif_opener()
    with Image.open(path) as im:
        return im.convert("RGB")