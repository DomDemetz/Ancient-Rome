"""
The city plan of Ostia, the harbor town of Rome, from the fort at the mouth of
the Tiber to the walled village the last people moved to, and of Portus, the
harbor the emperors built up the coast. See rome.py for how
the table reads.

The sea has gone out three kilometers since, and in 1557 a flood moved the
river. The old shore (old-shores.json) and the old Tiber (rivers-close.json)
follow https://commons.wikimedia.org/wiki/File:OstiaAntica-SchemaRegioni.jpg;
the loop east of the town still shows in the field boundaries.
build-water-tiles.py draws both on the map of the whole empire.

Dates mostly follow https://www.ostia-antica.org (brick stamps, inscriptions,
masonry). What nobody has dated is `seen`.

Run: python3 scripts/city-plans/fetch.py ostia <dir>, then
python3 scripts/city-plans/ostia.py <dir>   (needs shapely)
"""
import json
import re
from pathlib import Path

import shapely
from plan import NEVER, Plan, Shape, points
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import linemerge, unary_union

HERE = Path(__file__).resolve().parents[1]
SHORE = json.loads((HERE / "old-shores.json").read_text())["Ostia and Portus"]
RIVER = json.loads((HERE / "rivers-close.json").read_text())["features"][0]["geometry"]["coordinates"]
TIBER = [c for c in RIVER if c[1] < 41.8 and 12.2759 < c[0] < 12.33]

p = Plan("ostia", "Ostia", center=(12.288, 41.7545), years=(-400, 1453), decay=450)
osm, rect, circle, line = p.osm, p.rect, p.circle, p.line
#: the main street runs along GRID; most houses stand square to it
GRID, ACROSS = 59, 149


def add(name, latin, kind, start, shape, text="", ruin=None, end=None, wp=None, seen=False, qid=None):
    p.add(name, latin, kind, start, shape, text, ruin, end, wp)
    if qid:
        p.qids[name] = qid
    if seen:
        p.seen.add(name)


def ring(text):
    return p.poly(*points(text))


# ── Water ────────────────────────────────────────────────────────────────────
p.coast((SHORE, 1500))
WATER = LineString([p.meters(*c) for c in TIBER]).buffer(48, cap_style="flat").buffer(40).buffer(-40)
add("River harbor", "", "harbor", -300, ring("12.27785 41.75345 12.2783 41.7531 12.2787 41.7527 12.2807 41.7535 12.2806 41.7543 12.2796 41.7541"),
    "A basin for ships, next to the mouth of the river. Mud filled it, and by the time of Augustus it was hardly of use. Big ships had to unload at sea until Claudius built a new harbor three kilometers north.", end=25)
add("Tor Boacciana", "", "monument", 112, osm("w117808991"),
    "The lower part is Roman, probably a small lighthouse or beacon at the mouth of the river. In the Middle Ages it was built up into a watchtower. The sea is now three kilometers away.", ruin=NEVER)

# ── The forum ────────────────────────────────────────────────────────────────
CASTRUM = rect(12.28822, 41.75428, 194, 125.7, GRID)
add("The first fort", "Castrum", "wall", -300, Shape(LineString(CASTRUM.g.exterior.coords)),
    "Where the town began: a fort for some 300 colonists who guarded the river. The Romans told that their fourth king, Ancus Marcius, had founded Ostia, but nothing found here is that old. Parts of its wall stand inside later shops.", ruin=-80)
add("Forum", "Forum", "square", 20, osm("r14709010", "r14709009"), "The crossing of the fort's two streets, cleared for a square under Augustus and Tiberius and finished under Hadrian, with columns down both sides.")
add("Capitolium", "Capitolium", "temple", 120, osm("w143735478"),
    "The temple of Jupiter, Juno and Minerva. Its brick walls always stood out of the ground, high above everything else. The marble that covered them has been carried off.", qid="Q1728612")
add("Temple of Roma and Augustus", "Aedes Romae et Augusti", "temple", 20, rect(12.28868, 41.75360, 26, 15, ACROSS),
    "Built under Tiberius for the goddess Rome and the dead emperor. A statue of Victory from its front has been put together again.")
add("Basilica", "Basilica", "basilica", 100, rect(12.28822, 41.75374, 50, 22, ACROSS), "The law court, open to the forum through a row of marble arches.")
add("Curia", "Curia", "civic", 110, rect(12.28779, 41.75403, 22, 14, ACROSS), "Named after the town council, but that is a guess. Lists of the members of a guild were cut into its walls.", seen=True)
add("Round Temple", "Tempio Rotondo", "temple", 240, osm("r3003659", "r3003660"), "A small Pantheon with a courtyard in front, from the third century. It was probably for the worship of the emperors.")
add("Forum Baths", "Thermae Gavii Maximi", "bath", 160, osm("w701791732"),
    "The largest baths in town, paid for by Gavius Maximus, for twenty years the commander of the emperor's guard. The warm rooms stand in a row of curves to the south and west, to catch the afternoon sun.", qid="Q16253542")
