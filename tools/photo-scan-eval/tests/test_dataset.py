import logging
from pathlib import Path

from photo_scan_eval.dataset import iter_photo_files


def test_case_insensitive_extension(tmp_path: Path):
    path = tmp_path / "PIN-TEST-99__ref__01.Jpg"
    path.write_bytes(b"\xff\xd8\xff\xd9")
    records = iter_photo_files(tmp_path)
    assert len(records) == 1
    assert records[0].meta.sku == "PIN-TEST-99"


def test_warns_on_bad_filename(caplog, tmp_path: Path):
    caplog.set_level(logging.WARNING)
    (tmp_path / "not-phase0-name.jpg").write_bytes(b"\xff\xd8\xff\xd9")
    assert iter_photo_files(tmp_path) == []
    assert any("Skipping" in r.message for r in caplog.records)