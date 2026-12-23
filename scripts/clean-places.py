#!/usr/bin/env python3
"""
What the place nodes may say about a city's size. Runs after build-entities.py,
and is safe to run again.

- `populations` is a curve of dated estimates (Chandler, Modelski). Hanson's
  figures are something else: one estimate per Roman city, worked out from the
  area it covered. build-entities.py filed them into the curve under a year in
  the middle of the city's life, so a city was drawn in that single year, or on
  a straight line from there to the city's size in 1900. They become `est`.
- The atlas ends in 1453. Later points go, except the first one if it is near
  enough to say something about the years before; so do cities that only began
  later. (Memphis, Tennessee, with 846,000 people in 1975, was the last point of
  Memphis in Egypt.)
- Chandler's cities of AD 100 stood at 100 BC (see WRONG_SIGN).
- Modelski's cities came in twice: through the merged city list and on their own.
- "Magnesia (Asia) (1)" is a row label, not a name; and the ancient names come in
  (registry/ancient-names.json: name, and the year it gave way).
"""

import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts" / "lib"))
from atomic_json import dump_atomic  # noqa: E402

DATA = ROOT / "src" / "data"
START, END = -753, 1453  # the atlas's years
MAX_GAP = 400  # mirror of populationCurve.ts: no line is drawn over a longer gap

# Chandler's list for AD 100 stands under BC_100 in the published table: London
# with 30,000 people and Lyon with 50,000 before either was founded, Byzantium
# with 36,000. The populations of that column; no Modelski figure is among them.
WRONG_SIGN = {90000, 75000, 62000, 50000, 44000, 36000, 35000, 34000, 30000}
# and the founding dates it had pulled along (London, Lyon, Byzantium); Baghdad's
# was that of an older village; and Rome, with the year this timeline begins
STARTS = {"pl-423025": -753, "pl-79574": 47, "pl-167717": -43, "pl-520998": -657, "pl-893952": 762}
# names of the merged pairs, where the surviving record carries another site's name
NAMES = {
    "pl-912797": "Umma",
    # and the sources' own slips
    "pl-900026": "Persepolis",
    "pl-900027": "Sparta",
    "pl-900032": "Augsburg",
    "pl-550434": "Alexandria Troas",
    "pl-295279": "Iol Caesarea",
}
# Capua of the Romans is Santa Maria Capua Vetere. Its people moved to Casilinum,
# 5 km away, in 856 and took the name along; the curve had gone with them.
MOVED_CURVES = {"pl-432763": "dare-21762"}


def km(a, b):
    return math.hypot(a["lat"] - b["lat"], (a["lng"] - b["lng"]) * math.cos(math.radians(a["lat"]))) * 111.2


def search_rows(places):
    """The cities the search box knows before any layer is loaded: position,
    lifespan in the atlas window and the year of the greatest estimate in it
    (search jumps there when the city doesn't exist at the current year)."""
    rows = []
    for p in places:
        curve = p.get("populations")
        if not curve or (p["endYear"] and p["endYear"] < START):
            continue
        start = max(p["startYear"] or curve[0]["year"], START)
        inside = [q for q in curve if START <= q["year"] <= END]
        rows.append({
            "id": p["id"],
            "n": p["name"],
            "lat": round(p["lat"], 4),
            "lng": round(p["lng"], 4),
            "s": start,
            "e": min(p["endYear"] or END, END),
            "p": max(inside, key=lambda q: q["population"])["year"] if inside else start,
            **({"a": p["ancient"][0]} if "ancient" in p else {}),
        })
    return rows


