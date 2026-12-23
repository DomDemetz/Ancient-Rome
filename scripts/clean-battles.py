#!/usr/bin/env python3
"""One battle, one point, in the right place and year. Runs after
build-unified-entities.ts and fix-articles.py, and is safe to run again.

- Wikidata counts a year zero: its -479 is 480 BC. The battles from there stood a
  year late before our era (Marathon in 489, Salamis in 479).
- The lists the battles come from name the same battle twice and three times
  (Bedriacum, the Milvian Bridge, Sarmizegetusa), and Wikidata's list has it again.
- Some stood at another place of the same name: Resaena in Israel, the Lycus of
  Pompey's battle in Ionia, Tzirallum on the Black Sea.
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from atomic_json import dump_atomic  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "src" / "data"

# the same battle under another name or number: the record that goes -> the one that stays
SAME = {
    "battle-of-allia-river": "battle-of-the-allia",
    "battle-of-ausculum": "battle-of-asculum",
    "wd-battle-of-suessula--342": "battle-of-suessola",
    "battle-of-lilybaeum-naval": "battle-of-lilybaeum",
    "battle-of-callicinus": "battle-of-callinicus",
    "battle-of-bagbrades": "battle-of-the-great-plains",
    "wd-battle-of-beneventum--211": "wd-second-battle-of-beneventum--211",
    "wd-siege-of-carthage--148": "battle-of-carthage",
    "wd-battle-of-asculum--88": "battle-of-asculum-social",
    "battle-of-colline-gate": "battle-of-the-colline-gate",
    "wd-battle-of-the-silarius-river--70": "battle-of-the-silarus-river",
    "battle-of-nicopolis-pontic": "battle-of-the-lycus",
    "battle-of-argentoratum": "battle-of-vosges",
    "battle-of-sabis-river": "battle-of-the-sabis",
    "wd-ambiorix-s-revolt--53": "battle-of-aduatuca",
    "battle-of-philippi": "second-battle-of-philippi",
    "battle-of-perugia": "siege-of-perusia",
    "battle-of-the-weser-river": "battle-of-idistaviso",
    "wd-battle-of-londinium-60": "battle-of-colchester-61",
    "battle-of-bedriacum": "first-battle-of-bedriacum",
    "second-battle-of-bedriacum": "second-battle-of-bedriacum-69",
    "wd-battles-of-bedriacum-69": "first-battle-of-bedriacum",
    "wd-battle-of-tapae-87": "battle-of-tapae-87",
    "wd-third-battle-of-tapae-101": "second-battle-of-tapae",
    "battle-of-sarmisegetuza": "siege-of-sarmizegetusa-regia",
    "battle-of-sarmizegetusa": "siege-of-sarmizegetusa-regia",
    "wd-battle-of-sarmisegetusa-106": "siege-of-sarmizegetusa-regia",
    "wd-battle-of-adamclisi-101": "battle-of-tropheum-traiani-adamclisi",
    "battle-of-cyzicus-193-actual": "battle-of-cyzicus-193",
    "battle-of-immae-218": "battle-of-antioch",
    "battle-of-resaena-243": "battle-of-resaena",
    "wd-battle-of-verona-249": "battle-of-verona-249",
    "battle-of-philippopolis": "battle-of-philippopolis-250",
    "battle-of-abrittus": "battle-of-abritus",
    "battle-of-forum-terebronii": "battle-of-abritus",
    "battle-of-milan-260": "battle-of-mediolanum",
    "wd-battle-of-pavia-271": "battle-of-pavia",
    "wd-battle-of-ch-lons-274": "battle-of-chalons-274",
    "battle-of-margum": "battle-of-margum-285",
    "battle-of-milvian-bridge": "battle-of-the-milvian-bridge",
    "battle-of-campus-ergenus": "battle-of-tzirallum",
    "battle-of-campus-ardiensis": "battle-of-mardia",
    "wd-battle-of-adrianople-324-324": "battle-of-adrianople-324",
    "battle-of-ravenna": "battle-of-rimini-432",
    "wd-siege-of-tolosa-439": "first-battle-of-toulouse",
    "battle-of-campus-mauriacus": "battle-of-the-catalaunian-plains",
    "wd-battle-of-the-maureaco-fields-451": "battle-of-the-catalaunian-plains",
    "battle-of-nedao-455": "battle-of-nedao",
    "sack-of-rome": "sack-of-rome-by-vandals",
    "wd-battle-of-ravenna-476": "battle-of-ravenna-476",
}
# where and when, against the lists: Barrington Atlas places and the encyclopedia's coordinates
MOVED = {
    "battle-of-numistro": (40.75, 15.49),
    "battle-of-the-upper-baetis": (38.03, -3.62),
    "battle-of-suthul": (36.467, 7.433),
    "battle-of-cyzicus": (40.388, 27.87),
    "battle-of-the-lycus": (40.305, 37.831),
    "battle-of-the-nile": (30.9, 31.117),
    "battle-of-resaena": (36.85, 40.067),
    "battle-of-tzirallum": (41.15, 27.8),
    "battle-of-singara": (36.323, 41.864),
    "battle-of-the-save": (45.48, 16.37),
}
YEARS = {"battle-of-suessola": -343, "battle-of-castrum-album": -141, "battle-of-noreia": -113,
         "battle-of-mons-colubrarius": 438}
TEXT = {
    "battle-of-suessola": ("Battle of Suessula", "Battle of Suessula (343 BC). Third Roman victory of the First Samnite War."),
    "battle-of-noreia": ("Battle of Noreia", "Battle of Noreia (113 BC). The Cimbri and Teutones defeat a consular army in the eastern Alps."),
    "battle-of-the-lycus": ("Battle of the Lycus", "Battle of the Lycus (66 BC). Pompey's night attack destroys the last army of Mithridates in Pontus."),
    "battle-of-tzirallum": ("Battle of Tzirallum", "Battle of Tzirallum (313 AD). Licinius defeats Maximinus Daia near Heraclea in Thrace."),
    "battle-of-idistaviso": ("Battle of Idistaviso", None),
    "second-battle-of-tapae": ("Battle of Tapae (101 AD)", "Battle of Tapae (101 AD). Trajan pushes into Dacia through the pass of the Iron Gates of Transylvania."),
    "battle-of-tapae-87": ("First Battle of Tapae", None),
    "first-battle-of-tapae": ("Second Battle of Tapae", None),
    "battle-of-the-upper-baetis": ("Battle of the Upper Baetis", "Battle of the Upper Baetis (211 BC). The brothers Publius and Gnaeus Scipio are defeated and killed in Spain."),
    "battle-of-colchester-61": ("Sack of Londinium", "Boudica burns Londinium (61 AD) before her defeat at Watling Street."),
    "second-battle-of-bedriacum-69": ("Second Battle of Bedriacum", None),
    "battle-of-margum-285": ("Battle of the Margus", None),
    "battle-of-mons-colubrarius": ("Battle of Mons Colubrarius", "Battle of Mons Colubrarius (438 AD). Aetius defeats the Visigoths."),
}


def bc(y):
    return f"{-y} BC" if y < 0 else f"{y} AD"


def clean(rows, year, prefix=""):
    bare = lambda r: r["id"][len(prefix):]  # noqa: E731
    did = {"years": 0, "twice": 0}
    for r in rows:
        m = re.search(r"--(\d+)$", r["id"])
        if m and bare(r).startswith("wd-") and r[year] == -int(m.group(1)):
            old = r[year]
            r[year] = old - 1
            if "endYear" in r:
                r["endYear"] -= 1
            r["description"] = r.get("description", "").replace(bc(old), bc(old - 1))
            did["years"] += 1
    gone = {i for i in SAME if any(bare(r) == SAME[i] for r in rows) or prefix == ""}
    first = {}
    # the atlas's own record goes before Wikidata's: it says who fought and how it ended
    for r in sorted(rows, key=lambda r: bare(r).startswith("wd-")):
        i = bare(r)
        if i in gone or not r.get("qid"):
            continue
        for other in first.get(r["qid"], ()):
            if i.startswith("wd-") and abs(other - r[year]) <= 1:
                gone.add(i)
                break
        else:
            first.setdefault(r["qid"], []).append(r[year])
    out = []
    for r in rows:
        i = bare(r)
        if i in gone:
            did["twice"] += 1
            continue
        if i in MOVED:
            r["lat"], r["lng"] = MOVED[i]
        if i in YEARS:
            r[year] = YEARS[i]
            if "endYear" in r:
                r["endYear"] = YEARS[i]
        if i in TEXT:
            r["name"] = TEXT[i][0]
            r["description"] = TEXT[i][1] or r["description"]
        out.append(r)
    print(f"  {len(rows)} -> {len(out)} {did}")
    return out


for name, year, prefix, shape in (
    ("battles/battles.json", "year", "", {"indent": 2}),
    ("battles/wikidata-battles.json", "year", "", {"indent": 2}),
    ("unified/battle.json", "startYear", "battle:", {"separators": (",", ":")}),
):
    path = DATA / name
    raw = path.read_text()
    print(name)
    dump_atomic(clean(json.loads(raw), year, prefix), path, ensure_ascii=False, **shape)
    if raw.endswith("\n"):
        with open(path, "a") as h:
            h.write("\n")

path = DATA / "wiki" / "cross-reference.json"
raw = path.read_text()
refs = json.loads(raw)
gone = [refs.pop(f"battle:{i}") for i in SAME if f"battle:{i}" in refs]
print(f"wiki/cross-reference.json\n  {len(gone)} of the battles that went")
if gone:
    dump_atomic(refs, path, ensure_ascii=False, separators=(",", ":"))
    if raw.endswith("\n"):
        with open(path, "a") as h:
            h.write("\n")