add("Forum latrine", "Forica", "bath", 150, rect(12.28908, 41.75397, 10, 8, ACROSS), "Some twenty marble seats around the walls, no partitions, and a channel of running water underneath.", seen=True)

# ── Theater and river front ──────────────────────────────────────────────────
add("Theater", "Theatrum", "show", -16, osm("w157918854"),
    "A gift from Agrippa, the right hand of Augustus. In 196 it was reopened, larger, with room for some four thousand people.", qid="Q3982370")
add("Square of the Corporations", "Piazzale delle Corporazioni", "square", -10, osm("w955063769"),
    "Sixty-one small offices around a garden. On the floor in front of each, a mosaic says who worked there: shippers from Carthage, from Alexandria, from Narbonne, dealers in rope, in wood, in grain. The traders from Sabratha in Africa chose an elephant.", wp="Piazzale delle Corporazioni", qid="Q392878")
add("Temple in the square", "", "temple", 90, rect(12.29103, 41.75634, 25, 11, ACROSS), "In the middle of the traders' garden. Perhaps it was for Ceres, the goddess of grain.")
add("Baths of Neptune", "Thermae Neptuni", "bath", 128, osm("w143828572"),
    "Begun under Hadrian. The floor of the entrance hall is one large mosaic in black and white: Neptune with four sea horses, and dolphins and tritons all around him.")
add("Fire brigade", "Castra Vigilum", "camp", 134, osm("w227913459"),
    "The barracks of the night watch. A few hundred men sent from Rome lived here, because a fire in the grain stores would have starved the capital.")
add("Four small temples", "Quattro Tempietti", "temple", -90, osm("w1105017209"),
    "Side by side on one platform, probably for Venus, Fortune, Ceres and Hope. A rich man of the town, Lucilius Gamala, paid for them.", qid="Q132173461")
add("House of Apuleius", "Domus Apulei", "house", 150, osm("w1185805705"), "Named after a water pipe stamped with the name of a Lucius Apuleius Marcellus. Some like to think it was the writer's house.")
add("Mithraeum of the Seven Spheres", "Mithraeum", "temple", 170, osm("w1105017198"),
    "A dark room where men met to eat in honor of Mithras, one of more than fifteen such rooms in town. Seven arches in the mosaic on the floor stand for the seven planets.", qid="Q130507607")
add("Great warehouses", "Horrea", "store", 45, osm("w701785400"),
    "Begun under Claudius to hold grain on its way to Rome. About sixty rooms open on a courtyard. Later the floors were raised on small walls, so that the grain stayed dry.")
add("Little Market", "Piccolo Mercato", "store", 120, rect(12.28737, 41.75506, 60, 44, ACROSS), "Another storehouse from the time of Hadrian, taken for a market when it was dug up.")
add("Warehouse of Epagathus", "Horrea Epagathiana et Epaphroditiana", "store", 147, osm("r14700813"),
    "Its owners put their names over the door: Epagathus and Epaphroditus, two freed slaves. The entrance had two sets of doors with locks, so what lay in here was worth more than grain.")
add("Imperial Palace", "Palazzo Imperiale", "bath", 145, osm("w538110674"),
    "Not a palace at all: a large block with baths and a guild's meeting hall. The first diggers gave it the name because it was so rich, and carried the mosaics off to Rome.")

# ── The blocks around the forum ──────────────────────────────────────────────
add("House of Diana", "Caseggiato di Diana", "house", 150, rect(12.28870, 41.75498, 38, 24, ACROSS),
    "An apartment building of at least three floors: shops along the street, better flats above them, and small rooms at the top. It is named after a relief of the goddess in the courtyard. There was one large latrine, on the ground floor.")
add("Bar on Via di Diana", "Thermopolium", "store", 120, rect(12.28859, 41.75455, 20, 12, ACROSS),
    "A marble counter, shelves for the cups, and on the wall a picture of what there was to eat and drink. Behind it is a small courtyard to sit in.")
add("Bakery", "Caseggiato dei Molini", "store", 200, rect(12.28892, 41.75518, 60, 20, ACROSS),
    "Mills of black lava, machines for kneading and an oven. Animals turned the mills. It burned down shortly before 300, with everything in it.", ruin=290)
add("House of the Paintings", "Insula dei Dipinti", "house", 130, osm("w955071141"), "Three apartment buildings around one large garden. The flats have tall windows, and gods and flowers on their walls.", qid="Q1046559")
add("House of the Priests of Augustus", "Sedes Augustalium", "civic", 150, rect(12.29063, 41.75478, 38, 26, ACROSS),
    "The Augustales saw to the worship of the emperors. Most of them were freed slaves who had made money and could hold no other office.")
