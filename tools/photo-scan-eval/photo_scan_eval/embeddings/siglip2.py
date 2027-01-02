"""google/siglip2-base-patch16-224 via transformers (optional [ml] extra)."""

from __future__ import annotations

from pathlib import Path

from photo_scan_eval.embeddings.base import EmbeddingModel
from photo_scan_eval.embeddings.hf_features import siglip_image_feature_vector
from photo_scan_eval.image_io import open_rgb

_MODEL_ID = "google/siglip2-base-patch16-224"


class Siglip2BaseModel(EmbeddingModel):
    name = "siglip2-base"

    def __init__(self) -> None:
        try:
            import torch
            from transformers import AutoImageProcessor, AutoModel
        except ImportError as e:
            raise ImportError(
                "SigLIP 2 requires pip install -e '.[ml]' (torch + transformers)"
            ) from e

        self._torch = torch
        self._processor = AutoImageProcessor.from_pretrained(_MODEL_ID)
        self._model = AutoModel.from_pretrained(_MODEL_ID)
        self._model.eval()

    def embed_path(self, path: Path) -> list[float]:
        im = open_rgb(path)
        inputs = self._processor(images=im, return_tensors="pt")
        with self._torch.no_grad():
            raw = self._model.get_image_features(**inputs)
        vec = siglip_image_feature_vector(raw).squeeze(0)
        return vec.tolist()