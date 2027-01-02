"""Parse Phase 0 photo filenames per the shot list."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

VALID_KINDS = frozenset({"ref", "test"})
VALID_TAGS = frozenset({"sleeve", "glare", "binder"})

# SKU: PIN-…, LT24-… (incl. -DUN/-FOIL variants), or PAGE-…
_SKU_RE = re.compile(
    r"^(?:PIN-[A-Z0-9-]+|LT24-[A-Z0-9-]+(?:-[A-Z0-9-]+)*|PAGE-\d{2})$"
)
_FILENAME_RE = re.compile(
    r"^(?P<sku>.+)__(?P<kind>ref|test)__(?P<seq>\d{2})(?P<tags>(?:__[a-z]+)*)"
    r"\.(?P<ext>jpe?g|heic)$",
    re.IGNORECASE,
)


@dataclass(frozen=True, slots=True)
class PhotoName:
    sku: str
    kind: str  # ref | test
    sequence: int
    tags: frozenset[str]
    extension: str

    @property
    def is_binder_page(self) -> bool:
        return self.sku.startswith("PAGE-")


def parse_photo_filename(name: str | Path) -> PhotoName:
    """Return parsed metadata or raise ValueError."""
    stem_path = Path(name).name
    m = _FILENAME_RE.match(stem_path)
    if not m:
        raise ValueError(f"Filename does not match Phase 0 pattern: {stem_path}")

    sku = m.group("sku").upper() if m.group("sku").startswith("PIN-") else m.group("sku")
    if sku.startswith("PIN-"):
        sku = m.group("sku")  # preserve pin casing from file
    elif sku.startswith("LT24-"):
        sku = m.group("sku").upper()
    elif sku.startswith("PAGE-"):
        sku = m.group("sku").upper()
    else:
        sku = m.group("sku")

    if not _SKU_RE.match(sku.upper() if sku.startswith("PIN-") else sku):
        raise ValueError(f"SKU segment looks invalid: {sku}")

    kind = m.group("kind").lower()
    if kind not in VALID_KINDS:
        raise ValueError(f"kind must be ref|test, got {kind}")

    seq = int(m.group("seq"), 10)
    raw_tags = m.group("tags")
    tags: set[str] = set()
    if raw_tags:
        for part in raw_tags.split("__"):
            if not part:
                continue
            tag = part.lower()
            if tag not in VALID_TAGS:
                raise ValueError(f"Unknown tag {tag!r} in {stem_path}")
            tags.add(tag)

    ext = m.group("ext").lower()
    return PhotoName(
        sku=sku,
        kind=kind,
        sequence=seq,
        tags=frozenset(tags),
        extension=ext,
    )


def format_photo_filename(photo: PhotoName) -> str:
    """Rebuild a canonical filename (jpg extension)."""
    tag_parts = "".join(f"__{t}" for t in sorted(photo.tags))
    ext = photo.extension if photo.extension != "jpeg" else "jpg"
    return f"{photo.sku}__{photo.kind}__{photo.sequence:02d}{tag_parts}.{ext}"