#!/usr/bin/env python3
"""
Where Cliopatria's Roman borders say something no historian would.

Each correction names what was wrong and what the ground for the change is. The
shapes stay Cliopatria's, taken from another year where one is missing; only
early Rome and the province in southern Gaul are drawn here. The result is
tested against src/data/territories/history.txt. Works on territories.json and
empires.json in place, and a second run changes nothing.

Run: python3 scripts/correct-territories.py      after build-territories-cliopatria.py
     and extend-to-sea.py, before pack-shapes.ts (needs shapely)
"""

import json
import os
import sys

import shapely
from shapely import box

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from atomic_json import dump_atomic

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data")

# Africa between the Moulouya and the Libyan desert, sea included up to Sicily
AFRICA = shapely.Polygon([(-3.6, 35.6), (0, 36.6), (4, 37.6), (9, 38.0), (11.6, 37.4), (12, 30), (-3.6, 30)])
# north of Hadrian's Wall
CALEDONIA = shapely.Polygon([(-7, 54.6), (-4.2, 54.6), (-3.2, 54.99), (-2.3, 55.02), (-1.2, 55.0), (0, 55.0), (0, 59), (-7, 59)])

# The city's own land under the kings: some 200 square km in the 8th century,
# down the Tiber to the sea by the end of the 7th, some 800 at the start of the
# Republic (Beloch's estimate); then Veii's, taken in 396 BC.
ROME_750 = shapely.Point(12.49, 41.89).buffer(1).simplify(0.06)
ROME_620 = shapely.Polygon([(12.19, 41.74), (12.27, 41.79), (12.36, 41.86), (12.42, 41.95), (12.50, 41.98), (12.57, 41.94), (12.60, 41.88), (12.57, 41.80), (12.46, 41.76), (12.36, 41.70), (12.27, 41.64), (12.17, 41.70)])
ROME_509 = shapely.Polygon([(12.16, 41.74), (12.24, 41.82), (12.34, 41.88), (12.41, 41.98), (12.52, 42.04), (12.60, 42.02), (12.68, 41.94), (12.69, 41.87), (12.64, 41.79), (12.55, 41.73), (12.43, 41.68), (12.30, 41.60), (12.16, 41.69)])
VEII = shapely.Polygon([(12.10, 41.80), (12.06, 41.93), (12.11, 42.04), (12.20, 42.14), (12.33, 42.23), (12.48, 42.19), (12.56, 42.08), (12.52, 42.00), (12.41, 41.95), (12.34, 41.86), (12.24, 41.80), (12.16, 41.72)])
# Gallia Transalpina of 121 BC, from the Pyrenees to Lake Geneva, with Tolosa
NARBONENSIS = shapely.Polygon([(1.0, 43.9), (1.9, 43.95), (2.9, 43.9), (3.6, 44.2), (4.4, 44.9), (4.7, 45.65), (5.6, 45.9), (6.2, 46.4), (6.8, 46.35), (6.9, 45.8), (6.6, 45.1), (6.7, 44.5), (7.1, 44.0), (7.6, 43.7), (7.4, 43.2), (5.0, 42.9), (3.3, 42.3), (2.0, 42.4), (1.0, 42.8)])

