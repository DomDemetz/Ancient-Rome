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
- Some cities were there twice, as the ancient town and as the later one (SAME).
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
NEAR = {"Neapaphus": "Paphos"}  # "11 km east of", by the name it had
NAMES = {
    "pl-912797": "Umma",
    "dare-22716": "Paphos",  # "Neapaphus"; the older town is Palaepaphus
    # and the sources' own slips
    "pl-900026": "Persepolis",
    "pl-900027": "Sparta",
    "pl-900032": "Augsburg",
    "pl-550434": "Alexandria Troas",
    "pl-295279": "Iol Caesarea",
    "pl-707558": "Nicosia",
    "dare-22307": "Rayy",
    "dare-26057": "Combe Down",
    "pl-481900": "Ohrid",
    "pl-785975": "Qus",
    "pl-727188": "Fuwwah",
    "pl-894043": "Anbar",
    "pl-29802": "Kerman",
    "pl-167719": "Vienne",
    "ch-chandler-brussel-1374": "Brussels",
    "ch-chandler-konye-urgench-1200": "Gurganj",
    "ch-chandler-louveigne-1200": "Leuven",
    "ch-chandler-nurnberg-1219": "Nuremberg",
    "ch-chandler-oporto-1383": "Porto",
    "ch-chandler-sidjilmasa-757": "Sijilmasa",
    "dare-22333": "Eridu",  # Tell Abu Shahrain; the gazetteer calls it Larsa
}
# One city, two nodes: the gazetteer's Mediolanum and the population table's Milan
# drew two dots and two names on one spot. The first goes into the second.
SAME = {
    "dare-1445": "pl-383706",  # Milan
    "dare-299": "pl-108751",  # Cologne
    "dare-16879": "pl-462410",  # Palermo
    "pl-77402394": "pl-520998",  # Byzantium, Constantinople
    "pl-935832829": "pl-961873",  # Erk Kala, the oldest part of Merv
    "ch-chandler-qum-1150": "pl-903036",  # Qom
    "ch-chandler-rayy-800": "dare-22307",  # Rayy
    "ch-chandler-nicosia-1400": "pl-707558",  # Nicosia
    "dare-41280": "pl-452416",  # Rhegium, and the cape beside it
    "dare-22334": "dare-22333",  # Eridu
    "ch-hanson-melitene": "pl-629040",
    # and these stood elsewhere: the table's coordinates were looked up by name
    "ch-chandler-ohrid-1000": "pl-481900",  # stood in northern Bulgaria
    "ch-chandler-kush-800": "pl-785975",  # Qus in Upper Egypt, not Kush in the Sudan
    "ch-chandler-fua-1090": "pl-727188",  # Fuwwah on the Nile, stood in Alexandria
    "ch-chandler-dongola-975": "pl-865674318",  # the old Dongola of the kings of Makuria
    "ch-chandler-anbar-800": "pl-894043",
    "ch-chandler-kalaa-1050": "wd-Q500367",  # the Qal'a of the Hammadids
    "ch-chandler-elvira-1000": "dare-39583",
    "ch-chandler-kerkira--430": "dare-21985",
    "ch-chandler-kerman-1100": "pl-29802",
    "ch-chandler-yadz-1300": "pl-29811",
}
# the files that name a place node, and follow it there
REFER = ("registry/crosswalk-hanson.json", "registry/crosswalk-modelski.json",
         "registry/crosswalk-orbis.json", "trade/orbis.json", "trade/orbis-temporal.json")
