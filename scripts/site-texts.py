#!/usr/bin/env python3
"""The opening of the Wikipedia article, for the ancient places that had only a label.

2,000 records are joined with a Wikidata item that is itself ancient (a town of
Caria, a fort in Dacia, a tomb) and showed its label: "Archaeological site in
southeastern Israel" was all that Masada had to say. This picks the texts that
are about the record and writes them to wiki/site-texts.json, which
build-knowledge.py reads.

    python3 scripts/site-texts.py <intros.json> <coords.json>

intros.json: {article title: {x: intro, q: its Wikidata id, dis: disambiguation}}
from the query API (prop=extracts|pageprops, exintro); coords.json: {Wikidata id:
[lat, lng]} from P625. Both are asked for by title and id, politely: Wikipedia
allows about ten requests of twenty titles in half a minute.
"""

import json
import math
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
import articles
import prose
from atomic_json import dump_atomic

DATA = Path(__file__).resolve().parent.parent / "src" / "data"
OUT = DATA / "wiki" / "site-texts.json"
load = lambda f: json.load(open(DATA / f))

FAR = 25  # km between the record and the item: beyond that it is a namesake
SAME = 1  # so close it is the same place, whatever each calls it
SENTENCES, LONG = 4, 650
# an article on the garrison, on a find or on a person is not one on the place
NOT_A_PLACE = re.compile(
    r"^(cohors|legio|ala|classis|battle|siege|treaty|list of|bishop|diocese|inscription|codex|statue)\b"
    r"|\((unit|people|tribe|mythology|king|bishop|deity|genus|crater)\)$", re.I)
WAS_NO_PLACE = re.compile(
    r"\b(?:is|was|were|are) (?:an? |the |one of )?(?:(?!in |on |of |near |at |by )[\w-]+ ){0,4}?"
    r"(cohort|legion|battle|siege|tribe|people|king|queen|bishop|diocese|deity|god|goddess|"
    r"inscription|statue|sculpture|manuscript|genus|species|asteroid|surname|river|lake|municipality|commune|"
    r"comune|parish)\b", re.I)


A_TOWN = re.compile(r"\b(?:is|was) (?:an? |the )?(?:[\w-]+ ){0,3}?(?:town|city|village|settlement|polis|municipium|colony)\b", re.I)
ANCIENT_TOO = re.compile(r"catacomb|hill ?fort|fortress|La T.ne|Dacian|oppidum|rampart|necropol|mausoleum|funerary|pyramid|monaster", re.I)


def bare(s):
    """Kallatis and Callatis alike"""
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z]+", " ", s.translate(str.maketrans("ckyij", "kkiii")))
    return re.sub(r"(.)\1", r"\1", s).strip()


def named_in(name, text):
    """"Temple of Bel" in a text on Bel; Aracelium is Aracillum"""
    name, words = bare(re.sub(r"\(.*?\)|,.*$", "", name)), {w[:5] for w in bare(text).split()}
    return bool(name) and (name in bare(text) or any(len(w) > 4 and w[:5] in words for w in name.split()))


def km(a, b):
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0]))) * 111.2


def opening(text):
    """Its first sentences, as far as a card's page wants to read"""
    text = prose.tidy(re.sub(r"\s*\n+\s*", " ", text)).strip()
    said = ""
    for _ in range(SENTENCES):
        rest = text[len(said):].lstrip()
        if not rest:
            break
        nxt = prose.first_sentence(rest)
        if said and len(said) + len(nxt) > LONG:
            break
        said = text[: text.index(nxt, len(said)) + len(nxt)] if nxt in text else text
    return said


def main(intros, coords):
    intros, coords = json.load(open(intros)), json.load(open(coords))
    by_qid = {v["q"]: (t, v) for t, v in intros.items() if v.get("q") and not v.get("dis")}
    fixes = articles.load()
    old = json.load(open(OUT)) if OUT.exists() else {}
    own = load("wiki/city-texts.json")
    places = {p["id"]: p for p in load("places/places.json")}
    sites = {}
    for row in load("entities/entity-table.json"):
        for key in (row["id"], *row["sources"]):
            sites.setdefault(key, row)
    out, why = {}, Counter()
    for store in ("knowledge/places-detail.json", "knowledge/features-detail.json"):
        for key, e in load(store).items():
            if key.startswith("pleiades:") or key in own:
                continue
            p = places.get(key) or sites.get(key)
            cr = e.get("crossRef") or {}
            qid = e.get("qid") or cr.get("qid") or (p or {}).get("qid")
            if not p or qid not in by_qid:
                continue
            labels = {cr.get(f) for f in ("wikidataDescription", "description")}
            if e.get("extract") and e["extract"] not in labels and key not in old:
                continue  # it has a text
            if not e.get("extract") and len(cr.get("pleiadesDescription") or "") > 110:
                continue
            title, page = by_qid[qid]
            text = opening(page["x"])
            fix = fixes.get(key, {})
            names = [p.get("name"), cr.get("ancientName"), cr.get("modernName"), p.get("modern")]
            away = km((p["lat"], p["lng"]), coords[qid]) if qid in coords else math.inf if key in places else 5
            first = prose.first_sentence(text)
            reason = (
                "said to be about something else" if {title, qid} & {*fix.get("not", ()), *fix.get("in", ())}
                else "says too little" if len(text) < 60
                else "not a place" if key.partition(":")[0] != "battle"
                and (NOT_A_PLACE.search(title) or WAS_NO_PLACE.search(first))
                else "about the town around it" if ":" in key and p.get("kind") != "settlement" and A_TOWN.search(first)
                else "about the town of today" if key in places and prose.about_today(text) and not ANCIENT_TOO.search(text)
                else "a namesake far away" if away > FAR
                else "of another name" if away > SAME and not any(named_in(n, f"{title} {text[:300]}") for n in names if n)
                else None)
            why[reason or "taken"] += 1
            if reason:
                if "-v" in sys.argv:
                    print(f"{reason}: {key} {p.get('name')} | {title} | {text[:110]}")
                continue
            out[key] = {"title": title, "qid": qid, "extract": text}
    dump_atomic(out, OUT)
    print(dict(why))


if __name__ == "__main__":
    main(*sys.argv[1:3])
