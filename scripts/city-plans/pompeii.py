"""
The city plan of Pompeii, from the first walls to the eruption of 79. See
rome.py for how the table reads.

OpenStreetMap has this town down to single shops and the walls of rooms. What
the table below does not name comes from there with its address (region, block,
door); nobody knows when those were built, so they are marked `seen`: as found,
drawn from the Roman colony on.

Run: python3 scripts/city-plans/fetch.py pompeii <dir>, then
python3 scripts/city-plans/pompeii.py <dir>   (needs shapely)
"""
import json
import re
import sys
from pathlib import Path

import shapely
from plan import NEVER, Plan, Shape, points
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import linemerge, unary_union

ERUPTION, COLONY = 80, -80  # first year without the town; Sulla's veterans move in

p = Plan("pompeii", "Pompeii", center=(14.487, 40.7505), years=(-600, 1453), decay=NEVER)
osm, rect = p.osm, p.rect


def add(name, latin, kind, start, shape, text="", ruin=None, end=ERUPTION, wp=None, seen=False, qid=None):
    p.add(name, latin, kind, start, shape, text, ruin, end, wp)
    if qid:
        p.qids[name] = qid
    if seen:
        p.seen.add(name)


def ring(text):
    return p.poly(*points(text))


# ── The forum ────────────────────────────────────────────────────────────────
add("Forum", "Forum", "square", -550, osm("w395802069"),
    "A market square since the Etruscans had a say here, paved and framed with columns in the second century BC. Steps kept the carts out.")
add("Temple of Jupiter", "Capitolium", "temple", -150, osm("w240715566"),
    "The main temple of the town, with Vesuvius right behind it. The earthquake of 62 brought it down, and seventeen years later it still lay in pieces.", ruin=62, wp="Temple of Jupiter (Pompeii)")
add("Temple of Apollo", "Aedes Apollinis", "temple", -550, osm("w240573968"),
    "Apollo was worshiped on this spot from the sixth century BC. The temple with its yard of columns is from the second.", wp="Temple of Apollo (Pompeii)")
add("Basilica", "Basilica", "basilica", -130, osm("w240573966"),
    "Law court and trading hall. The first excavators had no idea what it was, until they read the word on the wall: someone had scratched \"bassilica\" into the plaster.")
add("Macellum", "Macellum", "store", -130, osm("w240715560"),
    "The food market. Diggers found fish bones and scales in the middle of the courtyard, and grain and fruit in the shops on the north side.", wp="Macellum of Pompeii")
add("Shrine of the Lares", "Sacellum Larum Publicorum", "temple", 63, osm("w240715563"),
    "Probably built to make peace with the gods after the earthquake of 62.")
add("Temple of the Emperor's Spirit", "Aedes Genii Augusti", "temple", -5, osm("w240715565"),
    "For the guardian spirit of the emperor. The date is a guess: probably under Augustus, with a new front after the earthquake.")
add("Building of Eumachia", "Aedificium Eumachiae", "civic", 3, osm("w240715550"),
    "The largest building on the square, paid for by a woman: Eumachia, public priestess of Venus. The guild of fullers, who washed and dyed cloth, put up her statue at the back. What it was used for is still argued over.", wp="Eumachia")
add("Comitium", "Comitium", "civic", COLONY, ring("14.48530 40.74908 14.48568 40.74918 14.48580 40.74897 14.48542 40.74885"), "Where the town voted for its officials every year.", seen=True)
add("Town hall", "Curia", "civic", COLONY, ring("14.48490 40.74872 14.48534 40.74884 14.48549 40.74857 14.48506 40.74846"), "Offices of the magistrates and the town council.", seen=True)
add("Granary", "Horrea", "store", COLONY, osm("w240573973"), "Today the storeroom of the excavation: thousands of jars stand on its shelves.", seen=True)
add("Weighing table", "Mensa Ponderaria", "civic", -20, osm("w240573977"),
    "A stone table with hollows for the official measures, so that no trader could cheat. Under Augustus the old local measures were filed down to Roman ones.")
