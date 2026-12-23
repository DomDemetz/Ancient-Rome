#!/usr/bin/env python3
"""
Where Cliopatria's other states say something no historian would.

Each line of the table names the state, the years, the land and the ground for
the change. Land is mostly the source's own, taken from another year; a few
areas are drawn here. The result is tested against src/data/empires/history.txt.

The corrections build on one another, so they run once, on the shapes as
extend-to-sea.py left them; a second run is refused.

Run: python3 scripts/correct-empires.py      after correct-territories.py,
     before pack-shapes.ts (needs shapely)
"""

import json
import os
import re
import sys

import numpy as np
import shapely
from shapely import Polygon, box

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from atomic_json import dump_atomic

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data")
WORLD = box(-180, -90, 180, 90)

# states the source does not have, or has under another name
NEW = {
    "Artuqids": ("Q1133431", "Artuqids"),
    "Carolingian Empire": ("Q31929", "Carolingian Empire"),
    "Cumania": ("Q1122052", "Cumania"),
    "Dalmatia under Julius Nepos": ("Q103860", "Julius Nepos"),
    "Delian League": ("Q193235", "Delian League"),
    "Eldiguzids": ("Q428400", "Eldiguzids"),
    "Electoral Palatinate": ("Q22880", "Electoral Palatinate"),
    "Eretnids": ("Q583057", "Eretnid dynasty"),
    "Hospitaller Rhodes": ("Q19721606", "Hospitaller Rhodes"),
    "Kingdom of Italy": ("Q838931", "Kingdom of Italy (Holy Roman Empire)"),
    "Kingdom of Odoacer": ("Q3755547", "Kingdom of Odoacer"),
    "Middle Francia": ("Q468902", "Middle Francia"),
    "Mirdasids": ("Q3175929", "Mirdasid dynasty"),
    "Musha'sha'": ("Q3774944", "Musha'sha'"),
    "Rawadids": ("Q2032672", "Rawwadid dynasty"),
    "Saltukids": ("Q2031186", "Saltukids"),
    "Saxons": ("Q101985", "Saxons"),
    "Shaddadids": ("Q960395", "Shaddadids"),
    "Shah-Armens": ("Q400360", "Shah-Armens"),
    "State of Kadi Burhan al-Din": ("Q1392586", "Kadi Burhan al-Din"),
    "Tokhara Yabghus": ("Q55435552", "Tokhara Yabghus"),
    "Twenty-eighth Dynasty of Egypt": ("Q833118", "Twenty-eighth Dynasty of Egypt"),
    "Twenty-ninth Dynasty of Egypt": ("Q511257", "Twenty-ninth Dynasty of Egypt"),
    "Zubayrid Caliphate": ("Q3769089", "Second Fitna"),
}

VAN = Polygon([(41.6, 38.2), (42.0, 39.3), (43.2, 40.0), (44.6, 39.9), (45.8, 39.0), (45.9, 37.4), (45.0, 36.9), (43.9, 37.5), (42.6, 37.7)])
EGYPT = Polygon([(24.6, 32.4), (24.6, 21), (37.5, 21), (34.95, 29.4), (34.2, 31.6), (32, 32.4)])
CYRENAICA = box(18.5, 28, 24.6, 33.4)
ZUBAYR = Polygon([(34.9, 27.8), (37, 28.9), (39.6, 30), (41, 33), (41.3, 36.2), (43, 37.2), (45.4, 36), (46.6, 33.4), (48.6, 31), (52, 30), (54, 28), (52, 26.6), (50, 26), (47.6, 22), (46.4, 17), (46, 12), (41.5, 12), (38.4, 20.6)])
ANATOLIA = Polygon([(29.5, 36.95), (31.5, 37.0), (32.8, 36.5), (34, 36.6), (35.9, 36.2), (41, 36.4), (41, 40.5), (29.5, 40.5)])
CAUCASUS = Polygon([(42.6, 39.2), (45, 39.0), (46.5, 38.9), (49, 39.5), (50, 42.2), (42.6, 42.2)])
ARRAN = Polygon([(43.6, 39.5), (45.2, 39.2), (47.6, 39.2), (47.6, 41.1), (45.1, 41.4), (43.6, 40.7)])
AZERBAIJAN = Polygon([(44.5, 39.7), (44.4, 38.4), (44.5, 37.2), (45.2, 36.3), (46, 35.7), (47.3, 35.8), (48.3, 36.4), (48.7, 37.4), (48.9, 38.4), (47.9, 39), (46.6, 39.2), (45.5, 39.4)])
AHLAT = Polygon([(40.7, 38.6), (41.3, 39.3), (42.2, 39.6), (43.1, 39.5), (44, 39.3), (44.4, 38.4), (44.3, 37.6), (43.5, 37.5), (42.6, 37.9), (41.7, 37.9), (41, 38.2)])
ATTICA_EUBOEA = Polygon([(23.35, 38.02), (23.5, 38.22), (23.3, 38.7), (22.8, 39.1), (23.5, 39.15), (24.9, 38.2), (24.8, 37.4), (23.9, 37.5), (23.6, 37.88)])
AEGEAN = Polygon([(23.2, 39.75), (22.9, 40.25), (23.4, 41.1), (26, 41.2), (28, 41.3), (29.5, 41.4), (29.4, 40.2), (28.6, 40.2), (27.4, 40.0), (27.2, 38.9), (27.7, 38.2), (28.4, 37.2), (29.3, 36.9), (29.3, 36.0), (27.6, 35.8), (26.6, 36.2), (24, 36.4), (24.1, 37.7), (24.95, 38.1), (24.0, 39.0)])
ISLANDS = box(23, 38.6, 26.6, 41.05)
SPARTAN = box(22.7, 36.6, 24.75, 36.95)  # Melos
ITALY = Polygon([(6.6, 43.7), (6.9, 45.1), (7.1, 45.9), (8, 46.1), (8.5, 46.5), (9.3, 46.4), (10.1, 46.6), (10.6, 46.85), (12.2, 46.95), (12.6, 46.6), (13.7, 46.5), (14, 46.1), (14.6, 45.6), (14, 45.1), (12.8, 44.6), (14.6, 42.9), (19.2, 40.6), (17.6, 39), (16.3, 37.7), (15.62, 38), (15.2, 38.9), (11.6, 41), (9.9, 43)])
DALMATIA = Polygon([(13.8, 45.4), (15.6, 45.3), (19, 43.6), (19.4, 42), (18, 42), (13.6, 44.4)])
PANNONIA = Polygon([(17.5, 45.0), (16.5, 45.5), (16.2, 46.4), (16.8, 47.2), (17.2, 48.3), (19.6, 48.3), (21, 45.4), (20.5, 44.65), (19.2, 44.85)])
BARCELONA_TO_EBRO = box(-2.6, 40.2, 3.6, 42.9)
SAXONY = Polygon([(6.95, 52.25), (7.02, 52.92), (8.3, 53.26), (8.4, 53.6), (8, 53.72), (8.3, 53.95), (8.36, 54.51), (8.97, 54.55), (9.56, 54.08), (10.97, 54.15), (11.59, 54.05), (10.88, 53.7), (10.99, 53.33), (11.82, 53.12), (11.75, 52.26), (11.8, 51.98), (11.55, 51.78), (10.87, 51.92), (10.53, 51.65), (10.1, 51.45), (8.84, 51.05), (8.34, 50.71), (7.65, 51.18), (7.3, 51.71), (6.7, 51.98)])
DONGOLA = Polygon([(31.2, 20.6), (30.4, 19.7), (30.2, 18.6), (30.5, 17.8), (31.4, 17.5), (32, 18), (32, 20)])
KERMAN = Polygon([(54.3, 30.2), (54.6, 31.3), (56, 31.9), (57.8, 31.4), (59, 30), (58.6, 28.2), (57.3, 26.8), (54.5, 27.2)])
GANJA = Polygon([(45.3, 41), (46.3, 41.2), (47.3, 40.9), (47.9, 40.2), (47.6, 39.4), (45.3, 39.5)])
FARS = Polygon([(50.4, 30), (51.1, 30.9), (52.2, 31.2), (53.4, 31), (54.3, 30.2), (54.8, 29.2), (54.4, 28.2), (54.5, 27.2), (52.4, 27.4), (50.3, 29.6)])