ITALY = shapely.Polygon([(6.6, 44), (6.6, 46.6), (14, 46.9), (14, 45.4), (12.8, 44.6), (14.6, 42.9), (19, 40.6), (17.6, 39.2), (15.75, 38.05), (15.5, 38.9), (11.6, 41.2), (9.3, 43.9)])
THRACE = box(21.5, 40.2, 29.3, 44.6)
GREECE = box(19, 36, 26, 41)
# beyond the Humber and the Mersey
BRIGANTES = shapely.Polygon([(0.6, 53.45), (-0.3, 53.68), (-1.0, 53.62), (-1.5, 53.38), (-2.2, 53.36), (-3.3, 53.45), (-6, 54.2), (-8, 59), (1, 59)])
EGYPT = box(24, 21, 36.5, 32.2)
WEST_ANATOLIA = box(26, 35.9, 36, 42.3)
MARMARA = box(26, 38.5, 33, 42.2)
CAPPADOCIA = box(33, 37.2, 39.5, 41)
LEVANT = box(33, 29, 42.2, 38.5)
BEYOND_EUPHRATES = shapely.Polygon([(39.0, 42), (39.0, 38.5), (38.3, 37.3), (38.0, 36.7), (39.5, 35.7), (41, 34.2), (49, 28), (55, 42)])
LOWER_EUPHRATES = shapely.Polygon([(41.1, 34.6), (41.3, 36.3), (43, 36.6), (50, 37), (50, 28), (43, 32)])
NISIBIS = shapely.Polygon([(40.6, 36.2), (40.6, 37.45), (41.6, 37.7), (45, 38), (45, 36.2)])
OSRHOENE = shapely.Polygon([(38, 36), (38, 37.6), (40, 37.9), (41.6, 37.7), (42.6, 37.2), (42.2, 36.2), (41, 35.1), (40, 35.2)])
BARBARY = shapely.Polygon([(-2.3, 34.2), (-2.3, 36.4), (4, 37.6), (9, 38), (11.6, 37.6), (11.6, 33), (8, 33), (3, 34)])
CYRENAICA = box(11.7, 27, 25.6, 33.4)


def fmt(y):
    return f"{-y} BC" if y < 0 else f"{y} AD"


def shape(s):
    return shapely.make_valid(shapely.from_geojson(json.dumps(s["boundaries"]["geometry"])))


def without(s, area):
    g = shape(s)
    kept = shapely.set_precision(shapely.difference(g, area), 0.01)
    parts = [p for p in shapely.get_parts(kept) if p.geom_type == "Polygon" and p.area > 1e-4]
    if shapely.intersection(g, area).area < 0.01:
        return False
    s["boundaries"]["geometry"] = json.loads(shapely.to_geojson(shapely.MultiPolygon(parts)))
    return True


def put(s, g):
    g = shapely.set_precision(shapely.make_valid(g), 0.01)
    parts = [p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == "Polygon" and p.area > 1e-4]
    # hairlines where two years' coasts meet would show as scratches
    parts = [shapely.Polygon(p.exterior, [h for h in p.interiors if shapely.Polygon(h).area > 0.02]) for p in parts]
    s["boundaries"]["geometry"] = json.loads(shapely.to_geojson(shapely.MultiPolygon(parts)))


def redate(s, year):
    s["label"] = s["label"].replace(fmt(s["year"]), fmt(year))
    s["boundaries"]["properties"]["name"] = s["boundaries"]["properties"]["name"].replace(fmt(s["year"]), fmt(year))
    s["year"] = year


class Borders:
    """The snapshots of one power, by year, with the few moves the corrections need."""

    def __init__(self, snaps, who, done):
        self.snaps, self.who, self.done = snaps, who, done

    def get(self, year):
        return next((s for s in self.snaps if s["id"] == self.who and s["year"] == year), None)

    def shape(self, year):
        return shape(self.get(year))

    def fill(self, years, source, area, why):
        """In these years the area was held as it was in the source year."""
        g = source if not isinstance(source, int) else self.shape(source)
        g = shapely.intersection(g, area)
        for y in years:
            s = self.get(y)
            if not s:
                continue
            old = shape(s)
            if shapely.difference(g, old).area > 0.03:
                put(s, shapely.union(old, g))
                self.done.append(f"{fmt(y)}: {why}")

    def cut(self, years, area, why):
        for y in years:
            if self.get(y) and without(self.get(y), area):
                self.done.append(f"{fmt(y)}: {why}")

    def move(self, year, to, why):
        s = self.get(year)
        if s and not self.get(to):
            redate(s, to)
            self.done.append(f"{fmt(to)}: {why} (was {fmt(year)})")

    def drop(self, year, why):
        s = self.get(year)
        if s:
            self.snaps.remove(s)
            self.done.append(f"{fmt(year)}: {why}")

    def add(self, year, like, g, why, name=None):
        if self.get(year):
            return
        s = json.loads(json.dumps(self.get(like)))
        redate(s, year)
        if name:
            old = s["label"].split(" — ")[0]
            s["label"] = s["label"].replace(old, name)
            s["boundaries"]["properties"]["name"] = s["boundaries"]["properties"]["name"].replace(old, name)
        put(s, g)
        self.snaps.append(s)
        self.done.append(f"{fmt(year)}: {why}")