# Slips in the population table: Palermo with 125 people between 90,000 and
# 150,000, Baghdad with 10,000 between 150,000 and 100,000, Aleppo and Tbilisi
# with none in cities that were there.
SLIPS = {("pl-462410", 1150): 125000, ("pl-893952", 1150): 100000, ("pl-658409", 1300): None, ("pl-863903", 1100): None}
# Rome destroyed both in 146 BC, and Caesar founded both again a hundred years later
RUINED = {"pl-314921": (-146, -44), "pl-900000": (-146, -44)}
# Bobastro stood on Malaga: Ibn Hafsun's fortress is in the mountains, 40 km inland
MOVED = {
    "ch-chandler-bobastro-900": (36.9014, -4.7817),
    "ch-chandler-sarai-1250": (47.18, 47.43),  # the Golden Horde's capital on the lower Volga, not on the Oka
}
# The table knows a city from its first estimate to its last: Pliska was there in
# the year 800 and in no other, Kiev came up in 1000. Founded or first named, and
# the end where a city ended.
LIVES = {
    "ch-chandler-aror-622": (450, 962),
    "ch-chandler-astrakhan-800": (750, None),
    "ch-chandler-bergen-1270": (1070, None),
    "ch-chandler-bobastro-900": (880, 928),
    "ch-chandler-bost-1100": (661, 1221),
    "ch-chandler-dublin-1050": (841, None),
    "ch-chandler-edinburgh-1327": (1125, None),
    "ch-chandler-erfurt-1200": (742, None),
    "ch-chandler-gdansk-1367": (997, None),
    "ch-chandler-hamburg-1311": (808, None),
    "ch-chandler-kiev-1000": (860, None),
    "ch-chandler-konye-urgench-1200": (712, 1388),
    "ch-chandler-krakow-1300": (965, None),
    "ch-chandler-leipzig-1189": (1015, None),
    "ch-chandler-lubeck-1227": (1143, None),
    "ch-chandler-magdeburg-1300": (805, None),
    "ch-chandler-marrakech-1100": (1070, None),
    "ch-chandler-moscow-1337": (1147, None),
    "ch-chandler-munich-1255": (1158, None),
    "ch-chandler-nizhniy-novgorod-1350": (1221, None),
    "ch-chandler-novgorod-1000": (859, None),
    "ch-chandler-nurnberg-1219": (1050, None),
    "ch-chandler-pliska-800": (681, 1000),
    "ch-chandler-preslav-900": (893, 1000),
    "ch-chandler-pskov-1100": (903, None),
    "ch-chandler-riga-1450": (1201, None),
    "ch-chandler-roskilde-1274": (980, None),
    "ch-chandler-sarai-1250": (1250, 1395),
    "ch-chandler-sidjilmasa-757": (757, 1393),
    "ch-chandler-smolensk-1150": (863, None),
    "ch-chandler-tver-1300": (1164, None),
    "ch-chandler-vilnius-1350": (1323, None),
    "ch-chandler-vladimir-1175": (1108, None),
    "dare-39583": (756, 1010),  # Medina Elvira
    "pl-810796636": (825, None),  # Murcia
    "pl-818739154": (697, None),  # Venice
    "pl-900041": (985, None),  # Montpellier
    "pl-912821": (636, None),  # Basra
    "pl-894043": (-30, 1300),  # Anbar
    "wd-Q500367": (1007, 1152),
}
# Capua of the Romans is Santa Maria Capua Vetere. Its people moved to Casilinum,
# 5 km away, in 856 and took the name along; the curve had gone with them.
MOVED_CURVES = {
    "pl-432763": "dare-21762",
    "pl-226660": "dare-16458",  # Cherson of the Byzantines in the Crimea; Kherson is of 1778
    # Hanson measured the city; his figure was matched to the village next to it
    "pl-736934": "pl-736948",  # Arsinoe in the Fayum, once Crocodilopolis
    "pl-599913": "pl-599821",  # Naxos: a tower on the far side of the island
    "dare-23680": "pl-433122",  # Sinuessa: its baths
    "dare-26057": "wd-Q22889",  # Bath: a villa at Combe Down
}
# and these had lost it to Chandler's curve, which says nothing of Roman times
HANSON = {
    "hanson-damascus": "pl-678106",
    "hanson-elephantine": "pl-786021",
    "hanson-ephesus": "pl-900001",
    "hanson-nicomedia": "pl-511337",
    "hanson-pergamum": "pl-550812",
    "hanson-smyrna": "pl-550893",
    "hanson-tanis": "dare-21698",
    "hanson-thessalonica": "pl-491741",
}


