"""Load collector photos (JPEG / HEIC) as RGB PIL images."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageOps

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


def _flatten_alpha_to_white(im: Image.Image) -> Image.Image:
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        background = Image.new("RGB", im.size, (255, 255, 255))
        rgba = im.convert("RGBA")
        background.paste(rgba, mask=rgba.split()[-1])
        return background
    return im


def open_rgb(path: Path) -> Image.Image:
    ext = path.suffix.lower()
    if ext in {".heic", ".heif"}:
        _ensure_heif_opener()
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im)
        im = _flatten_alpha_to_white(im)
        return im.convert("RGB")