add("Baths of the Swimmer", "Terme del Nuotatore", "bath", 89, rect(12.29187, 41.75458, 40, 34, ACROSS),
    "Built under Domitian. When they closed, around 240, the neighbors used the rooms as a dump. The thousands of broken jars in it show what Ostia ate, year by year.", ruin=240)
add("Mithraeum of Felicissimus", "Mithraeum", "temple", 260, rect(12.29160, 41.75431, 15, 6, GRID), "The mosaic on its floor is a ladder of seven steps, with the signs of the seven ranks a follower of Mithras could reach.")
add("House of Fortuna Annonaria", "Domus della Fortuna Annonaria", "house", 160, Shape(osm("r3028309").g.convex_hull, surveyed=True),
    "One of the big houses of the last centuries, when the port had moved and rich people could buy whole blocks. The dining room has a fountain with basins and a heated floor.", ruin=500, qid="Q1238778")
add("Warehouse of Hortensius", "Horrea di Hortensius", "store", 40, rect(12.29276, 41.75522, 62, 56, ACROSS), "A courtyard with columns of tufa and small storerooms, across the street from the theater.")
add("Basilica of Constantine", "Basilica Petri, Pauli et Iohannis Baptistae", "church", 330, rect(12.29368, 41.75418, 90, 24, GRID),
    "The first church of the town, a gift of the emperor Constantine to the bishop of Ostia. It was lost until the late 1990s, when it showed up on a scan of the ground.", ruin=700, qid="Q56293166")
add("Square of Victory", "Piazzale della Vittoria", "square", 90, osm("r14719797"), "The first thing travelers from Rome saw behind the gate. It is named after a statue of Minerva with wings that stood here.")
add("Baths of the Coachmen", "Terme dei Cisiarii", "bath", 120, rect(12.29488, 41.7576, 48, 38, ACROSS),
    "Close to the gate where cabs for Rome were waiting. The mosaic on the floor shows the cabs, the drivers and the mules, some with their names: one is called Tipsy, one Gouty.")

# ── West of the forum ────────────────────────────────────────────────────────
add("Temple of Hercules", "Aedes Herculis", "temple", -100, osm("w538110970"),
    "One of the oldest temples that can still be seen. Commanders probably asked the god for advice here before they sailed. In 394, three years after the emperor had forbidden it, an official repaired the temple once more.")
add("House of Cupid and Psyche", "Domus di Amore e Psiche", "house", 340, osm("w949827087"),
    "A rich man's town house of the fourth century: floors and walls of colored marble, and a small garden with a fountain. It is named after the statue of a kissing couple.", ruin=500)
add("Baths of Mithras", "Terme del Mitra", "bath", 125, rect(12.28561, 41.75403, 44, 22, 155), "A water wheel in the cellar lifted the water into the tanks. Later one of the cellar rooms became a shrine of Mithras, and later still part of the baths a chapel.", qid="Q131923602")
add("Hall of the Grain Measurers", "Aula Mensorum", "civic", 112, osm("w1123506089"), "Every sack that came off a ship was measured here. The men of the guild are on the floor in mosaic, at work with a round measure and a boy who keeps count.", qid="Q131936641")
add("Temple of the Grain Measurers", "", "temple", 112, osm("w1123506090"))
add("Serapeum", "Aedes Serapidis", "temple", 127, osm("w1069719890"),
    "Dedicated on the 24th of January 127, the birthday of the emperor Hadrian, to the god from Alexandria. Many of the grain ships came from there. The bull Apis stands at the entrance in mosaic.", qid="Q1235464")
add("Baths of the Seven Sages", "Terme dei Sette Sapienti", "bath", 135, rect(12.28532, 41.75321, 40, 34, 100),
    "Named after paintings in what was once a bar. The wise men of Greece sit there and, in perfectly good Latin, give advice on how to empty the bowels.", qid="Q2419840")
add("House of the Charioteers", "Caseggiato degli Aurighi", "house", 140, rect(12.28521, 41.75281, 45, 38, 100), "Flats on several floors around a tall courtyard with arches. Two drivers from the races are painted in the corridor.")
add("Schola of Trajan", "Schola del Traiano", "civic", 150, osm("w965049381"), "The seat of a rich guild, shipbuilders or shippers. It has a long pool in the garden, and is named after a statue of the emperor.")
add("Temple of the Shipbuilders", "Tempio dei Fabri Navales", "temple", 180, osm("w950143355"), "The guild's temple across the street from its hall. In late antiquity someone stored marble columns in the yard that were never used.", qid="Q107095495")
add("Christian Basilica", "Basilica Cristiana", "church", 400, osm("w950143356"),
    "Two long aisles built into an older bathhouse, with the four rivers of paradise named over a door. Whether it was a church, a school or a guest house for pilgrims, nobody knows.", ruin=700, qid="Q810067")