def republic(b):
    km = 1 / 111.2
    rome = shapely.transform(ROME_750, lambda c: (c - (12.49, 41.89)) * (8 * km / 0.745, 8 * km) + (12.49, 41.89))
    if b.get(-700):
        put(b.get(-750), rome)
        b.move(-750, -753, "the founding, as the Romans counted")
        b.drop(-700, "the kings' Rome is the city and its fields, not the Etruscan coast")
        b.add(-620, -753, ROME_620, "down the Tiber to the sea")
        # two states of the same year, one of them without Rome
        b.snaps[:] = [s for s in b.snaps if not (s["id"] == b.who and s["year"] == -500)]
        b.add(-509, -480, ROME_509, "the Republic begins with some 800 square km")
        b.drop(-480, "that shape is the Etruscan coast again")
        b.add(-396, -337, shapely.union(ROME_509, VEII), "Veii falls")

    b.cut([-256], AFRICA, "Regulus landed in Africa and lost; no province")
    b.move(-247, -241, "western Sicily is Rome's with the peace of 241")
    b.add(-254, -256, shapely.union(b.shape(-256), shapely.intersection(b.shape(-241), box(13, 37.8, 14.6, 38.4))), "Panormus taken")
    b.move(-230, -238, "Sardinia and Corsica")
    b.move(-144, -146, "Carthage and Corinth fall in 146")
    b.move(-126, -133, "Numantia falls and Attalus leaves Pergamum to Rome in 133")
    if not b.get(-121):
        b.add(-121, -133, shapely.union(b.shape(-133), shapely.intersection(b.shape(-50), NARBONENSIS)), "southern Gaul, the Province")
        b.fill([-110, -91, -87, -77, -66, -63], -50, NARBONENSIS, "southern Gaul is the Province since 121 BC")
    b.move(-77, -84, "Mithridates gives Asia back in 85")
    b.cut([-66], BEYOND_EUPHRATES.union(box(35.5, 36.9, 60, 42)), "Lucullus marched to Nisibis, and back")
    b.add(-58, -63, shapely.union(b.shape(-63), shapely.intersection(b.shape(-50), box(32, 34.4, 34.8, 35.8))), "Cyprus annexed")
    b.fill([-30], -27, EGYPT, "Egypt is Rome's with Cleopatra's death")
    b.cut([-25, -19], box(35.2, 14, 44, 28).difference(EGYPT.intersection(box(24, 21, 35.9, 28))), "Gallus's march into Arabia won no land")


