#!/usr/bin/env python3
"""Nothing Roman before Rome: later starts for kinds that imply her.

The gazetteers date a site by period: "Roman" opens in 30 BC, "Hellenistic"
in 330 BC. Read as years, that put 129 Roman forts and 63 villas into Britain
before Claudius landed, forts into Dacia a century before Trajan, and road
stations onto a map without a Roman road. A period label says "some time in
here"; what KIND of thing it is says more. So a start that is no more than a
period's opening moves to the later of
  - the year the kind of thing first existed (NOT_BEFORE), and
  - the year Rome held the spot, by the same borders the map draws.

Left alone: years a source gives for the site itself (Caesar's camps before
Alesia, the villa under the Auditorium); in the East, baths, theaters and
bridges, which were built before and without Rome; the fortresses of Herod's
kingdom.

Where a source gives no start or no end at all, the same knowledge becomes an
implied window (impliedFrom / impliedTo; `f` and `u` in the atlas): the map
keeps the site to it, nothing prints it as a date. Without it 4,700 undated
villas stood in the Bronze Age and 6,600 in the year 1200.

Works on places.json (and its two tiers) and entity-table.json. Needs shapely.
Idempotent. Usage: floor-roman-kinds.py places | entities
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

from shapely.geometry import Point, shape
from shapely.prepared import prep

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from atomic_json import dump_atomic

DATA = Path(__file__).resolve().parent.parent / "src" / "data"
TAX = json.load(open(DATA / "taxonomy.json"))
DARE = {int(k): v for k, v in TAX["sources"]["dare"].items()}

# openings of the periods the gazetteers sort by, not anybody's founding year
PERIODS = {-2000, -1000, -800, -750, -600, -550, -500, -337, -330, -323, -300,
           -200, -144, -100, -50, -30, -27, 300}
ROMAN = {-30, -27}

# Rome's own, wherever they stand
ALWAYS = {"villa", "road-station", "amphitheater"}
# Rome's own unless a source gives the year (campaigns went ahead of the borders)
ARMY = {"camp", "fort", "watchtower"}
# Rome's own in the West and North only
CITY = {"bath", "aqueduct", "theater", "bridge", "basilica", "forum", "circus"}

# first of their kind: the villa of Cato's day (earlier ones are farms, or
# dated on their own), the Via Appia, the wooden arenas of Campania, Pharos,
# the Basilica Porcia, the first houses built as churches, Antony and Pachomius
NOT_BEFORE = {"villa": -200, "road-station": -312, "amphitheater": -130,
              "lighthouse": -300, "basilica": -184, "church": 230, "monastery": 300}
MITHRAS = re.compile(r"mithr(a?eum|äum)|mitreo", re.I)
MITHRAS_FROM = 80
CHRISTIAN = re.compile(
    r"\b(san|santa|sant|santi|saint|st|ss|ag|agios|agia|hagia|hagios|church|chiesa|kirche|"
    r"cathedral|monastery|baptister\w+)\b", re.I)

# read up one by one
KNOWN = {
    "building:173078007": -46,  # Basilica Julia, dedicated by Caesar
    "building:360837130": -25,  # Basilica Neptuni, Agrippa
    "building:528606605": 340,  # Santa Costanza
    "building:697721": 393,     # the church on Mount Nebo
    "building:610184253": 100,  # hippodrome of Tyre
    "building:103030031": 160,  # Mithraeum of Lucretius Menander, Ostia
    "building:960323262": 200,  # Mithraeum by the Circus Maximus
    "building:17649950": 240,   # London Mithraeum
}


# the word on the record says whose fort it was
ROMAN_FORT = re.compile(
    r"\b(roman|castra|castrum|castellum|kastell|kleinkastell|auxiliary|legionary|fortlet|"
    r"milecastle|mile fort\w*|turret|praesidium|vexillation|castrul|burgus|marching|"
    r"temporary camp|practice camp|signal station)\b", re.I)
MEDIEVAL = re.compile(
    r"\b(castillo|castelo|castell de|castello|ch[âa]teau|schloss|castle of|alcazaba|"
    r"alc[aá]zar|torre)\b", re.I)
MEDIEVAL_FROM = 700
WALL = re.compile(r"\b(turret|milecastle)\b", re.I)
WALL_FROM = 122  # Hadrian's

# in use while there was a Rome to use them, and hardly beyond 650 even in the East
COUNTRYSIDE = {"villa", "road-station", "camp", "amphitheater"}
COUNTRYSIDE_END = 650
LAG = 50  # as for the settlements (temporal.ts)
# standing, but no longer what they were built for: the horizon of the gazetteers
TOWN = {"bath", "farm", "theater", "circus", "aqueduct", "forum", "temple", "press", "workshop"}
HORIZON = 800


def snapshots():
    out = []
    for s in json.load(open(DATA / "territories" / "territories.json")):
        if s["id"] in ("rome", "eastern-empire") and s["status"] == "controlled":
            g = shape(s["boundaries"]["geometry"])
            g = g if g.is_valid else g.buffer(0)
            out.append((s["year"], prep(g.buffer(0.08))))  # drawn borders are not surveyed ones
    return sorted(out, key=lambda x: x[0])


SNAPS = snapshots()
_cache = {}


def roman_since(lat, lng):
    k = (round(lat, 2), round(lng, 2))
    if k not in _cache:
        p = Point(lng, lat)
        y = next((y for y, g in SNAPS if g.contains(p)), None)
        if lat > 54.9 and -8 < lng < -1:
            y = max(y or 79, 79)  # Agricola; the camps of Severus lie beyond any border
        _cache[k] = y
    return _cache[k]


def start_for(kind, name, lat, lng, start, end):
    """The start to show, never earlier than the one given."""
    if start in (None, 0):
        return start
    floor = start
    name = name or ""
    if kind in NOT_BEFORE:
        # a villa or farmhouse with archaic or classical finds was there
        if not (kind == "villa" and start <= -432):
            floor = max(floor, NOT_BEFORE[kind])
    if MITHRAS.search(name) and kind in ("temple", "sanctuary", "building"):
        floor = max(floor, MITHRAS_FROM)
    if kind in ("basilica", "church", "monastery") and CHRISTIAN.search(name):
        floor = max(floor, 300)
    west = lng < 19 or lat > 43
    herod = 31 <= lat <= 33.6 and 34.2 <= lng <= 36.2
    if (
        (kind in ALWAYS and not (kind == "villa" and start <= -432))
        or (kind in ARMY and start in (ROMAN if kind != "camp" else PERIODS) and not herod)
        or (kind in CITY and west and start in ROMAN)
    ):
        since = roman_since(lat, lng)
        # Justinian's reconquests founded nothing
        if since is not None and since <= 330:
            floor = max(floor, since)
    if end not in (None, 0) and floor > end:
        return start
    return floor


_held = {}


def roman_until(lat, lng):
    k = (round(lat, 2), round(lng, 2))
    if k not in _held:
        p = Point(lng, lat)
        # beyond every border only Scotland gets here: Severus's army left in 211
        _held[k] = next((y for y, g in reversed(SNAPS) if g.contains(p)), 211)
    return _held[k]


def implied(kind, name, lat, lng, start, end, roman):
    """(from, to) for what no source dates; None where nothing follows."""
    name = name or ""
    since = roman_since(lat, lng)
    ours = kind in COUNTRYSIDE or (
        kind in ("fort", "watchtower")
        and (roman or ROMAN_FORT.search(name))
        and not MEDIEVAL.search(name))
    lo = hi = None
    if start in (None, 0):
        if kind == "fort" and MEDIEVAL.search(name) and not ROMAN_FORT.search(name):
            lo = MEDIEVAL_FROM
        elif WALL.search(name) and 54.7 < lat < 55.2:
            lo = WALL_FROM
        elif MITHRAS.search(name):
            lo = MITHRAS_FROM
        elif ours or (kind in CITY and (lng < 19 or lat > 43)):
            lo = max([y for y in (since if since and since <= 330 else None,
                                  NOT_BEFORE.get(kind)) if y is not None], default=None)
        elif kind in NOT_BEFORE:
            lo = NOT_BEFORE[kind]
    # what began in Roman times (or nobody knows when) within Roman borders
    if end in (None, 0) and since is not None and (start is None or start < 400):
        if ours:
            hi = min(roman_until(lat, lng) + LAG, COUNTRYSIDE_END)
        elif kind in TOWN:
            hi = HORIZON
        for first in (start, lo):
            if hi is not None and first not in (None, 0) and hi <= first:
                hi = None
    return lo, hi


def places():
    n = Counter()
    for f in ("places", "places-core", "places-detail"):
        p = DATA / "places" / f"{f}.json"
        rows = json.load(open(p))
        for r in rows:
            kind = DARE.get((r.get("dare") or {}).get("type"))
            if kind in (None, "settlement") or r.get("populations"):
                continue
            s = start_for(kind, r["name"], r["lat"], r["lng"], r.get("startYear"), r.get("endYear"))
            if s != r.get("startYear"):
                r["startYear"] = s
                n[f, kind] += 1
        dump_atomic(rows, p, ensure_ascii=False, separators=(",", ":"))
        with open(p, "a") as h:
            h.write("\n")
    print("later starts, places:", {k: v for (f, k), v in n.most_common() if f == "places"})


def entities():
    from importlib.util import module_from_spec, spec_from_file_location

    spec = spec_from_file_location("atlas", Path(__file__).with_name("build-entity-atlas.py"))
    atlas = module_from_spec(spec)
    spec.loader.exec_module(atlas)
    dare = {r["id"]: r["dare"]["type"]
            for r in json.load(open(DATA / "places" / "places.json")) if r.get("dare")}
    p = DATA / "entities" / "entity-table.json"
    rows = json.load(open(p))
    n = Counter()
    windows = Counter()
    for e in rows:
        e.pop("impliedFrom", None)
        e.pop("impliedTo", None)
        types = [dare[k[6:]] for k in e["sources"] if k.startswith("place:") and k[6:] in dare]
        built = next((DARE[t] for t in types if DARE.get(t) not in (None, "settlement")), None)
        kind = atlas.kind_of(e, built)
        s = e.get("attestedFrom")
        # "until modern" on a villa says that there is a ruin to see
        if kind in ("villa", "road-station", "camp") and (e.get("attestedTo") or 0) >= 1453 \
                and (s is None or s < 400):
            del e["attestedTo"]
            n["no villa in 1453"] += 1
        new = KNOWN.get(e["id"]) or start_for(kind, e.get("name"), e["lat"], e["lng"], s, e.get("attestedTo"))
        if new != s:
            e["attestedFrom"] = new
            n[kind] += 1
        roman = any(DARE.get(t) in ARMY for t in types)
        lo, hi = implied(kind, e.get("name"), e["lat"], e["lng"], new, e.get("attestedTo"), roman)
        if lo is not None:
            e["impliedFrom"] = lo
            windows[kind, "from"] += 1
        if hi is not None:
            e["impliedTo"] = hi
            windows[kind, "to"] += 1
    dump_atomic(rows, p, ensure_ascii=False, separators=(",", ":"))
    print("later starts, entities:", dict(n.most_common()))
    print("implied:", {f"{k} {side}": v for (k, side), v in windows.most_common()})


if __name__ == "__main__":
    {"places": places, "entities": entities}[sys.argv[1]]()
