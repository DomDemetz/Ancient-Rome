#!/usr/bin/env python3
"""
Land colors for the relief: what grows there, not what was built there.

Natural Earth II (public domain) paints potential vegetation "with little
human influence" — the right base for a map of antiquity. Its colors are
mapped onto the atlas palette by aridity (olive forest -> umber steppe ->
sand) and saved as one small web-mercator texture; relief.ts lights it.

Run: python3 scripts/build-ground-tint.py <dir with NE2_LR_LC.tif, ne_50m_land.json>
"""
import json
import os
import sys

import numpy as np
import rasterio
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "ground", "tint.webp")
W, H, N = 5400, 2700, 1024
# aridity -> color
RAMP = [
    (0.00, (62, 70, 48)),  # closed forest
    (0.35, (78, 80, 54)),  # open woodland
    (0.62, (104, 93, 62)),  # steppe
    (0.85, (128, 108, 74)),  # semi-desert
    (1.00, (142, 120, 84)),  # desert
]
ICE = (150, 152, 150)

src = sys.argv[1]
with rasterio.open(os.path.join(src, "NE2_LR_LC.tif")) as r:
    a = r.read(out_shape=(3, H, W), resampling=rasterio.enums.Resampling.average)
a = np.moveaxis(a, 0, -1).astype("f4")
with open(os.path.join(src, "ne_50m_land.json")) as f:
    shapes = [x["geometry"] for x in json.load(f)["features"]]
land = rasterize(shapes, (H, W), transform=from_bounds(-180, -90, 180, 90, W, H)).astype(bool)
land = nd.binary_erosion(land, iterations=1) & (a.min(-1) < 250)
# carry the land colors out to sea, or every coast would fade to white
i = nd.distance_transform_edt(~land, return_distances=False, return_indices=True)
a = a[i[0], i[1]]
a = np.stack([nd.gaussian_filter(a[..., k], 2.5, mode=("nearest", "wrap")) for k in range(3)], -1)

red, green, blue = a[..., 0], a[..., 1], a[..., 2]
arid = np.clip((red - green + 62) / 92, 0, 1)
stops = [s for s, _ in RAMP]
color = np.stack([np.interp(arid, stops, [c[k] for _, c in RAMP]) for k in range(3)], -1)
ice = np.clip((blue - red + 2) / 18, 0, 1) * np.clip((a.min(-1) - 185) / 35, 0, 1)
color = color * (1 - ice[..., None]) + np.array(ICE) * ice[..., None]

v = (np.arange(N) + 0.5) / N
lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * v))))
yy, xx = np.meshgrid((90 - lat) / 180 * H - 0.5, v * W - 0.5, indexing="ij")
m = np.stack([nd.map_coordinates(color[..., k], [yy, xx], order=1, mode="nearest") for k in range(3)], -1)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
Image.fromarray(m.clip(0, 255).round().astype("u1")).save(OUT, quality=92, method=6)
print(OUT, os.path.getsize(OUT) // 1024, "KB")
