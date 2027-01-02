from pathlib import Path

import pytest

from photo_scan_eval.binder_csv import EMPTY, parse_binder_csv, sku_for_pocket


def test_parse_binder_csv(tmp_path: Path):
    csv_path = tmp_path / "PAGE-01.csv"
    csv_path.write_text(
        "pocket,sku\n"
        "1,LT24-ELS-01-FOIL\n"
        "2,EMPTY\n"
        "3,UNKNOWN\n"
        "4,LT24-LOP-01-DUN\n"
        "5,LT24-LOP-01-DUN\n"
        "6,LT24-LOP-01-DUN\n"
        "7,LT24-LOP-01-DUN\n"
        "8,LT24-LOP-01-DUN\n"
        "9,LT24-LOP-01-DUN\n",
        encoding="utf-8",
    )
    labels = parse_binder_csv(csv_path)
    assert labels.page_id == "PAGE-01"
    assert sku_for_pocket(labels, 1) == "LT24-ELS-01-FOIL"
    assert sku_for_pocket(labels, 2) is None
    assert labels.pockets[1].sku == EMPTY


def test_parse_binder_csv_missing_pocket(tmp_path: Path):
    csv_path = tmp_path / "PAGE-02.csv"
    csv_path.write_text("pocket,sku\n1,LT24-ELS-01-FOIL\n", encoding="utf-8")
    with pytest.raises(ValueError, match="Missing pockets"):
        parse_binder_csv(csv_path)


def test_parse_binder_csv_case_insensitive_headers(tmp_path: Path):
    csv_path = tmp_path / "PAGE-03.csv"
    rows = "Pocket , SKU\n" + "\n".join(
        f"{i},LT24-ELS-01-FOIL" if i == 1 else f"{i},EMPTY" for i in range(1, 10)
    )
    csv_path.write_text(rows + "\n", encoding="utf-8")
    labels = parse_binder_csv(csv_path)
    assert labels.page_id == "PAGE-03"


def test_parse_binder_csv_rejects_blank_sku(tmp_path: Path):
    csv_path = tmp_path / "PAGE-04.csv"
    csv_path.write_text("pocket,sku\n1,\n", encoding="utf-8")
    with pytest.raises(ValueError, match="blank SKU"):
        parse_binder_csv(csv_path)