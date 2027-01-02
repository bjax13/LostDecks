"""Catalog re-crop integration test (read-only on public pin WebPs)."""

from pathlib import Path

from photo_scan_eval.recrop_pins import load_catalog_pin_ids, recrop_catalog_pins

REPO_ROOT = Path(__file__).resolve().parents[3]


def test_load_catalog_pin_ids():
    ids = load_catalog_pin_ids(REPO_ROOT)
    assert "PIN-CPS1-01" in ids
    assert len(ids) == 20


def test_recrop_catalog_pins_writes_jpegs(tmp_path: Path):
    written = recrop_catalog_pins(REPO_ROOT, out_dir=tmp_path, size=128)
    assert len(written) == 20
    assert all(p.suffix == ".jpg" for p in written)
    assert (tmp_path / "PIN-CPS1-01__ref__01.jpg").is_file()