"""Embedding model interface."""

from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path


class EmbeddingModel(ABC):
    name: str

    @abstractmethod
    def embed_path(self, path: Path) -> list[float]:
        raise NotImplementedError


def get_model(model_id: str) -> EmbeddingModel:
    mid = model_id.strip().lower()
    if mid in ("mock", "mock-embedding"):
        from photo_scan_eval.embeddings.mock import MockEmbeddingModel

        return MockEmbeddingModel()
    if mid in ("dinov2-small", "dinov2"):
        from photo_scan_eval.embeddings.dinov2 import Dinov2SmallModel

        return Dinov2SmallModel()
    if mid in ("siglip2-base", "siglip2", "siglip2-base-patch16-224"):
        from photo_scan_eval.embeddings.siglip2 import Siglip2BaseModel

        return Siglip2BaseModel()
    raise ValueError(f"Unknown model id: {model_id!r}")