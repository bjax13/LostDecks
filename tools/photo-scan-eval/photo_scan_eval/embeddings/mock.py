"""Deterministic embeddings from file bytes (CI / pipeline checks)."""

from __future__ import annotations

import hashlib
import struct
from pathlib import Path

from photo_scan_eval.embeddings.base import EmbeddingModel

_DIM = 32


class MockEmbeddingModel(EmbeddingModel):
    name = "mock"

    def embed_path(self, path: Path) -> list[float]:
        data = path.read_bytes()
        digest = hashlib.sha256(data).digest()
        floats: list[float] = []
        for i in range(_DIM):
            chunk = digest[i * 2 : i * 2 + 4]
            if len(chunk) < 4:
                chunk = (chunk + digest)[:4]
            (val,) = struct.unpack(">I", chunk.ljust(4, b"\0")[:4])
            floats.append((val / 2**32) * 2 - 1)
        return floats