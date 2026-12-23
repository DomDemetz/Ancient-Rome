#!/usr/bin/env python3
"""
Roads: when each was there, and the detailed network packed for the browser.

1. Dating, for both networks. Neither source dates more than a few roads, so a
   road appears when the ground under it becomes Roman and goes when it is lost
   (lib/road-style.ts adds the 20 years it takes to build). A road that never lay
   on Roman ground (the way to Garama in the Sahara, the tracks to the oases)
   gets the dates of the nearest Roman land and the mark `beyond`: known from
   Roman times, not Roman.
2. Itiner-e (Zenodo 17122148, CC BY-NC 4.0), 14,769 sections: main or
   secondary, how certain the course is, who built it when, and the itineraries
   it stands in, with the line to about 80 m.

   (Until December 2026 the import read a field that does not exist, so every
   section was "secondary, hypothetical", and lines were cut to 500 m.)

Input: https://zenodo.org/records/17122148 -> itinere_roads.geojson
Run:   <python with shapely, pyproj> -I scripts/build-roads.py <itinere_roads.geojson>
       without the file: re-date only the DARE roads
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer

DATA = Path(__file__).resolve().parent.parent / "src" / "data"
NEAR = 0.15  # degrees: coast and border of the territory shapes are this rough
TOLERANCE = 80  # metres
UNIT = 1e4  # packed coordinates: 0.0001 degree


def roman_ground():
    """[(year, shape)]: what Rome or Constantinople held from that year on."""
    held, out = {}, []
    rows = sorted(json.load(open(DATA / "territories" / "territories.json")), key=lambda t: t["year"])
    for year in sorted({t["year"] for t in rows}):
        for t in rows:
            if t["year"] == year:
                g = None
                if t.get("status") != "lost" and t.get("boundaries"):
                    g = shapely.make_valid(shapely.from_geojson(json.dumps(t["boundaries"]["geometry"])))
                held[t["id"]] = g
        parts = [g for g in held.values() if g is not None]
        out.append((year, shapely.union_all(parts) if parts else shapely.Polygon()))
    return out


def date_roads(lines, ground):
    """For each line: (first Roman year, first year lost for good or None, beyond)."""
    at = np.array(
        [shapely.MultiPoint([g.interpolate(t, normalized=True) for t in (0.25, 0.5, 0.75)]) for g in lines], dtype=object
    )
    far = np.empty((len(ground), len(lines)))
    for i, (_, shape) in enumerate(ground):
        if shape.is_empty:
            far[i] = 1e9
            continue
        shapely.prepare(shape)
        far[i] = shapely.distance(shape, at)
    out = []
    for j in range(len(lines)):
        d = far[:, j]
        nearest = d.min()
        inside = np.flatnonzero(d <= max(NEAR, nearest + 0.3 if nearest > NEAR else 0))
        lost = ground[inside[-1] + 1][0] if inside[-1] + 1 < len(ground) else None
        out.append((ground[inside[0]][0], lost, bool(nearest > NEAR)))
    return out


def encode(points):
    """Google's polyline encoding, lat before lng, at UNIT."""
    out, last = [], (0, 0)
    for lng, lat in points:
        p = (round(lat * UNIT), round(lng * UNIT))
        for v, w in zip(p, last):
            n = (v - w) << 1
            n = ~n if v < w else n
            while n >= 0x20:
                out.append(chr((0x20 | (n & 0x1F)) + 63))
                n >>= 5
            out.append(chr(n + 63))
        last = p
    return "".join(out)


def built(text):
    """'Claudius (44-45 CE)' -> ('Claudius', 44); 'Manius Aquilius (129-126 BCE)' -> -129."""
    m = re.match(r"\s*(.+?)\s*\(\s*(\d+)\s*(BCE|CE)?\s*(?:[-–]\s*(\d+)\s*)?(BCE|CE)?\s*\)", text or "")
    if not m:
        return None, None
    y = int(m[2])
    return m[1], -y if (m[3] or m[5]) == "BCE" else y


def dated(v):
    return None if v in (None, 0, 9999) else int(v)


def dare(ground):
    path = DATA / "dare" / "roads-temporal.json"
    d = json.load(open(path))
    d["features"] = [f for f in d["features"] if sum(map(len, f["geometry"]["coordinates"])) > 1]  # one is empty
    lines = [shapely.from_geojson(json.dumps(f["geometry"])) for f in d["features"]]
    lines = [shapely.LineString(shapely.get_coordinates(g)) for g in lines]
    n = Counter()
    for f, (start, lost, beyond) in zip(d["features"], date_roads(lines, ground)):
        p = f["properties"]
        n["moved"] += p.get("territoryYear") != start or p.get("declineYear") != lost
        n["beyond"] += beyond
        p["territoryYear"], p["declineYear"] = start, lost
        p.pop("beyond", None)
        if beyond:
            p["beyond"] = True
        if p.get("name") == "delete name":  # a note to self in the source
            p.pop("name")
            p["isNamed"] = False
    path.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"DARE: {len(lines)} roads, {dict(n)}, {path.stat().st_size // 1024} KB")


def itinere(source, ground):
    raw = json.load(open(source))["features"]
    to_wgs = Transformer.from_crs(3395, 4326, always_xy=True)
    lines, whole = [], []
    for f in raw:
        parts = f["geometry"]["coordinates"]
        g = shapely.MultiLineString([[(p[0], p[1]) for p in part] for part in parts if len(part) > 1])
        g = shapely.line_merge(g)
        g = shapely.simplify(g, TOLERANCE)
        g = shapely.transform(g, lambda c: np.column_stack(to_wgs.transform(c[:, 0], c[:, 1])))
        lines.append(g)
        whole.append(shapely.LineString(shapely.get_coordinates(g)))
    words = {"names": {}, "by": {}, "in": {}}

    def word(kind, w):
        return words[kind].setdefault(w, len(words[kind])) if w else -1

    rows, n, points = [], Counter(), 0
    for f, g, (start, lost, beyond) in zip(raw, lines, date_roads(whole, ground)):
        p = f["properties"]
        who, year = built(p["Cons_per_e"])
        # a milestone of the third or fourth century records repairs, not the road
        first = year if year is not None and year <= 200 else dated(p["Lower_Date"])
        last = dated(p["Upper_Date"])
        if first is not None and last is not None and last - first < 30:
            last = None
        flags = (
            (p["Type"] == "Main Road")
            | (p["Segment_s"] == "Certain") << 1
            | (p["Segment_s"] == "Hypothetical") << 2
            | beyond << 3
        )
        n[p["Type"]] += 1
        n[p["Segment_s"]] += 1
        n["beyond"] += beyond
        n["dated"] += first is not None
        points += len(shapely.get_coordinates(g))
        rows.append([
            word("names", (p["Name"] or "").strip()),
            int(flags),
            first or 0,
            last or 0,
            start,
            lost or 0,
            word("by", p["Cons_per_e"].strip() if who else None),
            word("in", (p["Itinerary"] or "").strip()),
            *[encode(shapely.get_coordinates(q)) for q in shapely.get_parts(g)],
        ])
    path = DATA / "itinere" / "roads.pack.json"
    path.write_text(
        json.dumps({**{k: list(v) for k, v in words.items()}, "roads": rows}, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    print(f"Itiner-e: {len(rows)} sections, {points} points, {dict(n)}, {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    ground = roman_ground()
    dare(ground)
    if len(sys.argv) > 1:
        itinere(sys.argv[1], ground)