add("Garden Houses", "Case a Giardino", "garden", 125, osm("w955088972"),
    "Flats for people with money, planned as one: two long blocks in a garden with six fountains, and more flats all around, away from the noise of the street. An earthquake and a fire ruined them around 275.", ruin=275)
for name, id in [("Garden Houses, north block", "w950163573"), ("Garden Houses, south block", "w950163574")]:
    add(name, "Case a Giardino", "house", 125, osm(id), ruin=275)
add("House of the Muses", "Domus delle Muse", "house", 130, osm("w375077988"), "The best paintings in Ostia: Apollo and the nine Muses, each one on her own on a red or yellow wall.")
add("House of the Dioscuri", "Domus dei Dioscuri", "house", 350, osm("w950163575"), "A late house inside the Garden Houses, and the only one in town with a bath of its own. Castor and Pollux are on the floor.", ruin=500)
add("House of the Hierodules", "Insula delle Ierodule", "house", 128, osm("w896371507"), "", ruin=275)

# ── The gate to the sea, and the beach ───────────────────────────────────────
add("Baths of Porta Marina", "Thermae Maritimae", "bath", 139, rect(12.28647, 41.74986, 92, 60, 172),
    "Right on the beach, promised by Hadrian and finished by his successor. They outlived most of the town: repairs were still being paid for around 500.", ruin=550)
add("Guild house by the sea", "Foro di Porta Marina", "civic", 130, osm("r15826226"), "A large yard with columns outside the gate. Nobody is sure who met here.", seen=True)
add("House of the Thunderbolt", "Domus Fulminata", "house", 70, osm("w955085928"), "Lightning struck here once. The Romans buried what it had hit, and marked the spot with a stone.")
add("Tomb of Cartilius Poplicola", "Sepulcrum", "tomb", -22, osm("w218815246"), "Elected eight times to run the town. The frieze shows what he was proud of, a fight with a warship.", ruin=NEVER, qid="Q55096569")
add("Synagogue", "Synagoga", "temple", 70, osm("w218815234"),
    "One of the oldest synagogues in Europe, by the beach outside the walls. The shrine for the Torah has the seven-armed candlestick on it. Workers found it in 1961, building the road to the airport.", wp="Ostia Synagogue", qid="Q123433")

# ── South ────────────────────────────────────────────────────────────────────
add("Field of the Great Mother", "Campus Magnae Matris", "garden", 130, ring("12.29163 41.75271 12.29029 41.75208 12.29039 41.75277"),
    "For Cybele, whose holy stone had come from Asia Minor to Ostia by ship in 204 BC. Her castrated priests had their temples here, against the town wall.")
add("Temple of Cybele", "Aedes Magnae Matris", "temple", 130, osm("w1338948705"))
add("Shrine of Attis", "Attideum", "temple", 140, osm("w1338948704"), "Two statues of Pan stand at the entrance. A marble Attis lay inside, the lover of the Great Mother.")
add("Baths of the Lighthouse", "Terme del Faro", "bath", 110, osm("w1338952501"), "Named after the lighthouse in the mosaic on the floor, with fish and sea monsters all around it.")
add("House of the Columns", "Domus delle Colonne", "house", 230, osm("w965094787"), ruin=500)
add("House of the Fishes", "Domus dei Pesci", "house", 260, osm("w955115181"), "A cup with a fish in it is on the floor of the entrance. Perhaps the owner was a Christian.", ruin=500)
add("Mithraeum of the Seven Gates", "Mithraeum", "temple", 165, osm("w965052525"))
add("Mithraeum of the Painted Walls", "Mithraeum", "temple", 170, osm("w950143807"), "In the back of an old house. The followers of Mithras are painted on the wall.")
add("Basilica of Pianabella", "", "church", 410, osm("w384187529"), "A church among the tombs, for the dead of the town.", ruin=850, qid="Q55685926")
add("Tombs outside the gate", "Necropoli di Porta Laurentina", "tomb", -40, rect(12.29495, 41.7521, 105, 60, 50), "Rows of small houses with niches for urns, many of them put up by freed slaves of the town's first families.")
add("Tombs on the road to Rome", "Necropoli della Via Ostiense", "tomb", -100, rect(12.29706, 41.75776, 95, 26, 62), "Nobody could be buried inside the walls, so the dead lay along the road.", qid="Q109923783")

