"""google/siglip2-base-patch16-224 via transformers (optional [ml] extra)."""

from __future__ import annotations

from pathlib import Path

from PIL import Image

from photo_scan_eval.embeddings.base import EmbeddingModel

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
        with Image.open(path) as im:
            im = im.convert("RGB")
        inputs = self._processor(images=im, return_tensors="pt")
        with self._torch.no_grad():
            outputs = self._model.get_image_features(**inputs)
        vec = outputs.squeeze(0)
        return vec.tolist()