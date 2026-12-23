#!/usr/bin/env python3
"""The opening of the Wikipedia article on each of the other states.

    python3 scripts/state-texts.py <intros.json>

intros.json: {article title of empires.json's `wp`: {t: title after redirects,
x: intro, dis: disambiguation}} from the query API (prop=extracts|pageprops).
Writes empires/texts.json, {state: {t, x}}; what the state is called there is
one of Cliopatria's names, so a text that never says it is looked at by hand (-v).
Our own few texts are in empires/known-as.json.
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
import prose
from atomic_json import dump_atomic

EMPIRES = Path(__file__).resolve().parent.parent / "src" / "data" / "empires"
WORDS = re.compile(r"[A-Za-zÀ-ž']{4,}")
COMMON = {"kingdom", "empire", "dynasty", "duchy", "county", "principality", "caliphate", "emirate",
          "sultanate", "republic", "state", "states", "league", "house", "great", "khaganate", "khanate",
          "confederation", "first", "second", "eastern", "western", "northern", "southern", "later", "early"}
# about the country, the people or the town of today, or about something else
OF_TODAY = {
    "Anurādhapura", "Barghawata Conference", "Bavarians", "Boeotian League", "Breton Kingdoms",
    "County of Berga", "County of Pallars Jussà", "County of Pallars Sobirà", "Cyprus Condominium",
    "Cyrenaica", "Dauphiné", "Domain of Rhodes", "Earldom of Desmond", "Georgia", "Gothia", "Isle of Man",
    "Jaemtland", "Judea", "Kashmir", "Kathmandu", "Kingdom of Denmark", "Kingdom of Norway",
    "Livonian Conference", "Magyars", "Nizhny Novgorod", "Oghuz Turks", "Old Kingdom of Norway",
    "Principality of Andorra", "Republic of Cyprus", "Rhodes", "Sultanate of Brunei", "Tibetans",
}
NOT_ON_IT = re.compile(r"\b(?:is|was) (?:an? |the )?(?:[\w-]+ ){0,3}?(?:surname|given name|village|film|novel|municipality|commune)\b")


def is_foreign(c):
    return c.isalpha() and not unicodedata.name(c, "LATIN").startswith(("LATIN", "MODIFIER"))


def without_scripts(text):
    """"Carthage (Punic: ...) was": the name in letters that few can read, and
    many a phone has no type for"""
    return re.sub(r"\s*\(([^()]*)\)", lambda m: "" if any(map(is_foreign, m[1])) else m[0], text)


def main(intros):
    intros = json.load(open(intros))
    out, odd = {}, []
    for e in json.load(open(EMPIRES / "empires.json")):
        name, page = e["name"], intros.get(e.get("wp") or "")
        if name in out or name in OF_TODAY or not page or page["dis"] or not page["x"]:
            continue
        text = without_scripts(prose.opening(without_scripts(page["x"])))
        if len(text) < 60 or NOT_ON_IT.search(prose.first_sentence(text)):
            odd.append((name, page["t"], text[:120]))
            continue
        words = {w.lower()[:5] for w in WORDS.findall(name)} - {c[:5] for c in COMMON}
        if words and not words & {w.lower()[:5] for w in WORDS.findall(f"{page['t']} {text}")}:
            odd.append((name, page["t"], text[:120]))
        out[name] = {"t": page["t"], "x": text}
    dump_atomic(out, EMPIRES / "texts.json")
    print(len(out), "states with a text,", len(odd), "to look at")
    if "-v" in sys.argv:
        for row in odd:
            print(*row, sep=" | ")


if __name__ == "__main__":
    main(sys.argv[1])