add("Temple of Fortuna Augusta", "Aedes Fortunae Augustae", "temple", -2, osm("w355834242"),
    "Built by the magistrate Marcus Tullius on his own land and with his own money, for the good fortune of Augustus.")
add("Temple of Venus", "Aedes Veneris", "temple", -80, ring("14.48343 40.74854 14.48405 40.74874 14.48417 40.74850 14.48440 40.74820 14.48364 40.74797"),
    "Venus looked after the town: as a Roman colony it carried her name. Nero and Poppaea sent gifts to this temple. After the earthquake it stood as a building site.", ruin=62)

# ── Theaters and the old temples ─────────────────────────────────────────────
add("Triangular Forum", "Forum Triangulare", "square", -150, osm("w1363332206"), "A terrace on the edge of the hill, with a view down to the river and the sea.")
add("Doric Temple", "Aedes Minervae et Herculis", "temple", -550, osm("w1026234548"),
    "The oldest large building in town, put up in the sixth century BC, when Greek ships called here. By 79 it was no longer used.", ruin=62)
add("Large Theater", "Theatrum Maius", "show", -150, osm("r14673806"),
    "Seats for 5,000, laid into the slope of the hill. Pompeii had two theaters of stone nearly twenty years before Rome had its first.", wp="Theatre Area of Pompeii")
add("Small Theater", "Theatrum Tectum", "show", -79, osm("r18714331"),
    "1,500 seats and a roof, for music and poetry. The two men who paid for it built the amphitheater as well.", wp="Theatre Area of Pompeii")
add("Gladiators' barracks", "Quadriporticus", "square", COLONY, ring("14.48841 40.74845 14.48897 40.74868 14.48944 40.74826 14.48884 40.74797"),
    "The colonnade behind the stage, where people walked between the acts. Later the gladiators lived in it.", seen=True)
add("Samnite Palaestra", "Palaestra", "civic", -150, osm("w240639249"),
    "A yard for sport from the time before the Romans. The inscription of the man who built it is in Oscan, the language of the town until then.")
ISIS = osm("w1101753181")
add("Temple of Isis", "Iseum", "temple", -100, ISIS, "The goddess from Egypt had a temple here a century before Christ. The earthquake of 62 destroyed it.", end=62)
add("Temple of Isis", "Iseum", "temple", 63, ISIS,
    "The only temple rebuilt completely after the earthquake, in the name of a boy of six, Numerius Popidius Celsinus. His father had been a slave and was barred from the town council. The boy was given a seat.", wp="Temple of Isis (Pompeii)")
add("Temple of Asclepius", "Aedes Aesculapii", "temple", COLONY, ring("14.48841 40.74930 14.48858 40.74943 14.48889 40.74921 14.48870 40.74905"), seen=True)

# ── Baths ────────────────────────────────────────────────────────────────────
add("Stabian Baths", "Thermae Stabianae", "bath", -125, osm("w240639210"),
    "One of the oldest bathhouses known, and the oldest with a heated floor that is still there. A sundial names the official who paid for it, with money from fines.", wp="Stabian Baths")
add("Forum Baths", "Thermae Fori", "bath", -80, osm("w182553083"),
    "Built for the new Roman colony. After the earthquake these were the only public baths that kept working.")
add("Central Baths", "Thermae Centrales", "bath", 63, osm("w356867685"),
    "A whole block of houses was cleared after the earthquake for baths in the latest style, with large windows to the afternoon sun. They were not finished when Vesuvius erupted.")
add("Suburban Baths", "Thermae Suburbanae", "bath", 20, ring("14.48235 40.74875 14.48256 40.74886 14.48277 40.74873 14.48302 40.74854 14.48243 40.74845"),
    "Outside the gate, with big glass windows toward the bay and a heated pool. Painted boxes in the changing room helped people find their clothes again; the pictures above them are not for children.", wp="Suburban Baths (Pompeii)")
add("Sarno Baths", "Thermae", "bath", COLONY, ring("14.48515 40.74824 14.48581 40.74801 14.48574 40.74782 14.48519 40.74799"), "A bathhouse on several floors down the steep edge of the hill.", seen=True)

