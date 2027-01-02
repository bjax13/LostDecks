"""Re-crop catalog pin WebPs into Phase 0 reference JPEGs."""

from __future__ import annotations

import json
from pathlib import Path

from photo_scan_eval.crop import tight_square_crop_file
from photo_scan_eval.safe_paths import resolve_safe_output_dir

DEFAULT_PIN_JSON = Path("scripts/data/pin-images.json")


def load_catalog_pin_ids(repo_root: Path) -> list[str]:
    data_path = repo_root / DEFAULT_PIN_JSON
    payload = json.loads(data_path.read_text(encoding="utf-8"))
    pins = payload.get("pins") or {}
    return sorted(pid for pid, ver in pins.items() if isinstance(ver, int) and ver > 0)


def recrop_catalog_pins(
    repo_root: Path,
    *,
    out_dir: Path,
    size: int = 512,
) -> list[Path]:
    repo_root = repo_root.expanduser().resolve()
    out_dir = resolve_safe_output_dir(out_dir, repo_root)
    pin_dir = repo_root / "frontend/public/pin-images"
    written: list[Path] = []
    for pin_id in load_catalog_pin_ids(repo_root):
        src = pin_dir / f"{pin_id}-800.webp"
        if not src.is_file():
            raise FileNotFoundError(f"Missing catalog image: {src}")
        dest = out_dir / f"{pin_id}__ref__01.jpg"
        tight_square_crop_file(src, dest, size=size)
        written.append(dest)
    return written