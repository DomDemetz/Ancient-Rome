#!/usr/bin/env python3
"""Build the canonical entity table (ENTITY-MODEL.md step: unify).

One row per real-world entity, unioned from every silo, with:
  - stable id (the strongest source key, precedence: pleiades > dare > qid > source id)
  - all source keys that describe the same entity (sameAs resolution via
    sameAsDare links, shared QIDs verified by the 2026-07-08 swarm, and
    the places crosswalk)
  - per-field provenance (which source supplied name/coords/dates)
  - containedInQid geographic anchors where identity was rejected

Output: src/data/entities/entity-table.json + a stats report to stdout.
This is a BUILD ARTIFACT — regenerate with this script; do not hand-edit.
The per-layer files remain the shipped format; they become derived views
of this table as consumers migrate (see docs/ENTITY-MODEL.md).
"""

import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'lib'))
from atomic_json import dump_atomic
from vici_kinds import FINER, SUBTYPE, industry_kind, load_categories


DATA = Path(__file__).resolve().parent.parent / "src" / "data"


def norm_name(s):
    s = (s or "").lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


class UnionFind:
    def __init__(self):
        self.parent = {}

    def find(self, x):
        self.parent.setdefault(x, x)
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra


# DARE's types for places people lived in (taxonomy: sources.dare)
TOWN_TYPES = {int(t) for t, k in json.load(open(DATA / "taxonomy.json"))["sources"]["dare"].items()
              if k == "settlement"}
FORT_TYPES = {int(t) for t, k in json.load(open(DATA / "taxonomy.json"))["sources"]["dare"].items()
              if k == "fort"}


def is_town(key, s):
    if not key.startswith("place:"):
        return False
    t = (s["rec"].get("dare") or {}).get("type")
    return t is None or t in TOWN_TYPES


def is_fort(key, s):
    return key.startswith("place:") and (s["rec"].get("dare") or {}).get("type") in FORT_TYPES


def part_towns_from_monuments(groups, sources, mined):
    """A town is not its theater.

    DARE and Vici.org file a town's harbor, theater and aqueduct under the
    town's own id, so the joins above run them all into one entity: Volubilis
    became a temple, and the harbors of Portus were in no layer because the
    town owned the dot. Where a group holds a real town, the town keeps the
    records that speak of a settlement; what is left falls apart into its
    monuments, records of one monument staying together.
    """
    out, towns, monuments = [], 0, 0
    for keys in groups.values():
        rest = [k for k in keys if sources[k]["kind"] not in ("settlement", "other")
                or mined.get(k[len("vici:"):], "settlement") != "settlement"]
        if not rest or not any(is_town(k, sources[k]) for k in keys):
            out.append(keys)
            continue
        pids = {sources[k]["rec"].get("pid") for k in keys if k.startswith("place:")}
        names = {norm_name(sources[k]["rec"].get("name")) for k in keys if sources[k]["kind"] == "settlement"}
        # Pleiades types a town "temple" too when it had one: under the town's
        # own id or name that record is the town, not a temple. A mine is a mine.
        rest = [k for k in rest if k.startswith("vici:") or sources[k]["kind"] == "mine" or not k.split(":", 1)[1].isdigit() or
                (k.split(":", 1)[1] not in pids and norm_name(sources[k]["rec"].get("name")) not in names)]
        if not rest:
            out.append(keys)
            continue
        parts = {k: [k] for k in rest}
        pairs = [(away(a, b, sources), a, b) for i, a in enumerate(rest) for b in rest[:i] if same_monument(a, b, sources)]
        for _, a, b in sorted(pairs):  # nearest first, and never two Pleiades places in one
            pa, pb = parts[a], parts[b]
            ids = {k.split(":", 1)[1] for k in pa + pb if k.split(":", 1)[1].isdigit()}
            if pa is not pb and len(ids) < 2:
                pa.extend(pb)
                for k in pb:
                    parts[k] = pa
        parts = {id(v): v for v in parts.values()}
        out.append([k for k in keys if k not in rest])
        out.extend(parts.values())
        towns += 1
        monuments += len(parts)
    print(f"towns parted from their monuments: {towns} towns, {monuments} monuments")
    return out


