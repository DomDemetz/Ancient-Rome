"""The water the map draws, for scripts: is this point in the ancient sea?
Reads the built level-7 tiles (public/ground/water), so the answer is what a
visitor sees. Needs shapely and numpy."""

import json
import math
import os

import numpy as np
import shapely

WATER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "ground", "water")
Z = 7


def rings(rs, skip=0):
    out = []
    for r in rs:
        a = np.cumsum(np.asarray(r[skip:], float).reshape(-1, 2), axis=0)
        out.append(a)
    return out


def area(rs):
    """Even-odd rings -> geometry."""
    lines = [shapely.LinearRing(a) for a in rings(rs) if len(a) > 2]
    return shapely.make_valid(shapely.build_area(shapely.union_all(lines))) if lines else shapely.Polygon()


class Water:
    def __init__(self):
        with open(os.path.join(WATER, "index.json")) as f:
            self.ix = json.load(f)
        self.extent = self.ix["extent"][str(Z)]
        self.sea = set(self.ix[str(Z)]["sea"])
        self.file = set(self.ix[str(Z)]["file"])
        self.raw, self.geo = {}, {}

    def tile(self, x, y):
        k = f"{x}_{y}"
        if k not in self.raw:
            self.raw[k] = {"s": 1} if k in self.sea else {}
            if k in self.file:
                with open(os.path.join(WATER, str(Z), k + ".json")) as f:
                    self.raw[k] = json.load(f)
        return self.raw[k]

    def shapes(self, x, y, year):
        """(sea, lakes and rivers) of one tile in tile units."""
        t = self.tile(x, y)
        ps = [(p["box"], next((v for v in p["v"] if v["from"] <= year < v["to"]), None)) for p in t.get("p", [])]
        key = (x, y, tuple(v and v["from"] for _, v in ps))
        if key not in self.geo:
            whole = shapely.box(-256, -256, self.extent + 256, self.extent + 256)
            s = t.get("s")
            sea = whole if s == 1 else area(s) if s else shapely.Polygon()
            for b, v in ps:
                if v:
                    sea = sea.difference(shapely.box(*b)).union(area(v["r"]).intersection(shapely.box(*b)))
            fresh = [area(t["l"])] if t.get("l") else []
            fresh += [shapely.LineString(a) for a in rings(t.get("w", []), 1) if len(a) > 1]
            sea = shapely.make_valid(sea)
            shapely.prepare(sea)
            self.geo[key] = (sea, sea.boundary, shapely.union_all(fresh) if fresh else shapely.Polygon())
        return self.geo[key]

    def locate(self, lon, lat):
        n = 2**Z
        s = math.sin(math.radians(lat))
        gx, gy = (lon + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
        x, y = int(gx), int(gy)
        x0, y0, x1, y1 = self.ix["window"]
        if not (x0 <= x <= x1 and y0 <= y <= y1):
            return None
        km = 40075 * math.cos(math.radians(lat)) / n / self.extent
        return x, y, shapely.Point((gx - x) * self.extent, (gy - y) * self.extent), km

    def out_at_sea(self, lon, lat, year):
        """km from the shore if the point is in the sea, else 0."""
        at = self.locate(lon, lat)
        if not at:
            return 0
        x, y, p, km = at
        sea, shore, _ = self.shapes(x, y, year)
        return shore.distance(p) * km if sea.contains(p) and not shore.is_empty else 0

    def from_water(self, lon, lat, year, enough=15.0):
        """km to the nearest sea, lake or river (within the 3x3 tiles around);
        stops looking once something is nearer than `enough`."""
        at = self.locate(lon, lat)
        if not at:
            return 0
        x, y, p, km = at
        best = 1e9
        for dx in (0, -1, 1):
            for dy in (0, -1, 1):
                q = shapely.Point(p.x - dx * self.extent, p.y - dy * self.extent)
                sea, _, fresh = self.shapes(x + dx, y + dy, year)
                for g in (sea, fresh):
                    if not g.is_empty:
                        best = min(best, g.distance(q) * km)
            if best < enough:
                break
        return best

    def sea_in(self, x0, y0, x1, y1, year):
        """The sea inside a lon/lat box, as lon/lat geometry (empty outside the window)."""
        n = 2**Z
        row = lambda lat: (0.5 - math.log((1 + math.sin(math.radians(lat))) / (1 - math.sin(math.radians(lat)))) / (4 * math.pi)) * n
        c0, _, c1, _ = self.ix["window"]
        out = []
        for x in range(int((x0 + 180) / 360 * n), int((x1 + 180) / 360 * n - 1e-9) + 1):
            for y in range(int(row(y1)), int(row(y0) - 1e-9) + 1):
                if not (c0 <= x <= c1 and self.ix["window"][1] <= y <= self.ix["window"][3]):
                    continue
                sea = self.shapes(x, y, year)[0].intersection(shapely.box(0, 0, self.extent, self.extent))
                out.append(shapely.transform(sea, lambda c, x=x, y=y: np.column_stack((
                    (c[:, 0] / self.extent + x) / n * 360 - 180,
                    np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (c[:, 1] / self.extent + y) / n)))),
                ))))
        return shapely.make_valid(shapely.union_all(out)).intersection(shapely.box(x0, y0, x1, y1)) if out else shapely.Polygon()
