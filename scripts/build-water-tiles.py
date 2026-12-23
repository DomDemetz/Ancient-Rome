#!/usr/bin/env python3
"""
The water of the atlas, as small vector tiles: the ANCIENT coast by period,
the lakes Rome knew (Fucinus and Copais, no reservoirs) and the rivers.

Sources (see DATA-SOURCES.md):
  - AWMC geodata, open water (ODbL). `open_water_osm_edits` = OpenStreetMap
    coast corrected to antiquity (Ravenna's lagoons, no modern Po delta, the
    Malian gulf at Thermopylae...), detailed, used inside WINDOW.
    `openwater_base` = the same idea at 1:1M for the rest of Afro-Eurasia.
    `<period>_open_water` = water that existed in that period only.
    `inland-water-osm`, `awmc-osm-rivers` = lakes and ranked rivers.
  - rivers-close.json: the Tiber as it runs today (OpenStreetMap, ODbL), and at
    its mouth as it ran before 1557.
  - old-shores.json: where the beach was, better known than in the sources.
    Land on the left.
  - DARE water (already in the repo): the great rivers, for the overview.
  - Natural Earth (public domain) beyond all of them.

Output: public/ground/water/{level}/{x}_{y}.json, web-mercator tiles
  { "s": 1 | [ring...],            sea (1 = the whole tile), even-odd filled
    "p": [{"box":[x0,y0,x1,y1],    where the coast moved: inside the box, the
           "v":[{"from","to","r"}]}],   variant with from <= year < to replaces s
    "l": [ring...],                lakes
    "w": [[rank, x0,y0,dx,dy...]]} rivers; 0 great, 1 regional, 2 minor
  All coordinates are tile units (EXTENT per tile), delta-coded.
  index.json lists per level the tiles that are all sea and those with a
  file; anything unlisted is dry land.

Run: python3 scripts/build-water-tiles.py <input dir>  (see scripts/README.md)
     (first run reads and splits the sources, ~1 min, and caches that)
"""
import glob
import json
import math
import os
import pickle
import shutil
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pyogrio
import shapely
from shapely import box, clip_by_rect, line_merge, make_valid, union_all

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "ground", "water")
WINDOW = (-15.0, 10.0, 65.0, 63.0)  # lon/lat: where the detailed level exists
LEVELS = {2: (4096, 5), 4: (4096, 2), 7: (8192, 1.5)}  # level: (extent, tolerance in units)
WORKERS = int(os.environ.get("WORKERS", "6"))
BUFFER = 1 / 32  # of a tile: room for shoreline strokes that must not show the tile edge

# AWMC period bounds: archaic to 490 BC, classical to 330, hellenistic to 30,
# roman to AD 300, late to 640. A silting coast only ever moves seaward, so a
# bay drawn for one period also existed in every earlier one the source leaves
# blank; the earliest patch therefore reaches back to the start of the timeline.
START, END = -100000, 100000
# (place, from, to, file, a point inside the bay's bounding box)
EPHESUS, MILETUS = (27.33, 37.98), (27.33, 37.55)
PATCHES = [
    ("ephesus", START, -490, "archaic", EPHESUS),
    ("ephesus", -490, -330, "classical", EPHESUS),
    ("ephesus", -330, -30, "hellenistic", EPHESUS),
    ("ephesus", -30, 300, "roman", EPHESUS),
    ("miletus", START, -490, "archaic", MILETUS),
    ("miletus", -490, -330, "classical", MILETUS),
    ("miletus", -330, -30, "hellenistic", MILETUS),
    ("miletus", -30, 300, "roman", MILETUS),
    ("pella", START, -330, "classical", (22.7, 40.6)),
    ("oiniadai", START, -330, "classical", (21.2, 38.4)),
    ("utica", START, -30, "hellenistic", (10.2, 37.0)),
    ("utica", -30, 640, "late", (10.2, 37.0)),
    ("flanders", 300, 640, "late", (3.0, 51.2)),
    ("gulf-head", START, 640, "late", (49.0, 30.2)),
]
# Where the detailed file already carries a bay that its period file dates,
# the undated copy has to go, or the bay would never silt up.
DATED = ("pella", "gulf-head")
# Where the base file has holes: north of Scotland, along the equator (with
# islands that do not exist) and at the seam at 67.5 E. Today's sea is added
# there. West, south, east, north.
HOLES = [(-26, 59.8, 0.5, 67.6), (-26, -0.6, 10, 1.7), (41, -0.6, 73, 2.4), (66.6, 5, 68.2, 24.4)]