# ── Portus ───────────────────────────────────────────────────────────────────
# Drawn after https://ostia-antica.org/portus/portus-topics.htm. The moles have
# been found in places; the rest of their line is the usual reconstruction.
NORTH_MOLE = points("12.2592 41.7868 12.2571 41.7868 12.2542 41.7870 12.2510 41.7867 12.2475 41.7863 12.2440 41.7855 12.2415 41.7845 12.2398 41.7834")
SOUTH_MOLE = points("12.2536 41.7758 12.2500 41.7757 12.2470 41.7762 12.2440 41.7770 12.2415 41.7781 12.2395 41.7797")
OUTER = p.poly(*NORTH_MOLE, (12.2386, 41.7816), *SOUTH_MOLE[::-1], *points("12.2540 41.7776 12.2547 41.7782 12.2556 41.7795 12.2562 41.7812 12.2570 41.7815 12.2577 41.7832 12.2588 41.7850"))
add("Harbor of Claudius", "Portus Augusti", "harbor", 46, OUTER,
    "Begun in 42, partly dug out of the land and partly won from the sea with two moles. It was large and not very safe: in 62 a storm sank two hundred ships in it. The airport of Rome now covers most of it.", ruin=550)
for name, way in [("North mole", NORTH_MOLE), ("South mole", SOUTH_MOLE)]:
    add(name, "Moles", "wall", 46, line(*way), "A core of concrete and basalt blocks, laid down in the sea. When the airport was built around 1960, parts of it came to light, with the wrecks of several boats beside it." if name[0] == "N" else "", ruin=550)
add("Lighthouse", "Pharus", "monument", 46, circle(12.2378, 41.7816, 32),
    "On an island in front of the harbor. Its foundation was a ship: the giant that had brought an obelisk from Egypt for Caligula was filled with concrete and sunk here. The obelisk stands in front of Saint Peter's.", ruin=1190)
add("Trajan's harbor", "Portus Traiani", "harbor", 112, osm("w22883200"),
    "Six sides of 358 meters, dug behind the first harbor where no storm could reach. More than a hundred ships could tie up along the quays, at numbered columns. The basin is still full of water: it is a lake on private land.", wp="Portus", ruin=800)
CANAL = osm("w23556987", "w23556937").g.difference(unary_union([p.sea[1], WATER]))
CANAL = Shape(max(shapely.get_parts(CANAL), key=lambda g: g.area), surveyed=True)
add("Canal of Claudius", "Fossa", "water", 46, CANAL, "A short way from the Tiber to the sea, for the barges and against the floods in Rome.", end=112)
add("Trajan's canal", "Fossa Traiana", "water", 112, CANAL,
    "Claudius cut it, whatever its name says: a short way from the Tiber to the sea, for the barges and against the floods in Rome. It made the land between the harbors an island, Isola Sacra. Ships still use it.", ruin=NEVER)
add("Canal to the inner harbor", "", "harbor", 112, ring("12.25400 41.77767 12.25636 41.77817 12.25863 41.77897 12.25889 41.77922 12.25953 41.77838 12.25833 41.77830 12.25689 41.77776 12.25631 41.77754 12.25400 41.77724"), ruin=800)
add("Old dock", "Darsena", "harbor", 46, osm("w419173513"), "A long narrow basin from the time of Claudius, perhaps for the river barges.", ruin=550)
add("Dock canal", "", "harbor", 46, ring("12.25657 41.77649 12.25703 41.77672 12.25871 41.77562 12.25953 41.77473 12.25860 41.77471 12.25840 41.77529"), ruin=550)
add("Imperial palace at the harbor", "Palazzo Imperiale", "palace", 116, Shape(osm("w253875201").g.convex_hull, surveyed=True),
    "Three floors between the two harbors, with a view of every ship that came in. Emperors could stay here on their way across the sea. Most of the time it was probably where the harbor was run from.", ruin=500)
add("Harbor amphitheater", "Amphitheatrum", "show", 210, p.ellipse(12.25795, 41.78185, 43, 38, 30), "A small oval arena inside the palace, found in 2009. What it was for is not known.", ruin=320, qid="Q28978063")
add("Shipyard", "Navalia", "store", 114, rect(12.25904, 41.78221, 240, 58, 29), "A hall 240 meters long and fifteen high, probably to build and repair the warships and to keep them in the winter. Later grain was stored in it.", ruin=500)
add("Severan warehouses", "Horrea", "store", 165, ring("12.25607 41.77907 12.25823 41.77992 12.25884 41.77910 12.25857 41.77899 12.25812 41.77964 12.25651 41.77902 12.25663 41.77884 12.25631 41.77872"), "Rows of rooms around three sides of a yard. The fourth side is open to the canal.", ruin=500)
add("Trajan's warehouses", "Horrea Traiani", "store", 112, ring("12.25483 41.77696 12.25631 41.77750 12.25689 41.77772 12.25717 41.77734 12.25708 41.77730 12.25495 41.77645") | ring("12.25527 41.77604 12.25700 41.77668 12.25655 41.77645 12.25833 41.77530 12.25593 41.77495 12.25567 41.77562 12.25527 41.77590"),
    "Four hundred rooms on several floors. The grain for the city was carried up ramps, stored, and sent up the river on barges when it was needed.", ruin=500)