# the gazetteer's country codes: "Kirman IRN", and sometimes nothing but "IRN"
CODES = re.compile(r"\s*\b(?:AFG|ALB|ARM|AZE|BAN|BRM|CHN|CYX|ETH|GEO|GRE|IRN|IRQ|LBY|PAK|POR|SAU|SRI|TKM|UKR|UZB)\b")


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
        if CODES.search(p.get("modern", "")):
            p["modern"] = CODES.sub("", p["modern"]).strip()
            if not p["modern"]:
                p.pop("modern")
            did["country codes off names"] += 1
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
    by_id = {p["id"]: p for p in places}
    for a, b in SAME.items():
        if a not in by_id:
            continue
        old, new = by_id[a], by_id[b]
        new["startYear"], new["endYear"] = min(old["startYear"], new["startYear"] or old["startYear"]), max(old["endYear"], new["endYear"])
        if new.get("wiki", ["", "chandler"])[1].startswith("chandler"):
            new.pop("wiki", None)  # the ancient town's record says more
        new.pop("near", None)  # "2 km from" itself
        for k, v in old.items():
            if k != "near" and not (k == "modern" and "dare" in new):
                new.setdefault(k, v)
        did["two nodes for one city"] += 1
    places = [p for p in places if p["id"] not in SAME]
    if "orbis" in by_id.get("ch-chandler-bobastro-900", {}):
        by_id["pl-265963"]["orbis"] = by_id["ch-chandler-bobastro-900"].pop("orbis")
    for i, (lat, lng) in MOVED.items():
        by_id[i]["lat"], by_id[i]["lng"] = lat, lng
    for i, (start, end) in LIVES.items():
        by_id[i]["startYear"], by_id[i]["endYear"] = start, end or by_id[i]["endYear"]
    for p in places:
        c = p.get("populations")
        if not c:
            continue
        for q in c:
            q["population"] = SLIPS.get((p["id"], q["year"]), q["population"])
        c = [q for q in c if q["population"] is not None]
        if p["id"] in RUINED and all(q["population"] for q in c):
            fall, again = RUINED[p["id"]]
            last = [q for q in c if q["year"] < fall][-1]["population"]
            c += [{"year": fall - 1, "population": last}, {"year": fall, "population": 0}, {"year": again, "population": 0}]
            c.sort(key=lambda q: q["year"])
        p["populations"] = c
        if p["id"] in STARTS:
            p["startYear"] = STARTS[p["id"]]
    # Lyon was Lugdunum: Chandler lists the cities under their modern names
    ancient = json.load(open(DATA / "registry" / "ancient-names.json"))
    by_id = {p["id"]: p for p in places}
    for i, row in ancient.items():
        by_id[i]["ancient"] = row
    for p in places:
        p["name"] = NAMES.get(p["id"], p["name"])
        if p.get("near"):
            p["near"][0] = NEAR.get(p["near"][0], p["near"][0])
    for a, b in MOVED_CURVES.items():
        for k in ("populations", "est"):
            if k in by_id[a]:
                by_id[b][k] = by_id[a].pop(k)
                by_id[b].pop("minor", None)
    sizes = {h["id"]: h.get("estimatedPopulation") for h in json.load(open(DATA / "cities" / "hanson-cities.json"))}
    for h, i in HANSON.items():
        by_id[i]["est"] = sizes[h]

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
    to = {**SAME, "ch-chandler-bobastro-900": "pl-265963"}  # what pointed there meant the port of Malaga
    for name in REFER:
        f = DATA / name
        raw = f.read_text()
        text = re.sub(r'"(%s)"' % "|".join(map(re.escape, to)), lambda m: f'"{to[m.group(1)]}"', raw)
        if text != raw:
            f.write_text(text)
            print(f"{name}: follows the nodes")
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
