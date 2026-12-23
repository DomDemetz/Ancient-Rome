"""Which entries of the search list have something to say, their picture and how
well known they are: what a city's page offers nearby (features/detail/Nearby.tsx).
Runs after build-entity-search.py and build-knowledge.py; fame.json comes from
sight-fame.py.
"""
import json
import re
from collections import Counter
from urllib.parse import unquote

rows = json.load(open("src/data/registry/entity-search.json"))
known = json.load(open("src/data/knowledge/features.json"))
detail = json.load(open("src/data/knowledge/features-detail.json"))
fame = json.load(open("src/data/registry/fame.json"))

# Many a record carries the article of the town it stands in: Lucca is written
# about in 114 languages, its amphitheater is not.
A_TOWN = re.compile(
    r"\b(?:city|town|village|hamlet|comune|commune|municipality|capital|settlement|district|suburb|quarter|island|province|region"
    r"|mountains?|river|country|polis|municipal unit|colony|port|seaport|harbou?r|cape|locality|neighbou?rhood|parish)\b(?! (?:gate|wall|hall|church))", re.I)
BUILT = re.compile(
    r"temple|sanctuary|amphit|arena|theat|colos|coliseum|aqu[ae]|bridge|\bpon[ts]|\barch(?:es)?\b|\barco?\b|gate|\bporta|bath|therm|forum|basilica|church|villas?\b|house|domus"
    r"|tomb|mausol|pyramid|column|stoa|circus|hippodrome|stadium|odeon|wall|palace|altar|necropolis|mithr|serapeum|library|monument|cave"
    r"|parthenon|pantheon|sophia|acropolis|agora|obelisk|catacomb|castle|fort|lighthouse|cathedral|synagogue|shrine|grave|tumulus", re.I)
TODAY = re.compile(r"\btoday a (?!city gate)|^modern village|^ancient city|^human settlement", re.I)
ARENA = re.compile(r"amphi|arena|ar[èe]n|colos|coliseum", re.I)
# read as a town by these words, or its article has another name
AFTER_ALL = {
    "building:502866838",  # Forum Romanum
    "pleiades:334776904",  # Hadrian's mausoleum, Castel Sant'Angelo
    "building:780510607",  # Aula Palatina
    "pleiades:464482219",  # Temple of Apollo at Delphi
    "pleiades:570531",  # Olympia
    "pleiades:442962448",  # Giza
    "pleiades:245438984",  # Göbekli Tepe
    "religion:rel-186",  # Temple Mount
    "building:122728089",  # Buddhas of Bamiyan
    "building:548453076",  # Meteora
    "religion:154636892",  # Nalanda
    "religion:510167491",  # Somapura
}
ITS_OWN = ("building:", "religion:", "pleiades:", "amphitheater:", "aqueduct:")


def reference(key):
    cr = (detail.get(key) or {}).get("crossRef") or {}
    return cr.get("qid") or cr.get("wikiUrl")


shared = Counter(filter(None, map(reference, (r["k"] for r in rows))))


def languages(row):
    key, ref = row["k"], reference(row["k"])
    if ref not in fame or not key.startswith(ITS_OWN):
        return 0
    if key in AFTER_ALL:
        return fame[ref]
    cr = detail[key]["crossRef"]
    title = unquote((cr.get("wikiUrl") or "").rsplit("/", 1)[-1])
    said = cr.get("wikidataDescription") or ""
    if TODAY.search(said) or (title and key.startswith("amphitheater:") and not ARENA.search(title)):
        return 0  # the cathedral above the arena, too, is something else
    name = row["n"].lower()
    about = re.split(r"[,(]", title.replace("_", " ") or cr.get("label") or "")[0].strip().lower()
    if shared[ref] > 1 and not name.startswith(about):
        return 0  # one article for all the temples of Assur
    if about in name and BUILT.search(name) and not BUILT.search(about):
        return 0  # the aqueduct of Londinium, and an article on Londinium
    if ref[0] == "Q":
        its_own = BUILT.search(said) or (not A_TOWN.search(said) and BUILT.search(f"{row['n']} {cr.get('label') or ''}"))
    else:
        its_own = BUILT.search(title)
    return fame[ref] if its_own else 0


sights = {}
for row in rows:
    entry = known.get(row["k"], {})
    if entry.get("extract") and not entry.get("wrongArticle"):
        picture = (entry.get("thumbnail") or {}).get("url") or (entry.get("crossRef") or {}).get("imageUrl") or ""
        # Commons makes the small size itself
        picture = re.sub(r"(/Special:FilePath/[^?]+).*", r"\1?width=330", picture)
        sights[row["k"]] = [picture, languages(row)]

with open("src/data/registry/sights.json", "w") as out:
    json.dump(sights, out, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    out.write("\n")
print(f"sights.json: {len(sights)} with a text, {sum(bool(p) for p, _ in sights.values())} with a picture,"
      f" {sum(bool(n) for _, n in sights.values())} known by their own article")