def merc(geom):
    def f(c):
        lat = np.radians(np.clip(c[:, 1], -85.05, 85.05))
        return np.column_stack(((c[:, 0] + 180) / 360, (1 - np.arcsinh(np.tan(lat)) / math.pi) / 2))

    return shapely.transform(geom, f)


def polys(g):
    """Only the polygons of whatever a clip or repair returned."""
    parts = shapely.get_parts(shapely.get_parts(np.atleast_1d(g)))
    return [p for p in parts if p.geom_type == "Polygon" and not p.is_empty]


def clean(gs):
    return [p for g in gs for p in polys(g if g.is_valid else make_valid(g))]


def cut(gs, b):
    out = []
    for g in gs:
        x0, y0, x1, y1 = g.bounds
        if x1 <= b[0] or x0 >= b[2] or y1 <= b[1] or y0 >= b[3]:
            continue
        if x0 >= b[0] and x1 <= b[2] and y0 >= b[1] and y1 <= b[3]:
            out.append(g)
        else:
            out.extend(polys(clip_by_rect(g, *b)))
    return out


def tbox(z, x, y, buf):
    n = 2**z
    return ((x - buf) / n, (y - buf) / n, (x + 1 + buf) / n, (y + 1 + buf) / n)


def split(gs, z, x, y, target, buf_abs, keep):
    """Quarter down to the target level: each cut works on its parent's piece."""
    if not gs:
        return
    if z == target:
        yield (x, y), gs
        return
    n = 2 ** (z + 1)
    for cx in (2 * x, 2 * x + 1):
        for cy in (2 * y, 2 * y + 1):
            b = (cx / n - buf_abs, cy / n - buf_abs, (cx + 1) / n + buf_abs, (cy + 1) / n + buf_abs)
            if keep(b):
                yield from split(cut(gs, b), z + 1, cx, cy, target, buf_abs, keep)


def to_units(geom, z, x, y):
    extent = LEVELS[z][0]
    n = 2**z
    return shapely.transform(geom, lambda c: np.column_stack(((c[:, 0] * n - x) * extent, (c[:, 1] * n - y) * extent)))


def delta(c):
    """Delta-code integer points, dropping repeats."""
    c = np.rint(np.asarray(c)).astype(int)
    c = c[np.append(True, np.any(np.diff(c, axis=0) != 0, axis=1))]
    return np.vstack((c[:1], np.diff(c, axis=0))).ravel().tolist() if len(c) > 1 else []


def rings(geom, z, x, y, min_px=3):
    tol = LEVELS[z][1]
    g = shapely.simplify(to_units(geom, z, x, y), tol, preserve_topology=False)
    out = []
    for p in polys(g if g.is_valid else make_valid(g)):
        for r in (p.exterior, *p.interiors):
            if shapely.Polygon(r).area >= (min_px * tol) ** 2:
                d = delta(r.coords[:-1])
                if len(d) >= 6:
                    out.append(d)
    return out


def lines(items, z, x, y, b):
    """Rivers: [(rank, geometry)] -> [[rank, x0, y0, dx, dy...]]"""
    out = []
    for rank in (0, 1, 2):
        gs = [clip_by_rect(g, *b) for r, g in items if r == rank]
        gs = [p for g in gs for p in shapely.get_parts(g) if p.geom_type == "LineString" and not p.is_empty]
        if not gs:
            continue
        g = line_merge(union_all(gs))
        for p in shapely.get_parts(shapely.simplify(to_units(g, z, x, y), LEVELS[z][1])):
            d = delta(p.coords)
            if len(d) >= 4 and (rank == 0 or p.length > LEVELS[z][0] / 100):
                out.append([rank, *d])
    return out


