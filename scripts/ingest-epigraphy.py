#!/usr/bin/env python3
"""
Where Latin was cut in stone: the inscriptions of the Epigraphic Database
Heidelberg (EDH, CC BY-SA 4.0), by place and by half century.

Every inscription has its find spot and most have a dating ("AD 101-200"). We
join find spots of one ancient place and count, per half century, the
inscriptions whose dating covers it. Nothing is estimated: an undated stone
counts for the place, not for any year.

(Until December 2026 this layer spread province totals over a half-degree grid
and over the centuries by fixed shares. None of its numbers was a count.)

Input: https://edh.ub.uni-heidelberg.de/data/download/edh_data_text.csv
Run:   python3 -I scripts/ingest-epigraphy.py <edh_data_text.csv>
"""

import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "epigraphy" / "epigraphy.json"
FIRST, LAST, STEP = -600, 850, 50  # half centuries: [FIRST + i*STEP, + STEP)
SAME_PLACE_KM = 6


def clean(name):
    """'Aquincum, bei' (near), 'Ratiaria, aus?' (from?), 'Sabetum?' -> the place."""
    name = re.sub(r",\s*(bei|aus|zw\.|zwischen|Umgebung|Gebiet|Territorium)\b.*$", "", name or "")
    return re.sub(r"\s*[?!]", "", name).strip()


def km(a, b):
    return math.hypot((a[1] - b[1]) * 111.2 * math.cos(math.radians(a[0])), (a[0] - b[0]) * 111.2)


def year(s):
    return int(s) if re.fullmatch(r"-?\d+", s or "") else None


def main(path):
    csv.field_size_limit(10**8)
    spots = defaultdict(list)  # coordinate -> inscriptions found there
    total = without = 0
    with open(path, encoding="utf-8-sig") as h:
        for r in csv.DictReader(h):
            total += 1
            at = re.fullmatch(r"\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*", r["koordinaten1"] or "")
            if not at:
                without += 1
                continue
            spots[round(float(at[1]), 4), round(float(at[2]), 4)].append(r)

    # the biggest find spot of a name draws the smaller ones around it to itself
    places, by_name = [], defaultdict(list)
    for at, rows in sorted(spots.items(), key=lambda x: (-len(x[1]), x[0])):
        name = Counter(clean(r["fo_antik"]) for r in rows).most_common(1)[0][0]
        modern = Counter(clean(r["fo_modern"]) for r in rows).most_common(1)[0][0]
        key = name or modern
        home = next((p for p in by_name[key] if km(p["at"], at) <= SAME_PLACE_KM), None) if key else None
        if home is None:
            home = {"at": at, "name": name, "modern": modern, "rows": []}
            by_name[key].append(home)
            places.append(home)
        home["rows"] += rows

    out, dated = [], 0
    for p in places:
        bins = Counter()
        for r in p["rows"]:
            a, b = year(r["dat_jahr_a"]), year(r["dat_jahr_e"])
            if a is None:
                continue
            b = a if b is None else max(a, b)
            dated += 1
            for i in range(max(0, (a - FIRST) // STEP), min((b - FIRST) // STEP, (LAST - FIRST) // STEP - 1) + 1):
                # a dating that only grazes a half century says nothing about it
                inside = min(b, FIRST + (i + 1) * STEP - 1) - max(a, FIRST + i * STEP) + 1
                if inside > 5 or b - a < 10:
                    bins[i] += 1
        e = {"n": p["name"] or p["modern"], "la": p["at"][0], "lo": p["at"][1], "c": len(p["rows"])}
        if p["name"] and p["modern"] and p["modern"] != p["name"]:
            e["m"] = p["modern"]
        if bins:
            e["b"] = min(bins)
            e["h"] = [bins[i] for i in range(min(bins), max(bins) + 1)]
        out.append(e)
    out.sort(key=lambda e: -e["c"])
    with open(OUT, "w") as h:
        h.write(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{total} inscriptions, {without} without a find spot; {len(out)} places, {dated} dated; {OUT.stat().st_size // 1024} KB")
    y = lambda i: FIRST + i * STEP
    peak = Counter()
    for e in out:
        for j, n in enumerate(e.get("h", [])):
            peak[y(e["b"] + j)] += n
    print("in force per half century:", dict(sorted(peak.items())))
    print("largest:", [(e["n"], e["c"]) for e in out[:15]])


if __name__ == "__main__":
    main(sys.argv[1])