# ── Games ────────────────────────────────────────────────────────────────────
add("Amphitheater", "Spectacula", "show", -70, osm("r57304"),
    "The oldest one of stone that is known, with room for 20,000. In 59 the people of Pompeii and Nuceria first threw insults, then stones, then drew swords. The senate in Rome closed it for ten years.", wp="Amphitheatre of Pompeii")
add("Large Palaestra", "Campus", "civic", -10, osm("w28929970"), "A sports ground of 141 by 107 meters with colonnades on three sides and two rows of plane trees.")
add("Pool", "Natatio", "water", -10, osm("w28929968"), "34 by 22 meters, one meter deep at the shallow end and two at the other.")

# ── Houses with a story ──────────────────────────────────────────────────────
for name, latin, start, shape, text, wp in [
    ("House of the Faun", "Casa del Fauno (VI.12.2)", -180, osm("w240715554"),
     "The largest house in town, a full block of 3,000 square meters. On the floor lay a mosaic of Alexander the Great charging the king of Persia. The small bronze that gave the house its name danced in the pool of the entrance hall.", "House of the Faun"),
    ("House of the Vettii", "Casa dei Vettii (VI.15.1)", None, osm("r3247807"),
     "Two men who had been slaves, Aulus Vettius Conviva and Aulus Vettius Restitutus, had every room painted. In the doorway stands Priapus with his penis on a pair of scales.", "House of the Vettii"),
    ("House of Menander", "Casa del Menandro (I.10.4)", -250, osm("r14481353"),
     "In a cabinet by the baths lay 118 pieces of silver, wrapped in cloth. Ten people died in a corridor with lamps, picks and shovels. Perhaps they had come for the silver. They missed it.", "House of Menander"),
    ("House of the Tragic Poet", "Casa del Poeta Tragico (VI.8.5)", -150, osm("r4192268"),
     "A small house with the best-known doormat in the world: a chained dog in mosaic, and CAVE CANEM, beware of the dog.", "House of the Tragic Poet"),
    ("House of the Centenary", "Casa del Centenario (IX.8.6)", -150, osm("w738263469"),
     "In its shrine hung the oldest picture of Vesuvius there is: one green peak covered in vines, and Bacchus dressed in grapes next to it.", "House of the Centenary"),
    ("House of Caecilius Iucundus", "Casa di L. Cecilio Giocondo (V.1.26)", -200, osm("w674281873"),
     "The banker's records lay upstairs in a box: 153 wax tablets. They stop a few days before the earthquake of 62.", "House of Lucius Caecilius Iucundus"),
    ("House of the Surgeon", "Casa del Chirurgo (VI.1.10)", -200, rect(14.48184, 40.75163, 34, 19, 62),
     "One of the oldest houses here. Its name comes from the surgical instruments found inside.", "House of the Surgeon"),
    ("House of Sallust", "Casa di Sallustio (VI.2.4)", -300, osm("w472383467"),
     "Named after an election notice on its front, which recommends a Gaius Sallustius. In its last decades it was a hotel.", "House of Sallust"),
    ("House of Octavius Quartio", "Casa di Ottavio Quartione (II.2.2)", -250, osm("w350610477") | osm("w28930585"),
     "A small house with a garden three times its size, and water running the whole length of it.", "House of Loreius Tiburtinus"),
    ("House of the Silver Wedding", "Casa delle Nozze d'Argento (V.2.1)", -150, osm("w674281886"),
     "Its tall entrance hall stands on four columns. Named in 1893 for the silver wedding of the king and queen of Italy, who came to see the dig.", "House of the Silver Wedding"),
    ("House of the Small Fountain", "Casa della Fontana Piccola (VI.8.23)", None, osm("r4192269"), "The fountain in the garden is a niche of glass mosaic and seashells.", "House of the Small Fountain"),
    ("House of the Citharist", "Casa del Citarista (I.4.25)", -250, osm("w357959505"),
     "Home of the Popidii, one of the first families in town, put together from several houses. A bronze Apollo with a lyre stood in the garden.", None),
    ("House of Julia Felix", "Praedia Iuliae Felicis (II.4.3)", -100, osm("w356648459"),
     "After the earthquake its owner rented it out. Her notice was still on the wall: elegant baths for respectable people, shops with rooms above, and apartments, for five years.", None),
    ("House of the Chaste Lovers", "Casa dei Casti Amanti (IX.12.6)", None, rect(14.48995, 40.75106, 26, 20, 57),
     "A bakery with a dining room. The animals that turned the mills died in the stable.", None),
    ("House of the Golden Bracelet", "Casa del Bracciale d'Oro (VI.17.42)", None, rect(14.48300, 40.75014, 24, 18, 140),
     "Built down the slope on three floors, with garden pictures full of birds. It is named after the heavy gold snake a woman was wearing when she died here.", None),
    ("House of the Dioscuri", "Casa dei Dioscuri (VI.9.6)", None, ring("14.48352 40.75189 14.48373 40.75198 14.48399 40.75165 14.48376 40.75154"), "One of the largest and best painted houses, named after Castor and Pollux in the entrance.", None),
    ("Garden of the Fugitives", "Orto dei Fuggiaschi (I.21.6)", None, osm("w28929572"),
     "Thirteen people, grown-ups and children, were on their way to the gate, walking on top of three meters of pumice, when the hot cloud came. Plaster poured into the hollows they left shows how they lay.", "Garden of the Fugitives"),
]:
    add(name, latin, "garden" if name.startswith("Garden") else "house", start or COLONY, shape, text, wp=wp, seen=start is None)