add("Portico of Claudius", "Porticus", "square", 46, ring("12.25336 41.77647 12.25369 41.77660 12.25460 41.77552 12.25527 41.77590 12.25567 41.77567 12.25453 41.77522 12.25437 41.77501"), "The columns look half finished: smooth pieces sit between rough blocks. It was done on purpose, as on other buildings of Claudius.", ruin=500)
add("Temple of Bacchus", "Aedes Liberi Patris", "temple", 114, rect(12.26647, 41.78157, 30, 18, 60), "At the end of the view from the entrance, next to the wine market, with a colossal statue of Trajan in armor in front.")
add("Warehouse north of the harbor", "Horrea", "store", 200, osm("w253875205"), "", seen=True)
add("Round temple", "Tempio di Portuno", "temple", 200, osm("w1017199098"), "The first diggers thought of Portunus, the god of harbors. Nobody knows whose it was.", seen=True)
add("Basilica of Portus", "Basilica Portuense", "church", 350, osm("w419187002"), "A church built into an older hall. The bishop of Portus was an important man; the first one known by name traveled to a council in Gaul in 314.", ruin=1290)
add("Temple of Isis", "Iseum", "temple", 180, osm("w253875966"), "On the island side of the canal, with baths next to it. Sailors prayed to Isis for a safe crossing.")
add("Baths of Matidia", "Thermae Matidiae", "bath", 150, osm("w1123502396"), "", seen=True)
add("Church of Saint Hippolytus", "Sant'Ippolito", "church", 400, osm("w424667570"), "Over the grave of a martyr who was said to have drowned in a well at Portus. The bell tower is from the Middle Ages.", ruin=NEVER, qid="Q139393641")
add("Cemetery of Isola Sacra", "Necropoli di Porto", "tomb", 100, osm("w253875336"),
    "The dead of Portus, along the road to Ostia: more than a hundred small brick houses for families of traders, midwives, smiths and freed slaves. The poor lie between them, with the neck of a jar sticking out of the ground so that wine could be poured in.", ruin=400, qid="Q6085845")
add("Walls of Portus", "Murus", "wall", 480, line(*points("12.25336 41.77652 12.25420 41.77780 12.25620 41.77922 12.25773 41.77984 12.25673 41.78131 12.25761 41.78183 12.25833 41.78291 12.26033 41.78331 12.26487 41.78321 12.27153 41.78151 12.27220 41.78120 12.27153 41.78061 12.26767 41.77852 12.26553 41.77522 12.25887 41.77501 12.25440 41.77468 12.25336 41.77652")),
    "Drawn tightly around the inner harbor, right behind the warehouses, in the last years of the empire or just after.", ruin=900)

# ── The walls ────────────────────────────────────────────────────────────────
WALL = points("""12.28087 41.75162 12.28346 41.75136 12.28511 41.75113 12.2855 41.75108 12.28605 41.75102 12.2874 41.7509 12.29029 41.75207 12.29154 41.75256 12.29171 41.75279 12.2920 41.75292
    12.2947 41.7540 12.2960 41.7553 12.2965 41.7559 12.29642 41.75637 12.29594 41.75712 12.29575 41.75739 12.29555 41.75766 12.2951 41.7583""")
add("City wall", "Murus", "wall", -58, line(*WALL),
    "Begun when Cicero was consul, in 63 BC, and finished five years later by his enemy Clodius. Not long before, pirates had raided the harbor and burned the ships in it.")
for name, latin, lon, lat, text in [
    ("Porta Romana", "Porta Romana", 12.29575, 41.75739, "The gate of the road to Rome, thirty kilometers away. The marble tablets on it told who had built the walls."),
    ("Porta Laurentina", "Porta Laurentina", 12.29162, 41.75267, ""),
    ("Porta Marina", "Porta Marina", 12.28550, 41.75108, "The gate to the sea. The beach began just behind it; later a whole quarter with baths, villas and inns grew there."),
]:
    add(name, latin, "gate", -58, circle(lon, lat, 6), text)

