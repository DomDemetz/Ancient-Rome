#!/usr/bin/env python3
"""
P0 KNOWLEDGE CONSOLIDATION — one store, keyed by the graph.

Today knowledge lives in ~10 files keyed by layer-specific ids
(settlements-wiki by DARE id, battles-wiki by battle id, cross-reference
by "type:id"...) — every layer resolves content its own way (the
"five-layer cascade"). This build step consolidates all of it into
graph-keyed stores:

  knowledge/places.json   key = canonical node id  (node's wiki ref +
                          cross-ref via dare/pleiades key + qid)
  knowledge/features.json key = unified entity id  (per-type wiki files +
                          cross-ref; node-linked entities NOT duplicated —
                          consumers fall through entity → its node)
  knowledge/other.json    key = emperor:<id> | legion:<id> | entity:<id>

Entry shape (superset of WikiEnrichment, plus provenance):
  { extract, thumbnail?, wikipediaUrl?, wikidataUrl?, qid?,
    crossRef?, sources: ["settlements-wiki", "cross-reference", ...] }

Additive: legacy wiki/* files stay until UI adoption completes (board).
"""
import json, os, re
from collections import defaultdict
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'lib'))
from atomic_json import dump_atomic
import articles
import prose


BASE = os.path.join(os.path.dirname(__file__), "..", "src", "data")
W = lambda n: json.load(open(os.path.join(BASE, "wiki", n)))

def cited_only(t):
    return t.startswith("An ancient place, cited") or "grid reference ," in t


places = json.load(open(os.path.join(BASE, "places", "places.json")))
setl = W("settlements-wiki.json")
cross = W("cross-reference.json")
try:
    wd_wiki = W("wd-wiki.json")  # Wikidata settlement extracts (node-id keyed)
except FileNotFoundError:
    wd_wiki = {}

def base_entry(wiki, src):
    e = {k: wiki[k] for k in ("extract", "romanEraExtract", "wikiTitle", "wikipediaUrl",
                              "wikidataUrl", "wikidataId", "thumbnail", "description",
                              "descriptionSource", "romanRelevance", "wrongArticle")
         if wiki.get(k) is not None}
    e["sources"] = [src]
    return e

# ---- places.json store (node-keyed) ----
k_places = {}
for p in places:
    entry = None
    ref = p.get("wiki")
    if ref and ref[0] == "settlements" and ref[1] in setl:
        entry = base_entry(setl[ref[1]], "settlements-wiki")
    elif p["id"] in wd_wiki and wd_wiki[p["id"]].get("extract"):
        entry = base_entry(wd_wiki[p["id"]], "wd-wiki")
    # cross-ref by settlement / pleiades keys
    cr = None
    if p.get("dare"):
        cr = cross.get(f"settlement:{p['dare']['id']}")
    if cr is None and p.get("pid"):
        cr = cross.get(f"pleiades:{p['pid']}")
    if cr:
        entry = entry or {"sources": []}
        entry["crossRef"] = cr
        entry["sources"].append("cross-reference")
    if p.get("qid"):
        entry = entry or {"sources": []}
        entry["qid"] = p["qid"]
    if entry and (entry.get("extract") or entry.get("crossRef")):
        k_places[p["id"]] = entry
for pid, text in W("city-texts.json").items():
    k_places.setdefault(pid, {"sources": []})