def fmt(y):
    return f"{-y} BC" if y < 0 else f"{y} AD"


def polygons(g):
    return [p for p in shapely.get_parts(shapely.get_parts([shapely.make_valid(g)])) if p.geom_type == "Polygon"]


# overlays on a fixed grid, which cannot trip over nearly touching lines
def flat(g):
    return shapely.make_valid(shapely.MultiPolygon(polygons(g)))


def minus(a, b):
    return flat(shapely.difference(flat(a), flat(b), grid_size=0.001))


def both(a, b):
    return flat(shapely.intersection(flat(a), flat(b), grid_size=0.001))


def join(*gs):
    return flat(shapely.union_all([p for g in gs for p in polygons(g)], grid_size=0.001))


def solid(g):
    # hairlines where two years' coasts meet would show as scratches
    ps = [Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 0.02]) for p in polygons(g) if p.area > 1e-4]
    return shapely.MultiPolygon(polygons(join(*ps))) if ps else shapely.MultiPolygon()


def real(g):
    """What is left of an area once slivers along shared borders are gone."""
    return solid(both(g.buffer(-0.04, quad_segs=2).buffer(0.045, quad_segs=2), g))


def km2(g):
    r = 6371.0
    return shapely.transform(g, lambda c: np.column_stack((np.radians(c[:, 0]) * r, np.sin(np.radians(c[:, 1])) * r))).area