add("Villa of the Mysteries", "Villa dei Misteri", "house", -100, osm("w1230956516"),
    "A country house and winery outside the walls. Around one room goes a painting in red, nearly life-size: a young woman is led into a secret cult, or into marriage. The experts do not agree.", wp="Villa of the Mysteries")
add("Villa of Diomedes", "Villa di Diomede", "house", COLONY, ring("14.47807 40.75228 14.47836 40.75245 14.47858 40.75256 14.47904 40.75238 14.47881 40.75218 14.47826 40.75198"),
    "36 people died in this villa. Eighteen women, children and servants had gone down into the cellar. One man had the equivalent of 1,356 sesterces on him, in gold and silver.", wp="Villa of Diomedes", seen=True)
add("Villa of the Mosaic Columns", "Villa delle Colonne a Mosaico", "house", COLONY, osm("w632159744"), seen=True)

# ── Shops, bars, water ───────────────────────────────────────────────────────
add("Lupanar", "Lupanar (VII.12.18)", "store", 72, osm("w240573967"),
    "The town brothel: ten small rooms with beds of stone, a picture over each door, and the comments of the customers on the walls.", wp="Lupanar")
add("Laundry of Stephanus", "Fullonica Stephani (I.6.7)", "store", COLONY, rect(14.48910, 40.75027, 32, 11, 152), "Cloth was washed, rinsed in a row of basins and pressed here. The press stood by the front door.", seen=True)
add("Bar of Vetutius Placidus", "Thermopolium (I.8.8)", "store", COLONY, osm("w501856034"), "Hot food over the counter. More than a thousand coins were lying in one of the jars.", seen=True)
add("Weapons hall", "Schola Armaturarum (III.3.6)", "civic", COLONY, osm("w530468336"), "Painted with trophies and weapons. The building collapsed in 2010, in a night of heavy rain.", seen=True)
add("Water tower", "Castellum Aquae", "civic", -20, osm("w240720603"),
    "Where the aqueduct came in, at the highest point of town. Three pipes took the water from here to the fountains, the baths and the houses that paid. In 79 it was out of order.")

# ── Walls and gates ──────────────────────────────────────────────────────────
WALL = p._element("w395792282")
add("City wall", "Murus", "wall", -570, Shape(LineString(WALL.exterior.coords), surveyed=True),
    "First built in the sixth century BC around far more land than the town filled, fields included, and later raised in limestone and tufa. The north side still has the marks of the stones Sulla shot at it in 89 BC.")
