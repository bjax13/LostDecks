import pytest

from photo_scan_eval.metrics import (
    QueryResult,
    accumulate_accuracy,
    cosine_similarity,
    rank_skus_by_embedding,
)


def test_cosine_similarity_identical():
    v = [1.0, 0.0, 0.0]
    assert cosine_similarity(v, v) == pytest.approx(1.0)  # type: ignore[name-defined]


def test_rank_skus_best_reference_per_sku():
    refs = [
        ("A", [1.0, 0.0]),
        ("A", [0.5, 0.0]),
        ("B", [0.9, 0.1]),
    ]
    ranked = rank_skus_by_embedding([1.0, 0.0], refs)
    assert ranked[0] == "A"


def test_accumulate_accuracy():
    results = [
        QueryResult("A", ["A", "B"]),
        QueryResult("B", ["A", "B"]),
        QueryResult("C", ["C", "X"]),
    ]
    report = accumulate_accuracy(results)
    assert report.total == 3
    assert report.top1_hits == 2
    assert report.top3_hits == 3
    assert report.top1 == pytest.approx(2 / 3)