def empire(b):
    b.fill([9], 14, box(13, 42, 21, 46.6), "the revolt in Illyricum is over in 9")
    b.move(23, 18, "Cappadocia is a province from 17/18")
    b.add(46, 43, shapely.union(b.shape(43), shapely.intersection(b.shape(51), box(22.5, 40.4, 29.5, 43.7))), "Thrace is a province")
    b.cut([51, 60, 68], BRIGANTES, "the Brigantes are a client until 71")
    b.cut([60], BEYOND_EUPHRATES, "Armenia is a client, not a province")
    b.fill([60], 68, box(-1, 50.8, 2, 53.2), "Boudica's revolt lasted a season")
    b.fill([78], 84, box(-3.6, 52.4, 0.6, 54.9), "York is founded in 71")
    b.move(78, 74, "the Black Forest and the Brigantes")
    b.move(117, 116, "Trajan at the Persian Gulf")
    b.move(127, 118, "Hadrian gives up the land beyond the Euphrates")
    b.fill([161], 142, LEVANT, "the Parthian raid of 161")
    b.cut([165, 197, 283], LOWER_EUPHRATES, "Ctesiphon was sacked, not kept")
    b.fill([197, 207], 215, OSRHOENE.difference(LOWER_EUPHRATES.buffer(0.1)), "Mesopotamia is a province under Severus")

    # The crisis. Until 269 Odaenathus of Palmyra held the East in the emperor's
    # name; Zenobia took Egypt in 270 and lost everything in 272. Aurelian had
    # Gaul back in 274. Cliopatria breaks the East off nine years too early,
    # makes it Roman again in 270 and gives Gaul back in 283.
    if not b.get(274):
        east = shapely.difference(b.shape(270), b.shape(261))
        east = shapely.intersection(east, shapely.Polygon([(24.5, 21), (24.5, 32), (30, 32.5), (30, 41), (45, 41), (45, 21)]))
        whole, left = b.shape(270), b.shape(261)
        b.fill([261], whole, box(24.5, 21, 45, 41), "Odaenathus holds the East for the emperor")
        put(b.get(270), shapely.difference(whole, east.buffer(0.15).difference(left.buffer(-0.2))))
        b.done.append("270 AD: Zenobia takes the East")
        b.add(272, 270, whole, "Aurelian takes it back")
        g = shapely.union(whole, shapely.intersection(b.shape(287), box(-12, 42, 9, 60)))
        b.add(274, 270, g, "and Gaul and Britain")

    # After 261 Cliopatria leaves of Roman Africa a strip of beach. The cities of
    # Numidia flourished until the Vandals came; only Tingitana lost its inland.
    b.fill([y for y in (261, 270, 272, 274, 283, 287, 299, 306, 308, 311, 313, 324, 337, 338, 347, 353, 358, 367, 371, 378, 383, 387, 390, 392, 394, 395, 396, 402, 407, 410, 414, 417, 426)],
           260, BARBARY, "Numidia and Mauretania are Roman inland too")

    b.cut([287, 299, 306, 308, 311, 313, 324, 337, 338, 347, 353, 358], box(42.7, 36, 50, 39), "a needle of land into Media")
    b.cut([367], NISIBIS, "Nisibis was ceded in 363")
    if not b.get(363):
        b.add(363, 358, shapely.difference(b.shape(358), NISIBIS), "Jovian cedes Nisibis")
    b.fill([378], 383, THRACE, "the Goths roamed Thrace, the cities held")
    b.fill([402, 407, 410], 414, ITALY, "Alaric's army is not a border")
    b.fill([452, 455, 458], 451, ITALY, "a sack is not a border")
    b.fill([407], 410, box(-5, 42.4, 9, 52), "the Rhine is crossed, Gaul is not lost")
    b.fill([451], 452, box(-5, 45.9, 9, 52), "Attila's march through Gaul")
    b.fill([451, 452], 455, box(9, 45.9, 13.6, 49), "Attila's march through the Alps")
    b.fill([414], 410, box(-2, 42.4, 5.2, 47), "the Goths settle in Aquitaine in 418")
    b.move(417, 418, "the Goths settle in Aquitaine")


def byzantium(b, polities):
    b.fill([396], 395, GREECE.union(CAPPADOCIA), "raids of 395 and 396")
    b.cut([395, 396, 397, 402, 407], NISIBIS.intersection(box(41.1, 36, 46, 38)), "Nisibis is Persian since 363")
    b.fill([540], 536, LEVANT, "Khosrow sacked Antioch and went home")
    b.fill([577], 569, CAPPADOCIA, "a raid of 576")
    b.move(617, 614, "Persia takes Syria and Palestine")
    b.move(623, 619, "Persia takes Egypt")
    b.fill([614, 619, 626], 612, MARMARA, "the Persians marched through Asia Minor")
    b.fill([647], 656, box(6, 30, 11.7, 38), "the raid of 647 took gold, not Africa")
    b.cut([647, 656, 661], CYRENAICA, "Cyrenaica and Tripoli are lost since 643")
    b.move(705, 698, "Carthage is lost in 698")
    b.fill([718], 724, WEST_ANATOLIA, "the army that besieged Constantinople withdrew")

    # 1204. The empire goes on at Nicaea, with the emperors every list counts,
    # until it has Constantinople again in 1261. Cliopatria has it as another
    # state and leaves "Byzantine Empire" on some islands until 1279.
    nicaea = [e for e in polities if e["name"] == "Nicaean Empire"]
    if nicaea:
        b.drop(1206, "the empire is at Nicaea, not on the islands")
        for e in sorted(nicaea, key=lambda e: e["from"]):
            if e["from"] >= 1261:
                continue
            y = max(e["from"], 1204) if e["from"] != 1206 else 1204
            b.add(y, 1202, shapely.from_geojson(json.dumps(e["geometry"])), "the empire at Nicaea", "Empire of Nicaea")
        b.drop(1260, "the same as the year before")
        b.move(1279, 1261, "Constantinople is Roman again")
    b.fill([1344], 1352, box(22.6, 40.2, 24.4, 40.95), "the Serbs never had Thessalonica")


