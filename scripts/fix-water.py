#!/usr/bin/env python3
"""Apply water-corrections.json to src/data/dare/water.json and carry the
descriptions in water-enrichment.json over to corrected names.
Running it again changes nothing. Run: python3 scripts/fix-water.py"""

import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "src", "data")


def bounds(c):
    if isinstance(c[0], (int, float)):
        return c[0], c[1], c[0], c[1]
    b = [bounds(x) for x in c]
    return min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b)


def is_at(f, spot):
    """The spot is close to the middle of the feature's bounding box."""
    x0, y0, x1, y1 = bounds(f["geometry"]["coordinates"])
    return abs((x0 + x1) / 2 - spot[0]) < 0.05 and abs((y0 + y1) / 2 - spot[1]) < 0.05


def correct(features, rules):
    out = []
    for f in features:
        p = f["properties"]
        if any(p.get("modern") == d.get("modern", ...) or ("near" in d and is_at(f, d["near"])) for d in rules["drop"]):
            continue
        p.update(rules["rename"].get(p.get("modern"), {}))
        if not p.get("name") and not p.get("modern"):
            for n in rules["nameUnnamed"]:
                if is_at(f, n["near"]):
                    p.update({k: v for k, v in n.items() if k != "near"})
        out.append(f)
    return out


def main():
    with open(os.path.join(HERE, "water-corrections.json")) as f:
        rules = json.load(f)
    path = os.path.join(DATA, "dare", "water.json")
    with open(path) as f:
        d = json.load(f)
    before = len(d["features"])
    d["features"] = correct(d["features"], rules)
    with open(path, "w") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    path = os.path.join(DATA, "registry", "water-enrichment.json")
    with open(path) as f:
        e = json.load(f)
    for old, new in rules["rename"].items():
        if old in e:
            e[new.get("name") or new["modern"]] = e.pop(old)
    e.update(rules["describe"])
    shown = {f["properties"].get(k) for f in d["features"] for k in ("name", "modern")}
    gone = [k for k in e if k not in shown]
    for k in gone:
        del e[k]
    with open(path, "w") as f:
        json.dump(dict(sorted(e.items())), f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"water.json: {before} -> {len(d['features'])} features; descriptions without a feature removed: {gone}")


if __name__ == "__main__":
    main()
