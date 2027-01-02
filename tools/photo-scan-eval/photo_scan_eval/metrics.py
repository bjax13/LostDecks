"""Retrieval accuracy metrics for embedding eval."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Iterable


@dataclass
class QueryResult:
    truth_sku: str
    ranked_skus: list[str]
    category: str = "all"


@dataclass
class AccuracyReport:
    total: int = 0
    top1_hits: int = 0
    top3_hits: int = 0
    by_category: dict[str, AccuracyReport] = field(default_factory=dict)

    @property
    def top1(self) -> float:
        return self.top1_hits / self.total if self.total else 0.0

    @property
    def top3(self) -> float:
        return self.top3_hits / self.total if self.total else 0.0


def cosine_similarity(a: list[float] | tuple[float, ...], b: list[float] | tuple[float, ...]) -> float:
    import math

    dot = sum(x * y for x, y in zip(a, b, strict=True))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def rank_skus_by_embedding(
    query: list[float],
    references: Iterable[tuple[str, list[float]]],
) -> list[str]:
    """
    references: (sku, vector) for each reference image; multiple rows per SKU allowed.
    Returns SKUs sorted by best reference score per SKU.
    """
    best: dict[str, float] = {}
    for sku, vec in references:
        score = cosine_similarity(query, vec)
        prev = best.get(sku)
        if prev is None or score > prev:
            best[sku] = score
    return [sku for sku, _ in sorted(best.items(), key=lambda kv: kv[1], reverse=True)]


def accumulate_accuracy(results: Iterable[QueryResult]) -> AccuracyReport:
    root = AccuracyReport()
    for r in results:
        root.total += 1
        if r.ranked_skus and r.ranked_skus[0] == r.truth_sku:
            root.top1_hits += 1
        top3 = r.ranked_skus[:3]
        if r.truth_sku in top3:
            root.top3_hits += 1

        cat = r.category or "all"
        if cat not in root.by_category:
            root.by_category[cat] = AccuracyReport()
        sub = root.by_category[cat]
        sub.total += 1
        if r.ranked_skus and r.ranked_skus[0] == r.truth_sku:
            sub.top1_hits += 1
        if r.truth_sku in r.ranked_skus[:3]:
            sub.top3_hits += 1
    return root


def format_report(report: AccuracyReport, *, prefix: str = "") -> str:
    lines = [
        f"{prefix}queries={report.total} top1={report.top1:.1%} top3={report.top3:.1%}",
    ]
    for cat in sorted(report.by_category):
        sub = report.by_category[cat]
        lines.append(
            f"{prefix}  [{cat}] queries={sub.total} top1={sub.top1:.1%} top3={sub.top3:.1%}"
        )
    return "\n".join(lines)