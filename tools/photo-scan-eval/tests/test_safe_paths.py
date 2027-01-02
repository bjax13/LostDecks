from pathlib import Path

import pytest

from photo_scan_eval.safe_paths import resolve_safe_output_dir


def _fake_repo(tmp_path: Path) -> Path:
    repo = tmp_path / "LostDecks"
    (repo / "frontend/public/pin-images").mkdir(parents=True)
    (repo / "functions").mkdir()
    (repo / "mobile").mkdir()
    return repo


def test_allows_absolute_path_outside_repo(tmp_path: Path):
    repo = _fake_repo(tmp_path)
    out = tmp_path / "safe-output"
    resolved = resolve_safe_output_dir(out, repo)
    assert resolved == out.resolve()


def test_rejects_path_under_frontend_public(tmp_path: Path):
    repo = _fake_repo(tmp_path)
    target = repo / "frontend/public/evil"
    with pytest.raises(ValueError, match="frontend"):
        resolve_safe_output_dir(target, repo)


def test_rejects_parent_traversal_into_frontend(tmp_path: Path):
    repo = _fake_repo(tmp_path)
    nested = repo / "tools/photo-scan-eval/data"
    nested.mkdir(parents=True)
    evil = nested / ".." / ".." / ".." / "frontend" / "public" / "out"
    with pytest.raises(ValueError, match="frontend"):
        resolve_safe_output_dir(evil, repo)


def test_rejects_symlink_into_frontend_public(tmp_path: Path):
    repo = _fake_repo(tmp_path)
    link = repo / "writable-link"
    link.symlink_to((repo / "frontend/public").resolve(), target_is_directory=True)
    with pytest.raises(ValueError, match="frontend"):
        resolve_safe_output_dir(link / "crops", repo)