for name, latin, lon, lat, text in [
    ("Marine Gate", "Porta Marina", 14.48309, 40.74851, "The steep way down to the harbor."),
    ("Herculaneum Gate", "Porta Saliniensis", 14.48111, 40.75183, "To Herculaneum and Naples, past a double row of tombs."),
    ("Vesuvius Gate", "Porta Vesuvio", 14.48410, 40.75338, ""),
    ("Nola Gate", "Porta Nola", 14.49076, 40.75371, ""),
    ("Sarno Gate", "Porta Urbulana", 14.49442, 40.75281, ""),
    ("Nuceria Gate", "Porta Nocera", 14.49344, 40.74951, ""),
    ("Stabiae Gate", "Porta Stabia", 14.48996, 40.74833, "The lowest and one of the oldest gates, on the road to the river harbor."),
]:
    add(name, latin, "gate", -300, p.circle(lon, lat, 6), text)

# ── Streets ──────────────────────────────────────────────────────────────────
STREET = {
    "Via dell'Abbondanza": "The main street, from the forum to the Sarno Gate. Shops and bars stand side by side, and their fronts are painted with election notices.",
    "Via Stabiana": "From the Vesuvius Gate straight down to the Stabiae Gate, forty meters lower. The wheels of the carts cut deep grooves into the paving.",
    "Via di Mercurio": "The widest street in town, with some of the largest houses. A fountain at its lower end kept the traffic out.",
    "Via Consolare": "The old road to Herculaneum. It is crooked because it was there before the grid.",
    "Via delle Tombe": "Tombs, villas and shops line the road outside the gate. The dead lay along the roads because no one could be buried inside the walls.",
}
pieces = {}
for e in p.streets:
    name = e["tags"]["name"].replace("’", "'")
    if re.match(r"(Via|Vicolo) ", name):
        name = {"Via Nola": "Via di Nola", "Via Nocera": "Via di Nocera", "Vicolo dei Vetti": "Vicolo dei Vettii", "Vicolo del Efebo": "Vicolo dell'Efebo"}.get(name, name)
        pieces.setdefault(name, []).extend(LineString(p._path(m.get("geometry") or [])) for m in ([e] if e["type"] == "way" else e["members"]) if len(m.get("geometry") or []) > 1)
INSIDE = WALL.buffer(2)
corridors, streets = [], []
for name, lines in sorted(pieces.items()):
    way = unary_union(lines)
    if name != "Via delle Tombe":
        if way.intersection(INSIDE).length < 0.8 * way.length:
            continue
        way = way.intersection(INSIDE)
    way = linemerge(way) if way.geom_type == "MultiLineString" else way
    # both sidewalks may be mapped: one line per street is enough
    kept = []
    for part in sorted(shapely.get_parts(way), key=lambda g: -g.length):
        rest = part.difference(unary_union([k.buffer(6) for k in kept])) if kept else part
        kept += [g for g in shapely.get_parts(rest) if g.length > 15]
    corridors.append(way.buffer(3.6 if name.startswith("Via") else 2.3, cap_style="flat", join_style="mitre"))
    for part in kept:
        streets.append((name, Shape(part.simplify(0.8), surveyed=True)))
for name, line in streets:
    add(name, "modern name", "street", -550 if name in ("Via Consolare", "Via delle Tombe", "Via Stabiana") else -300, line, STREET.get(name, ""), seen=name not in STREET)

