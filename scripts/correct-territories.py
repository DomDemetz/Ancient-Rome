#!/usr/bin/env python3
"""
Where Cliopatria's Roman borders say something no historian would.

Each correction names what was wrong and what the ground for the change is; the
shapes themselves stay Cliopatria's. Works on territories.json in place, and a
second run changes nothing.

Run: python3 scripts/correct-territories.py      after build-territories-cliopatria.py
     and extend-to-sea.py, before pack-shapes.ts (needs shapely)
"""

import json
import os
import sys

import shapely
from shapely import box

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from atomic_json import dump_atomic

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data")

# Africa between the Moulouya and the Libyan desert, sea included up to Sicily
AFRICA = shapely.Polygon([(-3.6, 35.6), (0, 36.6), (4, 37.6), (9, 38.0), (11.6, 37.4), (12, 30), (-3.6, 30)])
# north of Hadrian's Wall
CALEDONIA = shapely.Polygon([(-7, 54.6), (-4.2, 54.6), (-3.2, 54.99), (-2.3, 55.02), (-1.2, 55.0), (0, 55.0), (0, 59), (-7, 59)])


def fmt(y):
    return f"{-y} BC" if y < 0 else f"{y} AD"


def shape(s):
    return shapely.make_valid(shapely.from_geojson(json.dumps(s["boundaries"]["geometry"])))


def without(s, area):
    g = shape(s)
    kept = shapely.set_precision(shapely.difference(g, area), 0.01)
    parts = [p for p in shapely.get_parts(kept) if p.geom_type == "Polygon" and p.area > 1e-4]
    if shapely.intersection(g, area).area < 0.01:
        return False
    s["boundaries"]["geometry"] = json.loads(shapely.to_geojson(shapely.MultiPolygon(parts)))
    return True


def redate(s, year):
    s["label"] = s["label"].replace(fmt(s["year"]), fmt(year))
    s["boundaries"]["properties"]["name"] = s["boundaries"]["properties"]["name"].replace(fmt(s["year"]), fmt(year))
    s["year"] = year


def main():
    path = os.path.join(DATA, "territories", "territories.json")
    with open(path) as h:
        snaps = json.load(h)
    done = []
    held = lambda s: s["status"] == "controlled"

    # Syphax and Masinissa were Rome's allies against Carthage, not its subjects;
    # the first Roman province in Africa is that of 146 BC.
    for s in snaps:
        if held(s) and -215 <= s["year"] <= -147 and without(s, AFRICA):
            done.append(f"{fmt(s['year'])}: Numidia is an ally, not Roman")

    # 31 BC drops the whole East because Antony held it. Antony was a triumvir of
    # the Roman people: his provinces were Rome's before Actium and after it.
    before = len(snaps)
    snaps = [s for s in snaps if not (s["id"] == "rome" and s["year"] == -31)]
    if len(snaps) < before:
        done.append("31 BC: Antony's East stays Roman")

    # The frontier on the Forth and Clyde stands from AD 154 to 183. The wall was
    # begun in 142 and given up around 162.
    for s in snaps:
        if s["id"] == "rome" and s["year"] == 154:
            redate(s, 142)
            done.append("142 AD: the Antonine Wall is built then, not in 154")
        if held(s) and s["id"] == "rome" and 162 <= s["year"] < 184 and without(s, CALEDONIA):
            done.append(f"{fmt(s['year'])}: back behind Hadrian's Wall")

    snaps.sort(key=lambda s: (s["year"], s["id"]))
    dump_atomic(snaps, path, ensure_ascii=False, separators=(",", ":"))
    with open(path, "a") as h:
        h.write("\n")

    # Masinissa's kingdom starts with his victory of 202, not five years later
    path = os.path.join(DATA, "empires", "empires.json")
    with open(path) as h:
        text = h.read()
    old = '"name":"Kingdom of Numidia","from":-197'
    if text.count(old) == 1:
        with open(path, "w") as h:
            h.write(text.replace(old, '"name":"Kingdom of Numidia","from":-202'))
        done.append("empires: Numidia from 202 BC")
    print("\n".join(done) or "nothing left to correct")


if __name__ == "__main__":
    main()