class World:
    def __init__(self, polities, snaps):
        self.done, self.rome = [], []
        self.states = [e for e in polities if e["to"] >= -800 and e["from"] <= 1453]
        self.rest = [e for e in polities if e["to"] < -800 or e["from"] > 1453]
        for e in self.states:
            e["g"] = shapely.MultiPolygon(polygons(shapely.from_geojson(json.dumps(e["geometry"]))))
        for who in ("rome", "eastern-empire"):
            own = sorted((s for s in snaps if s["id"] == who), key=lambda s: s["year"])
            for s, after in zip(own, own[1:] + [None]):
                if s["status"] == "controlled":
                    g = shapely.make_valid(shapely.from_geojson(json.dumps(s["boundaries"]["geometry"])))
                    self.rome.append((s["year"], (after["year"] if after else 1454) - 1, g))

    def land(self, name, year, within=WORLD):
        gs = [e["g"] for e in self.states if e["name"] == name and e["from"] <= year <= e["to"]]
        if not gs:
            sys.exit(f"{name} holds nothing in {fmt(year)}")
        return both(join(*gs), within)

    def roman(self, year, within=WORLD):
        return both(join(*[g for a, b, g in self.rome if a <= year <= b]), within)

    def piece(self, e, lo, hi):
        """Cut a state's entry in time so that one piece fills lo..hi."""
        for cut in (lo, hi + 1):
            if e["from"] < cut <= e["to"]:
                late = {**e, "from": cut}
                e["to"] = cut - 1
                self.states.append(late)
                if cut == lo:
                    e = late
        return e

    def shape(self, e, g):
        e["g"], e["new"] = solid(shapely.set_precision(g, 0.005)), True

    def hold(self, name, lo, hi, land, why, of=None):
        """
        `name` held `land` from lo to hi. By default whoever else has it loses
        it; `of` limits that to the land of those states and of "nobody".
        """
        land, hi = shapely.make_valid(land), min(hi, 1453)
        near = [e for e in self.states if e["from"] <= hi and e["to"] >= lo and e["g"].intersects(land)]
        near += [e for e in self.states if e["name"] == name and e["from"] <= hi and e["to"] >= lo and e not in near]
        roman = [r for r in self.rome if r[0] <= hi and r[1] >= lo and r[2].intersects(land)]
        marks = {lo, hi + 1}
        for a, b in [(e["from"], e["to"]) for e in near] + [r[:2] for r in roman]:
            marks |= {y for y in (a, b + 1) if lo < y <= hi}
        marks, changed = sorted(marks), False
        for a, b in zip(marks, [m - 1 for m in marks[1:]]):
            now = [e for e in self.states if e["from"] <= a and e["to"] >= b]
            own = [e for e in now if e["name"] == name]
            others = [e for e in now if e["name"] != name and e["g"].intersects(land)]
            free = join(*[g for x, y, g in roman if x <= a and y >= b])
            gain = minus(land, free)
            if of:
                kept = [e["g"] for e in others if e["name"] not in of]
                others = [e for e in others if e["name"] in of]
                gain = minus(gain, join(*kept)) if "nobody" in of else both(gain, join(*[e["g"] for e in others]))
            fresh = real(minus(gain, join(*[e["g"] for e in own])))
            taken = [e for e in others if real(both(e["g"], gain)).area > 0.01]
            if fresh.area < 0.03 and not taken:
                continue
            changed = True
            for e in taken:
                e = self.piece(e, a, b)
                left = minus(e["g"], gain.buffer(0.01))
                old = shapely.STRtree(polygons(e["g"]))
                # crumbs of the cut go, islands stay
                ps = [p for p in polygons(left) if p.area > 0.03 or any(p.equals(old.geometries[i]) for i in old.query(p))]
                ps = [p for p in ps if real(p).area > 0 or p.area < 0.03]
                self.shape(e, join(*ps))
            self.states = [e for e in self.states if not e["g"].is_empty]
            if own:
                e = self.piece(own[0], a, b)
                self.shape(e, join(e["g"], real(gain).buffer(0.012), fresh.buffer(0.012)) if fresh.area else e["g"])
            else:
                self.states.append({"id": "", "name": name, "from": a, "to": b, "new": True, "g": solid(shapely.set_precision(gain, 0.005))})
        if changed:
            self.done.append(f"{name}, {fmt(lo)} to {fmt(hi)}: {why}")
        else:
            self.done.append(f"!! no change: {name}, {fmt(lo)} to {fmt(hi)}: {why}")

    def rename(self, old, lo, hi, name, why, within=WORLD):
        self.hold(name, lo, hi, within, f"{why} (was {old})", of=[old])

    def drop(self, name, lo, hi, why, within=WORLD):
        for e in [e for e in self.states if e["name"] == name and e["from"] <= hi and e["to"] >= lo]:
            e = self.piece(e, lo if e["from"] < lo else e["from"], min(hi, e["to"]))
            self.shape(e, minus(e["g"], within))
        self.states = [e for e in self.states if not e["g"].is_empty]
        self.done.append(f"{name}, {fmt(lo)} to {fmt(hi)}, gone: {why}")

    def redate(self, name, old, new, why):
        e = next((e for e in self.states if e["name"] == name and (e["from"], e["to"]) == old), None)
        if not e:
            sys.exit(f"no {name} {old}")
        if new is None:
            self.states.remove(e)
        else:
            e["from"], e["to"] = new
        self.done.append(f"{name}: {why}")

    def give_way(self):
        """No land belongs to Rome and to another state in the same year."""
        for e in list(self.states):
            if e["name"] in GUESTS:
                continue
            cuts = [(max(a, e["from"]), min(b, e["to"]), g) for a, b, g in self.rome if a <= e["to"] and b >= e["from"] and g.intersects(e["g"])]
            cuts = [c for c in cuts if both(e["g"], c[2]).area > 0.5]
            if not cuts:
                continue
            marks = sorted({e["from"], e["to"] + 1} | {c[0] for c in cuts} | {c[1] + 1 for c in cuts})
            whole = e["g"]
            self.states.remove(e)
            for a, b in zip(marks, [m - 1 for m in marks[1:]]):
                new = {**e, "from": a, "to": b}
                over = [c[2] for c in cuts if c[0] <= a and b <= c[1]]
                if over:
                    left = minus(whole, join(*over).buffer(0.02))
                    self.shape(new, join(*[p for p in polygons(left) if p.area > 0.05]))
                    if new["g"].area < 0.25 * whole.area and new["g"].area < 4:
                        self.done.append(f"{e['name']}, {fmt(a)} to {fmt(b)}, is Roman")
                        continue
                    self.done.append(f"{e['name']}, {fmt(a)} to {fmt(b)}, without Rome's land")
                self.states.append(new)

    def entries(self):
        """Back to the file's form, with neighboring years of one shape joined."""
        about = {}
        for e in self.states + self.rest:
            if e.get("qid"):
                about.setdefault(e["name"], (e["qid"], e.get("wp")))
        out = []
        for e in sorted(self.states, key=lambda e: (e["name"], e["from"])):
            last = out[-1] if out else None
            if last and last["name"] == e["name"] and last["to"] == e["from"] - 1 and (e.get("new") or last.get("new")):
                if real(join(minus(last["g"], e["g"]), minus(e["g"], last["g"]))).area < 0.05:
                    last["to"] = e["to"]
                    continue
            out.append(e)
        ids = set()
        for e in out:
            slug = re.sub(r"[^a-z0-9]+", "-", e["name"].lower()).strip("-")
            e["id"] = next(i for i in (f"{slug}-{e['from']}{x}" for x in ("", "b", "c", "d")) if i not in ids)
            ids.add(e["id"])
            if e.pop("new", None):
                qid, wp = NEW.get(e["name"]) or about[e["name"]]
                e.pop("memberOf", None)
                e.update(area=round(km2(e["g"])), qid=qid, wp=wp, geometry=json.loads(shapely.to_geojson(e["g"])))
                q = shapely.maximum_inscribed_circle(max(polygons(e["g"]), key=lambda p: p.area)).coords[0]
                e["label"] = [round(q[1], 2), round(q[0], 2)]
        keep = ("id", "name", "from", "to", "area", "label", "geometry", "qid", "wp", "memberOf")
        out = [{k: e[k] for k in keep if k in e} for e in out] + self.rest
        return sorted(out, key=lambda e: -len(json.dumps(e["geometry"])))


