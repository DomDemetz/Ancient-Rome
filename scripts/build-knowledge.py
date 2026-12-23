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
import json
import re, os
from collections import defaultdict
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'lib'))
from atomic_json import dump_atomic
import articles
import pictures
import prose
from ports import REMAINS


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

# the rows of the map, by every id they were joined from
table = json.load(open(os.path.join(BASE, "entities", "entity-table.json")))
row_of = {}
for row in table:
    for key in (row["id"], *row["sources"]):
        row_of.setdefault(key, row)

# what the lists print for every record says nothing about this one
STUB = re.compile(r"^(an ancient place, cited|(an? )?unnamed\b|its ancient name is unknown|the site of an? [\w ]+\.$)"
                  r"|\bBAtlas \d|\b(comune|commune|municipality|village|town|city) (is |located )?(in|of) the (province|department|modern)\b", re.I)


def says_something(text, name):
    text = (text or "").strip()
    return len(text) > 30 and len(text.split()) > 4 and not STUB.search(text) and text != name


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
own_text = {}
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
        if tname != "battle" and says_something(e.get("description"), e.get("name")):
            own_text[uid] = e["description"].strip()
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
# So what a rule below takes out or rewrites is gone from the next build on:
# after changing such a rule, start from the committed *-detail.json files.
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
            if v.get("descriptionSource") == "record":
                for field in ("extract", "description", "descriptionSource"):
                    v.pop(field, None)  # our own sentence, found anew below
            if "site-texts" in v.get("sources", ()):  # added anew below as well
                for field in ("extract", "wikipediaUrl"):
                    v.pop(field, None)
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

for k, e in k_feat.items():
    fix = articles.the_town_around(k, e, pictures.OF_KIND)
    if fix:
        e["crossRef"] = articles.clean_ref(dict(e["crossRef"]), fix)
        articles.clean_entry(e, fix)

# ---- the ancient places that had only a label ----
# picked by site-texts.py from the articles of their Wikidata items
for k, t in W("site-texts.json").items():
    if k not in node_ids and k not in unified_ids:
        continue
    e = (k_places if k in node_ids else k_feat).setdefault(k, {"sources": []})
    e.pop("wrongArticle", None)
    e.update(extract=t["extract"], wikiTitle=t["title"], wikidataId=t["qid"],
             wikipediaUrl=articles.url_of(t["title"]))
    if k not in node_ids:
        e.update(description=t["extract"], descriptionSource="generic")
    e["sources"].append("site-texts")

# ---- Wikidata's labels ----
# "cultural property in Borrenes, Spain" is no text about the gold mine of Las
# Médulas, and some labels are of the thing next to it. The record's own sentence
# goes first; without one the label is a sentence, or nothing
for uid, e in (*k_places.items(), *k_feat.items()):
    cr = e.get("crossRef") or {}
    labels = [cr.get(f) for f in ("wikidataDescription", "description") if cr.get(f)]
    if e.get("extract") in labels:
        if uid in own_text and own_text[uid] not in labels:
            del e["extract"]
        else:
            e["extract"] = prose.label(e["extract"])
        if not e.get("extract"):
            for f in ("extract", "description", "descriptionSource"):
                e.pop(f, None)
    if labels:
        e["crossRef"] = cr = dict(cr)
        for f in ("wikidataDescription", "description"):
            if cr.get(f) and cr[f][0].islower():
                cr[f] = prose.label(cr[f])
                if not cr[f]:
                    del cr[f]

# ---- a temple in Vittel is not "a spa town in the Vosges" ----
for uid, e in k_feat.items():
    row = row_of.get(uid, {})
    # a harbor is its town's: what is told of the ancient one is told of both
    if uid.startswith("battle:") or row.get("kind") == "settlement" or e.get("descriptionSource") == "custom" or (
            row.get("kind") == "port" and not prose.about_today(e.get("extract") or "")):
        continue
    cr = e.get("crossRef") or {}
    where = prose.at_the_town(e.get("extract"), e.get("wikiTitle") or articles.title_of(e.get("wikipediaUrl")), cr.get("label"))
    if where is None:
        continue
    for f in ("extract", "description", "descriptionSource", "romanEraExtract"):
        e.pop(f, None)
    pleiades = cr.get("pleiadesDescription")
    if where and uid not in own_text and (not pleiades or cited_only(pleiades)):
        e["extract"] = where
    elif pleiades and not cited_only(pleiades):
        e.update(description=pleiades, descriptionSource="pleiades")

# ---- the record's own sentence, where no article has one ----
# a card with a name and two dates left the reader alone with it
for uid, text in own_text.items():
    e, cr = k_feat.get(uid, {}), k_feat.get(uid, {}).get("crossRef") or {}
    # Wikidata's label is no sentence: "Italian comune" stood on a grain freighter
    pleiades = cr.get("pleiadesDescription")
    if not any(e.get(f) for f in ("extract", "romanEraExtract", "description")) and (
            not pleiades or cited_only(pleiades)):
        text = text[0].upper() + text[1:]
        k_feat.setdefault(uid, {"sources": []}).update(
            extract=text, description=text, descriptionSource="record")
        k_feat[uid].pop("wrongArticle", None)

