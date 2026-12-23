#!/usr/bin/env python3
"""The harbors, as Arthur de Graauw's catalogue has them.

The first import (ingest-ancient-ports.ts) guessed at the two-letter columns.
Every harbor ended in 476, 643 without any period began in 300 BC, "X?" counted
as certain (116 of 180 lighthouses), 1,900 were named after their coordinates,
and the column with the ancient authors was left out.

Two steps:
  ports-catalogue.py read <AncientPorts.xlsx>   -> registry/ports.json
      https://www.ancientportsantiques.com/wp-content/uploads/Documents/GE/AncientPorts.xlsx
      (its sheet "Key to codes" explains the columns). Needs openpyxl.
  ports-catalogue.py apply    ancient-ports.json, unified/port.json. After
      build-unified-entities.ts, before build-entity-table.py. Idempotent.
Who names a port and what is left of it goes to its page through
build-knowledge.py; how long the map shows it, through floor-roman-kinds.py.
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from atomic_json import dump_atomic
from ports import PERIODS, REMAINS

DATA = Path(__file__).resolve().parent.parent / "src" / "data"
REGISTRY = DATA / "registry" / "ports.json"

# the catalogue's short names; inscriptions, papyri and annals are left out
AUTHORS = {a: a for a in (
    "Strabo Arrian Thucydides Pliny Livy Diodorus Xenophon Herodotus Plutarch Procopius Polybius Homer Pausanias "
    "Caesar Cicero Tacitus Appian Avienus Agatharchides Polyaenus Demosthenes Ovid Florus Virgil Frontinus Hanno "
    "Philo Synesius Suetonius Philostratus Malalas Vitruvius Ausonius Juvenal Seneca Hesiod Lucan Lucian Statius "
    "Theocritus Eusebius Vegetius Solinus Pytheas").split()}
AUTHORS |= {
    "Scylax": "Pseudo-Scylax", "Scymnos": "Pseudo-Scymnus", "Stadiasmus": "the Stadiasmus",
    "Antonine": "the Antonine Itinerary", "Ptol": "Ptolemy", "Mentioned by Ptolemy": "Ptolemy",
    "Marcian": "Marcian of Heraclea", "Stephanus": "Stephanus of Byzantium",
    "PME": "the Periplus of the Erythraean Sea", "Apollonius": "Apollonius of Rhodes", "Bible": "the Bible",
    "Mela": "Pomponius Mela", "Josephus Flavius": "Josephus", "Amarna Letters": "the Amarna letters",
    "Dio Cassius": "Cassius Dio", "Silius": "Silius Italicus", "Cosmas": "Cosmas Indicopleustes",
    "Zosimos": "Zosimus", "Rutilius": "Rutilius Namatianus", "Ammian": "Ammianus Marcellinus",
    "Aristides": "Aelius Aristides", "Nepos": "Cornelius Nepos", "Curtius": "Curtius Rufus",
    "PlinyYoung": "Pliny the Younger", "Homer Odyssey": "Homer",
}


def modern(text):
    """The place of today, in words: "R Melet near Ordu", "BA settlement"."""
    text = re.sub(r"\s+", " ", text or "").strip(" ,;")
    text = re.sub(r"\bR (?=[A-Z])", "river ", text)
    for short, long in ((r"\bBA\b", "Bronze Age"), (r"\bIA\b", "Iron Age"), (r" & ", " and "), (r"\bca\b\.? ?", "about ")):
        text = re.sub(short, long, text)
    return re.sub(r" ,", ",", text).replace("Le Piree", "Piraeus")


def read(path):
    import openpyxl

    rows = openpyxl.load_workbook(path, read_only=True, data_only=True)["PLACES"].iter_rows(values_only=True)
    head = next(rows)
    grid = defaultdict(list)
    for r in rows:
        r = {k: v for k, v in zip(head, r) if k and v not in (None, "")}
        if "LATITUDE" in r and "LONGITUDE" in r:
            r["at"] = float(r["LATITUDE"]), float(r["LONGITUDE"])
            grid[round(r["at"][0], 1), round(r["at"][1], 1)].append(r)

    # the rows have no lasting number: they are told apart by today's place name,
    # which the first import kept in the description and this one in the registry
    before = json.load(open(REGISTRY)) if REGISTRY.exists() else {}
    out, lost = {}, []
    for p in json.load(open(DATA / "ancient-ports.json")):
        near = [r for i in (-.1, 0, .1) for j in (-.1, 0, .1)
                for r in grid.get((round(round(p["lat"], 1) + i, 1), round(round(p["lng"], 1) + j, 1)), ())]
        far = lambda r: abs(r["at"][0] - p["lat"]) + abs(r["at"][1] - p["lng"])
        first = re.search(r"\(modern: (.*)\) in ", p.get("description") or "")
        now = modern(first.group(1)) if first else before.get(p["id"], {}).get("modern")
        same = [r for r in near if now and modern(str(r.get("NAME_MOD", ""))) == now]
        same = same or [r for r in near if far(r) < 0.003]
        if not same:
            lost.append(p["name"])
            continue
        r = min(same, key=far)
        e = {}
        if r.get("NAME"):
            e["name"] = re.sub(r"\s+", " ", str(r["NAME"])).strip()
        e["modern"] = modern(str(r.get("NAME_MOD", "")))
        if re.fullmatch(r"-?\d+(\.0)?", str(r.get("FOUNDATION", ""))) and -9000 < float(r["FOUNDATION"]) < 1453:
            e["from"] = int(float(r["FOUNDATION"])) or None
        e["periods"] = [k for k in PERIODS if r.get(k) == "X"]
        e["remains"] = [k for k in REMAINS if r.get(k) == "X"]
        if r.get("PH") == "X?":
            e["maybeLighthouse"] = True
        names = []
        for part in re.split(r"\s*;\s*", str(r.get("AUTH_ANC", ""))):
            who = AUTHORS.get(re.split(r"[,(:]| quoted", part.strip())[0].strip())
            if who and who not in names:
                names.append(who)
        e["authors"] = names
        out[p["id"]] = {k: v for k, v in e.items() if v}
    dump_atomic(dict(sorted(out.items())), REGISTRY)
    print(f"{len(out)} harbors read, not found: {lost}")


def sentence(e):
    """What the catalogue says of the place, for the card."""
    said = []
    if e.get("modern"):
        first = e["modern"].split(",")[0]
        if e.get("name"):
            said.append(f"Harbor at today's {first}." if re.match(r"[A-ZÀ-Ž][\w'’-]+( [\w'’-]+){0,2}$", first)
                        else stop(f"Harbor. The place today: {e['modern']}"))
        elif e["modern"] != first:
            said.append(stop(e["modern"][0].upper() + e["modern"][1:]))
    times = [PERIODS[p] for p in e.get("periods", ())]
    if times:
        said.append(f"Settled in {listed(times)} times.")
    if e.get("maybeLighthouse"):
        said.append("There may have been a lighthouse.")
    return " ".join(said)


def stop(text):
    return text if text[-1] in ".?!" else f"{text}."


def listed(words):
    return words[0] if len(words) == 1 else f"{', '.join(words[:-1])} and {words[-1]}"


def apply():
    known = json.load(open(REGISTRY))
    for path, prefix, kind in ((DATA / "ancient-ports.json", "", "portType"),
                               (DATA / "unified" / "port.json", "port:", "subtype")):
        rows = json.load(open(path))
        n = 0
        for p in rows:
            e = known.get(p["id"].removeprefix(prefix))
            if not e:
                continue
            n += 1
            p.pop("startYear", None)
            if not p.get("destroyedYear"):
                p.pop("endYear", None)
            if e.get("from"):
                p["startYear"] = e["from"]
            sure = set(e.get("remains", ()))
            if p.get(kind) == "lighthouse" and "PH" not in sure:
                p[kind] = "harbour"
            if p.get(kind) == "shipyard" and not sure & {"SH", "SY"}:
                p[kind] = "harbour"
            for holder in (p, p.get("props")):
                if holder is not None:
                    holder["description"] = sentence(e)
        dump_atomic(rows, path, **({"indent": 2} if path.name == "ancient-ports.json" else {}))
        print(f"{path.name}: {n} of {len(rows)} after the catalogue")


if __name__ == "__main__":
    read(sys.argv[2]) if sys.argv[1:2] == ["read"] else apply()
