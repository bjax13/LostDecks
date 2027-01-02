from pathlib import Path

import pytest

from photo_scan_eval.image_io import open_rgb


def test_heic_requires_decoder(tmp_path: Path):
    heic = tmp_path / "PIN-TEST-01__ref__01.heic"
    heic.write_bytes(b"not-a-real-heic")
    with pytest.raises(ImportError, match="pillow-heif"):
        open_rgb(heic)