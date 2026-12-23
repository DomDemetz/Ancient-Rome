#!/usr/bin/env python3
"""
How well known a sight is: in how many languages Wikipedia writes about it
(Wikidata's count). A city's page offers its best-known sights first
(build-sights.py): at Rome the Colosseum, not the foundations nearest to the
Forum's middle.

Asks Wikidata's query service, a few hundred records at a time with a pause;
what is known already is not asked again. Writes src/data/registry/fame.json.
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts" / "lib"))
from atomic_json import dump_atomic  # noqa: E402

DATA = ROOT / "src" / "data"
OUT = DATA / "registry" / "fame.json"
AT_ONCE = 100


def ask(query):
    body = urllib.parse.urlencode({"query": query, "format": "json"}).encode()
    req = urllib.request.Request("https://query.wikidata.org/sparql", body,
                                 {"User-Agent": "atlas-data-check/1.0", "Accept": "application/sparql-results+json"})
    for _ in range(4):
        try:
            return json.load(urllib.request.urlopen(req, timeout=30))["results"]["bindings"]
        except urllib.error.HTTPError as e:
            if e.code not in (429, 502, 503, 504):
                raise
            time.sleep(int(e.headers.get("Retry-After") or 20))
        except TimeoutError:
            time.sleep(10)
    raise SystemExit("the query service does not answer; run again later")


def main():
    fame = json.loads(OUT.read_text()) if OUT.exists() else {}
    detail = json.loads((DATA / "knowledge" / "features-detail.json").read_text())
    want = set()
    for key in json.loads((DATA / "registry" / "sights.json").read_text()):
        cr = detail.get(key, {}).get("crossRef") or {}
        ref = cr.get("qid") or cr.get("wikiUrl")
        if ref and ref not in fame:
            want.add(ref)
    items = sorted(r for r in want if r[:1] == "Q")
    pages = sorted(r for r in want if r.startswith("https://en.wikipedia.org/wiki/") and not set(r) & set('<>"{}|\\^` '))
    print(f"{len(items)} items and {len(pages)} pages to ask for")
    for refs, name, more in ((items, "wd:{}", ""), (pages, "<{}>", "?r schema:about ?i . ")):
        for at in range(0, len(refs), AT_ONCE):
            values = " ".join(name.format(r) for r in refs[at:at + AT_ONCE])
            who = "?i" if more else "?r"
            for row in ask(f"SELECT ?r ?n WHERE {{ VALUES ?r {{ {values} }} {more}{who} wikibase:sitelinks ?n }}"):
                fame[row["r"]["value"].replace("http://www.wikidata.org/entity/", "")] = int(row["n"]["value"])
            dump_atomic(dict(sorted(fame.items())), OUT)
            time.sleep(1)
    dump_atomic(dict(sorted(fame.items())), OUT)
    print(f"fame.json: {len(fame)}")


main()