# ── Everything else that has an address, and the tombs ───────────────────────
NAMES = json.loads((Path(sys.argv[1]) / "pompeii-names.json").read_text())
ENGLISH = {
    "Casa del Moralista": "House of the Moralist", "Casa della Regina Carolina": "House of Queen Caroline", "Casa di Laocoonte": "House of Laocoon", "Casa dei Quadretti Teatrali": "House of the Theater Pictures",
    "Casa della Medusa": "House of Medusa", "Casa della Nave Europa": "House of the Ship Europa", "Casa delle colonne cilindriche": "House of the Round Columns", "Casa degli Archi": "House of the Arches",
    "Casa del Giardino di Ercole": "House of the Garden of Hercules", "Casa del Larario Fiorito": "House of the Floral Shrine", "Casa del Triclinio all'Aperto": "House of the Outdoor Dining Room",
    "Casa degli Epigrammi Greci": "House of the Greek Epigrams", "Casa della Soffitta": "House of the Attic", "Casa dei Girali": "House of the Scrolls", "fabbrica del sapone": "Soap maker", "Casa del forno": "House of the Oven", "Casa del Forno": "House of the Oven",
    "Casa dei cinque scheletri": "House of the Five Skeletons", "Casa dell'ancora": "House of the Anchor", "Casa del Naviglio o di Zefiro e Flora": "House of the Ship", "Casa del Gruppo dei Vasi di Vetro": "House of the Glass Vases",
    "Casa dei Capitelli colorati": "House of the Colored Capitals", "Casa della Caccia Antica": "House of the Ancient Hunt", "Casa dei Capitelli Figurati": "House of the Figured Capitals", "Casa della Parete Nera": "House of the Black Wall",
    "Casa delle Forme di creta": "House of the Clay Molds", "Casa Del Marinaio": "House of the Sailor", "Casa del Ninfeo": "House of the Grotto", "Casa di Ercole ed Auge": "House of Hercules and Auge", "Casa di Diana": "House of Diana", "Casa di Pane": "House of Pan",
    "Casa con Atrio Tetrastilo": "House of the Four Columns", "Casa del Gallo I": "House of the Rooster", "Casa del Medico": "House of the Doctor", "Casa delle Pareti rosse": "House of the Red Walls", "Casa dei Pigmei": "House of the Pygmies",
    "Casa of the Lararium of Venus": "House of the Shrine of Venus", "Casa del Garum degli Umbricii": "House of the Fish Sauce", "Casa del Pressorio di Terracotta": "House of the Clay Press", "Casa di Cerere": "House of Ceres", "Casa di Apollo": "House of Apollo",
    "Casa di Giuseppe II": "House of Joseph II", "Caupona della Società dei Saccari": "Tavern of the Porters", "Bottega del Barbiere or street shrine?": "Barber", "Private Area of Marcus Tullius": "Yard of Marcus Tullius", "Corner shop. Taberna offectoris": "Dyer",
    "Casa del Forno or Pistrinum of Sotericus": "Bakery of Sotericus", "Pistrinum or Bakery of T. Terentius Proculus": "Bakery of Terentius Proculus", "Panificio di N. Popidio Prisco": "Bakery of Popidius Priscus", "Panificio di Felix": "Bakery of Felix",
    "House of Q. Brittius (or Briuttius) Balbus?": "House of Brittius Balbus", "House of Secundus Tyrannus Fortunatus?": "House of Tyrannus Fortunatus", "Thermopolium or Caupona of Salvius": "Bar of Salvius", "Domus Popidi Prisci": "House of the Popidii Prisci",
    "House of the Cabinet Maker": "House of the Carpenter", "Workshop and Statio of the Aliarii": "Garlic sellers", "Officina coriariorum of M. Vesonius Primus": "Tannery of Vesonius Primus", "officina libraria of Acilius Cedrus": "Workshop of Acilius Cedrus",
    "Caupona and lupanare of Demetrius and Helpis Afra": "Tavern of Demetrius and Helpis", "House of the Lovers": "House of the Lovers", "IX.3.13 Pompeii. Caupona and dwelling house of Fabius Celer.": "Tavern of Fabius Celer", "wood workshop": "Carpenter",
    "Casa d'Iside": "House of Isis", "Casa di Giulio Polibio": "House of Julius Polybius", "Casa di Fabio Amandio": "House of Fabius Amandio", "Casa di Cornelio Rufo": "House of Cornelius Rufus", "Taberna I Attiorum": "Shop of the Attii",
    "Taberna II Attiorum": "Shop of the Attii", "Domus of P. Antistius Maximus and L. Laelius Trophimus": "House of the Silver", "Officina of A. Granius Romanus, workshop & dwelling": "Workshop of Granius Romanus", "Officina tinctoria of Terentius": "Dye shop of Terentius",
    "House of the wedding of Neptune and Amphitrite": "House of Neptune and Amphitrite", "House of Pinarius Cerialis e Cassia": "House of Pinarius Cerialis", "House of a pottery wholesaler": "House of the Potter", "House with a bakery": "House with a bakery",
    "House of Labyrinth": "House of the Labyrinth", "House of Mercurio": "House of Mercury", "House with painted labrum": "House of the Painted Basin", "Pistrinum": "Bakery", "Panificio I.4.13.": "Bakery", "Hotel?": "Inn", "Popina": "Bar",
    "house of the Ephebus": "House of the Ephebe", "Stables and Hospitium": "Inn with stables", "Unnamed domus": "House", "Unidentified house": "House", "House without a name": "House", "Horticultural plot": "Vegetable garden", "Stable": "Stable",
    "Complex of Magical Rites": "House of the Magical Rites", "Domus of L. and M. Volusii Fausti": "House of the Volusii Fausti", "House of M. Lucretius": "House of Marcus Lucretius", "Domus T. Mescini Gelonis": "House of Mescinius Gelo", "Taberna Phoebi": "Bar of Phoebus",
    "Taberna Hedones": "Bar of Hedone", "House of the punished Eros": "House of Punished Love", "House of the Punished Eros": "House of Punished Love", "Shop with dwelling": "Shop", "House with shop": "House and shop",
}
ADDRESS = re.compile(r"\(?\b([IVX]+)[ .,]+(\d+)[ .,]+([\dA-Z]+)\b[^)]*\)?")
WORDS = [(r"\s*\((Pompeii?|IX? ?\d.*)\)", ""), (r"^Casa senza nome.*", "House"), (r"^Casa con taberna.*", "House and shop"), (r"^(Casa|Domus) (di|of) (\w\. |\w+\. )*", "House of "), (r"^Casa del(l'|la |lo |le |l’)?\s*", "House of "), (r"^(Taberna|Officina) (vasaria |tinctoria )?(of|di|I |II )\s*", "Shop of "),
         (r"(?i)^caupona", "Tavern"), (r"(?i)^thermopolium", "Bar"), (r"(?i)^hospitium", "Inn"), (r"(?i)^(workshop|officina|fullonica)", lambda m: "Laundry" if "ull" in m[1].lower() else "Workshop"), (r" (of|di) (([A-Z]|Ti?)\. )+", " of "), (r"(?i)^tavern with thermopolium", "Tavern"), (r"^Bottega", "Shop")]
