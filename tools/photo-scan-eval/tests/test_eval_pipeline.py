import logging
from pathlib import Path

from PIL import Image

from photo_scan_eval.embeddings.mock import MockEmbeddingModel
from photo_scan_eval.eval_run import run_eval


def _write_rgb(path: Path, color: tuple[int, int, int]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (64, 64), color).save(path, format="JPEG")


def test_run_eval_mock_embeddings(tmp_path: Path):
    ref_a = tmp_path / "PIN-TEST-01__ref__01.jpg"
    ref_b = tmp_path / "PIN-TEST-02__ref__01.jpg"
    test_a = tmp_path / "PIN-TEST-01__test__01.jpg"
    test_b = tmp_path / "PIN-TEST-02__test__01.jpg"
    _write_rgb(ref_a, (200, 10, 10))
    _write_rgb(ref_b, (10, 200, 10))
    _write_rgb(test_a, (200, 10, 10))
    _write_rgb(test_b, (10, 200, 10))

    payload = run_eval(MockEmbeddingModel(), tmp_path)
    assert payload["query_count"] == 2
    assert payload["top1_accuracy"] == 1.0


def test_run_eval_warns_identical_test_ref(caplog, tmp_path: Path):
    caplog.set_level(logging.WARNING)
    ref = tmp_path / "PIN-TEST-01__ref__01.jpg"
    test = tmp_path / "PIN-TEST-01__test__01.jpg"
    _write_rgb(ref, (1, 2, 3))
    ref_bytes = ref.read_bytes()
    test.write_bytes(ref_bytes)
    run_eval(MockEmbeddingModel(), tmp_path)
    assert any("byte-identical" in r.message for r in caplog.records)