# who does stand on Roman ground: joint rule, settled allies, the pope's own
GUESTS = {"Cyprus Condominium", "Burgundian Kingdom", "Papal States"}


def dates(w):
    """Entries that only stand in the wrong years."""
    for e in [e for e in w.states if e["name"] == "Kingdom of Numidia" and e["from"] == -197]:
        w.redate(e["name"], (-197, e["to"]), (-202, e["to"]), "from 202 BC")
    for e in sorted((e for e in w.states if e["name"] == "Palmyrene Empire"), key=lambda e: e["from"]):
        w.redate(e["name"], (e["from"], e["to"]), (270, 271) if e["to"] == 269 else None, "270 to 272")
    w.redate("Gallic Empire", (261, 282), (261, 273), "until 274")
    for e in [e for e in w.states if e["name"] == "Nicaean Empire"]:
        w.redate("Nicaean Empire", (e["from"], e["to"]), None, "is the empire itself")
    for name in ("Latin Empire", "Despotate of Epirus", "Empire of Trebizond", "Kingdom of Thessalonica", "Principality of Achaea"):
        for e in [e for e in w.states if e["name"] == name and e["from"] == 1206]:
            w.redate(name, (1206, e["to"]), (1204, e["to"]), "from 1204")
    w.drop("Latin Empire", 1261, 1300, "Constantinople falls in 1261")


def east_before_rome(w):
    # The kingdom of Van is missing at Van; Assyria never took its heartland.
    urartu = join(w.land("Kingdom of Urartu", -740), w.land("Kingdom of Urartu", -590), VAN)
    w.rename("Assyrian Egypt", -650, -616, "Neo-Assyrian Empire", "Assyria itself")
    w.rename("Babylonia", -650, -631, "Neo-Assyrian Empire", "the revolt of Babylon ends in 648")
    w.hold("Kingdom of Urartu", -800, -591, urartu, "around Lake Van until the Medes")
    w.hold("Median Kingdom", -590, -551, urartu, "the Medes reach the Halys")
    w.hold("Kingdom of Judah", -700, -587, w.land("Kingdom of Judah", -710), "a vassal with its own kings until 587 BC")
    saite = w.land("Twenty-sixth Dynasty of Egypt", -590)
    kush = join(w.land("Kingdom of Kush", -690), both(saite, EGYPT))
    w.hold("Kingdom of Kush", -712, -672, kush, "Egypt under Shabaka and his heirs")
    w.hold("Twenty-sixth Dynasty of Egypt", -655, -526, saite, "from Psamtik's break with Assyria to Cambyses")
    w.rename("Babylonia", -615, -601, "Neo-Babylonian Empire", "Nabopolassar's kingdom")
    w.hold("Neo-Babylonian Empire", -626, -616, w.land("Neo-Babylonian Empire", -610), "Nabopolassar takes Babylon in 626 BC")
    w.hold("Median Kingdom", -611, -601, w.land("Median Kingdom", -595), "Nineveh falls in 612 BC", of=["Neo-Assyrian Empire", "Elam"])
    w.hold("Neo-Babylonian Empire", -609, -601, w.land("Neo-Babylonian Empire", -595), "Assyria's last king is gone in 609 BC", of=["Neo-Assyrian Empire", "nobody"])
    w.hold("Achaemenid Empire", -546, -540, w.land("Achaemenid Empire", -535, ANATOLIA.union(box(25.5, 35, 32, 42.3))), "Sardis falls in 546 BC")
    w.rename("Neo-Babylonian Empire", -538, -531, "Achaemenid Empire", "Babylon falls in 539 BC")

    # Egypt was free from 404 to 343 BC.
    nile = w.land("Thirtieth Dynasty of Egypt", -360, EGYPT)
    w.hold("Twenty-eighth Dynasty of Egypt", -404, -399, nile, "Amyrtaeus throws the Persians out")
    w.hold("Twenty-ninth Dynasty of Egypt", -398, -381, nile, "Nepherites and Hakor")
    w.hold("Achaemenid Empire", -342, -338, nile, "Artaxerxes III takes Egypt back in 343 BC")
    west = w.land("Thirtieth Dynasty of Egypt", -360, CYRENAICA)
    w.hold("Greek City-States", -439, -332, west, "the kings of Cyrene fall around 440 BC")