SKIP = re.compile(r"(?i);|identificazione|secondary entrance|steps to|lares compit|republican baths|insula|region|excavations|necropolis|necropoli")
used = {id for id in re.findall(r'osm\("([wr]\d+)"', Path(__file__).read_text())}
done = {f[0] for f in p.features}
unnamed = []
for id, e in sorted(p.elements.items()):
    tags = e.get("tags") or {}
    italian = tags.get("name", "").replace("’", "'")
    tomb = tags.get("historic") == "tomb"
    address = ADDRESS.search(italian)
    if id in used or not (tomb or address or "Casa " in italian) or (e["type"] == "way" and len(e["geometry"]) < 4):
        continue
    shape = p._element(id)
    if not shape.within(WALL.buffer(260)) or not 3 < shape.area < 4000:
        continue
    english = NAMES.get(tags.get("wikidata"), italian)
    if SKIP.search(english) or SKIP.search(italian):
        continue
    if tomb:
        who = re.sub(r"(?i)^(Aedicula |Funereal |grave )?(tombs?|tomb[ab]|monument|triclinium|triclinio funebre) (of|di|degli|dei|della|delle|del) (the )?|\(.*|;.*|,.*", "", english).strip()
        if not italian or re.search(r"(?i)sconosciut|senza nome|unnamed|unknown", italian) or not who:
            unnamed.append(shape)
            continue
        the = "the " if re.match(r"(?i)[a-z]+(ii|ei|ae|i)$|Gens|Garland|Buccii", who) else ""
        who = who.removesuffix("?").split(" or ")[0]
        english = f"Tomb of {the}{ {'Ghirlande': 'the Garlands', 'finanziatore': 'the Moneylender'}.get(who, who)}"
        kind = "tomb"
    else:
        bare = ADDRESS.sub("", english).strip(" .")
        english = ENGLISH.get(bare) or ENGLISH.get(english) or bare
        if english == bare:
            for a, b in WORDS:
                english = re.sub(a, b, english)
        english = re.sub(r"\s+", " ", english[:1].upper() + english[1:]).strip()
        kind = ("store" if re.search(r"(?i)shop|bar\b|tavern|baker|laundry|dye|tanner|inn\b|carpenter|barber|maker|sellers|pastry|bottega", english) else "garden" if re.search(r"(?i)^(vegetable |yard)|^garden", english) else "house")
    if address and (english in done or re.fullmatch(r"(House|Shop|Bar|Tavern|Workshop|Bakery|Inn|House and shop|Garden|Vegetable garden|Stable|Pastry shop)", english)):
        english += " " + ".".join(address.groups())
    if english in done:
        continue
    done.add(english)
    add(english, italian, kind, COLONY, Shape(shape, surveyed=True), seen=True, qid=tags.get("wikidata"))