# ---- the texts, made fit to read ----
# lib/prose.py: no leftovers of pronunciation, 27 BC and not 27 B.C. And no
# "An ancient place, cited: BAtlas 18 E3 Bern", which says only that Pleiades
# has nothing to say (the popup prints the map square from crossRef)
for store in (k_places, k_feat, k_other):
    for e in store.values():
        if (e.get("crossRef") or {}).get("province") in prose.PROVINCES:
            e["crossRef"]["province"] = prose.PROVINCES[e["crossRef"]["province"]]
            if not e["crossRef"]["province"]:
                del e["crossRef"]["province"]
        picture = pictures.usable(e.pop("thumbnail", None))
        if picture:
            e["thumbnail"] = picture
        for part, fields in ((e, ("extract", "romanEraExtract", "description")),
                             (e.get("crossRef") or {}, ("pleiadesDescription", "wikidataDescription", "description"))):
            for f in fields:
                if not isinstance(part.get(f), str):
                    continue
                part[f] = prose.whole(prose.tidy(part[f]))
                if f != "pleiadesDescription" and cited_only(part[f]):
                    del part[f]

# ---- a picture of the site, not of the town around it ----
for key, e in k_feat.items():
    if key.startswith("battle:"):
        continue
    own, cr = e.get("thumbnail"), e.get("crossRef") or {}
    if own and not pictures.is_of(key, e, own["url"], row_of.get(key, {})):
        del e["thumbnail"]
    if cr.get("imageUrl") and not pictures.is_of(key, e, cr["imageUrl"], row_of.get(key, {})):
        e["crossRef"] = {f: v for f, v in cr.items() if f != "imageUrl"}

# the page of a site falls back on it, and so does the one of a town without a text
for store in (k_places, k_feat):
    for e in store.values():
        cr = e.get("crossRef") or {}
        if cr.get("imageUrl") and not pictures.item_picture(cr["imageUrl"]):
            e["crossRef"] = {f: v for f, v in cr.items() if f != "imageUrl"}

# ---- the pictures of the towns ----
# chosen by eye where the rules below went wrong (city-pictures.json): a
# building or a find of the ancient town; null where only today's town is to be had
buildings = pictures.of_buildings(k_feat, join)
by_eye = W("city-pictures.json")
for pid, e in k_places.items():
    picture = by_eye[pid] if pid in by_eye else pictures.for_town(e, buildings.get(pid))
    e.pop("thumbnail", None)
    if picture:
        e["thumbnail"] = picture

# ---- the ancient town, not the modern one ----
# "Rome is the capital city and most populated comune of Italy": an encyclopedia
# opens with the city of today. The large cities have a text of their own
# (city-texts.json, id -> text).
for pid, text in W("city-texts.json").items():
    e = k_places[pid]
    e.pop("wrongArticle", None)
    e.update(extract=text, romanEraExtract=text, description=text,
             descriptionSource="curated", romanRelevance=1)

# ---- what a port's or a wreck's own database says of it ----
# who names the harbor and what is left of it, what the ship carried. The page
# lists it (WikiDetailPanel); a harbor that is one with its town says it there
ports = json.load(open(os.path.join(BASE, "registry", "ports.json")))
wrecks = {e["id"]: e for e in json.load(open(os.path.join(BASE, "unified", "shipwreck.json")))}
CARGO = {"amphora": "amphorae", "stone": "building stone"}


def facts_of(key):
    kind, _, bare = key.partition(":")
    if kind == "port" and bare in ports:
        source, p = "de Graauw, Ancient Ports", ports[bare]
        said = {"Named by": ", ".join(p.get("authors", ())),
                "Harbor works": ", ".join(REMAINS[r] for r in p.get("remains", ()))}
    elif key in wrecks:
        source, w = "OxREP", wrecks[key]
        cargo, depth = w.get("subtype"), w["props"].get("depth")
        said = {"Cargo": CARGO.get(cargo, cargo), "Depth": depth and f"{depth:g} m"}
    else:
        return []
    return [{"label": k, "value": v, "source": source} for k, v in said.items() if v]


for e in (*k_places.values(), *k_feat.values()):
    e.pop("facts", None)
for row in table:
    facts = next(filter(None, map(facts_of, row["sources"])), None)
    if not facts:
        continue
    nodes = [k[6:] for k in row["sources"] if k.startswith("place:") and k[6:] in node_ids]
    for store, key in ((k_places, n) for n in nodes) if nodes else ((k_feat, k) for k in {row["id"], *(
            k for k in row["sources"] if k.startswith(("port:", "shipwreck:")))}):
        store.setdefault(key, {"sources": []})["facts"] = facts

# ---- is the text about antiquity at all ----
# romanRelevance counts words, and counted Motya, the Verona Arena and the
# battle of Dyrrhachium as modern: their texts were hidden behind a warning.
# It only stands where an article opens with the town of today.
for e in k_feat.values():
    e.pop("romanRelevance", None)
for e in k_places.values():
    if e.get("romanRelevance", 1) < 0.3 and not prose.about_today(e.get("extract") or ""):
        e.pop("romanRelevance")

# ---- two-tier places store ----
# A card shows one sentence, a picture and a fact or two, so that is all the
# map loads: places-core at the start, places-minor from zoom 7, features with
# the first card. places-detail and features-detail keep the full records for
# the side panel (useWikiEnrichment '...-detail'), and the next build starts
# from them. places.json is core and minor in one, for the tests and scripts.
POPUP_CR = ("imageUrl", "province", "tradeRole", "sources",
            "capacity", "buildingType",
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
    if len(s) < 30 and e.get("descriptionSource") == "record":
        s = chosen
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
            if v.get("descriptionSource") in ("curated", "record"):
                e["descriptionSource"] = v["descriptionSource"]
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