def part_distant_twins(groups, sources):
    """Chains of joins ran Ponte Salario and Ponte Nomentano into one bridge.

    Pleiades places more than 300 m apart are different buildings; every other
    record of the group goes with the nearest of them.
    """
    out = []
    for keys in groups:
        seeds = {}
        for k in keys:
            m = re.fullmatch(r"(?:building|pleiades):(\d+)", k)
            r = sources[k]["rec"]
            if m and r.get("lat") is not None:
                seeds.setdefault(m[1], (r["lat"], r["lng"]))
        apart = lambda p, q: abs(p[0] - q[0]) > 0.0027 or abs(p[1] - q[1]) > 0.0036
        if len(seeds) < 2 or any(is_town(k, sources[k]) for k in keys) or \
                not any(apart(p, q) for p in seeds.values() for q in seeds.values()):
            out.append(keys)
            continue
        homes = []  # seeds that stand together share a home
        for i, p in seeds.items():
            home = next((h for h in homes if not apart(p, h[1])), None)
            if home:
                home[0].add(i)
            else:
                homes.append(({i}, p, []))
        for k in keys:
            r, i = sources[k]["rec"], k.split(":", 1)[1]
            near = lambda h: abs(h[1][0] - r["lat"]) + abs(h[1][1] - r["lng"]) if r.get("lat") is not None else 0
            next((h for h in homes if i in h[0]), min(homes, key=near))[2].append(k)
        out.extend(h[2] for h in homes)
    print(f"distant twins parted: {len(out) - len(groups)}")
    return out


CATALOG = re.compile(r"(port:apa-|aqueduct:|mine:mine-|mine:quarry-|shipwreck:)")
WORKS = {"aqueduct": {"aqueduct", "bridge"}, "port": {"port", "lighthouse", "shipyard", "canal"},
         "mine": {"mine", "quarry"}, "shipwreck": {"shipwreck"}}


def part_works_from_buildings(groups, sources):
    """The harbor list and the aqueduct list give the town's Wikidata item, and
    so did a temple there: the aqueduct of Athens was the sanctuary of Isis."""
    kind = lambda k: sources[k]["rec"].get("buildingType") or sources[k]["kind"]
    out, parted = [], 0
    for keys in groups:
        for work in {k.split(":")[0] for k in keys if CATALOG.match(k)}:
            own = [k for k in keys if kind(k) in WORKS[work] or k.startswith(work + ":")]
            rest = [k for k in keys if k not in own]
            if any(k.startswith(("building:", "pleiades:")) for k in own) or \
                    not any(k.startswith(("building:", "pleiades:")) and kind(k) not in ("settlement", "other", "unknown") for k in rest):
                continue
            out.append(own)
            keys, parted = rest, parted + 1
        out.append(keys)
    print(f"harbors, aqueducts, mines and wrecks parted from buildings: {parted}")
    return out


def away(a, b, sources):
    p, q = sources[a]["rec"], sources[b]["rec"]
    if p.get("lat") is None or q.get("lat") is None:
        return 1.0
    return abs(p["lat"] - q["lat"]) + abs(p["lng"] - q["lng"])


def same_monument(a, b, sources):
    ida, idb = a.split(":", 1)[1], b.split(":", 1)[1]
    if ida == idb and ida.isdigit():  # one Pleiades place in two silos
        return True
    if ida.isdigit() and idb.isdigit():  # two Pleiades places
        return False
    ra, rb = sources[a]["rec"], sources[b]["rec"]
    if a.startswith("vici:") and b.startswith("vici:"):
        return False
    na, nb = norm_name(ra.get("name")), norm_name(rb.get("name"))
    if na and na == nb and not na.startswith(("unnamed", "untitled")):
        return True
    kinds = [r.get("buildingType") or r.get("siteType") or sources[k]["kind"] for k, r in ((a, ra), (b, rb))]
    # Vici.org files amphitheaters under theaters
    kinds = ["theater" if k == "amphitheater" else k for k in kinds]
    if kinds[0] != kinds[1]:  # a shared QID proves nothing here: it is often the town's
        return False
    if ra.get("qid") and ra["qid"] == rb.get("qid"):
        return True
    if ra.get("lat") is None or rb.get("lat") is None:
        return False
    return abs(ra["lat"] - rb["lat"]) < 0.003 and abs(ra["lng"] - rb["lng"]) < 0.004


