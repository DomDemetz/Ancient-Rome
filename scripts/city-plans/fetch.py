"""
Fetch what a city plan is drawn from into a folder: the outlines, streets and
water of today's city (OpenStreetMap, ODbL), the Wikidata ids of the articles
its table names, and English names for what OpenStreetMap has in Italian.

Run: python3 scripts/city-plans/fetch.py rome <dir>
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

#: south, west, north, east
BOXES = {"rome": (41.84, 12.42, 41.95, 12.555), "constantinople": (40.97, 28.89, 41.06, 29.03), "pompeii": (40.744, 14.475, 40.757, 14.502),
         "ostia": (41.745, 12.225, 41.797, 12.306)}

PARTS = {
    "": """nwr[historic]; nwr[ruins]; wr[building=ruins]; wr[site_type]; wr[archaeological_site]; wr["historic:civilization"];
           way[barrier=city_wall]; wr[building][name]; wr[bridge][name]; wr[tourism][name]; wr[leisure][name]; wr[place][name];
           wr[natural][name]; wr[amenity=place_of_worship]; wr[man_made][name]; wr[landuse][name]; wr[natural=water];""",
    "-streets": "way[highway][name];",
    "-water": "wr[natural=water]; wr[waterway=riverbank]; wr[place~'^(islet|island)$'];",
}
#: where even the rooms are mapped
if sys.argv[1] == "pompeii":
    PARTS["-rooms"] = "way[barrier=wall];"


def get(url, data=None):
    request = urllib.request.Request(url, data, {"User-Agent": "atlas-build/1.0"})
    for attempt in range(6):
        try:
            return json.load(urllib.request.urlopen(request, timeout=200))
        except urllib.error.HTTPError as e:
            if e.code not in (429, 502, 503, 504) or attempt == 5:
                raise
            time.sleep(max(int(e.headers.get("Retry-After") or 0), 20 * (attempt + 1)))


city, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

qids = set()
for part, what in PARTS.items():
    box = ",".join(map(str, BOXES[city]))
    query = f"[out:json][timeout:180][bbox:{box}];({what});out body geom;"
    found = get("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": query}).encode())
    (out / f"{city}{part}.json").write_text(json.dumps(found))
    print(f"{city}{part}.json: {len(found['elements']):,} elements")
    if city == "pompeii":
        named = [(e.get("tags") or {}).get("wikidata", "") for e in found["elements"]]
        qids.update(q for q in named if re.fullmatch(r"Q\d+", q))

table = Path(__file__).parent / f"{city}.py"
table = table.read_text().split("ENGLISH = {")[0] if table.exists() else ""
titles = sorted({a or b for a, b in re.findall(r'wp="([^"]+)"|[)"], "([^".]+)"\),', table)})
articles = {}
for i in range(0, len(titles), 50):
    ask = dict(action="query", format="json", redirects=1, prop="pageprops", ppprop="wikibase_item", titles="|".join(titles[i:i + 50]))
    answer = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(ask))["query"]
    renamed = {r["from"]: r["to"] for r in answer.get("normalized", []) + answer.get("redirects", [])}
    pages = {p["title"]: p for p in answer["pages"].values()}
    for title in titles[i:i + 50]:
        at = title
        while at in renamed:
            at = renamed[at]
        page = pages.get(at, {})
        if "missing" in page:
            print("no such article:", title)
        articles[title] = {"title": at, "qid": page.get("pageprops", {}).get("wikibase_item")}
(out / f"{city}-articles.json").write_text(json.dumps(articles, ensure_ascii=False, indent=1))
print(f"{city}-articles.json: {len(articles)} articles")

if qids:
    ids, names = sorted(qids), {}
    for i in range(0, len(ids), 50):
        ask = dict(action="wbgetentities", format="json", props="labels", languages="en", ids="|".join(ids[i:i + 50]))
        answer = get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(ask))["entities"]
        names.update({q: e["labels"]["en"]["value"] for q, e in answer.items() if e.get("labels", {}).get("en")})
    (out / f"{city}-names.json").write_text(json.dumps(names, ensure_ascii=False, indent=1))
    print(f"{city}-names.json: {len(names)} of {len(ids)} names")
