#!/usr/bin/env python3
"""
Let every territory reach its own coast.

The borders were drawn coarsely, then cut to a modern coastline: along the
shore they fell short by up to 20 km (Ephesus, Mycale) and left islands like
Samos unclaimed. The map now draws the ancient sea ABOVE the fills
(WaterGround), so a fill may safely run out to sea and the sea decides where
it ends. This gives every snapshot
  - the strips between its border and the sea (a morphological closing: gaps
    up to 2 x GAP wide close, frontiers on land do not move),
  - small islands within REACH that no other polity holds that year, and from
    133 BC (Asia is Rome's) on the islands within reach of those; from Egypt's
    fall to the Vandals (30 BC - AD 430) on across up to 100 km of Mediterranean,
  - a skirt of open sea, so border strokes run under water.

The other polities get the same, after Rome: where both could claim a strip,
the older, curated claim stands.

Runs after clip-to-land.py, on the clipped shapes only: a second run
would let every state grow by another belt of islands, so it is refused.
Run: python3 scripts/extend-to-sea.py <water input dir> territories [rome+117]
     python3 scripts/extend-to-sea.py <water input dir> empires [<id>]
     (the input dir of build-water-tiles.py; a name tries just that shape)
Then: npx tsx scripts/pack-shapes.ts
"""
import json
import os
import pickle
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely
from shapely import box, make_valid, union_all
from shapely.geometry import shape

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "src", "data")
# all distances in web-mercator degrees: 0.1 = 8.5 km at 40 N, 7 km at 50 N
GAP = 0.11
REACH = 0.45
SKIRT = 0.12
VIEW = (-30, 0, 75, 67)

SEA = LAND = TREE = None


def warp(g):
    """lon/lat -> web mercator in degrees, where a circle stays a circle."""
    return shapely.transform(g, lambda c: np.column_stack((c[:, 0], np.degrees(np.arcsinh(np.tan(np.radians(c[:, 1])))))))


def unwarp(g):
    return shapely.transform(g, lambda c: np.column_stack((c[:, 0], np.degrees(np.arctan(np.sinh(np.radians(c[:, 1])))))))


def solid(g):
    g = g if g.is_valid else make_valid(g)
    return union_all([p for p in shapely.get_parts(shapely.get_parts([g])) if p.geom_type == "Polygon"])


MARE = warp(box(-5.5, 30, 36.6, 45.9))  # the Mediterranean


def load_sea(src):
    cache = os.path.join(src, "sea-merged.pickle")
    if os.path.exists(cache):
        with open(cache, "rb") as f:
            return pickle.load(f)
    with open(os.path.join(src, "water-split.pickle"), "rb") as f:
        base = pickle.load(f)["base4"]
    # tiles hold 0..1 mercator; y runs south
    f = lambda c: np.column_stack((c[:, 0] * 360 - 180, 180 - c[:, 1] * 360))
    sea = [shapely.simplify(shapely.transform(g, f), 0.003) for gs in base.values() for g in gs]
    b = warp(box(*VIEW))
    sea = solid(shapely.simplify(union_all([solid(g) for g in sea]).intersection(b), 0.006))
    with open(cache, "wb") as f:
        pickle.dump(sea, f)
    return sea


def init(sea):
    global SEA, LAND, TREE
    SEA = sea
    LAND = [p for p in shapely.get_parts(warp(box(*VIEW)).difference(sea))]
    TREE = shapely.STRtree(LAND)


def extend(job):
    key, geometry, others, hops, mare = job
    t = solid(warp(shape(geometry)))
    far = max(REACH, 1.2 if mare else 0)
    near = t.buffer(REACH, quad_segs=2).bounds
    b = t.buffer(hops * far + SKIRT, quad_segs=2).bounds
    sea = make_valid(shapely.clip_by_rect(SEA, b[0] - GAP, b[1] - GAP, b[2] + GAP, b[3] + GAP))
    # gaps lie along the territory's own shore: no need to close the whole sea
    wet = union_all([t, make_valid(shapely.clip_by_rect(sea, near[0], near[1], near[2], near[3]))])
    closed = wet.buffer(GAP, quad_segs=4).buffer(-GAP, quad_segs=4)
    gaps = [p for p in shapely.get_parts(closed.difference(wet)) if p.area > 1e-6]
    others = solid(union_all([solid(warp(shape(o))) for o in others])) if others else None
    kept = []
    for p in gaps:
        # shore strips touch the territory; someone else's headland does not
        if p.distance(t) < 1e-4:
            kept.append(p)
    held, seen = t, set()
    for _ in range(hops):  # from island to island, as the ships went
        found = []
        for i in TREE.query(held.buffer(far, quad_segs=2), predicate="intersects"):
            isle = LAND[i]
            if i in seen or isle.area >= 0.5:
                continue
            if isle.distance(held) >= 0.8 * (far if MARE.contains(isle) else REACH):
                continue
            seen.add(i)
            # an island it already half covers is its island
            if isle.area < 0.12 or isle.intersection(t).area > 0.3 * isle.area:
                if others is None or others.intersection(isle).area < 0.5 * isle.area:
                    found.append(isle)
        if not found:
            break
        kept += found
        held = union_all(found)
    if others is not None:
        kept = [p for p in (k.difference(others) for k in kept) if not p.is_empty]
    own = solid(union_all([t, *kept]).buffer(1e-3, quad_segs=1).buffer(-1e-3, quad_segs=1))
    # the skirt ends in open water where nobody sees it: a rough edge will do
    skirt = solid(shapely.simplify(own.buffer(SKIRT, quad_segs=2), 0.04)).intersection(sea)
    if others is not None:
        skirt = skirt.difference(others.difference(sea))
    out = union_all([own, skirt]).buffer(2e-3, quad_segs=1).buffer(-2e-3, quad_segs=1)
    out = solid(shapely.simplify(out, 0.008))
    out = shapely.MultiPolygon([shapely.Polygon(p.exterior, [h for h in p.interiors if shapely.Polygon(h).area > 2e-3]) for p in shapely.get_parts(out) if p.area > 2e-4 or p.intersects(t)])
    g = shapely.set_precision(unwarp(out), 0.001)
    if g.is_empty:  # a city-state smaller than the rounding
        return key, geometry, 0.0
    return key, json.loads(shapely.to_geojson(g)), float(own.area - t.area)