# ---- features store (unified-entity-keyed) ----
join = json.load(open(os.path.join(BASE, "registry", "unified-nodes.json")))
TYPE_WIKI = {
    "battle": ("battles-wiki.json", "battle"),
    "amphitheater": ("amphitheaters-wiki.json", "amphitheater"),
    "building": ("buildings-wiki.json", "building"),
    "aqueduct": ("aqueducts-wiki.json", "aqueduct"),
    "port": ("ports-wiki.json", "port"),
}
k_feat = {}
unified_ids = set()
import glob
for path in sorted(glob.glob(os.path.join(BASE, "unified", "*.json"))):
    tname = os.path.basename(path)[:-5]
    wiki_file = TYPE_WIKI.get(tname)
    wlookup = W(wiki_file[0]) if wiki_file else {}
    crprefix = wiki_file[1] if wiki_file else tname
    for e in json.load(open(path)):
        uid = e["id"]
        unified_ids.add(uid)
        bare = uid.split(":", 1)[1] if ":" in uid else uid
        entry = None
        if bare in wlookup:
            entry = base_entry(wlookup[bare], wiki_file[0][:-5])
        cr = cross.get(f"{crprefix}:{bare}") or cross.get(uid)
        if cr:
            entry = entry or {"sources": []}
            entry["crossRef"] = cr
            entry["sources"].append("cross-reference")
        # resolve `description` at BUILD time (port of mergeStructuredData's
        # runtime pass) so map layers can read the features store directly
        # instead of dragging the 14 MB cross-reference into a live merge
        if entry:
            rex, ex = entry.get("romanEraExtract"), entry.get("extract")
            is_custom = bool(rex and ex and ex[:80] != rex[:80])
            pleiades = (cr or {}).get("pleiadesDescription")
            if pleiades and cited_only(pleiades):
                pleiades = None
            if is_custom:
                entry["description"], entry["descriptionSource"] = rex, "custom"
            elif pleiades:
                entry["description"], entry["descriptionSource"] = pleiades, "pleiades"
            elif rex or ex:
                entry["description"], entry["descriptionSource"] = rex or ex, "generic"
        if entry:
            if uid in join:
                entry["node"] = join[uid]["node"]
            k_feat[uid] = entry

# ---- other (emperors, legions, narrative entities) ----
k_other = {}
for fname, prefix in [("emperors-wiki.json", "emperor"), ("legions-wiki.json", "legion"),
                      ("entities-wiki.json", "entity")]:
    for k, v in W(fname).items():
        k_other[f"{prefix}:{k}"] = base_entry(v, fname[:-5])

# Merge with previous builds: preserve fetched content (extracts,
# thumbnails, wiki URLs) that isn't derivable from wiki source files.
node_ids = {p["id"] for p in places}
for name, store in [("places", k_places), ("features", k_feat)]:
    # for places, the full-fidelity previous build lives in places-detail
    # (places.json itself is the slim tier from here on)
    prev_name = f"{name}-detail"
    prev_path = os.path.join(BASE, "knowledge", f"{prev_name}.json")
    if not os.path.exists(prev_path):
        prev_path = os.path.join(BASE, "knowledge", f"{name}.json")
    if os.path.exists(prev_path):
        prev = json.load(open(prev_path))
        preserved = 0
        merged = 0
        for k, v in prev.items():
            if k not in store:
                # never resurrect an entry whose canonical node is gone —
                # preservation kept 482 ghost-town extracts alive after
                # their nodes were dropped by the zero-start gate
                if name == "places" and k not in node_ids:
                    continue
                if name == "features" and k not in unified_ids:
                    continue
                if v.get("extract") or v.get("wikipediaUrl"):
                    store[k] = v
                    preserved += 1
            else:
                # Merge fetched fields into rebuilt entries
                for field in ("extract", "thumbnail", "wikipediaUrl"):
                    if v.get(field) and not store[k].get(field):
                        store[k][field] = v[field]
                        merged += 1
        if preserved:
            print(f"  {name}: preserved {preserved} enriched entries not in build sources")
        if merged:
            print(f"  {name}: merged {merged} fetched fields into rebuilt entries")

# ---- articles about something else ----
for k, fix in articles.load().items():
    store = k_places if k in node_ids else k_feat
    if fix.get("article") or k in store:
        articles.clean_entry(store.setdefault(k, {"sources": []}), fix)

# ---- the texts, made fit to read ----
# lib/prose.py: no leftovers of pronunciation, 27 BC and not 27 B.C. And no
# "An ancient place, cited: BAtlas 18 E3 Bern", which says only that Pleiades
# has nothing to say (the popup prints the map square from crossRef)
# a coat of arms, a locator map and a PDF are no picture of a place
NO_PICTURE = re.compile(r"\.pdf|_COA|blason|coat_of_arms|[_(]location|map_of_comune|^(?!.*(plan|battle)).*\.svg", re.I)
for store in (k_places, k_feat, k_other):
    for e in store.values():
        t = e.get("thumbnail")
        if isinstance(t, str):
            t = e["thumbnail"] = {"url": t}
        if t and NO_PICTURE.search(t["url"].rsplit("/", 1)[-1]):
            del e["thumbnail"]
        for part, fields in ((e, ("extract", "romanEraExtract", "description")),
                             (e.get("crossRef") or {}, ("pleiadesDescription", "wikidataDescription", "description"))):
            for f in fields:
                if not isinstance(part.get(f), str):
                    continue
                part[f] = prose.tidy(part[f])
                if f != "pleiadesDescription" and cited_only(part[f]):
                    del part[f]

