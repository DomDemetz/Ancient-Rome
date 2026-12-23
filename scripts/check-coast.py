#!/usr/bin/env python3
"""
Which sites stand in the ancient sea, and which ports nowhere near water?

Reads the built level-7 water tiles and the table behind the map's own layers,
so it judges what the map really shows, each site at a year in which it exists.
Wrecks and battles may lie at sea. Prints a summary per kind; --json
writes every case for a closer look.

Run: python3 scripts/check-coast.py [--json out.json]     (needs shapely, numpy)
"""
import json
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))
from ancient_water import Water

DATA = os.path.join(HERE, "..", "src", "data")
IN_SEA_KM = 2.0  # further out than this is no harbor mole
INLAND_KM = 15.0  # a port this far from sea, lake and river


def rows():
    """(kind, id, name, lon, lat, year, is a port, where it comes from)"""
    with open(os.path.join(DATA, "entities", "entity-table.json")) as h:
        for e in json.load(h):
            if e["kind"] != "settlement" and e.get("within") != 0:  # 0: the map leaves it out
                yield e["kind"], e["id"], e["name"], e["lng"], e["lat"], e.get("attestedFrom"), e["kind"] == "port", e["sources"][0]
    for f in ("places-core", "places-detail"):
        with open(os.path.join(DATA, "places", f + ".json")) as h:
            for e in json.load(h):
                yield f, e["id"], e["name"], e["lng"], e["lat"], e.get("startYear"), False, e["id"]


def main():
    w = Water()
    cases = defaultdict(list)
    n = defaultdict(int)
    for f, i, name, lon, lat, year, port, src in rows():
        n[f] += 1
        # an undated or placeholder year says nothing about the coast: use the empire's
        year = year if year and -3000 < year < 640 else 100
        if f not in ("shipwreck", "battle"):
            km = w.out_at_sea(lon, lat, year)
            if km > IN_SEA_KM:
                cases[f, "in the sea"].append((round(km, 1), i, name, round(lon, 3), round(lat, 3), year, src))
        if port:
            km = w.from_water(lon, lat, year, INLAND_KM)
            if km > INLAND_KM:
                cases[f, "far from water"].append((round(min(km, 999), 1), i, name, round(lon, 3), round(lat, 3), year, src))
    for (f, what), c in sorted(cases.items()):
        c.sort(key=lambda q: -q[0])
        print(f"{f}: {len(c)} of {n[f]} {what}: " + "; ".join(f"{q[2]} {q[0]} km" for q in c[:6]))
    if "--json" in sys.argv:
        with open(sys.argv[sys.argv.index("--json") + 1], "w") as h:
            json.dump([[f, what, *q] for (f, what), c in cases.items() for q in c], h, ensure_ascii=False, indent=0)


if __name__ == "__main__":
    main()