def towns_name_first(entities):
    """The catalogue's names of a harbor in the order Djar, Zurai, Surri, Suru,
    Tyr, Tyre: the first is its title, so that the one of its town goes there."""
    letters = lambda s: re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", s).lower())
    towns = [p for p in json.load(open(DATA / "places" / "places.json"))
             if p.get("populations") or (p.get("dare") or {}).get("major")]
    for e in entities:
        names = [n.strip() for n in (e["name"] or "").split(",")]
        if len(names) == 1 or names[0] == "Rhodes" or not any(k.startswith("port:") for k in e["sources"]):
            continue
        spelled = {letters(n) for n in names}
        near = [(d, p["name"]) for p in towns if letters(p["name"]) in spelled
                and (d := abs(p["lat"] - e["lat"]) + abs(p["lng"] - e["lng"])) < 0.05]
        if near and letters(min(near)[1]) != letters(names[0]):
            e["name"] = ", ".join([min(near)[1], *names])


def bare_id(key):
    return re.sub(r"^[a-z-]+:", "", key)


def main():
    uf = UnionFind()
    sources = {}  # source key -> raw record + kind
    # QID alone is weak identity evidence: DARE backfill stamped parent-fort
    # QIDs onto whole watchtower chains (Brigetio - 1..58). Records sharing a
    # QID merge only when their normalized names also agree exactly.
    qid_claims = defaultdict(list)  # qid -> [(source key, normalized name, kind)]

    # --- ingest silos ---
    for x in json.load(open(DATA / "places" / "places.json")):
        key = f"place:{x['id']}"
        sources[key] = {"kind": "settlement", "rec": x}
        if x.get("pid"):
            uf.union(key, f"pleiades#{x['pid']}")
        if x.get("qid"):
            qid_claims[x["qid"]].append((key, norm_name(x.get("name")), "settlement"))
        if (x.get("dare") or {}).get("id"):
            uf.union(key, f"dare#{x['dare']['id']}")

    for x in json.load(open(DATA / "dare" / "settlements.json")):
        key = f"dare:{x['id']}"
        sources[key] = {"kind": "settlement", "rec": x}
        uf.union(key, f"dare#{x['id']}")

    for x in json.load(open(DATA / "buildings" / "buildings.json")):
        key = f"building:{x['id']}"
        sources[key] = {"kind": "building", "rec": x}
        uf.union(key, f"pleiades#{x['id']}")
        if x.get("qid"):
            qid_claims[x["qid"]].append((key, norm_name(x.get("name")), "building"))

    for f in sorted((DATA / "unified").glob("*.json")):
        for x in json.load(open(f)):
            key = x["id"] if ":" in str(x["id"]) else f"{f.stem}:{x['id']}"
            if key in sources:
                continue
            sources[key] = {"kind": x.get("type", f.stem), "rec": x}
            # rows carrying a Pleiades id in their key are the same Pleiades
            # place as any buildings.json row with that id — share the anchor
            # (religion.json and mines.json use the bare id)
            m = re.search(r"pleiades[:-](\d+)$", key) or re.fullmatch(r"(?:religion|mine):(\d+)", key)
            if m:
                uf.union(key, f"pleiades#{m.group(1)}")
            if x.get("qid"):
                qid_claims[x["qid"]].append((key, norm_name(x.get("name")), x.get("type", f.stem)))

    # vici sites (the chunks already exclude the 3,606 node-merged
    # settlement points); crosswalk-vici carries vici's own dare/pleiades/
    # wikidata identity references, so dare/pid union unconditionally
    vici_cw = json.load(open(DATA / "registry" / "crosswalk-vici.json"))
    vici_index = json.load(open(DATA / "vici" / "chunks.json"))
    vici_cat = load_categories()
    mined = json.load(open(DATA / "registry" / "vici-other-kinds.json"))
    for info in vici_index.values():
        for x in json.load(open(DATA / "vici" / info["file"])):
            key = f"vici:{x['id']}"
            if key in sources:
                continue
            kind = x.get("siteType") or "other"
            if vici_cat.get(x["id"]) == "industry":
                kind, st = industry_kind(x.get("name"), x.get("description"))
                x = {**x, "subtype": st}
            cw = vici_cw.get(x["id"]) or {}
            if cw.get("qid"):
                x = {**x, "qid": cw["qid"]}
            sources[key] = {"kind": kind, "rec": x}
            if cw.get("dare"):
                uf.union(key, f"dare#{cw['dare']}")
            if cw.get("pid"):
                uf.union(key, f"pleiades#{cw['pid']}")
            if cw.get("qid"):
                qid_claims[cw["qid"]].append((key, norm_name(x.get("name")), kind))

    # --- cross-reference: sameAsDare links + containedInQid + verified qids ---
    cr = json.load(open(DATA / "wiki" / "cross-reference.json"))
    contained = {}
    for k, e in cr.items():
        if e.get("sameAsDare"):
            # building:<pid> is same entity as dare row
            uf.union(k.replace("building:", "pleiades#").replace(":", "#")
                     if k.startswith("building:") else k,
                     f"dare#{e['sameAsDare']}")
            if k.startswith("building:"):
                uf.union(f"pleiades#{k.split(':')[1]}", f"dare#{e['sameAsDare']}")
        if e.get("containedInQid"):
            contained[k] = e["containedInQid"]
        if e.get("qid") and k in sources:
            qid_claims[e["qid"]].append(
                (k, norm_name(e.get("ancientName") or e.get("label")),
                 sources[k]["kind"]))

    # --- vici identity joins by name+proximity ---
    # crosswalk-vici covers ~10k points; famous monuments it missed still
    # duplicate their canonical entity, often under another name (vici
    # "Colosseum Roma" vs "Flavian Amphitheater" whose cross-ref label is
    # "Colosseum"). Join a vici point to a non-vici record within 300 m
    # whose normalized name or cross-ref alias matches exactly, or whose
    # tokens contain the alias's tokens (city-suffixed vici names); generic
    # names carry no identity, so frequent names need 100 m.
    def cr_alias_keys(key):
        yield key
        if key.startswith("building:") and key.split(":", 1)[1].isdigit():
            yield f"pleiades:{key.split(':', 1)[1]}"
        if key.startswith("dare:"):
            yield f"settlement:{key[5:]}"
        if key.startswith("place:dare-"):
            yield f"settlement:{key[len('place:dare-'):]}"
        if key.startswith("place:pl-"):
            yield f"settlement:{key[len('place:pl-'):]}"
        if key.startswith("place:wd-"):
            yield key[len('place:'):]

    name_freq = Counter()
    alias_sets = {}
    for key, s in sources.items():
        raw = s["rec"].get("name") or ""
        aliases = {norm_name(raw)}
        if key.startswith("vici:"):
            # vici alias forms: "Ugarit [Ugaryt]", "Qatna - Tell el-Meszrife"
            aliases.add(norm_name(re.sub(r"\[.*?\]", "", raw)))
            aliases.add(norm_name(raw.split(" - ")[0]))
        else:
            for ck in cr_alias_keys(key):
                e = cr.get(ck)
                if e:
                    aliases.add(norm_name(e.get("label")))
                    aliases.add(norm_name(e.get("ancientName")))
        aliases.discard("")
        aliases = {a for a in aliases if not a.startswith(("unnamed", "untitled"))}
        alias_sets[key] = aliases
        name_freq.update(aliases)

    grid = defaultdict(list)
    for key, s in sources.items():
        if key.startswith("vici:"):
            continue
        r = s["rec"]
        if r.get("lat") is None:
            continue
        grid[(round(r["lat"] * 100), round(r["lng"] * 100))].append(key)

    import math
    vici_name_joins = 0
    for key, s in sources.items():
        if not key.startswith("vici:") or not alias_sets[key]:
            continue
        r = s["rec"]
        la, lo = r.get("lat"), r.get("lng")
        if la is None:
            continue
        cx, cy = round(la * 100), round(lo * 100)
        vtokens = [(a, set(a.split())) for a in alias_sets[key]]
        best = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for okey in grid[(cx + dx, cy + dy)]:
                    orc = sources[okey]["rec"]
                    km = math.hypot((orc["lat"] - la) * 111,
                                    (orc["lng"] - lo) * 111 * math.cos(math.radians(la)))
                    if km > 0.3:
                        continue
                    for oa in alias_sets[okey]:
                        exact = oa in alias_sets[key]
                        # a vici "Sirmium, Imperial Basilica" is a structure
                        # AT Sirmium, not the city — containment never joins
                        # into a settlement record
                        contains = (not exact and
                                    sources[okey]["kind"] != "settlement" and
                                    any(set(oa.split()) <= vt and oa != a
                                        for a, vt in vtokens))
                        if not (exact or contains):
                            continue
                        limit = 0.1 if (name_freq[oa] > 25 or contains) else 0.3
                        if km <= limit and (best is None or km < best[0]):
                            best = (km, okey)
        if best:
            uf.union(best[1], key)
            vici_name_joins += 1
    print(f"vici name+proximity joins: {vici_name_joins}")

    # The amphitheater list has no Pleiades ids, and names a building after its
    # town; one standing on a Pleiades amphitheater is that amphitheater.
    halls = [k for k, x in sources.items() if x["rec"].get("lat") is not None and
             (x["rec"].get("buildingType") or x["kind"]) == "amphitheater"]
    listed = [k for k in halls if k.startswith("amphitheater:")]
    halls = [k for k in halls if k.startswith(("building:", "pleiades:"))]
    for k in listed:
        r = sources[k]["rec"]
        for o in halls:
            q = sources[o]["rec"]
            if abs(q["lat"] - r["lat"]) < 0.0015 and abs(q["lng"] - r["lng"]) < 0.002:
                uf.union(o, k)
                break

    # --- adjudicated structure-identity joins (attach-nodes-to-unified) ---
    # rel=same means the place node IS the unified entity (villa node ↔
    # villa record, verified type+name+distance); union unconditionally.
    for k, v in json.load(open(DATA / "registry" / "unified-nodes.json")).items():
        if v.get("rel") != "same" or k not in sources:
            continue
        node_key = f"place:{v['node']}"
        if node_key in sources:
            uf.union(node_key, k)

    # --- adjudicated same-QID merge links (resolve-same-qid-groups.py) ---
    # These groups were judged same-entity per the QID's own instanceOf
    # classes; union unconditionally, bypassing the name/kind guards below.
    links_path = DATA / "entities" / "same-qid-links.json"
    if links_path.exists():
        for link in json.load(open(links_path)):
            linked = [k for k in link["keys"] if k in sources]
            for other in linked[1:]:
                uf.union(linked[0], other)

    # --- adjudicated cross-silo duplicate verdicts (2026-07-10 swarm) ---
    # review/cross-silo-dupes-plan.json: judged same/distinct under a
    # written rubric. Only high-confidence 'same' pairs union; the plan is
    # partial and grows as batches complete — consumption is idempotent.
    plan_path = DATA / "review" / "cross-silo-dupes-plan.json"
    plan_unions = 0
    if plan_path.exists():
        for v in json.load(open(plan_path))["verdicts"]:
            if v.get("verdict") != "same" or v.get("confidence") != "high":
                continue
            if v["a"] in sources and v["b"] in sources:
                uf.union(v["a"], v["b"])
                plan_unions += 1
        print(f"adjudicated same-pair unions: {plan_unions}")

    # --- name+kind+proximity-guarded QID unions ---
    # An aqueduct named after its city carries the city's name AND QID; it is
    # still a different entity — kinds must agree. And "Ad Pontem" names three
    # different places that QID-backfill collapsed onto one Wikidata item —
    # records must also sit within 30 km to merge.
    def coord_of(key):
        r = sources[key]["rec"]
        return (r.get("lat"), r.get("lng"))

    for qid, claims in qid_claims.items():
        by_name_kind = defaultdict(list)
        for key, name, kind in claims:
            by_name_kind[(name, kind)].append(key)
        for (name, kind), keys in by_name_kind.items():
            # placeholder names carry no identity evidence, and vici survey
            # points sharing a complex's QID (watchtower chains, quarry
            # features) are distinct real-world dots — vici merges via QID
            # only against the other silos
            if not name or name.startswith(("unnamed", "untitled")):
                continue
            keys.sort(key=lambda k: k.startswith("vici:"))
            anchor_lat, anchor_lng = coord_of(keys[0])
            for other in keys[1:]:
                if keys[0].startswith("vici:") and other.startswith("vici:"):
                    continue
                la, lo = coord_of(other)
                if (anchor_lat is None or la is None or
                        (abs(la - anchor_lat) < 0.3 and abs(lo - anchor_lng) < 0.4)):
                    uf.union(keys[0], other)

    # --- group records into entities ---
    groups = defaultdict(list)
    for key in sources:
        groups[uf.find(key)].append(key)

    def source_rank(k):
        return (0 if k.startswith("building:") else
                1 if k.startswith("place:") else
                2 if k.startswith("dare:") else 3)

    groups = part_works_from_buildings(part_distant_twins(part_towns_from_monuments(groups, sources, mined), sources), sources)

    entities = []
    date_overrides = {str(o["id"]): o for o in json.load(open(DATA / "registry" / "date-overrides.json")) if o.get("id")}
    for keys in groups:
        keys.sort(key=source_rank)
        primary = sources[keys[0]]
        rec = primary["rec"]
        name = None
        name_src = None
        coords = None
        coords_src = None
        within = None
        qid = None
        for k in keys:
            r = sources[k]["rec"]
            if name is None and (r.get("name") or "").strip():
                name, name_src = r["name"], k
            if coords is None and r.get("lat") is not None:
                coords, coords_src = [r["lat"], r["lng"]], k
                within = r.get("within")  # see place-grid-squares.py
            qid = qid or r.get("qid")
        # a rel=same merge means the "settlement" node was really this
        # structure all along (DARE typed it villa/temple; places ingest
        # flattened everything to settlement) — the specific kind wins
        kinds = [sources[k]["kind"] for k in keys]
        if any(is_town(k, sources[k]) for k in keys):
            kind = "settlement"
        elif any(is_fort(k, sources[k]) for k in keys) and "temple" in kinds:
            kind = "fort"  # Masada and the forts of the Antonine Wall have an altar or a synagogue
        else:
            kind = (next((kk for kk in kinds if kk not in ("settlement", "other")), None)
                    or next((kk for kk in kinds if kk != "other"), kinds[0]))
        # where vici alone vouches for the kind, vici's own category is finer
        said = [k for k in keys if sources[k]["kind"] == kind]
        category = None
        if said and all(k.startswith("vici:") for k in said) and said[0][5:] not in mined:
            category = (kind, vici_cat.get(said[0][5:]))
            kind = FINER.get(category, kind)
        ent = {
            "id": keys[0],
            "kind": kind,
            "name": name,
            "lat": coords[0] if coords else None,
            "lng": coords[1] if coords else None,
            "qid": qid,
            "sources": keys,
            "provenance": {"name": name_src, "coords": coords_src},
        }
        if within is not None:
            ent["within"] = within
        # subtype for buildings/unified
        st = rec.get("buildingType") or rec.get("subtype")
        st = st or SUBTYPE.get(category)
        if st:
            ent["subtype"] = st
        # attestation window: widest across sources — but vici stamps
        # period-placeholder years (-600 etc.); they only count when no
        # other source dates the entity (Circus Maximus s=-550 must not
        # widen onto the -600 sentinel and lose its monument label)
        # nor is the founding of a harbor that of the temple above it
        date_keys = [k for k in keys if not k.startswith("vici:")
                     and (kind in ("port", "settlement") or not k.startswith("port:"))] or [
                         k for k in keys if not k.startswith("port:")]
        starts = [sources[k]["rec"].get("startYear") or
                  sources[k]["rec"].get("attestedFrom") for k in date_keys]
        ends = [sources[k]["rec"].get("endYear") or
                sources[k]["rec"].get("attestedTo") for k in date_keys]
        # a start after the atlas's end is the year somebody dug it up
        starts = [y for y in starts if y not in (None, 0) and y <= 1500]
        ends = [y for y in ends if y not in (None, 0)]
        if starts:
            ent["attestedFrom"] = min(starts)
        if ends:
            ent["attestedTo"] = max(ends)
        # a date somebody looked up stands against the periods of the others
        looked_up = next((date_overrides[b] for b in map(bare_id, keys) if b in date_overrides), None)
        if looked_up:
            ent["attestedFrom"] = looked_up["start"]
            if "end" in looked_up:
                ent["attestedTo"] = looked_up["end"]
        # geographic anchor from rejected-identity QIDs
        for k in keys:
            crk = k.replace("place:dare-", "settlement:").replace("dare:", "settlement:")
            if crk in contained:
                ent["containedInQid"] = contained[crk]
                break
        entities.append(ent)

    # geo-index QID backfill (scripts/backfill-qids-from-geo-index.py):
    # name+coord+type-verified identities for rows that had no QID
    bf_path = DATA / "registry" / "qid-backfill-geo.json"
    if bf_path.exists():
        bf = json.load(open(bf_path))
        adopted = 0
        for e in entities:
            if not e.get("qid") and e["id"] in bf:
                e["qid"] = bf[e["id"]]
                adopted += 1
        print(f"geo-index QID backfill: {adopted} adopted")

    # a harbor without an ancient name goes by the place of today. Only now:
    # as names for the matching above, these joined forts and tombs with it
    ports = json.load(open(DATA / "registry" / "ports.json"))
    for e in entities:
        if (e["name"] or "").startswith("Port at "):
            now = next((ports[k[5:]].get("modern") for k in e["sources"] if k[5:] in ports), None)
            if now:
                now = now.split(",")[0].strip("? ")
                e["name"] = now[:1].upper() + now[1:]
    towns_name_first(entities)
    # "Thermae Antoninianae" is what the record says, and nobody looks for it
    common = json.load(open("scripts/common-names.json"))
    for e in entities:
        name = next((common[k] for k in e["sources"] if k in common), None)
        if name and name != e["name"]:
            e["latin"], e["name"] = e["name"], name

    entities.sort(key=lambda e: e["id"])
    outdir = DATA / "entities"
    outdir.mkdir(exist_ok=True)
    dump_atomic(entities, outdir / "entity-table.json", ensure_ascii=False, separators=(",", ":"))

    multi = [e for e in entities if len(e["sources"]) > 1]
    print(f"entity table: {len(entities)} entities from {len(sources)} source records")
    print(f"multi-source entities (dupes collapsed): {len(multi)}")
    print("by kind:", Counter(e["kind"] for e in entities).most_common(12))
    print("largest merges:")
    for e in sorted(entities, key=lambda e: -len(e["sources"]))[:5]:
        print(f"  {e['name']}: {len(e['sources'])} sources {e['sources'][:6]}")
    missing_name = sum(1 for e in entities if not e["name"])
    missing_coords = sum(1 for e in entities if e["lat"] is None)
    print(f"missing name: {missing_name}, missing coords: {missing_coords}")


if __name__ == "__main__":
    main()
