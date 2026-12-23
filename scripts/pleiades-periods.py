#!/usr/bin/env python3
"""Pleiades dates a place by period, "Roman" or "Late Antique". The first import
wrote one year in the middle of each: a Roman town began in 50 AD, and one known
from that period alone was on the map in the year 50 and in no other. A period is
its years, as the Barrington Atlas counts them and the other places here have
them; and a place without a period (it got 50 to 250) has no date.

Runs after build-entities.py and build-unified-entities.ts. Safe to run again:
none of the years it writes is one it looks for.
"""

import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from atomic_json import dump_atomic  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "src" / "data"

# archaic, classical, hellenistic, Roman, late antique: the middle -> from, to
PERIOD = {-600: (-750, -550), -450: (-550, -330), -200: (-330, -30), 50: (-30, 300), 400: (300, 640)}
NO_DATE = (50, 250)


def spans(start, end):
    """The years of a pair of midpoints; None if it is not one."""
    if (start, end) == NO_DATE:
        return 0, 0
    # an end that is an event (Pompeii's 79, Dura's 257) stays
    if start in PERIOD and (end in PERIOD or end in (79, 257)):
        return PERIOD[start][0], PERIOD[end][1] if end in PERIOD else end
    return None


def save(rows, path):
    raw = path.read_text()
    dump_atomic(rows, path, ensure_ascii=False, separators=(",", ":"))
    if raw.endswith("\n"):
        with open(path, "a") as h:
            h.write("\n")


did = Counter()
path = DATA / "pleiades-all.json"
gazetteer = json.loads(path.read_text())
for g in gazetteer:
    s = spans(g["startYear"], g["endYear"])
    if s:
        g["startYear"], g["endYear"] = s
        did["gazetteer"] += 1
save(gazetteer, path)

for name in ("places", "places-core", "places-detail"):
    path = DATA / "places" / f"{name}.json"
    places = json.loads(path.read_text())
    for p in places:
        s = "pid" in p and "dare" not in p and spans(p["startYear"], p["endYear"])
        if s:
            p["startYear"], p["endYear"] = s
            did[name] += 1
    save(places, path)

for name in ("mine", "religious-site"):
    path = DATA / "unified" / f"{name}.json"
    rows = json.loads(path.read_text())
    for r in rows:
        s = r["id"].split(":")[1].isdigit() and spans(r.get("startYear"), r.get("endYear"))
        if s:
            for k, v in zip(("startYear", "endYear"), s):
                if v:
                    r[k] = v
                else:
                    r.pop(k, None)
            did[name] += 1
    save(rows, path)
print(dict(did))