# ── The rest of what has a name in OpenStreetMap ─────────────────────────────
for id, name, kind, start, text in [
    ("w226402471", "House of the Infant Hercules", "house", 0, ""), ("w375077372", "House of the Yellow Walls", "house", 130, ""), ("w375078505", "House of the Painted Vaults", "house", 125, "Flats, or maybe a hotel. Some of its later guests left drawings and remarks in one of the rooms that point to another line of business."),
    ("w1132338136", "House of Themistocles", "house", 0, "Named after the oldest known portrait of a particular Greek, which was found here."), ("w965035686", "House of the Two Staircases", "house", 0, ""), ("w982097333", "Trapezoidal Building", "store", 0, ""),
    ("w982097497", "House of the Triple Windows", "house", 0, ""), ("w1069678050", "House of Annius", "house", 130, "The owner had it written on his front: Annius is lucky in everything."), ("w1069720695", "House of Bacchus and Ariadne", "house", 125, ""),
    ("w1069797007", "Row houses", "house", 105, "Small houses, all alike, from the time of Trajan."), ("w965035687", "Tavern of Pan", "store", 0, ""), ("w1108115846", "Tavern of Alexander and Helix", "store", 210, "Two famous fighters face each other on the floor, Alexander and Helix. The bar stood right at the gate to the sea."),
    ("w1287532567", "House by the Serapeum", "house", 0, ""), ("w1287529331", "House of the Gorgons", "house", 0, "Two heads of Medusa on the floor, with the words: Avoid the Gorgon."), ("w228049982", "Laundry", "store", 0, "Four large basins to rinse and small ones where slaves trod the cloth."),
    ("w1069679075", "Jar store", "store", 0, "Huge clay jars, sunk into the floor up to the neck so that oil and wine stayed cool."), ("w1270615441", "House of the Jars", "store", 0, "Thirty-five clay jars are buried here up to the neck. Each held around a thousand liters."), ("w952683659", "River warehouse", "store", 0, ""),
    ("w1303982479", "Guild temple with a Mithraeum", "temple", 0, "Begun as the temple of a guild. In the end only its cellar was used, for Mithras."), ("w1069797946", "Baths of Trinacria", "bath", 128, "Named after a mosaic of Sicily as a head with three legs."), ("w950164730", "Baths on the west side", "bath", 130, ""),
    ("w896371517", "Baths of Silenus", "bath", 0, ""), ("w950143357", "Baths by the basilica", "bath", 0, ""), ("w1106017613", "Square of the Lares", "square", 0, "A small square with a round marble altar for the spirits that looked after the neighborhood."), ("w1185806554", "Shrine of the Twins", "temple", 0, "A fine altar stood here, with Mars, Venus, and the twins with the wolf."),
    ("w1132340577", "Shrine of Sabazius", "temple", 0, ""), ("w1065383694", "Mithraeum of Lucretius Menander", "temple", 0, ""), ("w1287550066", "Mithraeum of the Footprint", "temple", 0, ""), ("w982027344", "Large tomb", "tomb", 0, ""),
    ("w131889941", "Temple of the Round Altar", "temple", 0, ""), ("w1123506258", "Temple with four columns", "temple", 0, ""), ("w1132340014", "Republican portico", "square", 0, ""), ("w950196094", "Row of shops", "store", 0, ""), ("w1009198674", "Long shop front", "store", 0, ""),
]:
    italian = re.sub(r"\s*\(.*|^Regio .* - ", "", (p.elements[id].get("tags") or {}).get("name", ""))
    add(name, italian, kind, start or 120, osm(id), text, seen=not start)

# ── After the town ───────────────────────────────────────────────────────────
add("Saint Aurea", "Sancta Aurea", "church", 450, osm("w117809409"),
    "On the grave of a martyr. Monica, the mother of Augustine, died in Ostia in 387 while they waited for a ship home to Africa, and was buried here. Part of her gravestone was found in 1945.", ruin=NEVER)
VILLAGE = "12.30095 41.75995 12.30105 41.7591 12.3013 41.7588 12.3024 41.7588 12.3032 41.7595 12.3024 41.7602"
add("Gregoriopolis", "Gregoriopolis", "wall", 830, Shape(LineString([*ring(VILLAGE).g.exterior.coords])),
    "Pope Gregory IV had this small walled village built against raids from the sea, and the last people of Ostia moved in. In 849 a fleet of the southern Italian towns beat the raiders off this coast, helped by a storm. The prisoners were put to work on the new walls around the Vatican.", ruin=NEVER, wp="Battle of Ostia")
add("Tower of Martin V", "Turris", "monument", 1424, osm("w887789064"), "Put up by the pope to collect a toll from every boat on the river. It is the oldest part of the castle that stands there today.", ruin=NEVER)

# ── Streets ──────────────────────────────────────────────────────────────────
STREET = {
    "Decumanus Maximus": "The main street, laid out as the road from Rome to the beach, more than a kilometer long and nine meters wide. When the town was rebuilt in the second century, it was raised by about a meter.",
    "Cardo Maximus": "From the river past the forum to the gate on the road south.",
    "Via della Foce": "The road to the mouth of the river, older than the town.",
    "Via dei Molini": "",
    "Via di Diana": "",
}
SITE = p._element("r15824763").buffer(4)
PORTUS = p._element("w419163226").buffer(4)
NOT = re.compile("(?i)romagnoli|scavi|castel|mare$|calza|scafa|boacciana|gesualdo|biondi|pasolini|piazza|largo")
pieces = {}
for e in p.streets:
    name = {"Decumano Massimo": "Decumanus Maximus", "Cardo Massimo": "Cardo Maximus"}.get(e["tags"]["name"].replace("’", "'"), e["tags"]["name"].replace("’", "'"))
    if e["type"] == "way" and not NOT.search(name):
        way = LineString(p._path(e["geometry"]))
        if way.intersection(SITE).length > 0.8 * way.length and not way.is_ring:
            pieces.setdefault(name, []).append(way)
