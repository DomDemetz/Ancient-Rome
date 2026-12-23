#!/usr/bin/env python3
"""
Join ORBIS trade sites onto canonical place nodes (places.json), same
pattern as the dare/vici attributions: one node, many dataset memberships.

- Matched place nodes gain  orbis: {"id": <orbisId>, "type": <siteType>}
- Matched orbis sites (orbis.json + orbis-temporal.json) gain  node: <placeId>
- Provenance goes to registry/crosswalk-orbis.json

Match tiers:
  1. the pairs in BY_HAND
  2. the same name (as it is, as it was, or as it is now) on a settlement within
     20 km: ORBIS places its sites roughly, Tarraco 2.4 km from the town
  3. the nearest town within 3 km, or any settlement within 2 km
What is left is network, not places: capes, river mouths, open sea.

Only settlements count. A site joined to a villa was on the map in neither
layer: the network leaves joined sites to the settlements, and those draw no villas.

Runs after clean-places.py. Idempotent: strips prior orbis/node fields before re-matching.
"""
import json
import math
import os
import re
from collections import Counter

BASE = os.path.join(os.path.dirname(__file__), "..", "src", "data")


def load(rel):
    with open(os.path.join(BASE, rel)) as f:
        return json.load(f)


def save(rel, data):
    path = os.path.join(BASE, rel)
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
        f.write("\n")
    print(f"  wrote {rel} ({os.path.getsize(path) // 1024} KB)")


def norm(s):
    return s.lower().replace("-", " ").strip()


def km(lat1, lng1, lat2, lng2):
    return math.hypot((lat1 - lat2) * 111.0, (lng1 - lng2) * 111.0 * math.cos(math.radians(lat1)))


SETTLEMENT = {int(t) for t, kind in load("taxonomy.json")["sources"]["dare"].items() if kind == "settlement"}
BY_HAND = {
    "apollonia-sozousa": "pl-373732",
    "azotus-paralios": "pl-687843",
    "claudia-aprensis": "pl-511153",
    "cyrrhus": "dare-21509",
    "domavium": "pl-207427",
    "flaviopolis": "wd-Q1139057",
    "hephaistia": "dare-22859",
    "lapethos": "dare-22725",
    "melitene": "pl-629040",
    "myndos": "dare-21430",
    "naucratis": "dare-21703",
    "neapolis-thrace": "pl-501523",
    "oxyrhynchus": "pl-736983",
    "pantikapaion": "pl-854719",
    "thebai": "pl-786017",
}

places = load("places/places.json")
for p in places:
    p.pop("orbis", None)
by_id = {p["id"]: p for p in places}


def is_place(p):
    t = p.get("dare", {}).get("type")
    return p.get("populations") or p.get("est") or t in SETTLEMENT


grid = {}
for p in places:
    if is_place(p):
        grid.setdefault((round(p["lat"] * 4), round(p["lng"] * 4)), []).append(p)


def around(s):
    """The settlements near a site, nearest first."""
    k0, k1 = round(s["lat"] * 4), round(s["lng"] * 4)
    near = (p for dk in range(-1, 2) for dl in range(-1, 2) for p in grid.get((k0 + dk, k1 + dl), ()))
    return sorted(((km(s["lat"], s["lng"], p["lat"], p["lng"]), p["id"], p) for p in near), key=lambda x: x[:2])


def names(p):
    return {norm(re.sub(r"\s*\(.*\)|[?\[\]‘’*]", "", n)) for n in (p["name"], p.get("ancient", [""])[0], p.get("modern", ""))}


def match(s):
    if s["id"] in BY_HAND:
        p = by_id[BY_HAND[s["id"]]]
        return p, km(s["lat"], s["lng"], p["lat"], p["lng"]), "hand"
    near = around(s)
    name = norm(re.sub(r"\s*\(.*\)| Pr\.$", "", s["name"]))
    for d, _, p in near:
        if d < 20 and name in names(p):
            return p, d, "name"
    if re.search(r"^Mouth of|\(river\)| Pr\.$| Mons$", s["name"]):
        return None
    for d, _, p in near:
        if d < 3 and (p.get("populations") or p.get("dare", {}).get("major")):
            return p, d, "coord"
    if near and near[0][0] < 2:
        return near[0][2], near[0][0], "coord"
    return None


sites_by_file = {rel: load(rel) for rel in ("trade/orbis.json", "trade/orbis-temporal.json")}
orbis_sites = sites_by_file["trade/orbis-temporal.json"]["sites"]

crosswalk = {}
claimed = {}  # placeId -> (orbisId, km): node carries only its closest orbis site
stats = Counter()
for s in orbis_sites:
    hit = match(s)
    if not hit:
        stats["unlinked"] += 1
        continue
    p, d, method = hit
    stats[method] += 1
    crosswalk[s["id"]] = {"node": p["id"], "km": round(d, 2), "method": method}
    prev = claimed.get(p["id"])
    if prev is None or d < prev[1]:
        claimed[p["id"]] = (s["id"], d)

site_types = {s["id"]: s["siteType"] for s in orbis_sites}
for place_id, (orbis_id, _d) in claimed.items():
    by_id[place_id]["orbis"] = {"id": orbis_id, "type": site_types[orbis_id]}

for rel, data in sites_by_file.items():
    for s in data["sites"]:
        s.pop("node", None)
        hit = crosswalk.get(s["id"])
        if hit:
            s["node"] = hit["node"]
    save(rel, data)

save("places/places.json", places)
for tier in ("places-core", "places-detail"):
    save(f"places/{tier}.json", [by_id[p["id"]] for p in load(f"places/{tier}.json")])
save("registry/crosswalk-orbis.json", dict(sorted(crosswalk.items())))

print(
    f"orbis join: {len(crosswalk)}/{len(orbis_sites)} sites linked "
    f"({dict(stats)}); "
    f"{len(claimed)} place nodes carry orbis attribution"
)
