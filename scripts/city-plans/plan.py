"""
A city plan: buildings with dates, walls, streets, and how far the houses
reached. rome.py shows how it is used. Shapes are built in meters around the
city's center and stored in degrees.
"""
import json
import math
import re
import sys
from pathlib import Path

import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box, mapping
from shapely.ops import polygonize, unary_union

DATA = Path(__file__).resolve().parents[2] / "src/data"
#: for what stayed in use, or stands
NEVER = 9999


def points(text):
    """"lon lat lon lat ..." as a list of places"""
    n = [float(v) for v in text.split()]
    return list(zip(n[::2], n[1::2]))


def curve(text):
    """A ring through roughly these places, its corners cut round."""
    ring = points(text)
    for _ in range(3):
        ring = [
            (a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t))
            for a, b in zip(ring, ring[1:] + ring[:1])
            for t in (0.75, 0.25)
        ]
    return ring


class Shape:
    """A geometry that knows whether it was surveyed or drawn from dimensions."""

    def __init__(self, g, surveyed=False):
        self.g, self.surveyed = g, surveyed

    def __or__(self, other):
        return Shape(self.g.union(other.g), self.surveyed or other.surveyed)

    def minus(self, other):
        return Shape(self.g.difference(other.g), self.surveyed)

    def grow(self, meters):
        return Shape(self.g.buffer(meters), self.surveyed)


