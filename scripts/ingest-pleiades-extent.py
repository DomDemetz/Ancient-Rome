#!/usr/bin/env python3
"""
Sites whose Pleiades coordinate is the middle of something else.

Where Pleiades has no location of its own for a site, or two rival ones, its
"representative point" is the middle of all it links to. Pons Sublicius links
to the Tiber and so stood 90 km north of Rome; Ilerda stood halfway between
Lérida and Jávea. This lists such sites of ours with how far that extent
reaches (km from its middle); place-grid-squares.py draws them as hollow rings,
or not at all where the extent is too wide to say anything.

Input: https://atlantides.org/downloads/pleiades/gis/pleiades_gis_data.zip
Run:   python3 -I scripts/ingest-pleiades-extent.py <folder with places.csv and places_place_types.csv>
       (before place-grid-squares.py places; writes registry/pleiades-extent.json)
"""

import csv
import json
import math
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "src" / "data"
MIN_KM = 4  # below that a dot is right at every zoom where it matters


def km(lat1, lng1, lat2, lng2):
    return math.hypot((lng1 - lng2) * 111.2 * math.cos(math.radians(lat1)), (lat1 - lat2) * 111.2)


def main(folder):
    csv.field_size_limit(10**9)
    read = lambda f: csv.DictReader(open(Path(folder) / f, encoding="utf-8-sig"))
    unlocated = {r["place_id"] for r in read("places_place_types.csv") if r["place_type"] == "unlocated"}

    ours = {}  # Pleiades id -> coordinate we draw
    for p in json.load(open(DATA / "places" / "places.json")):
        # DARE and the population tables place their towns themselves
        if p.get("pid") and p["id"].startswith("pl-") and not (p.get("dare") or p.get("populations")):
            ours[p["pid"]] = (p["lat"], p["lng"])
    for e in json.load(open(DATA / "entities" / "entity-table.json")):
        m = re.fullmatch(r"(?:pleiades|building|mine|religion):(\d+)", e["provenance"]["coords"] or "")
        if m and e["kind"] != "battle":
            ours.setdefault(m[1], (e["lat"], e["lng"]))

    out = {}
    for r in read("places.csv"):
        if r["id"] not in ours or not r["representative_latitude"]:
            continue
        if r["location_precision"] != "rough" and r["id"] not in unlocated:
            continue
        box = [float(x) for x in re.findall(r"-?\d+\.?\d*", r["bounding_box_wkt"])]
        if len(box) < 4 or km(*ours[r["id"]], float(r["representative_latitude"]), float(r["representative_longitude"])) > 1:
            continue
        if float(r["representative_latitude"]) % 0.125 == 0 and float(r["representative_longitude"]) % 0.125 == 0:
            continue  # the middle of a map square: place-grid-squares.py knows those by sight
        half = km(min(box[1::2]), min(box[0::2]), max(box[1::2]), max(box[0::2])) / 2
        if half >= MIN_KM:
            out[r["id"]] = round(half)
    with open(DATA / "registry" / "pleiades-extent.json", "w") as h:
        json.dump(dict(sorted(out.items(), key=lambda x: int(x[0]))), h, indent=0)
        h.write("\n")
    print(f"{len(out)} sites at the middle of an extent, {sum(v > 75 for v in out.values())} of them too wide to draw")


if __name__ == "__main__":
    main(sys.argv[1])