def greece(w):
    # Persia held Greece for one summer. The islands and coasts Athens freed
    # are blank in the source, and so is Athens itself.
    for name, frm in (("Achaemenid Empire", -480), ("Macedonian Empire", -480), ("Greek City-States", -480)):
        later = next(e for e in w.states if e["name"] == name and e["from"] == -450)
        w.redate(name, (frm, -451), (frm, -479), "Xerxes is gone after Plataea")
        w.redate(name, (-450, later["to"]), (-478, later["to"]), "Xerxes is gone after Plataea")
    w.redate("Peloponnesian League", (-450, -405), (-480, -405), "stood throughout")
    league = join(w.land("Greek City-States", -390), w.land("Achaemenid Empire", -480, ISLANDS))
    league = both(league, AEGEAN).difference(SPARTAN)
    attica = join(w.land("Greek City-States", -490, ATTICA_EUBOEA), w.land("Peloponnesian League", -390, ATTICA_EUBOEA))
    w.hold("Greek City-States", -480, -479, attica, "Athens burned, and was rebuilt")
    w.hold("Delian League", -478, -405, join(league, attica), "Athens and its allies")
    w.hold("Greek City-States", -404, -384, attica, "Athens after the war")

    # Alexander's conquests stand in the source under the name of the later
    # kingdom in Egypt, beside a Macedonia of the same years: one empire.
    w.rename("Ptolemaic Kingdom", -335, -324, "Macedonian Empire", "Alexander's empire")
    w.rename("Ptolemaic Kingdom", -307, -302, "Macedonian Empire", "Antigonus held Anatolia and Cilicia", ANATOLIA)
    w.rename("Ptolemaic Kingdom", -301, -257, "Seleucid Empire", "the Ptolemies held coasts, not the plateau", ANATOLIA.difference(box(29, 35, 34.2, 37.3)))
    w.rename("Ptolemaic Kingdom", -240, -219, "Seleucid Empire", "the Ptolemies held Seleucia, not Antioch", box(36.05, 35.6, 42, 38))
    w.rename("Ptolemaic Kingdom", -305, -189, "Greek City-States", "Rhodes withstood its siege and stayed free", box(27.6, 35.8, 28.4, 36.5))
    w.drop("Greco-Bactrian Kingdom", -230, -190, "a stray piece at Rhodes", box(20, 30, 40, 42))
    w.drop("Carthage", -225, -190, "a stray piece in the Peloponnese", box(19, 34, 30, 42))
    w.hold("Carthage", -256, -248, w.land("Carthage", -240, box(-10, 30, 13, 37.7)), "Regulus lost; the city never fell", of=["nobody"])
    prusa = w.land("Achaemenid Empire", -400, box(28.4, 39.95, 29.6, 40.6))
    w.hold("Kingdom of Bithynia", -201, -88, prusa, "Prusias founds Prusa")
    w.hold("Kingdom of Bithynia", -87, -75, w.land("Kingdom of Bithynia", -90), "until its king leaves it to Rome in 74 BC")
    w.hold("Nabataeans", -312, -165, w.land("Nabataeans", -150), "at Petra since 312 BC", of=["nobody"])
    w.hold("Seleucid Empire", -164, -143, w.land("Judea", -140), "Judea is free from 142 BC", of=["nobody"])
    w.hold("Judea", -142, -127, w.land("Judea", -140), "free from 142 BC")


def parthia_and_armenia(w):
    old = w.land("Kingdom of Armenia", -120)
    w.hold("Kingdom of Armenia", -110, -88, old, "a kingdom under Parthian pressure", of=["Parthian Empire", "nobody"])
    w.hold("Kingdom of Armenia", 60, 67, w.land("Kingdom of Armenia", 50), "Corbulo's war is about its king", of=["nobody"])
    w.hold("Kingdom of Armenia", 118, 153, w.land("Kingdom of Armenia", 157), "Hadrian lets it have its king again")
    w.hold("Kingdom of Armenia", 371, 386, w.land("Kingdom of Armenia", 368), "its kings lived until the partition of 387")
    w.hold("Kingdom of Armenia", 396, 427, w.land("Kingdom of Armenia", 395), "the Huns rode through in 395")
    w.drop("Hunnic Empire", 396, 406, "a raid of 395 and 396", box(30, 30, 50, 42.6))
    w.rename("Kingdom of Armenia", 428, 490, "Sasanian Empire", "its last king is deposed in 428")
    for a, b, like in ((165, 183, 190), (197, 206, 210)):
        w.hold("Parthian Empire", a, b, w.land("Parthian Empire", like), "Ctesiphon was sacked, not kept", of=["nobody"])
    w.hold("Sasanian Empire", 226, 237, w.land("Sasanian Empire", 250), "Ardashir is king of kings", of=["Parthian Empire", "nobody"])
    w.hold("Sasanian Empire", 283, 286, w.land("Sasanian Empire", 290), "Ctesiphon was sacked, not kept", of=["nobody"])
    w.rename("Karkota Dynasty", 592, 655, "Tokhara Yabghus", "Turks at Balkh, not the kings of Kashmir")


def fall_of_the_west(w):
    w.drop("Visigoths", 396, 406, "Alaric's army is not a border")
    w.hold("Hunnic Empire", 434, 454, PANNONIA, "handed over in the 430s", of=["nobody"])
    w.drop("Hunnic Empire", 441, 450, "the raids on Thrace are not borders", w.roman(445))
    w.drop("Hunnic Empire", 451, 454, "nor is the raid on Italy", join(w.roman(453), box(8, 42, 15.9, 48.4)))
    w.drop("Hunnic Empire", 469, 475, "Attila's last son dies in 469")
    italy = w.roman(475, ITALY)
    w.rename("Ostrogoths", 490, 492, "Kingdom of Odoacer", "Theoderic besieges Ravenna until 493", ITALY)
    w.hold("Kingdom of Odoacer", 476, 492, italy, "Italy under Odoacer")
    dalmatia = w.land("Kingdom of Soissons", 478, box(13, 41, 21, 46.5))
    w.rename("Kingdom of Soissons", 476, 479, "Dalmatia under Julius Nepos", "the last emperor of the West lives on at Salona", box(13, 41, 21, 46.5))
    w.hold("Kingdom of Odoacer", 480, 492, dalmatia, "he takes Dalmatia when Nepos is murdered", of=["Ostrogoths", "nobody"])
    w.rename("Ostrogoths", 493, 499, "Ostrogothic Kingdom", "Theoderic's kingdom")
    w.hold("Ostrogothic Kingdom", 493, 499, w.land("Ostrogothic Kingdom", 505).difference(box(14, 44.6, 24, 47)), "Theoderic's kingdom")
    syrmia = Polygon([(18.9, 45.3), (20.4, 45.2), (20.5, 44.8), (19.4, 44.6), (18.9, 44.9)])
    w.hold("Ostrogothic Kingdom", 504, 535, syrmia, "Theoderic takes Sirmium from the Gepids", of=["Kingdom of the Gepids", "nobody"])
    w.drop("Ostrogothic Kingdom", 555, 600, "its last king fell in 552 or 553")


