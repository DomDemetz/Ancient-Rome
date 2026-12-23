#!/usr/bin/env python3
"""
Lay ORBIS's sea lanes on the ancient sea.

ORBIS sails on a coarse mesh; on a real coastline its lines cut across Samos,
Cape Mycale and half of the Peloponnese. Each lane keeps its two ports and its
corridor and is laid anew over water: the shortest way that stays a little off
the shore and near the original line. The path is still a schematic one; the
distances are ORBIS's own and are not touched.

Reads and writes src/data/trade/orbis-temporal.json (built by
enrich-temporal.ts from orbis.json); running it again gives the same lanes,
because it starts from orbis.json's lines every time.
Run: python3 scripts/route-sea-lanes.py        (numpy, scipy, shapely, rasterio)
"""

import json
import math
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely
from rasterio import features
from rasterio.transform import Affine
from scipy import ndimage, sparse
from scipy.sparse import csgraph

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))
from ancient_water import Water

DATA = os.path.join(HERE, "..", "src", "data", "trade")
PX = 256  # cells per level-7 tile: about 900 m at 40 N
OFF_SHORE = 5  # cells: nearer than this the way gets longer
MARGIN = 90  # cells around a lane in which it may look for its way
SEA = DEPTH = None


def grid():
    """True where the sea is; narrow straits stay open, isthmuses closed."""
    w = Water()
    x0, y0, x1, y1 = w.ix["window"]
    sea = np.zeros(((y1 - y0 + 1) * PX, (x1 - x0 + 1) * PX), bool)
    scale = Affine.scale(w.extent / PX)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            g = w.shapes(x, y, 100)[0]
            if g.is_empty:
                continue
            a = features.rasterize([(g, 1)], out_shape=(PX, PX), transform=scale, all_touched=True, dtype="uint8")
            sea[(y - y0) * PX : (y - y0 + 1) * PX, (x - x0) * PX : (x - x0 + 1) * PX] = a > 0
    # lagoons behind the coast are no way out: Ephesus must find its harbor mouth
    part, _ = ndimage.label(sea, np.ones((3, 3)))
    size = np.bincount(part.ravel())
    size[0] = 0
    return (size > 100_000)[part], (x0, y0)


def to_cell(lon, lat, o):
    s = math.sin(math.radians(lat))
    return (((lon + 180) / 360 * 128 - o[0]) * PX, ((0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 128 - o[1]) * PX)


def to_lonlat(x, y, o):
    x, y = x / PX + o[0], y / PX + o[1]
    return (round(x / 128 * 360 - 180, 3), round(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 128)))), 3))


def init(sea):
    global SEA
    SEA = sea


def wet(a, b, sea):
    """Is the straight way between two cells all water?"""
    n = int(max(abs(a[0] - b[0]), abs(a[1] - b[1])) * 2) + 1
    t = np.linspace(0, 1, n + 1)
    return sea[np.rint(a[1] + (b[1] - a[1]) * t).astype(int), np.rint(a[0] + (b[0] - a[0]) * t).astype(int)].all()