def tile(job):
    z, x, y, sea, patches, lakes, rivers = job
    extent = LEVELS[z][0]
    b = tbox(z, x, y, BUFFER)
    tb = box(*b)
    sea = union_all(clean(sea)) if sea else shapely.Polygon()
    if not sea.is_valid:
        sea = make_valid(sea)
    # where two periods redraw the same bay, they form one place
    places = {}
    for name, a, e, g in patches:
        if g.intersects(tb):
            places.setdefault(name, []).append((a, e, g))
    boxes = {}
    for name, spans in places.items():
        px0, py0, px1, py1 = union_all([box(*g.bounds) for _, _, g in spans]).bounds
        m = 0.06 * max(px1 - px0, py1 - py0)
        boxes[name] = (px0 - m, py0 - m, px1 + m, py1 + m)
        if name in DATED:
            sea = sea.difference(union_all([g for _, _, g in spans]))
    out = {}
    if sea.area > tb.area * 0.999999:
        out["s"] = 1
    else:
        r = rings(clip_by_rect(sea, *b), z, x, y)
        if r:
            out["s"] = r
    for name, spans in places.items():
        bx = boxes[name]
        w = 0.15 * (bx[2] - bx[0])  # beyond the box, so no stroke shows its edge
        reach = (max(bx[0] - w, b[0]), max(bx[1] - w, b[1]), min(bx[2] + w, b[2]), min(bx[3] + w, b[3]))
        v = []
        for a, e, g in sorted(spans, key=lambda s: s[0]):
            # the hair of overlap closes slivers between two sources' coasts
            u = union_all([make_valid(clip_by_rect(sea, *reach)), g.buffer(4e-7)])
            v.append({"from": a, "to": e, "r": rings(clip_by_rect(u, *reach), z, x, y)})
        q = [round((bx[0] * 2**z - x) * extent), round((bx[1] * 2**z - y) * extent), round((bx[2] * 2**z - x) * extent), round((bx[3] * 2**z - y) * extent)]
        if q[2] - q[0] > extent / 60:  # below ~4 px on screen it says nothing
            out.setdefault("p", []).append({"box": q, "v": v})
    if lakes:
        r = rings(union_all(clean(cut(lakes, b))), z, x, y, 4)
        if r:
            out["l"] = r
    if rivers:
        w = lines(rivers, z, x, y, b)
        if w:
            out["w"] = w
    if not out:
        return z, x, y, "land", 0
    if out == {"s": 1}:
        return z, x, y, "sea", 0
    text = json.dumps(out, separators=(",", ":"))
    with open(os.path.join(OUT, str(z), f"{x}_{y}.json"), "w") as f:
        f.write(text)
    return z, x, y, "file", len(text)


def read(path):
    g = pyogrio.read_dataframe(path).geometry
    return clean([merc(q) for q in g if q is not None])


def hit(b, o):
    return not (b[2] <= o[0] or b[0] >= o[2] or b[3] <= o[1] or b[1] >= o[3])


def patches(src):
    """The period bays, found by place: file order is not to be trusted."""
    out = []
    for name, a, e, file, (lon, lat) in PATCHES:
        pt = merc(shapely.Point(lon, lat))
        found = [g for g in read(os.path.join(src, f"{file}.fgb")) if box(*g.bounds).intersects(pt)]
        if not found:
            sys.exit(f"no {file} water at {name}")
        out.append((name, a, e, union_all(found)))
    return out


