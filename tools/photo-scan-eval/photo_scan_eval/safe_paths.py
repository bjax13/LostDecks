"""Guardrails for harness write paths (never mutate app trees)."""

from __future__ import annotations

from pathlib import Path

_FORBIDDEN_UNDER_REPO = ("frontend", "functions", "mobile")


def _is_under(child: Path, parent: Path) -> bool:
    try:
        child.relative_to(parent)
        return True
    except ValueError:
        return False


def resolve_safe_output_dir(out_dir: Path, repo_root: Path) -> Path:
    """
    Resolve ``out_dir`` with symlinks followed. Refuse paths inside
    ``frontend/``, ``functions/``, or ``mobile/`` under ``repo_root``.
    """
    repo = repo_root.expanduser().resolve()
    resolved = out_dir.expanduser().resolve()

    for name in _FORBIDDEN_UNDER_REPO:
        guard = (repo / name).resolve()
        if _is_under(resolved, guard):
            raise ValueError(
                f"Refusing --out-dir {out_dir!s}: resolved path {resolved} lies inside "
                f"{guard} (app code must not be modified by this harness)."
            )
    return resolved