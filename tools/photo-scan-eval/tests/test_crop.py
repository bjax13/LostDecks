import numpy as np
from PIL import Image

from photo_scan_eval.crop import tight_content_bbox, tight_square_crop_image


def test_tight_content_bbox_finds_rectangle():
    img = Image.new("RGB", (100, 80), (250, 250, 250))
    arr = np.array(img)
    arr[20:60, 30:70, :] = (40, 80, 120)
    bbox = tight_content_bbox(arr, threshold=20.0)
    left, top, right, bottom = bbox
    assert left <= 30
    assert top <= 20
    assert right >= 70
    assert bottom >= 60


def test_tight_square_crop_returns_square():
    img = Image.new("RGB", (120, 90), (255, 255, 255))
    pixels = img.load()
    for y in range(30, 70):
        for x in range(40, 90):
            pixels[x, y] = (10, 10, 10)
    out = tight_square_crop_image(img)
    assert out.size[0] == out.size[1]
    assert out.size[0] > 0