def prepare(src):
    """Read, reproject and split the sources: slow, and the same every time."""
    cache = os.path.join(src, "water-split.pickle")
    if os.path.exists(cache):
        with open(cache, "rb") as f:
            return pickle.load(f)
    with ProcessPoolExecutor(WORKERS) as ex:
        base = ex.submit(read, os.path.join(src, "base.fgb"))
        land = ex.submit(read, os.path.join(src, "ne_10m_land.json"))
        land50 = ex.submit(read, os.path.join(src, "ne_50m_land.json"))
        detail = [g for gs in ex.map(read, sorted(glob.glob(os.path.join(src, "osm_*.fgb")))) for g in gs]
        base, land, land50 = base.result(), land.result(), land50.result()
    w, buf = merc(box(*WINDOW)).bounds, BUFFER / 128
    d = {
        "base7": dict(split(base, 0, 0, 0, 7, buf, lambda b: hit(b, w))),
        "det7": dict(split(detail, 0, 0, 0, 7, buf, lambda b: hit(b, w))),
        "base4": dict(split(base, 0, 0, 0, 4, BUFFER / 16, lambda b: True)),
        "land4": dict(split(land, 0, 0, 0, 4, BUFFER / 16, lambda b: True)),
        "land2": dict(split(land50, 0, 0, 0, 2, BUFFER / 4, lambda b: True)),
    }
    with open(cache, "wb") as f:
        pickle.dump(d, f)
    return d


def finer(great, rivers):
    """
    The great rivers, close up: DARE says which they are, AWMC draws three to
    five times finer. AWMC's line of the same river becomes the great one, and
    DARE's stays only where AWMC has a gap; both at once is a river drawn twice.
    """
    km = 1 / 40075 / math.cos(math.radians(43))
    near = shapely.union_all([g.buffer(5 * km, quad_segs=2) for g in great])
    out, main = [], []
    for rank, g in rivers:
        long = g.length
        same = rank == 1 and long > 60 * km and shapely.intersection(g, near).length > 0.7 * long
        out.append((0 if same else rank, g))
        if same:
            main.append(g.buffer(7 * km, quad_segs=2))
    main = shapely.union_all(main)
    left = [p for g in great for p in shapely.get_parts(shapely.line_merge(shapely.difference(g, main))) if p.length > 20 * km]
    print(f"great rivers: {len(great)} coarse lines, {sum(r == 0 for r, _ in out)} finer ones take over, {len(left)} gaps keep the coarse one")
    return out + [(0, p) for p in left]


def close(rivers):
    """rivers-close.json takes the place of the lines that run along it."""
    with open(os.path.join(HERE, "rivers-close.json")) as f:
        new = [merc(shapely.from_geojson(json.dumps(x["geometry"]))) for x in json.load(f)["features"]]
    km = 1 / 40075 / math.cos(math.radians(42))
    along = shapely.union_all([g.buffer(4 * km, quad_segs=2) for g in new])
    old = [i for i, (rank, g) in enumerate(rivers) if g.intersects(along) and g.length > 15 * km
           and shapely.intersection(g, along).length > 0.7 * g.length and shapely.intersection(g, along).length > 15 * km]
    print(f"close rivers: {len(new)}, in place of {len(old)} lines")
    return [r for i, r in enumerate(rivers) if i not in set(old)] + [(0, g) for g in new]


def inland(src):
    """Lakes and rivers per level: ([geometry], [(rank, geometry)])."""
    a = pyogrio.read_dataframe(os.path.join(src, "inland-water-osm.shp"))
    lakes7 = clean([merc(g) for g in a[a.TYPE == "lake"].geometry])
    r = pyogrio.read_dataframe(os.path.join(src, "awmc-osm-rivers.shp"))
    # AWMC rank: 0-6 drawn by the Barrington as rivers, 10 and up its small streams
    rivers7 = [(1 if k < 10 else 2, merc(g)) for k, g in zip(r["rank"].fillna(10), r.geometry) if g is not None]
    with open(os.path.join(HERE, "..", "src", "data", "dare", "water.json")) as f:
        dare = json.load(f)["features"]
    great = [merc(shapely.from_geojson(json.dumps(f["geometry"]))) for f in dare if f["properties"]["kind"] == "river" and f["properties"].get("name") != "Amnis Traianus"]
    rivers7 = close(finer(great, rivers7))
    x0, y0, x1, y1 = a.total_bounds
    far = lambda g: not hit(g.bounds, (x0, y0, x1, y1))
    nl = pyogrio.read_dataframe(os.path.join(src, "ne_10m_lakes.json"))
    far_lakes = [merc(g) for g, c, k in zip(nl.geometry, nl.featurecla, nl.scalerank) if far(g) and c != "Reservoir" and k <= 4]
    nr = pyogrio.read_dataframe(os.path.join(src, "ne_10m_rivers_lake_centerlines.json"))
    far_rivers = [(0, merc(g)) for g, k in zip(nr.geometry, nr.scalerank) if g is not None and far(g) and k <= 3]
    big = [g for g in lakes7 if g.area > 4e-9] + clean(far_lakes)
    return {
        7: (lakes7, rivers7),
        4: (big, [(0, g) for g in great] + far_rivers),
        2: ([g for g in big if g.area > 2e-7], []),
    }