corridors = []
for name, lines in sorted(pieces.items()):
    way = unary_union(lines)
    way = linemerge(way) if way.geom_type == "MultiLineString" else way
    corridors.append(way.buffer(5 if "Maximus" in name else 3, cap_style="flat", join_style="mitre"))
    kept = []
    for part in sorted(shapely.get_parts(way), key=lambda g: -g.length):
        rest = part.difference(unary_union([k.buffer(6) for k in kept])) if kept else part
        kept += [g for g in shapely.get_parts(rest) if g.length > 18]
    for part in kept:
        add(name, "modern name" if "Maximus" not in name else name, "street", -300 if "Maximus" in name or name == "Via della Foce" else 100, Shape(part.simplify(0.8), surveyed=True), STREET.get(name, ""), seen=name not in STREET)

# ── How far the houses reached ───────────────────────────────────────────────
SEA = p.sea[1]
BANK = WATER.buffer(14)
INSIDE = Polygon([p.meters(*c) for c in [*WALL, *points("12.2935 41.7583 12.2915 41.7580 12.2880 41.7566 12.2862 41.7556 12.2838 41.7549 12.2808 41.7541 12.2787 41.7533 12.2779 41.7526 12.2787 41.7522")]]).buffer(0)
BEACH = Polygon([p.meters(*c) for c in points("12.2780 41.7528 12.2776 41.7523 12.2804 41.75145 12.2827 41.7507 12.2851 41.7499 12.2866 41.7494 12.2884 41.74885 12.2888 41.7492 12.2876 41.7500 12.2868 41.7510 12.2852 41.7513")])
GAPS = unary_union([*corridors, *(f[-1].g for f in p.features if f[2] == "square")])
early = INSIDE.intersection(CASTRUM.g.buffer(170))
full = unary_union([INSIDE, BEACH]).buffer(8).buffer(-8)
dry = lambda g: g.difference(unary_union([BANK, GAPS, SEA]))
late = INSIDE.intersection(unary_union([Point(p.meters(12.2860, 41.7512)).buffer(330), LineString([p.meters(12.2885, 41.7541), p.meters(12.2957, 41.7574)]).buffer(70)]))
HARBORS = unary_union([f[-1].g for f in p.features if f[2] in ("harbor", "water")])
first = p._element("w22883200").buffer(70).union(ring("12.2533 41.7765 12.2540 41.7748 12.2585 41.7752 12.2650 41.7758 12.2660 41.7780 12.2600 41.7830 12.2562 41.7812 12.2540 41.7776").g)
quays = lambda g: unary_union([g]).difference(unary_union([HARBORS, SEA, OUTER.g]))
p.grain = 0.8
p.extent = [
    (-400, -300, MultiPolygon()),
    (-300, -150, CASTRUM.g.buffer(-3)),
    (-150, -50, dry(early)),
    (-50, 46, dry(full)),
    (46, 112, dry(full).union(quays(ring("12.2533 41.7765 12.2540 41.7748 12.2585 41.7752 12.2582 41.7772 12.2566 41.7780 12.2540 41.7776").g))),
    (112, 450, dry(full).union(quays(first))),
    (450, 650, dry(unary_union([late, BEACH])).union(quays(first))),
    (650, 830, late.intersection(Point(p.meters(12.2870, 41.7530)).buffer(170)).union(quays(first))),
    (830, 1454, ring(VILLAGE).g.buffer(-4)),
]
# the walls of the rooms that have been dug out
rooms = []
for e in p.elements.values():
    t = e.get("tags") or {}
    if t.get("name") or not (t.get("building") == "ruins" or t.get("ruins") == "yes") or t.get("building") in ("temple", "civic"):
        continue
    for g in [e] if e["type"] == "way" else e["members"]:
        path = p._path(g.get("geometry") or [])
        if len(path) > 1 and (LineString(path).within(SITE) or LineString(path).within(PORTUS)):
            rooms.append(LineString(path).simplify(0.2))
p.rooms = 120, 450, rooms

p.label("Isola Sacra", 12.2760, 41.7650, 60)
p.label("Portus", 12.2690, 41.7845, 46)
p.frame = [p.degrees(*c) for c in INSIDE.convex_hull.simplify(20).exterior.coords[:-1]]
p.major = {"Forum", "Capitolium", "Theater", "Square of the Corporations", "Baths of Neptune", "Forum Baths", "Synagogue", "Great warehouses", "Garden Houses", "Baths of Porta Marina", "House of Diana", "Porta Romana", "Gregoriopolis", "The first fort", "Tor Boacciana", "Trajan's harbor", "Harbor of Claudius", "Lighthouse", "Cemetery of Isola Sacra"}
p.write(Shape(WATER))