if unnamed:
    add("Tombs without a name", "", "tomb", COLONY, Shape(unary_union(unnamed), surveyed=True), seen=True)

# ── Ash ──────────────────────────────────────────────────────────────────────
add("Buried by Vesuvius", "Civita", "ash", ERUPTION, Shape(WALL),
    "Up to six meters of pumice and ash. At first the tops of the larger buildings still stuck out, and people came back to dig for statues, marble and money. A few lived among the ruins into the fifth century. Then the name was forgotten; farmers called the hill Civita, the town. Digging began in 1748, and about a third of it is still underground.", end=1454, wp="Pompeii")

# ── Blocks and rooms ─────────────────────────────────────────────────────────
OLD = p.poly(*points("""14.4824 40.7494 14.4831 40.7497 14.4839 40.7500 14.4845 40.75025 14.4855 40.7504 14.4864 40.7505 14.4870 40.7501 14.48733 40.7496 14.4876 40.7490 14.4876 40.7481
    14.4858 40.7478 14.4845 40.7482 14.4836 40.7479 14.4831 40.7485""")).g
GAPS = unary_union([*corridors, *(f[-1].g for f in p.features if f[2] == "square" and f[3] < ERUPTION)])
p.grain = 0.5
p.extent = [
    (-600, -300, OLD.intersection(WALL).difference(GAPS)),
    (-300, ERUPTION, WALL.buffer(-6).difference(GAPS)),
    (ERUPTION, 1454, MultiPolygon()),
]
near = unary_union([WALL.buffer(12), *(f[-1].g.buffer(12) for f in p.features if f[0].startswith("Villa"))])
walls = json.loads((Path(sys.argv[1]) / "pompeii-rooms.json").read_text())["elements"]
rooms = [LineString(p._path(w["geometry"])) for w in walls if len(w["geometry"]) > 1]
p.rooms = COLONY, ERUPTION, [r.simplify(0.15) for r in rooms if r.within(near) and r.length < 160]

for lon, lat in [(14.4920, 40.7531), (14.4911, 40.7492)]:
    p.label("Still underground", lon, lat, -300, ERUPTION)
p.frame = [p.degrees(*c) for c in WALL.convex_hull.simplify(20).exterior.coords[:-1]]
p.qids.update({"Basilica": "Q3635629", "Forum": "Q3748443", "Forum Baths": "Q17638213", "Central Baths": "Q27688458", "Sarno Baths": "Q27688067", "House of the Citharist": "Q27070401", "House of Julia Felix": "Q5915068",
               "House of the Golden Bracelet": "Q27686571", "House of the Dioscuri": "Q3661200", "Small Theater": "Q3982091", "Large Theater": "Q3982012", "Large Palaestra": "Q18925063", "House of the Chaste Lovers": "Q27688613"})
p.major = {"Forum", "Amphitheater", "House of the Faun", "Villa of the Mysteries", "Large Theater", "Temple of Apollo", "Stabian Baths", "House of the Vettii", "Large Palaestra", "Basilica", "Buried by Vesuvius"}
p.buried = ERUPTION - 1
p.write()