# ---- the ancient town, not the modern one ----
# "Rome is the capital city and most populated comune of Italy": an encyclopedia
# opens with the city of today. The large cities have a text of their own
# (city-texts.json, id -> text).
for pid, text in W("city-texts.json").items():
    e = k_places[pid]
    e.pop("wrongArticle", None)
    e.update(extract=text, romanEraExtract=text, description=text,
             descriptionSource="curated", romanRelevance=1)
# ---- two-tier places store ----
# A card shows one sentence, a picture and a fact or two, so that is all the
# map loads: places-core at the start, places-minor from zoom 7, features with
# the first card. places-detail and features-detail keep the full records for
# the side panel (useWikiEnrichment '...-detail'), and the next build starts
# from them. places.json is core and minor in one, for the tests and scripts.
POPUP_CR = ("imageUrl", "province", "tradeRole", "ancientAuthors", "sources",
            "ancientTextMentions", "capacity", "buildingType",
            "containedInQid", "wikiUrl", "label")
DESCRIPTIONS = ("pleiadesDescription", "wikidataDescription", "description")


def on_the_card(e):
    """The text of a card: the one written for it, or an article's first
    sentence. None for an article about something else or only about the
    town of today."""
    if e.get("wrongArticle"):
        return None
    chosen = e.get("description") or e.get("romanEraExtract")
    if not chosen and (e.get("romanRelevance") is None or e["romanRelevance"] >= 0.1):
        chosen = e.get("extract")
    if not chosen or e.get("descriptionSource") == "curated":
        return chosen
    s = prose.first_sentence(chosen)
    return s if s.endswith((".", "!", "?", ".”", '."')) else s + "."


def slim_store(store):
    out = {}
    for k, v in store.items():
        e = {f: v[f] for f in ("thumbnail", "structured") if v.get(f)}
        if v.get("images"):
            e["images"] = v["images"][:1]
        text = on_the_card(v) if v.get("extract") else None
        if text:
            e["extract"] = text
            # how much is known of a place: whose name goes on the map first
            e["length"] = len(v["extract"])
            if v.get("descriptionSource") == "curated":
                e["descriptionSource"] = "curated"
        cr = v.get("crossRef")
        if cr:
            slim = {f: cr[f] for f in POPUP_CR if cr.get(f) is not None}
            if not text:
                for f in DESCRIPTIONS:
                    if cr.get(f):
                        slim[f] = prose.first_sentence(cr[f])
            if slim:
                e["crossRef"] = slim
        if e:
            out[k] = e
    return out

out_dir = os.path.join(BASE, "knowledge")
os.makedirs(out_dir, exist_ok=True)

# popup tier splits again by NODE zoom tier: the default view mounts
# PlacesLayer and only ~1,700 core nodes can even render there — their
# knowledge is a few hundred KB; the minor-node knowledge streams with
# the places detail tier. (places.json stays emitted for tests/tooling.)
places_slim = slim_store(k_places)
core_ids = {p["id"] for p in json.load(open(os.path.join(BASE, "places", "places-core.json")))}
slim_core = {k: v for k, v in places_slim.items() if k in core_ids}
slim_minor = {k: v for k, v in places_slim.items() if k not in core_ids}

for name, store in [("places", places_slim), ("places-core", slim_core),
                    ("places-minor", slim_minor), ("places-detail", k_places),
                    ("features", slim_store(k_feat)), ("features-detail", k_feat),
                    ("other", k_other)]:
    p = os.path.join(out_dir, f"{name}.json")
    dump_atomic(store, p, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    open(p, "a").write("\n")
    print(f"knowledge/{name}.json: {len(store)} entries, {os.path.getsize(p)//1024} KB")
print("consolidated from", len(setl), "settlement +", len(cross), "cross-ref +",
      "per-type wiki files — legacy files remain until UI adoption")
