import pytest

from photo_scan_eval.naming import format_photo_filename, parse_photo_filename, PhotoName


@pytest.mark.parametrize(
    "name,sku,kind,seq,tags",
    [
        ("PIN-KROG-05__ref__01.jpg", "PIN-KROG-05", "ref", 1, frozenset()),
        ("LT24-ELS-01-FOIL__test__02__sleeve.jpg", "LT24-ELS-01-FOIL", "test", 2, frozenset({"sleeve"})),
        ("PAGE-01__test__01__binder.jpg", "PAGE-01", "test", 1, frozenset({"binder"})),
        ("PAGE-01__test__02__binder__glare.jpg", "PAGE-01", "test", 2, frozenset({"binder", "glare"})),
    ],
)
def test_parse_photo_filename(name, sku, kind, seq, tags):
    meta = parse_photo_filename(name)
    assert meta.sku == sku
    assert meta.kind == kind
    assert meta.sequence == seq
    assert meta.tags == tags


def test_parse_rejects_bad_pattern():
    with pytest.raises(ValueError):
        parse_photo_filename("not-a-valid-name.jpg")


def test_roundtrip_format():
    meta = PhotoName("PIN-CPS2-13", "test", 3, frozenset({"glare"}), "jpg")
    assert parse_photo_filename(format_photo_filename(meta)).sku == meta.sku