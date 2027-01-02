"""Parse binder page sidecar CSV (pocket, sku)."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

POCKET_COUNT = 9
EMPTY = "EMPTY"
UNKNOWN = "UNKNOWN"


@dataclass(frozen=True, slots=True)
class BinderPocket:
    pocket: int
    sku: str


@dataclass(frozen=True, slots=True)
class BinderPageLabels:
    page_id: str
    pockets: tuple[BinderPocket, ...]


def _row_lookup(row: dict[str, str | None], key: str) -> str:
    """Case-insensitive column lookup with trimmed values."""
    target = key.lower()
    for k, v in row.items():
        if k is None:
            continue
        if k.strip().lower() == target:
            return (v or "").strip()
    return ""


def parse_binder_csv(path: Path | str, *, page_id: str | None = None) -> BinderPageLabels:
    """Parse a PAGE-XX.csv file. Pockets must be 1–9, each once."""
    csv_path = Path(path)
    if page_id is None:
        page_id = csv_path.stem.upper()

    pockets: dict[int, str] = {}
    with csv_path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames is None:
            raise ValueError(f"Missing header in {csv_path}")
        fields = {h.strip().lower() for h in reader.fieldnames if h and h.strip()}
        if fields != {"pocket", "sku"}:
            raise ValueError(f"Expected header pocket,sku — got {reader.fieldnames}")

        for row in reader:
            pocket_raw = _row_lookup(row, "pocket")
            sku_raw = _row_lookup(row, "sku")
            if not pocket_raw and not sku_raw:
                continue
            if not pocket_raw:
                raise ValueError(f"Row with SKU {sku_raw!r} missing pocket in {csv_path}")
            if not sku_raw:
                raise ValueError(f"Pocket {pocket_raw} has blank SKU in {csv_path}")
            try:
                pocket = int(pocket_raw, 10)
            except ValueError as e:
                raise ValueError(f"Invalid pocket {pocket_raw!r} in {csv_path}") from e
            if pocket < 1 or pocket > POCKET_COUNT:
                raise ValueError(f"Pocket must be 1–9, got {pocket} in {csv_path}")
            if pocket in pockets:
                raise ValueError(f"Duplicate pocket {pocket} in {csv_path}")
            upper = sku_raw.upper()
            if upper in (EMPTY, UNKNOWN):
                sku = upper
            else:
                sku = upper
            pockets[pocket] = sku

    missing = [p for p in range(1, POCKET_COUNT + 1) if p not in pockets]
    if missing:
        raise ValueError(f"Missing pockets {missing} in {csv_path}")

    ordered = tuple(BinderPocket(p, pockets[p]) for p in range(1, POCKET_COUNT + 1))
    return BinderPageLabels(page_id=page_id, pockets=ordered)


def sku_for_pocket(labels: BinderPageLabels, pocket: int) -> str | None:
    """Return ground-truth SKU, or None for EMPTY / UNKNOWN / unscored."""
    for p in labels.pockets:
        if p.pocket == pocket:
            if p.sku in (EMPTY, UNKNOWN, ""):
                return None
            return p.sku
    return None