def shore(sea):
    """The coast runs along the lines of old-shores.json: sea right, land left."""
    with open(os.path.join(HERE, "old-shores.json")) as f:
        lines = [merc(shapely.LineString(c)) for c in json.load(f).values()]
    km = 1 / 40075 / math.cos(math.radians(42))
    for g in lines:
        water = g.buffer(1.7 * km, single_sided=True)  # map y runs south: the right is +
        land = g.buffer(-0.9 * km, single_sided=True).difference(water)
        for (x, y), own in sea.items():
            b = tbox(7, x, y, BUFFER)
            if hit(b, water.bounds):
                dry = polys(make_valid(union_all(clean(own)).difference(land)))
                sea[(x, y)] = dry + polys(clip_by_rect(water, *b))


def mend(sea, land4, z):
    """Today's sea (Natural Earth) over the holes of the base file."""
    for hole in HOLES:
        h = merc(box(*hole)).bounds
        for (x, y), own in sea.items():
            b = tbox(z, x, y, BUFFER)
            if not hit(b, h):
                continue
            part = box(max(b[0], h[0]), max(b[1], h[1]), min(b[2], h[2]), min(b[3], h[3]))
            up = 2 ** (z - 4)
            land = [g for px in {(x - 1) // up, (x + 1) // up} | {x // up} for py in {(y - 1) // up, y // up, (y + 1) // up} for g in land4.get((px, py), [])]
            sea[(x, y)] = own + polys(part.difference(union_all([make_valid(g) for g in cut(land, part.bounds)])))


def margins(sea, source, z):
    """
    A tile carries a margin of its neighbours' water. Where the neighbour is
    drawn from another source, this tile's own may end on the shared edge, and
    the end of the data then gets a shoreline, straight across the North Sea.
    So that part of the margin comes from the neighbour's own water.
    """
    n, out = 2**z, {}
    for (x, y), own in sea.items():
        m = tbox(z, x, y, BUFFER)
        extra = []
        for nx in (x - 1, x, x + 1):
            for ny in (y - 1, y, y + 1):
                if source.get((nx, ny), source[(x, y)]) == source[(x, y)]:
                    continue
                t = (max(m[0], nx / n), max(m[1], ny / n), min(m[2], (nx + 1) / n), min(m[3], (ny + 1) / n))
                extra += cut(sea[(nx, ny)], t)
        out[(x, y)] = own + extra
    return out


class Near:
    """Items by bounding box: a thousand tiles times ten thousand rivers."""

    def __init__(self, items, geom=lambda q: q):
        self.items = items
        self.tree = shapely.STRtree([geom(q) for q in items])

    def __call__(self, b):
        return [self.items[i] for i in self.tree.query(box(*b))]


def main(src):
    t0 = time.time()
    say = lambda *a: print(f"{time.time() - t0:5.1f}s", *a, flush=True)
    d = prepare(src)
    fresh = inland(src)
    bays = patches(src)
    say("sources ready")
    for z in LEVELS:
        p = os.path.join(OUT, str(z))
        shutil.rmtree(p, ignore_errors=True)
        os.makedirs(p)
    w = merc(box(*WINDOW)).bounds
    bw = merc(box(-35, -30, 120, 85)).bounds  # what the base file covers
    # level 7: the detailed coast where it covers the sea, else the base
    cols, rows = range(int(w[0] * 128), int(w[2] * 128) + 1), range(int(w[1] * 128), int(w[3] * 128) + 1)
    sea, source = {7: {}, 4: {}, 2: {}}, {7: {}, 4: {}}
    for c in ((x, y) for x in cols for y in rows):
        det, base = d["det7"].get(c, []), d["base7"].get(c, [])
        fine = sum(g.area for g in det) >= 0.95 * sum(g.area for g in base)
        sea[7][c] = det if fine else det + base
        source[7][c] = "fine" if fine else "base"
    mend(sea[7], d["land4"], 7)
    shore(sea[7])
    sea[7] = margins(sea[7], source[7], 7)
    # level 4: the same choice, so the coast does not jump between zooms
    for x in range(16):
        for y in range(16):
            b = tbox(4, x, y, BUFFER)
            kids = [(cx, cy) for cx in range(x * 8 - 1, x * 8 + 9) for cy in range(y * 8 - 1, y * 8 + 9)]
            inner = [k for k in kids if x * 8 <= k[0] < x * 8 + 8 and y * 8 <= k[1] < y * 8 + 8]
            if all(k in sea[7] for k in inner):
                sea[4][(x, y)] = cut([g for k in kids for g in sea[7].get(k, [])], b)
                source[4][(x, y)] = "level 7"
            else:
                today = polys(box(*b).difference(union_all(d["land4"].get((x, y), []))))
                old = d["base4"].get((x, y), [])
                inside = b[0] >= bw[0] and b[2] <= bw[2] and b[1] >= bw[1] and b[3] <= bw[3]
                # the base file ends in mid-ocean north of Iceland: a coast
                # moves by a sliver, so much less water means missing water
                whole = sum(g.area for g in old) > 0.9 * sum(g.area for g in today)
                sea[4][(x, y)] = old if inside and whole else today
                source[4][(x, y)] = "base" if inside and whole else "today"
    mend(sea[4], d["land4"], 4)
    sea[4] = margins(sea[4], source[4], 4)
    for x in range(4):
        for y in range(4):
            sea[2][(x, y)] = polys(box(*tbox(2, x, y, BUFFER)).difference(union_all(d["land2"].get((x, y), []))))
    jobs = []
    for z in LEVELS:
        lakes, rivers = Near(fresh[z][0]), Near(fresh[z][1], lambda q: q[1])
        for (x, y), g in sea[z].items():
            b = tbox(z, x, y, BUFFER)
            jobs.append((z, x, y, g, bays, lakes(b), rivers(b)))
    jobs.sort(key=lambda j: -sum(shapely.get_num_coordinates(j[3])))  # big ones first
    say(len(jobs), "tiles to write")
    index = {str(z): {"sea": [], "file": []} for z in LEVELS}
    size = {z: [0, 0] for z in LEVELS}
    with ProcessPoolExecutor(WORKERS) as ex:
        for z, x, y, kind, n in ex.map(tile, jobs, chunksize=2):
            if kind != "land":
                index[str(z)][kind].append(f"{x}_{y}")
            size[z] = [size[z][0] + n, max(size[z][1], n)]
    for v in index.values():
        v["sea"].sort()
        v["file"].sort()
    index["window"] = [cols[0], rows[0], cols[-1], rows[-1]]
    index["extent"] = {str(z): e for z, (e, _) in LEVELS.items()}
    with open(os.path.join(OUT, "index.json"), "w") as f:
        json.dump(index, f, separators=(",", ":"))
    for z in LEVELS:
        say(f"level {z}: {len(index[str(z)]['file'])} files, {len(index[str(z)]['sea'])} all sea, {size[z][0] / 1e6:.2f} MB, largest {size[z][1] / 1e3:.0f} KB")


if __name__ == "__main__":
    main(sys.argv[1])
