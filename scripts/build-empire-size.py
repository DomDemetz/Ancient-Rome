"""How large the empire was, year by year: the shape drawn on the timeline.

Measures the borders the map itself draws (territories.json), so the timeline
can never tell another story than the map. Run again whenever they change:
    python3 scripts/build-empire-size.py
"""
import json
import math

SRC = "src/data/territories/territories.json"
OUT = "src/data/territories/empire-size.json"
EARTH_KM = 6371.0088


def ring_area(ring):
    """Area on the sphere (Chamberlain and Duquette), in square kilometers."""
    total = 0.0
    for (x1, y1, *_), (x2, y2, *_) in zip(ring, ring[1:] + ring[:1]):
        total += math.radians(x2 - x1) * (2 + math.sin(math.radians(y1)) + math.sin(math.radians(y2)))
    return abs(total) * EARTH_KM**2 / 2


def area(geometry):
    polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
    return sum(ring_area(p[0]) - sum(ring_area(hole) for hole in p[1:]) for p in polygons)


snapshots = sorted(json.load(open(SRC)), key=lambda s: s["year"])
now = {"rome": 0, "eastern-empire": 0}
out = []
for snap in snapshots:
    now[snap["id"]] = 0 if snap["status"] == "lost" else area(snap["boundaries"]["geometry"])
    point = [snap["year"], *(round(size / 1000) for size in now.values())]
    if out and out[-1][0] == point[0]:
        out[-1] = point
    else:
        out.append(point)

# [year, Rome (after 395 the western half), the eastern half], in thousand
# square kilometers, each holding until the next
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print(len(out), "years, peak", max(out, key=lambda p: p[1] + p[2]))