def trim(c):
    return [round(c[0], 3), round(c[1], 3)] if isinstance(c[0], (int, float)) else [trim(x) for x in c]


def bounds(geometry):
    return box(*warp(box(*shape(geometry).bounds)).bounds)


def in_force(snaps, who, year):
    """The snapshot of `who` that the map shows in `year`, unless it is lost."""
    s = max((q for q in snaps if q["id"] == who and q["year"] <= year), key=lambda q: q["year"], default=None)
    return s if s and s["status"] != "lost" else None


def territory_jobs(snaps, empires):
    """Rome against its neighbors of that year and its own other half."""
    boxes = [bounds(e["geometry"]) for e in empires]
    for i, s in enumerate(snaps):
        reach = bounds(s["boundaries"]["geometry"]).buffer(4 * REACH)
        rivals = [e["geometry"] for e, b in zip(empires, boxes) if e["from"] <= s["year"] <= e["to"] and b.intersects(reach)]
        halves = [in_force(snaps, who, s["year"]) for who in {q["id"] for q in snaps} - {s["id"]}]
        # a sea power held the outer Aegean isles too; a young republic did not
        yield i, s["boundaries"]["geometry"], rivals + [h["boundaries"]["geometry"] for h in halves if h], 4 if s["year"] > -133 else 1, -30 <= s["year"] < 430


def empire_jobs(empires, snaps):
    """Each polity against all others of its time; Rome's claims come first."""
    boxes = [bounds(e["geometry"]) for e in empires]
    tree = shapely.STRtree(boxes)
    roman = {i: bounds(s["boundaries"]["geometry"]) for i, s in enumerate(snaps)}
    view = warp(box(*VIEW))
    at = {id(s): i for i, s in enumerate(snaps)}
    for i, e in enumerate(empires):
        if not boxes[i].intersects(view):
            continue
        reach = boxes[i].buffer(REACH)
        rivals = [empires[k] for k in tree.query(reach, predicate="intersects") if k != i]
        near = [r["geometry"] for r in rivals if r["from"] <= e["to"] and r["to"] >= e["from"]]
        held = {id(h): h for y in (e["from"], (e["from"] + e["to"]) // 2, e["to"]) for who in {q["id"] for q in snaps} if (h := in_force(snaps, who, y))}
        near += [h["boundaries"]["geometry"] for h in held.values() if roman[at[id(h)]].intersects(reach)]
        yield i, e["geometry"], near, 1, False


def main(src, what, only=None):
    t0 = time.time()
    sea = load_sea(src)
    paths = {k: os.path.join(DATA, k, f"{k}.json") for k in ("territories", "empires")}
    data = {}
    for k, p in paths.items():
        with open(p) as f:
            data[k] = json.load(f)
    snaps = data["territories"]
    empires = [e for e in data["empires"] if e["to"] >= -800 and e["from"] <= 1500]
    if what == "territories":
        holders = [s["boundaries"] for s in snaps]
        jobs = list(territory_jobs(snaps, empires))
    else:
        holders = empires
        jobs = list(empire_jobs(empires, snaps))
    print(f"{time.time() - t0:4.0f}s {len(jobs)} shapes", flush=True)
    if only:
        jobs = [j for j in jobs if (snaps[j[0]]["id"] + format(snaps[j[0]]["year"], "+d") if what == "territories" else empires[j[0]]["id"]) == only]
    # clipped shapes hold about 1 % sea, extended ones 9 % and more
    some = [solid(warp(shape(g))) for _, g, *_ in jobs[:: len(jobs) // 60 + 1]]
    if np.percentile([sea.intersection(g).area / g.area for g in some if g.distance(sea) == 0], 25) > 0.05:
        sys.exit(f"{what} already run out to sea: restore the clipped shapes first")
    # the same shape among the same rivals is computed once
    first, same = {}, {}
    for i, *job in jobs:
        same[i] = first.setdefault(json.dumps(job), i)
    todo = [j for j in jobs if same[j[0]] == j[0]]
    todo.sort(key=lambda j: -len(json.dumps(j[1])))  # big ones first, or the last worker finishes alone
    before, done, gained = os.path.getsize(paths[what]), {}, []
    with ProcessPoolExecutor(int(os.environ.get("WORKERS", "6")), initializer=init, initargs=(sea,)) as ex:
        for i, g, more in ex.map(extend, todo, chunksize=2):
            g["coordinates"] = trim(g["coordinates"])
            done[i] = g
            gained.append(more)
            if len(done) % (len(todo) // 8 + 1) == 0:
                print(f"{time.time() - t0:4.0f}s {len(done)} of {len(todo)}", flush=True)
    if only:
        print(f"{only}: +{gained[0]:.2f}, {shapely.get_num_coordinates(shape(g))} points")
        return
    for i, k in same.items():
        holders[i]["geometry"] = done[k]
    with open(paths[what], "w") as f:
        json.dump(data[what], f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"{time.time() - t0:4.0f}s {what}: {before // 1024} -> {os.path.getsize(paths[what]) // 1024} KB, land gained: median {np.median(gained):.2f}, max {max(gained):.2f} square degrees")


if __name__ == "__main__":
    main(*sys.argv[1:4])
