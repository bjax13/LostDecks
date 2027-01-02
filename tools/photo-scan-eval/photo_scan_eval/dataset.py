"""Discover Phase 0 photos on disk."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path

from photo_scan_eval.naming import PhotoName, parse_photo_filename

logger = logging.getLogger(__name__)

_PHOTO_SUFFIXES = {".jpg", ".jpeg", ".heic", ".heif"}


@dataclass(frozen=True, slots=True)
class PhotoRecord:
    path: Path
    meta: PhotoName


def iter_photo_files(root: Path) -> list[PhotoRecord]:
    root = root.resolve()
    if not root.is_dir():
        return []
    records: list[PhotoRecord] = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if path.suffix.lower() not in _PHOTO_SUFFIXES:
            continue
        try:
            meta = parse_photo_filename(path.name)
        except ValueError as exc:
            logger.warning("Skipping %s: %s", path, exc)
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