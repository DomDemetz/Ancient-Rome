#!/usr/bin/env python3
"""The shipwrecks, held against the Oxford Roman Economy Project's database.

The first list had two faults. 210 wrecks (`sw-`) were written from memory:
some are famous ships with the wrong century, most are no ships at all
("Carthage Harbor A"). And the import of the Harvard list gave every date it
did not like (blank, or later than 600 AD) the years 200 BC to 400 AD, so that
the Vikings of Gokstad and Oseberg sailed in the time of Augustus.

src/data/registry/wrecks-checked.json has the verdicts of 23 December 2026,
from https://oxrep.classics.ox.ac.uk/databases/shipwrecks_database/ : for each
wreck its years there (null: unknown there as well), or its place under "gone".

Works on shipwrecks.json and unified/shipwreck.json. Idempotent; run it after
build-unified-entities.ts and before build-entity-table.py.
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from atomic_json import dump_atomic

DATA = Path(__file__).resolve().parent.parent / "src" / "data"
CHECKED = json.load(open(DATA / "registry" / "wrecks-checked.json"))
KEPT, GONE = CHECKED["kept"], set(CHECKED["gone"])


def put(e, key, value):
    if value is None:
        e.pop(key, None)
    else:
        e[key] = value


for path, prefix, cargo in (
    (DATA / "shipwrecks" / "shipwrecks.json", "", "cargoType"),
    (DATA / "unified" / "shipwreck.json", "shipwreck:", "subtype"),
):
    rows = json.load(open(path))
    raw = open(path).read(400)
    out = []
    for e in rows:
        bare = e["id"].removeprefix(prefix)
        if bare in GONE:
            continue
        props = e.get("props", e)
        if v := KEPT.get(bare):
            put(e, "startYear", v["from"])
            put(e, "endYear", v["to"])
            if "name" in v:
                e["name"] = v["name"]
                put(e, cargo, v["cargo"])
                put(props, "depth", v["depth"])
                for holder in {id(e): e, id(props): props}.values():
                    put(holder, "description", v["text"])
        # says where the row is from, and nothing about the ship
        for holder in (e, props):
            if holder.get("description") == "From DARMC database":
                del holder["description"]
        out.append(e)
    dump_atomic(out, path, **({"indent": 2} if "\n  " in raw else {}))
    print(f"{path.name}: {len(rows)} -> {len(out)}")