class Plan:
    def __init__(self, id, name, center, years, decay):
        """`years` the plan covers; `decay`: when what is not said to have
        lasted fell into ruin. The OpenStreetMap extracts come from the folder
        given on the command line (fetch.py)."""
        self.id, self.name, self.center, self.years, self.decay = id, name, center, years, decay
        self.kx, self.ky = 111320 * math.cos(math.radians(center[1])), 110950
        self.features, self.labels, self.extent, self.frame = [], [], [], None
        self.major = ()  # names shown first
        self.sea = None
        self.seen = set()  # names of what is only known as it was found, without a date
        self.qids = {}  # of what has no English article
        self.buried = None  # the year that ended it all
        self.rooms = None  # (from, to, lines): the walls inside the houses
        self.grain = 4  # meters: how coarse the outline of the houses may be
        self.elements, self.streets = {}, []
        for part in ("", "-streets", "-water"):
            for e in json.loads((Path(sys.argv[1]) / f"{id}{part}.json").read_text())["elements"]:
                if e["type"] == "node":
                    continue
                if part == "-streets":
                    self.streets.append(e)
                else:
                    self.elements[e["type"][0] + str(e["id"])] = e
        self.articles = json.loads((Path(sys.argv[1]) / f"{id}-articles.json").read_text())

    # -- places ---------------------------------------------------------------
    def meters(self, lon, lat):
        return ((lon - self.center[0]) * self.kx, (lat - self.center[1]) * self.ky)

    def degrees(self, x, y):
        return (round(self.center[0] + x / self.kx, 6), round(self.center[1] + y / self.ky, 6))

    # -- surveyed shapes ------------------------------------------------------
    def _path(self, geometry):
        return [self.meters(c["lon"], c["lat"]) for c in geometry if c]

    def _element(self, id):
        e = self.elements[id]
        if e["type"] == "way":
            path = self._path(e["geometry"])
            if path[0] == path[-1] and len(path) > 3:
                return shapely.make_valid(Polygon(path))
            return LineString(path).buffer(1.2)
        rings = {"outer": [], "inner": []}
        for m in e["members"]:
            path = self._path(m.get("geometry") or [])
            if m["type"] == "way" and len(path) > 1 and (m.get("role") or "outer") in rings:
                rings[m.get("role") or "outer"].append(LineString(path))
        area = {k: unary_union(list(polygonize(unary_union(v)))) for k, v in rings.items() if v}
        # columns and rooms are mapped as holes in a ruin: keep the ground plan whole
        holes = [h for h in shapely.get_parts(area.get("inner", Polygon())) if h.area > 400]
        return area["outer"].difference(unary_union(holes))

    def osm(self, *ids):
        return Shape(unary_union([self._element(i) for i in ids]), surveyed=True)

    def river(self):
        """Every river surface in the extract."""
        ids = [i for i, e in self.elements.items() if (e.get("tags") or {}).get("water") == "river"]
        return self.osm(*ids)

    def coast(self, *parts):
        """The old shore as (points, out), land on its left, and the sea `out`
        meters off it: laid over the map's own coast, which is coarser and has
        today's landfill."""
        paths = [(LineString([self.meters(*c) for c in points]), out) for points, out in parts]
        shore = LineString([c for path, _ in paths for c in path.coords])
        self.sea = shore, unary_union([path.buffer(-out, single_sided=True) for path, out in paths])

    def inland(self, points, meters):
        """The same line, moved to its left."""
        way = LineString([self.meters(*c) for c in points]).parallel_offset(meters, "left", join_style="mitre")
        return [self.degrees(*c) for c in (max(way.geoms, key=lambda g: g.length) if way.geom_type.startswith("Multi") else way).coords]

    def trace(self, names, reach, points, streets=False):
        """The way through `points` (degrees), pulled onto the mapped pieces with
        one of these `names` wherever one is within `reach` meters."""
        want = re.compile(f"({names or '-'})", re.I)
        lines = []
        for e in self.streets if streets else self.elements.values():
            if want.fullmatch((e.get("tags") or {}).get("name", "")):
                for g in [e] if e["type"] == "way" else e["members"]:
                    path = self._path(g.get("geometry") or [])
                    if len(path) > 1:
                        lines.append(LineString(path))
        mapped = MultiLineString(lines)
        way, out = LineString([self.meters(*c) for c in points]), []
        for d in [*range(0, int(way.length), 12), way.length]:
            at = way.interpolate(d)
            if lines and 0 < at.distance(mapped) < reach:
                at = Point(shapely.shortest_line(at, mapped).coords[1])
            out.append((at.x, at.y))
        path = LineString(out).simplify(9 if streets else 2.5)
        if streets:  # cut the corners twice: a street bends, a wall has angles
            for _ in range(2):
                c = list(path.coords)
                cut = [((a[0] * k + b[0] * (4 - k)) / 4, (a[1] * k + b[1] * (4 - k)) / 4) for a, b in zip(c, c[1:]) for k in (3, 1)]
                path = LineString([c[0], *cut[1:-1], c[-1]])
        return [self.degrees(*c) for c in path.coords]

    # -- shapes drawn from published dimensions ---------------------------------
    def _place(self, shape, lon, lat, bearing):
        """`shape` lies with its long axis to the east; turn it to a compass
        bearing (or to that of a mapped piece) and set it down."""
        if isinstance(bearing, str):
            c = list(self._element(bearing).minimum_rotated_rectangle.exterior.coords)
            (ax, ay), (bx, by) = max(zip(c, c[1:]), key=lambda s: math.dist(*s))
            bearing = math.degrees(math.atan2(bx - ax, by - ay))
        x, y = self.meters(lon, lat)
        return Shape(affinity.translate(affinity.rotate(shape, 90 - bearing, origin=(0, 0)), x, y))

    def rect(self, lon, lat, length, width, bearing):
        return self._place(box(-length / 2, -width / 2, length / 2, width / 2), lon, lat, bearing)

    def ellipse(self, lon, lat, length, width, bearing):
        unit = Point(0, 0).buffer(0.5, quad_segs=16)
        return self._place(affinity.scale(unit, length, width, origin=(0, 0)), lon, lat, bearing)

    def circle(self, lon, lat, radius):
        return self._place(Point(0, 0).buffer(radius, quad_segs=8), lon, lat, 90)

    def capsule(self, lon, lat, length, width, bearing):
        """A racetrack: straight at the starting gates, round at the end the bearing points to."""
        r = width / 2
        bend = Point(length / 2 - r, 0).buffer(r, quad_segs=12)
        return self._place(box(-length / 2, -r, length / 2 - r, r).union(bend), lon, lat, bearing)

    def theater(self, lon, lat, diameter, facing):
        """A half circle of seats around the place, the stage building in front."""
        r = diameter / 2
        seats = Point(0, 0).buffer(r, quad_segs=16).intersection(box(-r, -r, 0, r))
        return self._place(seats.union(box(0, -r, diameter * 0.2, r)), lon, lat, facing)

    def poly(self, *points):
        return Shape(Polygon([self.meters(*c) for c in points]))

    def line(self, *points, width=0):
        path = LineString([self.meters(*c) for c in points])
        return Shape(path.buffer(width / 2, cap_style="flat") if width else path)

    # -- content --------------------------------------------------------------
    def add(self, name, latin, kind, start, shape, text="", ruin=None, end=None, wp=None):
        ruin = ruin or (NEVER if kind == "church" else self.decay)
        if end is not None and end <= ruin:
            ruin = NEVER  # it was still in use when it went
        self.features.append((name, latin, kind, start, ruin, end, wp, text, shape))

    def label(self, name, lon, lat, start, end=None):
        self.labels.append([name, lon, lat, start] + ([end] if end else []))

    def settled(self, start, end, *rings):
        """Where houses stood in these years: rings of points in degrees."""
        area = unary_union([shapely.make_valid(Polygon([self.meters(*c) for c in r])) for r in rings])
        self.extent.append((start, end, area.buffer(60).buffer(-60)))

    # -- output ---------------------------------------------------------------
    def _json(self, g, tolerance):
        g = shapely.make_valid(g.simplify(tolerance))
        if g.geom_type == "GeometryCollection":
            g = unary_union([x for x in g.geoms if x.geom_type.endswith("Polygon")])

        def degrees(c):
            return list(self.degrees(*c)) if c and isinstance(c[0], (int, float)) else [degrees(x) for x in c]

        m = mapping(g)
        return {"type": m["type"], "coordinates": degrees(m["coordinates"])}

    def _steps(self, line):
        """A line as its first point and the steps from there, in millionths of a degree."""
        at, out = (0, 0), []
        for c in line.coords:
            here = tuple(round(v * 1e6) for v in self.degrees(*c))
            out += [here[0] - at[0], here[1] - at[1]]
            at = here
        return out

    def _names(self, features):
        """For the search, in names.json: what the atlas has no record of, by city.
        A house with only an address and a side street stay out."""
        rows, known = {}, {f["name"] for f in features if f.get("record")}
        for f, (*_, shape) in zip(features, self.features):
            if f["name"] in known or re.search(r" [IVX]+\.\d+\.\w+$", f["name"]) or (f["kind"] == "street" and not f.get("text")):
                continue
            line = shape.g.geom_type == "LineString"
            at = shape.g.interpolate(0.5, normalized=True) if line else max(shapely.get_parts(shape.g), key=lambda g: g.area).representative_point()
            lon, lat = self.degrees(at.x, at.y)
            rows[f["name"]] = [f["name"], f["latin"], round(lat, 5), round(lon, 5), f["from"], min(f.get("to", 9999) - 1, f.get("ruin", 9999) - 1, self.years[1])]
        path = DATA / "city-plans/names.json"
        names = json.loads(path.read_text()) if path.exists() else {}
        names[self.name] = list(rows.values())
        lines = [f" {json.dumps(k)}: [\n" + ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in v) + "\n ]" for k, v in names.items()]
        path.write_text("{\n" + ",\n".join(lines) + "\n}\n")

    def write(self, river=None):
        records = {}
        knowledge = json.loads((DATA / "knowledge/features.json").read_text())
        for e in json.loads((DATA / "entities/entity-table.json").read_text()):
            if e.get("qid") and (knowledge.get(e["id"]) or {}).get("extract"):
                records.setdefault(e["qid"], e["id"])
        out = []
        for name, latin, kind, start, ruin, end, wp, text, shape in self.features:
            article = self.articles.get(wp) or {}
            if wp and not article:
                sys.exit(f"no article '{wp}' for {name}")
            f = {"name": name, "latin": latin, "kind": kind, "from": start}
            if ruin != NEVER:
                f["ruin"] = ruin
            if end is not None:
                f["to"] = end
            if text:
                f["text"] = text
            if name in self.major:
                f["major"] = 1
            if name in self.seen:
                f["seen"] = 1
            if not shape.surveyed and kind not in ("street", "gate", "garden"):
                f["drawn"] = 1
            if article:
                f["wp"], f["qid"] = article["title"], article["qid"]
            elif name in self.qids:
                f["qid"] = self.qids[name]
            if f.get("qid") in records:
                f["record"] = records[f["qid"]]
            f["area"] = round(shape.g.area)
            f["geometry"] = self._json(shape.g, 0.4)
            out.append(f)
        plan = {
            "id": self.id,
            "name": self.name,
            "years": self.years,
            **({"buried": self.buried} if self.buried else {}),
            "frame": self.frame,
            "river": river and self._json(river.g, 1),
            **({"sea": {"shore": self._json(self.sea[0], 1), "area": self._json(self.sea[1], 1)}} if self.sea else {}),
            "settled": [{"from": a, "to": b, "geometry": self._json(g, self.grain)} for a, b, g in self.extent],
            **({"rooms": {"from": self.rooms[0], "to": self.rooms[1], "lines": [self._steps(r) for r in self.rooms[2]]}} if self.rooms else {}),
            "labels": self.labels,
            "features": out,
        }
        path = DATA / f"city-plans/{self.id}.json"
        path.parent.mkdir(exist_ok=True)
        path.write_text(json.dumps(plan, ensure_ascii=False, separators=(",", ":")) + "\n")
        self._names(out)
        print(f"{path.name}: {len(out)} features, {path.stat().st_size // 1024} KB,",
              sum("record" in f for f in out), "with a record in the atlas")
