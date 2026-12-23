#!/usr/bin/env python3
"""
Sites known only to a map square.

Where the Barrington Atlas could not place a site, Pleiades records the square
of its map grid ("rough" precision) and gives the square's center as the
coordinate: "Aqueduct near Patara" stands at 36.25, 29.25, in the open sea.
Drawn as a dot, that is a claim nobody made.

Such a site moves to the middle of the LAND in its square, several in one
square are spread out so that each can be clicked, and `within` says how many
km the true spot may be away. The map draws it as a hollow ring and the popup
says so. A site whose square holds no land at all has a wrong coordinate, not a
rough one: `within` is 0 and map and search leave it out.

Other sites stand at the middle of all they link to (ingest-pleiades-extent.py).
They stay where they are, but as rings; where that extent is wider than any map
square the point says nothing and is left out too.

Run: python3 scripts/place-grid-squares.py places      after build-entities.py
     python3 scripts/place-grid-squares.py entities    after build-entity-table.py
(both wired into build-data.sh; a second run changes nothing; needs shapely)
"""

import json
import math
import os
import sys
from collections import defaultdict

try:
    import shapely
except ImportError:
    sys.exit("place-grid-squares.py needs shapely: python3 -m pip install shapely numpy")

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))
from ancient_water import Water
from atomic_json import dump_atomic

DATA = os.path.join(HERE, "..", "src", "data")
YEAR = 100  # Rome's coast: nearly all of these sites are Roman


def square(v):
    """How wide the grid square is that this value is the middle of, or None."""
    f = round(v % 1, 6)
    if f in (0.25, 0.75):
        return 0.5
    if f in (0.5, 0):  # 0: two half-degree squares taken together
        return 1.0
    if f in (0.125, 0.375, 0.625, 0.875):
        return 0.25
    return None


def is_rough(e, from_pleiades):
    if e.get("lat") is None or "within" in e or not from_pleiades:
        return False
    return square(e["lat"]) is not None and square(e["lng"]) is not None


with open(os.path.join(DATA, "registry", "pleiades-extent.json")) as _h:
    EXTENT = json.load(_h)


def ring_extents(rows):
    """rows: [(Pleiades id, record)]: sites at the middle of an extent, not at a place."""
    n = 0
    for pid, e in rows:
        km = EXTENT.get(pid)
        if km is not None and "within" not in e and e.get("lat") is not None:
            e["within"] = max(5, 5 * round(km / 5)) if km <= 75 else 0
            e.pop("near", None)
            n += 1
    print(f"  {n} at the middle of an extent")


def km_between(a, b):
    return math.hypot((a[0] - b[0]) * 111.2 * math.cos(math.radians((a[1] + b[1]) / 2)), (a[1] - b[1]) * 111.2)


def spots(water, lng, lat, n):
    """n places for n sites of one square: [(lng, lat, km the truth may be off)]."""
    w, h = square(lng) / 2, square(lat) / 2
    around = (lng - w, lat - h, lng + w, lat + h)
    land = shapely.box(*around).difference(water.sea_in(*around, YEAR))
    parts = [p for p in shapely.get_parts(shapely.make_valid(land)) if p.geom_type == "Polygon" and p.area > 1e-5]
    if not parts:
        return [(lng, lat, 0)] * n
    land = shapely.union_all(parts)
    mid = land.centroid
    if not land.contains(mid):  # a bent shore: the middle of its widest piece
        mid = shapely.get_point(shapely.maximum_inscribed_circle(max(parts, key=lambda p: p.area)), 0)
    kx = math.cos(math.radians(lat))
    inner = land.buffer(-0.02) if land.area > 0.01 else land
    # rings of a hexagonal grid around the middle, ~4 km apart, on land only
    step, out = 4 / 111.2, [(mid.x, mid.y)]
    cand = []
    for i in range(-14, 15):
        for j in range(-14, 15):
            x, y = (i + j / 2) * step / kx, j * step * 0.866
            if (i, j) != (0, 0):
                cand.append((math.hypot(x * kx, y), mid.x + x, mid.y + y))
    cand.sort()
    out += [(x, y) for _, x, y in cand if inner.contains(shapely.Point(x, y))]
    while len(out) < n:  # a sliver of land with a crowd on it
        out = out + out
    corners = shapely.get_coordinates(land)
    done = []
    for x, y in out[:n]:
        far = max(km_between((x, y), c) for c in corners)
        done.append((round(x, 4), round(y, 4), max(5, 5 * round(far / 5))))
    return done


def settle(rows, others=()):
    """rows: [(sort key, record)] -> moves the records, returns counts.
    `others` are records settled before: their spots stay theirs."""
    water = Water()
    groups = defaultdict(list)
    for key, e in rows:
        groups[e["lng"], e["lat"]].append((key, e))
    off = 0
    for (lng, lat), members in groups.items():
        members.sort(key=lambda m: m[0])
        w, h = square(lng) / 2, square(lat) / 2
        first = sum(abs(o["lng"] - lng) < w and abs(o["lat"] - lat) < h for o in others)
        for (_, e), (x, y, km) in zip(members, spots(water, lng, lat, first + len(members))[first:]):
            e["lng"], e["lat"], e["within"] = x, y, km
            e.pop("near", None)  # "42 km NE of Londinium" would be made up
            off += km == 0
    return sum(len(m) for m in groups.values()), len(groups), off


def places():
    files = {f: os.path.join(DATA, "places", f) for f in ("places.json", "places-core.json", "places-detail.json")}
    data = {}
    for f, p in files.items():
        with open(p) as h:
            data[f] = json.load(h)
    for d in data.values():
        ring_extents([(e["id"][3:], e) for e in d if e["id"].startswith("pl-")])
    rows = [(e["id"], e) for e in data["places.json"] if is_rough(e, e["id"].startswith(("pl-", "wd-")))]
    print("places: {} sites in {} squares, {} without land".format(*settle(rows)))
    moved = {i: e for i, e in rows}
    for f in ("places-core.json", "places-detail.json"):
        for e in data[f]:
            if e["id"] in moved:
                m = moved[e["id"]]
                e["lat"], e["lng"], e["within"] = m["lat"], m["lng"], m["within"]
                e.pop("near", None)
        data[f] = [e for e in data[f] if e.get("within") != 0]  # what the browser gets
    for f, p in files.items():
        dump_atomic(data[f], p, ensure_ascii=False, separators=(",", ":"))
        with open(p, "a") as h:
            h.write("\n")


def entities():
    p = os.path.join(DATA, "entities", "entity-table.json")
    with open(p) as h:
        table = json.load(h)
    from_pleiades = lambda k: k.startswith(("pleiades:", "building:", "place:pl-", "religion:")) or (k.startswith("mine:") and k[5:].isdigit())
    own = [((e.get("provenance") or {}).get("coords") or "").split(":") for e in table]
    ring_extents([(k[1], e) for k, e in zip(own, table)
                  if len(k) == 2 and k[0] in ("pleiades", "building", "mine", "religion") and e["kind"] != "battle"])
    rows = [(e["id"], e) for e in table if e["kind"] != "battle" and is_rough(e, from_pleiades((e.get("provenance") or {}).get("coords") or ""))]
    with open(os.path.join(DATA, "places", "places.json")) as h:
        settled = [e for e in json.load(h) if e.get("within")]
    print("entities: {} sites in {} squares, {} without land".format(*settle(rows, settled)))
    dump_atomic(table, p, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    {"places": places, "entities": entities}[sys.argv[1]]()