def islam(w):
    persian = w.land("Sasanian Empire", 620)
    w.hold("Sasanian Empire", 614, 616, persian, "Damascus falls in 613, Jerusalem in 614", of=["nobody"])
    w.hold("Sasanian Empire", 619, 622, w.land("Sasanian Empire", 625, EGYPT), "Alexandria falls in 619", of=["nobody"])
    w.rename("Rashidun Caliphate", 661, 665, "Umayyad Caliphate", "Muawiya is caliph from 661")
    # 683 to 692 two caliphs: at Damascus and at Mecca
    all_of_it = w.land("Umayyad Caliphate", 678)
    w.hold("Umayyad Caliphate", 682, 682, all_of_it, "whole until the caliph's death in 683", of=["nobody"])
    w.hold("Umayyad Caliphate", 683, 691, minus(all_of_it, ZUBAYR), "Marwan keeps Syria and Egypt", of=["nobody"])
    w.hold("Zubayrid Caliphate", 683, 691, both(all_of_it, ZUBAYR), "Abd Allah ibn al-Zubayr at Mecca", of=["Umayyad Caliphate"])
    w.hold("Zubayrid Caliphate", 683, 691, both(all_of_it, ZUBAYR), "Abd Allah ibn al-Zubayr at Mecca", of=["nobody"])

    # The small emirates between Caliph, Sultan and Emperor.
    w.rename("Hamdanid Emirates", 947, 1009, "Shaddadids", "Dvin and Ganja", box(43.9, 39.2, 52, 43))
    w.rename("Hamdanid Emirates", 947, 1009, "Rawadids", "Tabriz", box(43.9, 35, 52, 39.2))
    w.rename("Uqaylid Dynasty", 1010, 1071, "Shaddadids", "Dvin and Ganja", CAUCASUS)
    w.rename("Shirvan", 970, 1075, "Shaddadids", "Ganja", GANJA)
    w.rename("Shirvan", 1146, 1225, "Eldiguzids", "Ganja", GANJA)
    w.rename("Uqaylid Dynasty", 1010, 1071, "Rawadids", "Tabriz", Polygon([(44.2, 40), (44.2, 36), (50, 34), (50, 40)]))
    w.rename("Hamdanid Emirates", 990, 1009, "Uqaylid Dynasty", "Mosul", box(40.2, 33, 47, 38.2))
    south = Polygon([(33, 34.5), (37, 34.75), (40.2, 34.75), (41.5, 26), (33, 26)])
    w.rename("Uqaylid Dynasty", 1010, 1071, "Fatimid Caliphate", "Damascus is Fatimid until 1076", south)
    w.rename("Hamdanid Emirates", 1005, 1023, "Fatimid Caliphate", "the Hamdanids are gone in 1004")
    aleppo = Polygon([(35, 34.7), (35, 37.5), (39.4, 37.5), (40.2, 35.4), (40.2, 34.7)])
    w.rename("Uqaylid Dynasty", 1010, 1023, "Fatimid Caliphate", "Aleppo has Fatimid governors", aleppo)
    w.rename("Uqaylid Dynasty", 1024, 1071, "Mirdasids", "Aleppo", aleppo)

    w.hold("Shah-Armens", 1100, 1206, both(join(w.land("Great Seljuk Empire", 1130), w.land("Zengid Dynasty", 1203)), AHLAT), "Ahlat, until the Ayyubids take it in 1207", of=["Great Seljuk Empire", "Zengid Dynasty", "Ayyubid Sultanate"])
    w.hold("Kingdom of Georgia", 1199, 1235, w.land("Kingdom of Georgia", 1215), "Queen Tamar takes Ani in 1199", of=["Zengid Dynasty"])
    w.rename("Zengid Dynasty", 1207, 1249, "Ayyubid Sultanate", "the Ayyubids at Ahlat", AHLAT)
    w.rename("Zengid Dynasty", 1192, 1225, "Eldiguzids", "Azerbaijan and Arran", join(AZERBAIJAN, ARRAN))
    w.rename("Zengid Dynasty", 1192, 1201, "Saltukids", "Erzurum", box(38, 39.1, 44.2, 42))
    w.rename("Zengid Dynasty", 1202, 1249, "Sultanate of Rum", "Erzurum is taken in 1202", box(38, 39.1, 44.2, 42))
    w.rename("Zengid Dynasty", 1192, 1231, "Artuqids", "Amida and Mardin", box(36, 36.9, 41.9, 39.1))
    w.rename("Zengid Dynasty", 1232, 1249, "Ayyubid Sultanate", "Amida and Mardin", box(36, 36.9, 41.9, 39.1))
    w.rename("Zengid Dynasty", 1192, 1225, "Eldiguzids", "Arran", box(44, 38.5, 51, 43))
    w.rename("Zengid Dynasty", 1226, 1235, "Khwarezmid Empire", "Jalal ad-Din takes Tabriz in 1225", box(44, 35.7, 51, 43))
    w.rename("Zengid Dynasty", 1236, 1249, "Mongol Empire", "Arran", box(44, 35.7, 51, 43))
    w.rename("Great Seljuk Empire", 1146, 1201, "Eldiguzids", "Azerbaijan and Arran", join(AZERBAIJAN, ARRAN))
    w.hold("Abbasid Caliphate", 1157, 1201, w.land("Abbasid Caliphate", 1203), "Baghdad beats off the Seljuks in 1157", of=["Great Seljuk Empire"])
    w.rename("Great Seljuk Empire", 1194, 1201, "Khwarezmid Empire", "the last Seljuk of Persia falls in 1194")

    for name in ("Mongol Empire", "Zengid Dynasty"):
        w.rename(name, 1236, 1259, "Usfurids", "the Arabs of the Gulf", Polygon([(46.5, 30.2), (48.2, 30.2), (50, 27.6), (51.9, 26.4), (54, 25.4), (56.2, 26.4), (56.2, 22), (46.5, 22)]))
    syria = w.land("Mamluk Sultanate", 1245)
    w.hold("Ayyubid Sultanate", 1241, 1259, syria, "Syria is Ayyubid until the Mongols come", of=["Mamluk Sultanate"])
    w.hold("Mamluk Sultanate", 1261, 1271, w.land("Mamluk Sultanate", 1275), "the Mongols are beaten at Ain Jalut in 1260", of=["Mongol Empire", "nobody"])