def neighbours(polities, done):
    """The other states, where their dates hang on the corrections above."""
    def redo(name, what, years):
        """years: {(from, to) as they are: (from, to) as they should be, or None}"""
        for e in list(polities):
            if e["name"] == name and (e["from"], e["to"]) in years:
                new = years[(e["from"], e["to"])]
                if new is None:
                    polities.remove(e)
                else:
                    e["id"] = e["id"].replace(str(e["from"]), str(new[0]))
                    e["from"], e["to"] = new
                done.append(f"empires: {name} {what}")

    redo("Kingdom of Numidia", "from 202 BC", {(-197, y): (-202, y) for y in range(-197, 0)})
    redo("Palmyrene Empire", "270 to 272", {(261, 262): None, (263, 264): None, (265, 269): (270, 271)})
    redo("Gallic Empire", "until 274", {(270, 282): (270, 273)})
    for e in [e for e in polities if e["name"] == "Nicaean Empire"]:
        polities.remove(e)
        done.append("empires: Nicaea is the empire itself")
    redo("Latin Empire", "1204 to 1261", {(1206, 1209): (1204, 1209), (1250, 1271): (1250, 1260), (1272, 1278): None})
    for name in ("Despotate of Epirus", "Empire of Trebizond", "Kingdom of Thessalonica", "Principality of Achaea"):
        redo(name, "from 1204", {(1206, y): (1204, y) for y in range(1206, 1300)})
    # Alexander's conquests stand in the source under the name of the later
    # kingdom in Egypt, beside a Macedonia of the same years: one empire
    for e in [e for e in polities if e["name"] == "Ptolemaic Kingdom" and e["to"] <= -324]:
        home = next(m for m in polities if m["name"] == "Macedonian Empire" and (m["from"], m["to"]) == (e["from"], e["to"]))
        whole = shapely.union_all([shapely.make_valid(shapely.from_geojson(json.dumps(x["geometry"]))) for x in (e, home)])
        home["geometry"] = json.loads(shapely.to_geojson(shapely.MultiPolygon([p for p in shapely.get_parts(whole) if p.geom_type == "Polygon"])))
        home["area"] += e["area"]
        home["label"] = e["label"]
        polities.remove(e)
        done.append(f"empires: Alexander's conquests, {fmt(e['from'])} to {fmt(e['to'])}, are Macedonian")


# who does stand on Roman ground: joint rule, settled allies, the pope's own
GUESTS = {"Cyprus Condominium", "Burgundian Kingdom", "Papal States"}


