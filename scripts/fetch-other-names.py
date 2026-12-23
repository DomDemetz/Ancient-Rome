#!/usr/bin/env python3
"""
What the known towns are called in English, German, Italian, French and Spanish
(Wikidata labels), so that the search finds Köln, Neapel and Saragosse.
Writes src/data/registry/other-names.json: place id -> names it does not
already carry. Answers are kept in the folder given, so that a run that was
told to slow down can go on where it stopped.

Usage: python3 scripts/fetch-other-names.py <cache folder>
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data")
LANGUAGES = "en|de|it|fr|es"
# where Wikidata's entry is the ancient town only, today's names by hand
BY_HAND = {
    "dare-1522": "Trient",
    "dare-21091": "Palmira",
    "pl-108754": "Straßburg, Strasburgo",
    "pl-108894": "Treviri, Treves",
    "pl-109126": "Parigi",
    "pl-118929": "Ratisbona",
    "pl-148127": "Marsiglia",
    "pl-167717": "Lione, Lyons",
    "pl-187432": "Salisburgo",
    "pl-207443": "Belgrad",
    "pl-246344": "Saragossa, Saragozza",
    "pl-256128": "Cordova",
    "pl-256210": "Siviglia",
    "pl-256338": "Lissabon",
    "pl-383706": "Milano, Mailand",
    "pl-413138": "Florenz",
    "pl-491585": "Urfa",
    "pl-491741": "Saloniki",
    "pl-579885": "Athen",
    "pl-79574": "Londra, Londres",
    "pl-893976": "Ktesiphon",
    "pl-900000": "Korinth",
    "pl-900003": "Antiochia",
    "pl-900016": "Babilonia",
    "pl-900032": "Augusta",
    "pl-900037": "Barcellona",
}
load = lambda path: json.load(open(os.path.join(ROOT, path), encoding="utf-8"))


def plain(s):
    s = unicodedata.normalize("NFD", s).replace("ı", "i").lower()
    return "".join(c for c in s if not unicodedata.combining(c))


def labels(qids, cache):
    os.makedirs(cache, exist_ok=True)
    out = {}
    for i in range(0, len(qids), 50):
        kept = os.path.join(cache, f"{i}.json")
        while not os.path.exists(kept):
            query = urllib.parse.urlencode(
                dict(action="wbgetentities", format="json", ids="|".join(qids[i : i + 50]), props="labels", languages=LANGUAGES)
            )
            request = urllib.request.Request(
                "https://www.wikidata.org/w/api.php?" + query, headers={"User-Agent": "ancient-rome-atlas-build/1.0"}
            )
            try:
                answer = json.load(urllib.request.urlopen(request, timeout=30))["entities"]
            except urllib.error.HTTPError as e:
                if e.code != 429:
                    raise
                time.sleep(int(e.headers.get("Retry-After") or 30))
                continue
            found = {q: {k: v["value"] for k, v in e.get("labels", {}).items()} for q, e in answer.items()}
            json.dump(found, open(kept, "w"), ensure_ascii=False)
            time.sleep(2)
        out.update(json.load(open(kept)))
    return out


def main():
    places, texts = load("places/places.json"), load("wiki/city-texts.json")
    known = [
        p for p in places
        if p["id"] in texts or p.get("populations") or (p.get("dare") or {}).get("major")
    ]
    found = labels(sorted({p["qid"] for p in known if p.get("qid")}), sys.argv[1])
    out = {}
    for p in known:
        has = {plain(n) for n in [p["name"], p.get("modern") or "", *(p.get("ancient") or [])[:1]]}
        names = []
        for name in [*BY_HAND.get(p["id"], "").split(", "), *found.get(p.get("qid"), {}).values()]:
            name = re.sub(r"\s*\(.*\)|,.*", "", name).strip()
            # "Archäologische Stätte von ..." is a description
            if name and len(name.split()) <= 3 and plain(name) not in has:
                has.add(plain(name))
                names.append(name)
        if names:
            out[p["id"]] = names
    path = os.path.join(ROOT, "registry", "other-names.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(out.items())), f, ensure_ascii=False, separators=(",", ":"))
    print(f"other-names.json: {len(out)} towns, {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    main()