def mongols(w):
    w.rename("Makuria Kingdom", 1415, 1453, "Makuria", "the same kingdom")
    w.hold("Makuria", 1279, 1293, w.land("Makuria", 1300), "the Mamluks chose its kings, and left", of=["Mamluk Sultanate"])
    w.hold("Makuria", 347, 1453, DONGOLA, "its capital", of=["nobody"])
    w.hold("Novgorod Republic", 1241, 1284, w.land("Novgorod Republic", 1290), "paid tribute, never taken", of=["Mongol Empire"])
    w.hold("Kingdom of Galicia-Volhynia", 1241, 1293, w.land("Kingdom of Galicia-Volhynia", 1300), "paid tribute, kept its king", of=["Mongol Empire"])
    for name, year in (("Ilkhanate", 1300), ("Golden Horde", 1300), ("Chagatai Khanate", 1300)):
        w.hold(name, 1260, 1293, w.land(name, year), "the empire falls apart after 1259", of=["Mongol Empire"])
    w.rename("Mongol Empire", 1260, 1293, "Golden Horde", "the empire falls apart after 1259", box(15, 35, 62, 70))
    w.hold("Yuan Dynasty", 1271, 1293, w.land("Yuan Dynasty", 1300), "Kublai founds it in 1271", of=["Mongol Empire"])
    w.rename("Halych-Volhynia occupation", 1192, 1240, "Cumania", "the steppe of the Cumans")
    w.hold("Chagatai Khanate", 1352, 1369, w.land("Chagatai Khanate", 1348), "Transoxiana until Timur", of=["nobody"])
    w.hold("Timurid Empire", 1370, 1374, w.land("Timurid Empire", 1378), "Timur at Samarkand from 1370", of=["Chagatai Khanate", "nobody"])
    w.rename("Golden Horde", 1385, 1394, "Timurid Empire", "Tokhtamysh raided Tabriz, Timur took it", box(42, 34, 52, 41.7))
    w.hold("Hospitaller Rhodes", 1310, 1453, w.land("Domain of Rhodes", 1230), "the Knights, until 1522", of=["nobody"])
    w.hold("Injuids", 1344, 1353, FARS, "Shiraz", of=["nobody"])
    w.rename("Injuids", 1354, 1362, "Muzaffarids", "Shiraz falls in 1353")
    w.hold("Muzaffarids", 1354, 1392, FARS, "Shiraz", of=["nobody"])
    w.hold("Muzaffarids", 1344, 1392, KERMAN, "Kerman", of=["nobody"])
    w.hold("Mamluk Sultanate", 1402, 1406, w.land("Mamluk Sultanate", 1410), "Timur burned Damascus and left", of=["Timurid Empire"])
    w.hold("Ottoman Empire", 1402, 1406, w.land("Ottoman Empire", 1400, box(25, 36, 38.6, 42)), "Timur beat the sultan and left", of=["Timurid Empire"])
    w.rename("Germiyanids", 1344, 1409, "Artuqids", "Mardin", box(35.5, 35, 46, 40))
    w.rename("Germiyanids", 1363, 1439, "Ottoman Empire", "Ankara is Ottoman since the 1360s", box(31.3, 38.8, 36, 41))
    w.rename("Ottoman Empire", 1344, 1380, "Eretnids", "Sivas and Kayseri", box(33.9, 37, 42, 41.3))
    w.rename("Ottoman Empire", 1381, 1398, "State of Kadi Burhan al-Din", "Sivas and Kayseri", box(33.9, 37, 42, 41.3))
    w.rename("Aq Qoyunlu", 1440, 1462, "Ottoman Empire", "Ankara is Ottoman", box(28, 38.5, 35.6, 41.5))
    w.rename("Aq Qoyunlu", 1440, 1462, "Musha'sha'", "Khuzestan", Polygon([(47.3, 33.6), (47.3, 29.5), (52, 29.5), (52, 33.6)]))
    w.rename("Aq Qoyunlu", 1440, 1462, "Qara Qoyunlu", "Iraq is theirs until 1467", box(40.8, 29, 48.5, 35.4))
    w.rename("Armenian Kingdom of Cilicia", 1099, 1146, "Danishmendids", "Kayseri", box(33.5, 37.7, 42, 41))