def give_way(snaps, polities, done):
    """No land belongs to Rome and to another state in the same year."""
    spans = []
    for who in ("rome", "eastern-empire"):
        own = sorted((s for s in snaps if s["id"] == who), key=lambda s: s["year"])
        for s, after in zip(own, own[1:] + [None]):
            if s["status"] == "controlled":
                spans.append((s["year"], (after["year"] if after else 1454) - 1, shape(s)))
    for e in list(polities):
        if e["to"] < spans[0][0] or e["from"] > 1453 or e["name"] in GUESTS:
            continue
        g = shapely.make_valid(shapely.from_geojson(json.dumps(e["geometry"])))
        cuts = []
        for lo, hi, rome in spans:
            lo, hi = max(lo, e["from"]), min(hi, e["to"])
            if lo <= hi and g.intersects(rome) and shapely.intersection(g, rome).area > 0.8:
                cuts.append((lo, hi, rome))
        if not cuts:
            continue
        # the state's years, in stretches with one set of Roman borders each
        marks = sorted({e["from"], e["to"] + 1} | {c[0] for c in cuts} | {c[1] + 1 for c in cuts})
        polities.remove(e)
        for lo, end in zip(marks, marks[1:]):
            new = json.loads(json.dumps(e))
            new["from"], new["to"] = lo, end - 1
            new["id"] = e["id"].replace(str(e["from"]), str(lo))
            over = [c[2] for c in cuts if c[0] <= lo and end - 1 <= c[1]]
            if over:
                left = shapely.difference(g, shapely.union_all(over).buffer(0.02))
                parts = [p for p in shapely.get_parts(shapely.get_parts(shapely.set_precision(left, 0.01))) if p.geom_type == "Polygon" and p.area > 0.05]
                left = shapely.MultiPolygon(parts)
                if left.area < 0.25 * g.area and left.area < 4:
                    done.append(f"empires: {e['name']}, {fmt(lo)} to {fmt(end - 1)}, is Roman")
                    continue
                new["geometry"] = json.loads(shapely.to_geojson(left))
                new["area"] = round(e["area"] * left.area / g.area)
                big = max(parts, key=lambda p: p.area)
                if not left.contains(shapely.Point(e["label"][1], e["label"][0])):
                    q = shapely.maximum_inscribed_circle(big).coords[0]
                    new["label"] = [round(q[1], 2), round(q[0], 2)]
                done.append(f"empires: {e['name']}, {fmt(lo)} to {fmt(end - 1)}, without Rome's land")
            polities.append(new)


def main():
    path = os.path.join(DATA, "territories", "territories.json")
    with open(path) as h:
        snaps = json.load(h)
    other = os.path.join(DATA, "empires", "empires.json")
    with open(other) as h:
        polities = json.load(h)
    done = []
    held = lambda s: s["status"] == "controlled"

    # Syphax and Masinissa were Rome's allies against Carthage, not its subjects;
    # the first Roman province in Africa is that of 146 BC.
    for s in snaps:
        if held(s) and -215 <= s["year"] <= -147 and without(s, AFRICA):
            done.append(f"{fmt(s['year'])}: Numidia is an ally, not Roman")

    # 31 BC drops the whole East because Antony held it. Antony was a triumvir of
    # the Roman people: his provinces were Rome's before Actium and after it.
    before = len(snaps)
    snaps[:] = [s for s in snaps if not (s["id"] == "rome" and s["year"] == -31)]
    if len(snaps) < before:
        done.append("31 BC: Antony's East stays Roman")

    # The frontier on the Forth and Clyde stands from AD 154 to 183. The wall was
    # begun in 142 and given up around 162.
    for s in snaps:
        if s["id"] == "rome" and s["year"] == 154:
            redate(s, 142)
            done.append("142 AD: the Antonine Wall is built then, not in 154")
        if held(s) and s["id"] == "rome" and 162 <= s["year"] < 184 and without(s, CALEDONIA):
            done.append(f"{fmt(s['year'])}: back behind Hadrian's Wall")

    west, east = Borders(snaps, "rome", done), Borders(snaps, "eastern-empire", done)
    republic(west)
    empire(west)
    byzantium(east, polities)
    neighbours(polities, done)
    snaps.sort(key=lambda s: (s["year"], s["id"]))
    give_way(snaps, polities, done)

    dump_atomic(snaps, path, ensure_ascii=False, separators=(",", ":"))
    with open(path, "a") as h:
        h.write("\n")
    if any(d.startswith("empires") for d in done):
        dump_atomic(polities, other, ensure_ascii=False, separators=(",", ":"))
    print("\n".join(done) or "nothing left to correct")


if __name__ == "__main__":
    main()