def lay(job):
    """cells of the old line -> cells of the new one, or None if there is no way."""
    key, line = job
    p = np.array(line)
    h, w = SEA.shape
    x0, y0 = np.maximum(0, np.floor(p.min(0)) - MARGIN).astype(int)
    x1, y1 = np.minimum((w - 1, h - 1), np.ceil(p.max(0)) + MARGIN).astype(int)
    sea = SEA[y0 : y1 + 1, x0 : x1 + 1]
    p = p - (x0, y0)
    step = 1 if sea.size < 1.2e6 else 2 if sea.size < 6e6 else 3  # ocean crossings need no fine grid
    fine = sea
    if step > 1:
        sh, sw = sea.shape[0] // step * step, sea.shape[1] // step * step
        sea = sea[:sh, :sw].reshape(sh // step, step, sw // step, step).any(axis=(1, 3))
        p = np.minimum(p / step, (sea.shape[1] - 1, sea.shape[0] - 1))
    depth = ndimage.distance_transform_edt(sea) * step
    old = np.ones(sea.shape, bool)
    for a, b in zip(p[:-1], p[1:]):
        n = int(np.abs(a - b).max()) + 1
        t = np.linspace(0, 1, n * 2)[:, None]
        q = np.clip(np.rint(a + (b - a) * t).astype(int), 0, (sea.shape[1] - 1, sea.shape[0] - 1))
        old[q[:, 1], q[:, 0]] = False
    away = ndimage.distance_transform_edt(old) * step
    cost = 1 + 1.5 * np.clip(1 - depth / OFF_SHORE, 0, 1) + np.minimum(away / 40, 2.0)
    # the nearest open water to each port
    ends = []
    _, near = ndimage.distance_transform_edt(~sea, return_indices=True)
    for q in (p[0], p[-1]):
        i, j = int(round(min(q[1], sea.shape[0] - 1))), int(round(min(q[0], sea.shape[1] - 1)))
        ends.append((near[0][i, j], near[1][i, j]))
    ids = np.full(sea.shape, -1)
    ids[sea] = np.arange(sea.sum())
    rows, cols, vals = [], [], []
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):  # knight moves: fewer kinks
        a = ids[max(0, -dy) : ids.shape[0] - dy, max(0, -dx) : ids.shape[1] - max(0, dx)]
        b = ids[dy:, max(0, dx) : ids.shape[1] - max(0, -dx)]
        ca = cost[: ids.shape[0] - dy, max(0, -dx) : ids.shape[1] - max(0, dx)]
        cb = cost[dy:, max(0, dx) : ids.shape[1] - max(0, -dx)]
        ok = (a >= 0) & (b >= 0)
        rows.append(a[ok]), cols.append(b[ok]), vals.append(((ca + cb) / 2 * math.hypot(dx, dy))[ok])
    n = int(sea.sum())
    g = sparse.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    s, e = ids[ends[0]], ids[ends[1]]
    _, back = csgraph.dijkstra(g, directed=False, indices=s, return_predecessors=True)
    if s != e and back[e] < 0:
        return key, None
    yy, xx = np.nonzero(sea)
    path = [e]
    while path[-1] != s:
        path.append(back[path[-1]])
    cells = [(xx[k], yy[k]) for k in path[::-1]]
    # pull the string tight where that stays on deep enough water
    deep = depth >= np.minimum(OFF_SHORE * 0.6, 3)
    out, i = [cells[0]], 0
    while i < len(cells) - 1:
        j = min(len(cells) - 1, i + 60)
        while j > i + 1 and not (wet(cells[i], cells[j], deep) or (wet(cells[i], cells[j], sea) and j - i < 4)):
            j -= 1 if j - i < 12 else 4
        j = max(j, i + 1)
        out.append(cells[j])
        i = j
    # round the corners a little
    q = np.array(out, float)
    for _ in range(2):
        if len(q) > 2:
            mid = np.empty((2 * len(q) - 2, 2))
            mid[0::2], mid[1::2] = q[:-1] * 0.75 + q[1:] * 0.25, q[:-1] * 0.25 + q[1:] * 0.75
            c = np.vstack((q[:1], mid[1:-1], q[-1:]))
            if all(wet(a, b, sea) for a, b in zip(c[:-1], c[1:])):
                q = c
    line = shapely.simplify(shapely.LineString(q if len(q) > 1 else [q[0], q[0] + 1e-3]), 0.35)
    return key, [((x + 0.5) * step - 0.5 + x0, (y + 0.5) * step - 0.5 + y0) for x, y in shapely.get_coordinates(line)]


def main():
    t0 = time.time()
    sea, o = grid()
    print(f"{time.time() - t0:4.0f}s grid {sea.shape}, {sea.mean():.0%} sea", flush=True)
    with open(os.path.join(DATA, "orbis.json")) as f:
        first = {r["id"]: r["coordinates"] for r in json.load(f)["routes"] if len(r["coordinates"]) > 1}
    path = os.path.join(DATA, "orbis-temporal.json")
    with open(path) as f:
        net = json.load(f)
    lanes = {r["id"]: r for r in net["routes"] if r["transportType"] == "sea" and len(r["coordinates"]) > 1}
    port = {q["id"]: [q["lng"], q["lat"]] for q in net["sites"]}
    for i, lane in lanes.items():
        if not isinstance(first[i][0][0], (int, float)):  # nine lanes come in loose pieces
            first[i] = [port[lane["from"]], port[lane["to"]]]
    h, w = sea.shape
    jobs = []
    for i in lanes:
        cells = [to_cell(*c, o) for c in first[i]]
        if all(0 <= x < w and 0 <= y < h for x, y in cells):
            jobs.append((i, cells))
    over = lambda cs: sum(not wet(a, b, sea) for a, b in zip(cs[:-1], cs[1:])) > 0
    print(f"{len(lanes)} sea lanes, {sum(over(c[1:-1] or c) for _, c in jobs)} of them over land", flush=True)
    if len(sys.argv) > 1:
        jobs = [j for j in jobs if sys.argv[1] in (j[0], lanes[j[0]]["from"], lanes[j[0]]["to"])]
    jobs.sort(key=lambda j: -np.ptp(np.array(j[1]), axis=0).prod())
    done, stuck = 0, []
    with ProcessPoolExecutor(int(os.environ.get("WORKERS", "5")), initializer=init, initargs=(sea,)) as ex:
        for i, cells in ex.map(lay, jobs, chunksize=2):
            if cells is None:
                stuck.append(f"{lanes[i]['from']} - {lanes[i]['to']}")
                continue
            a, b = first[i][0], first[i][-1]
            ways = [tuple(round(v, 3) for v in a), *(to_lonlat(x, y, o) for x, y in cells), tuple(round(v, 3) for v in b)]
            lanes[i]["coordinates"] = [list(c) for k, c in enumerate(ways) if not k or c != ways[k - 1]]
            done += 1
            if done % 100 == 0:
                print(f"{time.time() - t0:4.0f}s {done} of {len(jobs)}", flush=True)
    print(f"{time.time() - t0:4.0f}s {done} lanes laid; no way found: {stuck}")
    with open(path, "w") as f:
        json.dump(net, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


if __name__ == "__main__":
    main()
