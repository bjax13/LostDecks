"""Discover Phase 0 photos on disk."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from photo_scan_eval.naming import PhotoName, parse_photo_filename


@dataclass(frozen=True, slots=True)
class PhotoRecord:
    path: Path
    meta: PhotoName


def iter_photo_files(root: Path) -> list[PhotoRecord]:
    root = root.resolve()
    if not root.is_dir():
        return []
    exts = {".jpg", ".jpeg", ".heic", ".JPG", ".JPEG", ".HEIC"}
    records: list[PhotoRecord] = []
    for path in sorted(root.rglob("*")):
        if path.suffix not in exts:
            continue
        try:
            meta = parse_photo_filename(path.name)
        except ValueError:
            continue
        records.append(PhotoRecord(path=path, meta=meta))
    return records


def infer_category(meta: PhotoName) -> str:
    if meta.is_binder_page:
        return "binder"
    if meta.sku.startswith("PIN-"):
        return "pin"
    if meta.sku.startswith("LT24-"):
        if meta.tags & {"glare"}:
            return "card_glare"
        if "-FOIL" in meta.sku:
            return "card_foil"
        if "-DUN" in meta.sku:
            return "card_dun"
        return "card"
    return "other"