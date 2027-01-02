"""Run retrieval evaluation over a photo directory."""

from __future__ import annotations

import hashlib
import json
import logging
from pathlib import Path

from photo_scan_eval.dataset import infer_category, iter_photo_files
from photo_scan_eval.embeddings.base import EmbeddingModel
from photo_scan_eval.metrics import QueryResult, accumulate_accuracy, format_report, rank_skus_by_embedding

logger = logging.getLogger(__name__)


def _file_digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _warn_identical_test_refs(refs, tests) -> None:
    ref_by_digest: dict[str, list] = {}
    for r in refs:
        ref_by_digest.setdefault(_file_digest(r.path), []).append(r)
    for t in tests:
        digest = _file_digest(t.path)
        for ref in ref_by_digest.get(digest, []):
            logger.warning(
                "Test image %s is byte-identical to ref %s (SKU %s); "
                "accuracy may be overstated.",
                t.path.name,
                ref.path.name,
                ref.meta.sku,
            )


def run_eval(model: EmbeddingModel, photos_dir: Path) -> dict:
    records = iter_photo_files(photos_dir)
    refs = [r for r in records if r.meta.kind == "ref"]
    tests = [r for r in records if r.meta.kind == "test"]

    _warn_identical_test_refs(refs, tests)

    ref_vectors: list[tuple[str, list[float]]] = []
    for r in refs:
        vec = model.embed_path(r.path)
        ref_vectors.append((r.meta.sku, vec))

    if not ref_vectors:
        raise ValueError(f"No ref images found under {photos_dir}")

    results: list[QueryResult] = []
    for r in tests:
        if r.meta.is_binder_page:
            # Binder pocket crops are out of scope until grid split lands.
            continue
        query = model.embed_path(r.path)
        ranked = rank_skus_by_embedding(query, ref_vectors)
        results.append(
            QueryResult(
                truth_sku=r.meta.sku,
                ranked_skus=ranked,
                category=infer_category(r.meta),
            )
        )

    report = accumulate_accuracy(results)
    return {
        "model": model.name,
        "photos_dir": str(photos_dir),
        "reference_count": len(refs),
        "query_count": len(results),
        "top1_accuracy": report.top1,
        "top3_accuracy": report.top3,
        "by_category": {
            cat: {"top1": sub.top1, "top3": sub.top3, "queries": sub.total}
            for cat, sub in report.by_category.items()
        },
        "report_text": format_report(report),
    }


def print_eval_summary(payload: dict) -> None:
    print(payload["report_text"])
    print(
        f"model={payload['model']} refs={payload['reference_count']} "
        f"queries={payload['query_count']}"
    )


def write_eval_json(payload: dict, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")