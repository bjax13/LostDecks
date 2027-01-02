from types import SimpleNamespace

import pytest

from photo_scan_eval.embeddings.hf_features import dinov2_cls_vector, siglip_image_feature_vector


class _Vec:
    def __init__(self, values: list[float]):
        self._values = values

    def squeeze(self, dim: int = 0):
        return self

    def tolist(self) -> list[float]:
        return self._values


class _TensorLike(_Vec):
    pass


class _LHS:
    def __getitem__(self, key):
        assert key == (slice(None), 0, slice(None))
        return _Vec([0.25, 0.5, 0.75])


def test_siglip_tensor_features():
    out = siglip_image_feature_vector(_TensorLike([1.0, 2.0]))
    assert out.tolist() == [1.0, 2.0]


def test_siglip_pooler_output():
    wrapped = SimpleNamespace(pooler_output=_TensorLike([3.0, 4.0]), image_embeds=None)
    out = siglip_image_feature_vector(wrapped)
    assert out.tolist() == [3.0, 4.0]


def test_siglip_image_embeds_fallback():
    wrapped = SimpleNamespace(pooler_output=None, image_embeds=_TensorLike([5.0, 6.0]))
    out = siglip_image_feature_vector(wrapped)
    assert out.tolist() == [5.0, 6.0]


def test_dinov2_cls_vector():
    model_out = SimpleNamespace(last_hidden_state=_LHS())
    out = dinov2_cls_vector(model_out)
    assert out.tolist() == [0.25, 0.5, 0.75]


def test_dinov2_missing_hidden_state():
    with pytest.raises(TypeError, match="last_hidden_state"):
        dinov2_cls_vector(SimpleNamespace())