"""Which entries of the search list have something to say, and their picture:
what a city's page offers nearby (features/detail/Nearby.tsx). Runs after
build-entity-search.py and build-knowledge.py.
"""
import json

rows = json.load(open("src/data/registry/entity-search.json"))
known = json.load(open("src/data/knowledge/features.json"))

sights = {}
for row in rows:
    entry = known.get(row["k"], {})
    if entry.get("extract") and not entry.get("wrongArticle"):
        sights[row["k"]] = (entry.get("thumbnail") or {}).get("url", "")

with open("src/data/registry/sights.json", "w") as out:
    json.dump(sights, out, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    out.write("\n")
print(f"sights.json: {len(sights)} with a text, {sum(map(bool, sights.values()))} with a picture")