def main():
    path = DATA / "places" / "places.json"
    places = json.load(open(path))
    gazetteer = {}
    for p in json.load(open(DATA / "pleiades-all.json")):
        p = p.get("properties", p)
        gazetteer[str(p["id"])] = p
    hanson = {
        ((h["startYear"] + h["endYear"]) // 2, h["estimatedPopulation"])
        for h in json.load(open(DATA / "cities" / "hanson-cities.json"))
        if h.get("estimatedPopulation")
    }
    did = Counter()

    for p in places:
        named = re.sub(r"\s*\(\d+\)$", "", p["name"])
        if named != p["name"]:
            p["name"] = p.get("modern") or "Unnamed town" if named == "Unknown" else named
            did["row labels off names"] += 1
        pts = p.pop("populations", None)
        if not pts:
            continue
        curve = []
        for q in pts:
            if (q["year"], q["population"]) in hanson:
                p["est"] = max(p.get("est", 0), q["population"])
                did["Hanson estimates"] += 1
                continue
            if q["year"] == -100 and q["population"] in WRONG_SIGN:
                did["from 100 BC to AD 100"] += 1
                if any(o["year"] == 100 for o in pts):
                    continue
                q["year"] = 100
            curve.append(q)
        curve.sort(key=lambda q: q["year"])
        kept = [q for q in curve if q["year"] <= END]
        after = next((q for q in curve if q["year"] > END), None)
        if kept and after and after["year"] - kept[-1]["year"] <= MAX_GAP and kept[-1]["year"] < END:
            kept.append(after)
        did["points after 1453"] += len(curve) - len(kept)
        if kept:
            p["populations"] = kept
        if p["id"] in STARTS:
            p["startYear"] = STARTS[p["id"]]

    # cities that began after the atlas ends; a Pleiades place under one is older than that
    out = []
    for p in places:
        if p["startYear"] > END:
            g = gazetteer.get(p.get("pid", ""), {})
            if not g.get("startYear") or g["startYear"] > END:
                did["cities younger than the atlas"] += 1
                continue
            p["startYear"], p["endYear"], p["minor"] = g["startYear"], g.get("endYear") or 0, True
        out.append(p)
    places = out

    # the same Modelski curve on two nodes a few km apart: the joined node stays
    cell = defaultdict(list)
    for p in places:
        if p.get("populations"):
            cell[int(p["lat"]), int(p["lng"])].append(p)
    gone = {}
    for p in places:
        if not p["id"].startswith("ch-modelski-"):
            continue
        slug = p["id"][len("ch-modelski-"):]
        for q in (q for dy in (-1, 0, 1) for dx in (-1, 0, 1) for q in cell[int(p["lat"]) + dy, int(p["lng"]) + dx]):
            if q is p or q["id"] in gone or q["id"].startswith("ch-modelski-"):
                continue
            mine = {(x["year"], x["population"]) for x in p["populations"]}
            theirs = {(x["year"], x["population"]) for x in q["populations"]}
            if q["id"] == f"mo-modelski-{slug}" or (km(p, q) < 12 and mine <= theirs):
                gone[p["id"]] = q["id"]
                q["startYear"] = min(q["startYear"] or p["startYear"], p["startYear"])
                break
    did["cities listed twice"] = len(gone)
    places = [p for p in places if p["id"] not in gone]
    # Lyon was Lugdunum: Chandler lists the cities under their modern names
    ancient = json.load(open(DATA / "registry" / "ancient-names.json"))
    by_id = {p["id"]: p for p in places}
    for i, row in ancient.items():
        by_id[i]["ancient"] = row
    for p in places:
        p["name"] = NAMES.get(p["id"], p["name"])
    for a, b in MOVED_CURVES.items():
        for k in ("populations", "est"):
            if k in by_id[a]:
                by_id[b][k] = by_id[a].pop(k)

    core, detail = [], []
    for p in places:
        d = p.get("dare") or {}
        first = p.get("populations") or p.get("est") or d.get("major") or d.get("type") in (11, 17)
        (core if first else detail).append(p)
    for name, rows in (("places", places), ("places-core", core), ("places-detail", detail)):
        f = DATA / "places" / f"{name}.json"
        dump_atomic(rows, f, ensure_ascii=False, separators=(",", ":"))
        with open(f, "a") as h:
            h.write("\n")
        print(f"{name}.json: {len(rows)} nodes, {f.stat().st_size // 1024} KB")
    search = search_rows(places)
    f = DATA / "registry" / "cities-search.json"
    dump_atomic(search, f, ensure_ascii=False, separators=(",", ":"))
    with open(f, "a") as h:
        h.write("\n")
    print(f"cities-search.json: {len(search)} cities")
    print(dict(did))
    if "-v" in sys.argv:
        print(gone)
        for p in places:
            c, d = p.get("populations"), p.get("dare")
            if c and d and p["startYear"] and c[0]["year"] < -30 and p["lat"] > 43 and p["lng"] < 25:
                print("early", p["id"], p["name"], p["startYear"], c[:3])


if __name__ == "__main__":
    main()
