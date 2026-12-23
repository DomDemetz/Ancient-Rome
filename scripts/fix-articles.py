#!/usr/bin/env python3
"""Take the articles that are about something else (wiki/article-fixes.json, see
lib/articles.py) out of the cross-references and the unified records. Safe to run
again; run it after any pass that matches records with Wikipedia or Wikidata."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from articles import DATA, clean_ref, load  # noqa: E402
from atomic_json import dump_atomic  # noqa: E402


def save(d, path):
    """In the shape the file has: on one line, or with an indent."""
    raw = open(path).read()
    shape = {"indent": 1} if raw[1] == "\n" else {"separators": (",", ":")}
    dump_atomic(d, path, ensure_ascii=False, **shape)
    if raw.endswith("\n"):
        with open(path, "a") as h:
            h.write("\n")


fixes = load()
path = DATA / "wiki" / "cross-reference.json"
refs = json.load(open(path))
nodes = {p["id"]: p for p in json.load(open(DATA / "places" / "places.json"))}
n = 0
for i, fix in fixes.items():
    # a town of the same number keeps its own article: only what is wrong for both goes there
    keys = [i, "pleiades:" + i.split(":", 1)[1]][: 2 if fix.get("not") else 1] if ":" in i else []
    if i in nodes:
        p = nodes[i]
        keys = [f"settlement:{(p.get('dare') or {}).get('id')}", f"pleiades:{p.get('pid')}"]
    for k in keys:
        if k in refs:
            before = json.dumps(refs[k])
            clean_ref(refs[k], fix if k == keys[0] or ":" not in i else {"not": fix["not"]})
            n += json.dumps(refs[k]) != before
save(refs, path)

m = 0
for f in sorted((DATA / "unified").glob("*.json")):
    items = json.load(open(f))
    before = m
    for x in items:
        fix = fixes.get(x["id"])
        if not fix:
            continue
        wrong, inside = set(fix.get("not", ())), set(fix.get("in", ()))
        if x.get("qid") in wrong | inside:
            q = x.pop("qid")
            if q in inside:
                x.setdefault("containedInQid", q)
            m += 1
        if x.get("containedInQid") in wrong:
            x.pop("containedInQid")
            m += 1
        a = fix.get("article")
        if a and x.get("qid") != a["qid"]:
            x["qid"] = a["qid"]
            m += 1
    if m != before:
        save(items, f)
print(f"article fixes: {len(fixes)}; cross-references changed {n}, unified records {m}")