def west(w):
    # release 0.2.2 has no Saxons any more, against whom Charlemagne fought
    w.hold("Saxons", 283, 454, both(SAXONY, box(8, 53.3, 11, 55)), "at the mouth of the Elbe", of=["nobody"])
    w.hold("Saxons", 455, 785, SAXONY, "from the Ems to the Elbe", of=["nobody"])
    w.rename("Merovingian Empire", 710, 717, "Kingdom of the Franks", "Provence")
    w.rename("Carolingian Empire", 718, 723, "Kingdom of the Franks", "Provence")
    # the source calls the whole Frankish kingdom after its south for a while
    south = w.land("Aquitaine", 678)
    w.rename("Aquitaine", 661, 673, "Kingdom of the Franks", "Paris is not in Aquitaine", WORLD.difference(south.buffer(0.03)))
    w.rename("Lotharingia", 850, 855, "Middle Francia", "Lothair's kingdom from Frisia to Rome")
    south_of_the_alps = Polygon([(6.75, 43.5), (6.75, 45.2), (7, 46), (8.5, 46.5), (10.4, 46.7), (14, 46.8), (14, 44.5), (17, 41), (12, 40.5), (9, 42)])
    w.rename("Lotharingia", 856, 859, "Kingdom of Italy", "Louis II's kingdom", south_of_the_alps)
    w.rename("Lower Burgundy", 860, 869, "Lotharingia", "Lothair II's kingdom")
    w.rename("West Franks", 860, 881, "Kingdom of Italy", "Italy has its own Carolingians", south_of_the_alps)
    w.rename("West Franks", 882, 887, "Carolingian Empire", "Charles the Fat has all of it once more", w.land("West Franks", 885))
    w.rename("Kingdoms of the Lombards", 887, 969, "Kingdom of Italy", "the Lombard kingdom ended in 774")
    w.rename("Abbasid Caliphate", 751, 800, "Emirate of Córdoba", "the Umayyads of Spain", box(-12, 35, 4, 42.5))
    w.hold("Emirate of Córdoba", 778, 782, w.land("Emirate of Córdoba", 785, BARCELONA_TO_EBRO), "Charlemagne turns back at Zaragoza", of=["Kingdom of the Franks"])

    # Navarre stands in the source under the name of a county in the Pyrenees.
    small, castile, leon = w.land("County of Ribagorza", 1042), w.land("Kingdom of Castile", 1042), w.land("Kingdom of León", 1042)
    w.rename("County of Ribagorza", 866, 1084, "Kingdom of Pamplona", "it is Navarre")
    w.hold("Kingdom of León", 1036, 1039, leon, "Sancho's empire is divided in 1035")
    w.hold("Kingdom of Castile", 1036, 1039, castile, "Sancho's empire is divided in 1035")
    w.hold("Kingdom of León", 1157, 1168, w.land("Kingdom of León", 1175), "a kingdom again from 1157", of=["Kingdom of Castile"])
    w.rename("Kingdom of Arles", 1034, 1384, "Duchy of Burgundy", "Dijon, a duchy of France")
    w.rename("Principality of Volhynia", 1056, 1191, "Cumania", "the steppe of the Cumans", box(20, 40, 42, 48.4))
    w.rename("Kievan Rus'", 1100, 1240, "Cumania", "Tmutarakan is lost to the Cumans", box(34, 43.5, 40, 47))
    w.rename("Kievan Rus'", 1136, 1138, "Novgorod Republic", "Novgorod sends its prince away in 1136")
    w.drop("Almohad Caliphate", 1250, 1259, "a scrap at Murcia", box(-6, 36, 2, 40))
    w.hold("Almoravid Dynasty", 1102, 1110, w.land("Almoravid Dynasty", 1115, box(-1.6, 38.4, 0.4, 40.3)), "Valencia after the Cid", of=["Kingdom of Castile"])

    w.hold("Kingdom of Sicily", 1279, 1281, w.land("Kingdom of Sicily", 1270), "until the Vespers of 1282", of=["nobody"])
    w.hold("Kingdom of Naples", 1282, 1284, w.land("Kingdom of Naples", 1290), "after the Vespers of 1282", of=["nobody"])
    w.hold("Crown of Aragon", 1282, 1284, w.land("Crown of Aragon", 1290, box(11, 36, 15.65, 39)), "Sicily after the Vespers of 1282", of=["nobody"])

    w.rename("Electorate of Trier", 1333, 1453, "Electoral Palatinate", "the Upper Palatinate; Trier is on the Moselle", box(10.5, 48, 14, 50.6))
    w.rename("Margraviate of Brandenburg", 1326, 1351, "Duchy of Bavaria", "one duke has both", box(9, 46, 15, 50.4))
    w.hold("Kingdom of Hungary", 1450, 1453, w.land("Kingdom of Hungary", 1445), "its king is a Habsburg, the kingdom its own", of=["House of Habsburg"])
    w.hold("Kingdom of Bohemia", 1453, 1453, w.land("Kingdom of Bohemia", 1450), "its king is a Habsburg, the kingdom its own", of=["House of Habsburg"])
    w.hold("Grand Duchy of Lithuania", 1450, 1453, w.land("Grand Duchy of Lithuania", 1445), "one king, two states", of=["House of Jagiellon"])
    w.rename("House of Jagiellon", 1450, 1453, "Kingdom of Poland", "one king, two states")
    w.hold("Duchy of Brittany", 1429, 1439, w.land("Duchy of Brittany", 1445), "neutral, not English", of=["Kingdom of England"])
    w.rename("Crown of Aragon", 1388, 1453, "Duchy of Athens", "the Acciaioli of Florence", box(22, 37, 25, 39.5))


def main():
    path = os.path.join(DATA, "empires", "empires.json")
    with open(path) as h:
        polities = json.load(h)
    if any(e["name"] == "Zubayrid Caliphate" for e in polities):
        sys.exit("already corrected: run ingest-cliopatria.py, clip-to-land.py and extend-to-sea.py first")
    with open(os.path.join(DATA, "territories", "territories.json")) as h:
        w = World(polities, json.load(h))
    for part in (dates, east_before_rome, greece, parthia_and_armenia, fall_of_the_west, islam, mongols, west):
        part(w)
    w.give_way()
    print("\n".join(w.done))
    dump_atomic(w.entries(), path, ensure_ascii=False, separators=(",", ":"))
    with open(path, "a") as h:
        h.write("\n")


if __name__ == "__main__":
    main()
