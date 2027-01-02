"""Normalize Hugging Face model outputs to embedding vectors (transformers 4.x / 5.x)."""

from __future__ import annotations

from typing import Any


def _as_tensor(features: Any):
    try:
        import torch
    except ImportError:
        torch = None  # type: ignore[assignment]

    if torch is not None and isinstance(features, torch.Tensor):
        return features
    if hasattr(features, "squeeze") and hasattr(features, "tolist"):
        return features
    raise TypeError(f"Expected a tensor-like image feature, got {type(features)!r}")


def siglip_image_feature_vector(features: Any):
    """
    `get_image_features()` returns a tensor in transformers 4.x and a
    `BaseModelOutputWithPooling` in 5.x.
    """
    if hasattr(features, "pooler_output") or hasattr(features, "image_embeds"):
        pooler = getattr(features, "pooler_output", None)
        if pooler is not None:
            return _as_tensor(pooler)
        image_embeds = getattr(features, "image_embeds", None)
        if image_embeds is not None:
            return _as_tensor(image_embeds)
    return _as_tensor(features)


def dinov2_cls_vector(model_output: Any):
    """CLS token from DINOv2 `AutoModel` forward output."""
    if not hasattr(model_output, "last_hidden_state"):
        raise TypeError(
            f"Expected ModelOutput with last_hidden_state, got {type(model_output)!r}"
        )
    lhs = model_output.last_hidden_state
    return lhs[:, 0, :].squeeze(0)