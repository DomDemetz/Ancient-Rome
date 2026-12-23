"""
The city plan of Constantinople, from the Greek town of Byzantium to the
morning before the Ottoman conquest. See rome.py for how the table reads.

Left out, `ruin` is 1204: the crusaders sacked the city, stripped its bronze
and lost most of its people, and little of what they broke was mended.

Run: python3 scripts/city-plans/fetch.py constantinople <dir>, then
python3 scripts/city-plans/constantinople.py <dir>   (needs shapely)
"""
from plan import NEVER, Plan, curve, points

p = Plan("constantinople", "Constantinople", center=(28.955, 41.012), years=(-657, 1453), decay=1204)
add, osm, rect, line, poly = p.add, p.osm, p.rect, p.line, p.poly
circle, capsule = p.circle, p.capsule

# ── The shore ────────────────────────────────────────────────────────────────
# The sea walls stood at the water. Today a road and landfill lie in front of
# them on both sides, and the harbors are parks and stations.
MARMARA = points("""28.9203 40.9886 28.9212 40.9883 28.9235 40.9895 28.9254 40.9905 28.9262 40.9914 28.9278 40.9923 28.9286 40.9937 28.9298 40.9946 28.9315 40.9953
    28.9324 40.9972 28.9328 40.9989 28.9346 41.0001 28.9368 41.0010 28.9386 41.0011 28.9400 41.0020 28.9440 41.0027 28.9490 41.0026 28.9545 41.0029 28.9590 41.0028
    28.9640 41.0027 28.9665 41.0024 28.9706 41.0023 28.9722 41.0021 28.9752 41.0022 28.9772 41.0020 28.9798 41.0023 28.9812 41.0030 28.9823 41.0037""")
POINT = points("""28.9836 41.0049 28.9848 41.0056 28.9859 41.0064 28.9864 41.0075 28.9867 41.0084 28.9872 41.0092 28.9877 41.0103 28.9879 41.0115 28.9880 41.0125
    28.9877 41.0137 28.9875 41.0145 28.9871 41.0152 28.9863 41.0160 28.9850 41.0166 28.9830 41.0167 28.9812 41.0165""")
HORN = points("""28.9698 41.0180 28.9684 41.0186 28.9667 41.0195 28.9640 41.0206 28.9622 41.0217 28.9607 41.0234 28.9594 41.0254 28.9580 41.0272 28.9566 41.0285
    28.9535 41.0293 28.9524 41.0303 28.9506 41.0312 28.9496 41.0326 28.9478 41.0338 28.9468 41.0352 28.9462 41.0367 28.9456 41.0379 28.9447 41.0391 28.9434 41.0402""")
PROSPHORION = points("28.9803 41.0163 28.9798 41.0152 28.9782 41.0147 28.9767 41.0151 28.9761 41.0163")
NEORION = points("28.9746 41.0167 28.9741 41.0158 28.9723 41.0156 28.9711 41.0164 28.9708 41.0176")
p.coast((MARMARA + POINT[:9], 420), (POINT[8:] + PROSPHORION + NEORION + HORN, 210))

BAY = poly(*curve("28.9440 41.0029 28.9444 41.0050 28.9462 41.0066 28.9492 41.0076 28.9525 41.0074 28.9546 41.0062 28.9551 41.0045 28.9548 41.0030"))
add("Mouth of the Lycus", "Lykos", "harbor", -657, BAY, "", end=390)
add("Harbor of Theodosius", "Limen Theodosiou", "harbor", 390, BAY,
    "The bay at the mouth of the Lycus, made into the city's largest harbor for the grain ships from Egypt. The river filled it with mud. Diggers for a metro station found 37 ships in it in 2004 and after.", end=1200)
add("Harbor of Julian", "Kontoskalion", "harbor", 362,
    poly(*curve("28.9664 41.0025 28.9660 41.0040 28.9676 41.0050 28.9697 41.0048 28.9707 41.0038 28.9705 41.0024")),
    "Dug by the emperor Julian on the windy side of the city. When it silted up it was dug out again, more than once.", ruin=NEVER, wp="Kontoskalion")

# ── Around Hagia Sophia ──────────────────────────────────────────────────────
add("The Great Church", "Megale Ekklesia", "church", 360, osm("w109862851"),
    "Two churches stood here before the one that stands now. The first burned in a riot in 404, the second in the Nika revolt of 532.", end=532, wp="Hagia Sophia")
add("Hagia Sophia", "Hagia Sophia", "church", 537, osm("w109862851"),
    "Built in under six years by a mathematician and an engineer. The first dome fell in after twenty. The second, with repairs, has been up since 562, and for almost a thousand years no church was larger.", wp="Hagia Sophia")
add("Hagia Irene", "Hagia Eirene", "church", 337, osm("r4742554"),
    "The city's cathedral before Hagia Sophia, and never turned into a mosque: the Ottomans kept weapons in it.", wp="Hagia Irene")
add("Augustaion", "Augoustaion", "square", 330, rect(28.9788, 41.00775, 85, 50, 123),
    "The square between church, palace, senate and hippodrome. Constantine named it after his mother, the Augusta Helena.", wp="Augustaion")
add("Milestone", "Milion", "monument", 330, circle(28.97807, 41.00804, 9),
    "A dome on four arches. Every distance in the empire was measured from it. One pillar still stands in the pavement.", ruin=NEVER, wp="Milion")
add("Column of Justinian", "Stele tou Ioustinianou", "monument", 543, circle(28.97864, 41.00792, 6),
    "The emperor on horseback in bronze, seventy meters up, one hand raised against the east.", ruin=NEVER, wp="Column of Justinian")
ZEUXIPPUS = rect(28.9782, 41.00690, 80, 56, 38)
add("Baths of Zeuxippus", "Zeuxippos", "bath", 196, ZEUXIPPUS,
    "Public baths and an open museum: eighty statues of heroes, poets and gods. All of it burned in 532. Rebuilt, they ended as a prison.", ruin=715, wp="Baths of Zeuxippus")
add("Basilica Cistern", "Basilike Kinsterna", "cistern", 542, osm("w1184924695"),
    "336 columns under a law court, holding water for the palace. Two of them stand on heads of Medusa, one upside down, one on its side.", ruin=NEVER, wp="Basilica Cistern")
add("Hippodrome", "Hippodromos", "show", 203, capsule(28.97512, 41.00562, 440, 118, 218),
    "Chariot races, and the only place where the people could shout at the emperor. In 532 the fans of Blues and Greens rose together, and the army killed some thirty thousand of them in here.", wp="Hippodrome of Constantinople")
add("Obelisk of Theodosius", "Obeliskos", "monument", 390, circle(28.97539, 41.00592, 6),
    "Cut in Egypt some 1,800 years before it came here. The base shows the emperor in his box, watching the races.", ruin=NEVER, wp="Obelisk of Theodosius")
add("Serpent Column", "Trikarenos Ophis", "monument", 330, circle(28.97512, 41.00562, 5),
    "Three bronze snakes from Delphi, cast from the weapons of the Persians beaten at Plataea in 479 BC. Constantine took it. The heads came off around 1700.", ruin=NEVER, wp="Serpent Column")
add("Walled Obelisk", "Kolossos", "monument", 945, circle(28.9748, 41.0054, 6),
    "Stone blocks once covered in gilded bronze, which the crusaders melted down.", ruin=NEVER, wp="Walled Obelisk")
add("Palace of Antiochos", "Palatia ton Antiochou", "palace", 420, osm("w1075801479"),
    "A eunuch's mansion, taken from him by the emperor. Its six-sided hall later became the church of Saint Euphemia.", ruin=NEVER, wp="Palace of Antiochos")
add("Palace of Lausos", "Lauseion", "palace", 420, rect(28.9752, 41.00785, 65, 28, 128),
    "The chamberlain Lausos collected statues here from emptied temples, the Zeus of Olympia among them, one of the seven wonders. All of it burned in 475.", end=475, wp="Palace of Lausus")

# ── The palace of the emperors ───────────────────────────────────────────────
add("Great Palace", "Mega Palation", "palace", 330,
    poly((28.9778, 41.0069), (28.9793, 41.0074), (28.9806, 41.0068), (28.9813, 41.0054), (28.9815, 41.0040), (28.9803, 41.0031), (28.9775, 41.0027), (28.9753, 41.0029), (28.9750, 41.0040), (28.9764, 41.0056)).minus(ZEUXIPPUS),
    "Halls, gardens, churches and barracks on terraces down to the sea, added to by every emperor for eight hundred years. Hardly any of it has been dug out. In 1453 the conqueror is said to have walked through the empty rooms with a verse about spiders.",
    ruin=1261, wp="Great Palace of Constantinople")
add("Bronze Gate", "Chalke", "gate", 330, circle(28.9787, 41.0073, 11),
    "The way into the palace. The picture of Christ above it was taken down in 726 or 730, put back, taken down and put back again.", wp="Chalke")
add("Magnaura", "Magnaura", "palace", 400, rect(28.98036, 41.0060, 45, 28, 123),
    "The throne room for foreign visitors. An envoy of 949 describes a gilded tree with singing birds, lions that roared, and a throne that rose to the ceiling while he lay on the floor.", ruin=1204, wp="Magnaura")
add("Court of the Mosaic", "", "palace", 550, rect(28.9774, 41.0043, 66, 55, 38),
    "The largest piece of the palace ever dug out: a courtyard floor with hunters, a griffin, children herding geese, a man milking a goat.", ruin=1204)
add("Chapel at the Lighthouse", "Theotokos tou Pharou", "church", 769, circle(28.9769, 41.0033, 11),
    "The emperors' relics: the crown of thorns, the lance, wood of the cross. After 1204 the crown was pawned to Venice and bought by the king of France.", ruin=1204, wp="Church of the Virgin of the Pharos")
add("New Church", "Nea Ekklesia", "church", 880, rect(28.9790, 41.0039, 38, 32, 123),
    "Five domes, built by an emperor who had begun as a stable boy and murdered his way up. Ottoman gunpowder stored in it blew up in 1490.", wp="Nea Ekklesia")
add("Bucoleon Palace", "Boukoleon", "palace", 440, osm("w1184851395"),
    "The palace on the sea wall, with its own small harbor. The name comes from a statue at the landing, a lion fighting a bull.", ruin=1261, wp="Boukoleon Palace")
add("Saints Sergius and Bacchus", "Hagioi Sergios kai Bakchos", "church", 536, osm("w303179753"),
    "Built by Justinian next to the house where he had lived before he was emperor.", wp="Little Hagia Sophia")

# ── The old town and the point ───────────────────────────────────────────────
add("Column of the Goths", "", "monument", 270, circle(28.98544, 41.0145, 5),
    "\"To Fortune, who returned because the Goths were beaten.\" Older than Constantinople, and nobody knows for sure which emperor put it up.", ruin=NEVER, wp="Column of the Goths")
add("Hodegetria", "Mone ton Hodegon", "church", 450, circle(28.98503, 41.00903, 14),
    "Its picture of Mary was said to be painted by Saint Luke. In a siege it was carried around on the walls.", wp="Hodegon Monastery")
add("Mangana", "Mangana", "palace", 1045, rect(28.9864, 41.0110, 60, 40, 20),
    "A palace, a monastery and a law school on top of the old arsenal, built by Constantine IX. People said he only wanted to be near his mistress, who lived next door.", ruin=1300, wp="Mangana (Constantinople)")

# ── Along the main street ────────────────────────────────────────────────────
add("Forum of Constantine", "Phoros Konstantinou", "square", 330, circle(28.9713, 41.00861, 70),
    "A round square just outside the gate of the old town, two storeys of columns around it.", wp="Forum of Constantine")
add("Column of Constantine", "Stele tou Konstantinou", "monument", 330, circle(28.9713, 41.00861, 7),
    "On top stood the emperor as the sun god. A storm threw him down in 1106, and a cross took his place.", ruin=NEVER, wp="Column of Constantine")
add("Cistern of Philoxenos", "Kinsterna Philoxenou", "cistern", 425, rect(28.9743, 41.0075, 66, 56, 128),
    "224 columns, each two shafts tall. Its Turkish name means a thousand and one.", ruin=NEVER, wp="Cistern of Philoxenos")
add("Cistern of Theodosius", "Kinsterna Theodosiou", "cistern", 440, osm("w1154702450"), "", ruin=NEVER, wp="Theodosius Cistern")
add("Forum of Theodosius", "Phoros Tauros", "square", 393, rect(28.9640, 41.01035, 190, 140, 98),
    "The largest square of the city, modeled on Trajan's Forum in Rome. Theodosius came from Spain, like Trajan, and liked the comparison.", wp="Forum of Theodosius")
add("Column of Theodosius", "Stele tou Theodosiou", "monument", 386, circle(28.9640, 41.01045, 6),
    "In 1204 the crusaders threw an emperor off the top.", ruin=NEVER, wp="Column of Theodosius")
add("Philadelphion", "Philadelphion", "square", 330, rect(28.9580, 41.0122, 70, 45, 120),
    "Two pairs of emperors in porphyry embraced each other here. Since 1204 they have stood on a corner of Saint Mark's in Venice, less one foot, which was found in Istanbul.", wp="Philadelphion")
add("Myrelaion", "Myrelaion", "church", 922, osm("w198768798"),
    "The private church of Romanos I, an admiral who made himself emperor and was buried here instead of with the others.", wp="Bodrum Mosque")
add("Forum of the Ox", "Phoros tou Boos", "square", 330, rect(28.9524, 41.0098, 100, 70, 98),
    "A bronze ox head from Pergamon stood here, large and hollow. People are said to have been burned in it.", wp="Forum of the Ox")
add("Forum of Arcadius", "Xerolophos", "square", 403, rect(28.9431, 41.0078, 90, 75, 70),
    "The last of the squares on the way to the Golden Gate.", wp="Forum of Arcadius")
add("Column of Arcadius", "Stele tou Arkadiou", "monument", 408, circle(28.9431, 41.0078, 6),
    "Reliefs of the war against the Goths wound around it, as on Trajan's in Rome. The base still stands between two houses.", ruin=NEVER, wp="Column of Arcadius")

# ── The hills in the middle ──────────────────────────────────────────────────
add("Holy Apostles", "Hagioi Apostoloi", "church", 370, rect(28.9497, 41.0197, 78, 26, 123) | rect(28.9497, 41.0197, 64, 26, 33),
    "The emperors were buried here from Constantine to 1028. The crusaders broke open the graves. Saint Mark's in Venice is modeled on it.", wp="Church of the Holy Apostles")
add("Saint Polyeuctus", "Hagios Polyeuktos", "church", 527, rect(28.9531, 41.0141, 52, 52, 116),
    "The princess Anicia Juliana built the largest church in the city and had a poem carved around it, in letters the emperor could not miss. Justinian answered with Hagia Sophia.", ruin=1100, wp="Church of St. Polyeuctus")
add("Column of Marcian", "Stele tou Markianou", "monument", 452, circle(28.9502, 41.0154, 5), "", ruin=NEVER, wp="Column of Marcian")
add("Christ Pantokrator", "Mone tou Pantokratoros", "church", 1136, osm("w137519649"),
    "Three churches side by side, an emperor's tomb, and a hospital of fifty beds with its own rules for how often the doctors came round.", wp="Zeyrek Mosque")
add("Theotokos Kyriotissa", "Theotokos he Kyriotissa", "church", 1197, osm("w110314231"),
    "While the crusaders held the city, somebody painted the life of Saint Francis on a wall here, within a generation of his death.", wp="Kalenderhane Mosque")
add("Christ Pantepoptes", "Christos ho Pantepoptes", "church", 1087, osm("w525963959"),
    "Founded by the mother of Alexios I. From its terrace the last emperor before the sack watched the crusaders' ships come in.", wp="Eski Imaret Mosque")
add("Saint Theodore", "Hagios Theodoros", "church", 1100, osm("w111002436"), "", wp="Vefa Kilise Mosque")
add("Saint Theodosia", "Hagia Theodosia", "church", 1100, osm("w330645373"),
    "On 29 May her church was hung with roses for her feast. In 1453 that was the day the city fell.", wp="Gül Mosque")
add("Monastery of Lips", "Mone tou Libos", "church", 908, osm("w329095050"),
    "Founded by an admiral. After 1282 the empress Theodora added a second church, as a tomb for the last dynasty.", wp="Fenari Isa Mosque")
add("Cistern of Aspar", "Kinsterna tou Asparos", "cistern", 459, rect(28.9500, 41.02595, 152, 152, 40),
    "An open basin, 152 meters on each side. Later a garden village lay at the bottom of it.", wp="Cistern of Aspar", ruin=1000)
add("Cistern of Aetius", "Kinsterna tou Aetiou", "cistern", 421, rect(28.93925, 41.0277, 244, 85, 131),
    "Another open basin. Later a vegetable garden, then a football ground.", wp="Cistern of Aetius", ruin=1000)
add("Cistern of Mocius", "Kinsterna tou Mokiou", "cistern", 500, osm("w315745066"),
    "The largest of the open basins. Later a garden.", wp="Cistern of Mocius", ruin=900)

# ── Along the land walls ─────────────────────────────────────────────────────
add("Stoudios Monastery", "Mone tou Stoudiou", "church", 462, osm("w331050716"),
    "The oldest church in the city of which much is left. Its monks copied books by strict rules. Their abbot Theodore was banished three times for disagreeing with emperors.", wp="Monastery of Stoudios")
add("Saint Andrew", "Hagios Andreas en te Krisei", "church", 550, rect(28.9286, 41.0034, 28, 22, 110), "", wp="Koca Mustafa Pasha Mosque")
add("Chora Church", "Mone tes Choras", "church", 1080, osm("r7614527"),
    "Theodore Metochites, the second man in the state, paid for its mosaics around 1315 and appears in one with a very large hat. Later he lost everything and died here as a monk.", wp="Chora Church")
add("Theotokos Pammakaristos", "Theotokos he Pammakaristos", "church", 1100, osm("w136456159"), "", wp="Pammakaristos Church")
add("Saint John in Trullo", "Hagios Ioannes en to Troullo", "church", 1100, osm("w329234516"), "", wp="Hirami Ahmet Pasha Mosque")
add("Saint Mary of the Mongols", "Theotokos Panagiotissa", "church", 1281, osm("w261825033"),
    "Founded by an emperor's daughter who had been married to the khan of Persia. The only church from before 1453 that has always stayed a church.", wp="Church of Saint Mary of the Mongols")
add("Church of Blachernae", "Theotokos ton Blachernon", "church", 452, osm("w1115488854").grow(9),
    "It kept a robe of Mary. When the Rus attacked in 860 it was dipped into the sea, and a storm came up. In 1434 boys hunting pigeons on the roof burned it down.", end=1434, wp="Church of St. Mary of Blachernae (Istanbul)")
add("Palace of Blachernae", "Palation ton Blachernon", "palace", 1081,
    poly((28.9398, 41.0376), (28.9409, 41.0381), (28.9417, 41.0388), (28.9426, 41.0384), (28.9424, 41.0371), (28.9411, 41.0362), (28.9398, 41.0363)),
    "The emperors moved here from the old palace, closer to the walls and to the hunting.", ruin=NEVER, wp="Palace of Blachernae")
add("Prison of Anemas", "Phylake tou Anema", "palace", 1110, rect(28.94083, 41.03848, 60, 16, 40),
    "Named after its first prisoner. Four emperors sat in it later.", ruin=NEVER, wp="Prison of Anemas")
add("Palace of the Porphyrogenitus", "Palation tou Porphyrogennetou", "palace", 1290, osm("r21597522"),
    "The best kept of the emperors' palaces.", ruin=NEVER, wp="Palace of the Porphyrogenitus")

# ── Across the Golden Horn ───────────────────────────────────────────────────
add("Galata Tower", "Christea Turris", "monument", 1348, osm("w23236783"),
    "Built by the Genoese, who had a town of their own across the water and paid no customs to the emperor.", ruin=NEVER, wp="Galata Tower")
add("San Domenico", "San Paolo e San Domenico", "church", 1325, osm("w175518809"),
    "A Gothic church with a bell tower, which is a minaret now.", wp="Arap Mosque")

# ── Walls ────────────────────────────────────────────────────────────────────
LAND = p.trace("İstanbul Surları|Theodosian Wall", 40, [
    (28.9208, 40.9886), (28.9201, 40.9890), (28.9206, 40.9905), (28.9218, 40.9917), (28.9226, 40.9925), (28.9223, 40.9937), (28.9217, 40.9947), (28.9213, 40.9970),
    (28.9208, 40.9990), (28.9205, 41.0000), (28.9209, 41.0020), (28.9214, 41.0045), (28.9218, 41.0062), (28.9222, 41.0080), (28.9226, 41.0085), (28.9225, 41.0110),
    (28.9221, 41.0140), (28.9224, 41.0155), (28.9231, 41.0170), (28.9244, 41.0192), (28.9255, 41.0208), (28.9273, 41.0225), (28.9291, 41.0241), (28.9310, 41.0259),
    (28.9325, 41.0274), (28.9343, 41.0288), (28.9350, 41.0297), (28.9357, 41.0309), (28.9361, 41.0313), (28.9380, 41.0323), (28.9397, 41.0331), (28.9404, 41.0338)])
BLACHERNAE = p.trace("İstanbul Surları|Theodosian Wall", 30, [
    (28.9404, 41.0338), (28.9404, 41.0345), (28.9396, 41.0347), (28.9391, 41.0350), (28.9393, 41.0357), (28.9395, 41.0366), (28.9392, 41.0374), (28.9394, 41.0379),
    (28.9405, 41.0382), (28.9413, 41.0389), (28.9417, 41.0397), (28.9425, 41.0398), (28.9434, 41.0401)])
add("Theodosian Walls", "Theodosiana Teiche", "wall", 413, line(*LAND),
    "An inner wall twelve meters high with 96 towers, a second wall, a moat. For a thousand years nobody broke through them, until cannon did.", ruin=NEVER, wp="Walls of Constantinople")
add("Blachernae Walls", "Teiche ton Blachernon", "wall", 627, line(*BLACHERNAE),
    "A single wall without a moat, pulled around the church and the palace in several goes. Attackers noticed.", ruin=NEVER, wp="Walls of Constantinople")
SEAWALL = p.inland([MARMARA[1], *MARMARA[2:], *POINT, (28.9800, 41.0145), (28.9782, 41.0140), (28.9764, 41.0144), (28.9750, 41.0152), (28.9738, 41.0151), (28.9720, 41.0149), (28.9704, 41.0157), (28.9700, 41.0171), *HORN], 14)
add("Sea Walls", "Paralia Teiche", "wall", 439, line(*SEAWALL),
    "One line was enough here: the currents kept ships off, and a chain closed the harbor. The Venetians got over it in 1204, from the masts of their galleys.", ruin=NEVER, wp="Walls of Constantinople")
GREEK = [(28.9761, 41.0161), (28.9764, 41.0138), (28.9769, 41.0110), (28.9775, 41.0085), (28.9785, 41.0078), (28.9805, 41.0078), (28.9826, 41.0088), (28.9850, 41.0100), (28.9876, 41.0108)]
add("Walls of Byzantium", "", "wall", -479, line(*GREEK),
    "The Greek town behind them held out against Septimius Severus for almost three years, at the end by throwing bronze statues. He took it in 196 and had the walls torn down.", end=196)
SEVERAN = [(28.9743, 41.0160), (28.9722, 41.0135), (28.9708, 41.0106), (28.9723, 41.0086), (28.9723, 41.0060), (28.9726, 41.0043), (28.9738, 41.0036), (28.9756, 41.0040), (28.9778, 41.0052), (28.9806, 41.0062), (28.9836, 41.0072), (28.9868, 41.0084)]
add("Wall of Severus", "", "wall", 200, line(*SEVERAN),
    "Severus thought better of it and gave the town a new wall, a few hundred meters further out. Constantine's city left it behind.", ruin=330, end=500)
NEW = [(28.9594, 41.0252), (28.9560, 41.0252), (28.9525, 41.0240), (28.9480, 41.0225), (28.9447, 41.0190), (28.9425, 41.0140), (28.9395, 41.0090), (28.9372, 41.0050), (28.9369, 41.0012)]
add("Wall of Constantine", "Teichos tou Konstantinou", "wall", 328, line(*NEW),
    "The story goes that Constantine walked the line himself, spear in hand. Within eighty years the city had outgrown it. Pieces stood for centuries, but almost nothing is left today, so this course is a good guess.", ruin=867, wp="Walls of Constantinople")
add("Walls of Galata", "", "wall", 1304, line((28.9677, 41.0245), (28.9689, 41.0256), (28.9702, 41.0264), (28.9721, 41.0262), (28.9741, 41.0257), (28.9762, 41.0262), (28.9786, 41.0252), (28.9796, 41.0236)),
    "The treaty said the Genoese could have a ditch. They built a wall, and then a larger one.", ruin=NEVER)
add("Harbor chain", "Halysis", "chain", 717, line((28.9806, 41.0167), (28.9790, 41.0195), (28.9777, 41.0222)),
    "Iron links on floats from shore to shore. In 1453 it held. Mehmed had some seventy ships dragged over the hill behind Galata on greased logs instead.", ruin=NEVER)

for name, greek, start, at, text in [
    ("Golden Gate", "Chryseia Pyle", 390, (28.9226, 40.9930), "A triumphal arch with gilded doors, for emperors coming home from a won war. When there were no more of those, it was walled up."),
    ("Gate of the Spring", "Pyle tes Peges", 413, (28.9217, 41.0060), "On 25 July 1261 a few hundred men of the exiled emperor crept in here at night. The Latin emperor fled, leaving his crown behind."),
    ("Gate of Rhegion", "Pyle tou Rhegiou", 413, (28.9220, 41.0141), "The inscriptions tell of 447, when an earthquake had opened the walls and Attila was on his way. The racing fans rebuilt them in sixty days."),
    ("Gate of Saint Romanus", "Pyle tou Hagiou Romanou", 413, (28.9262, 41.0216), "The low ground by the river was the weak spot. Here Mehmed set up his largest cannon in 1453, and here the last emperor was last seen."),
    ("Gate of Charisius", "Pyle tou Charisiou", 413, (28.9349, 41.0294), "The highest point of the city. Mehmed rode in through it on the afternoon of 29 May 1453."),
    ("Kerkoporta", "Kerkoporta", 413, (28.9401, 41.0334), "By one account somebody forgot to lock this small door on the last morning, and fifty Ottoman soldiers got in."),
]:
    add(name, greek, "gate", start, circle(*at, 10), text, ruin=NEVER, wp="Walls of Constantinople")

# ── Water and streets ────────────────────────────────────────────────────────
add("Aqueduct of Valens", "Agogos tou Hydatos", "aqueduct", 373,
    line((28.9345, 41.0296), (28.9395, 41.0268), (28.9450, 41.0228), (28.9495, 41.0194), (28.95235, 41.0177), (28.9581, 41.0146), (28.9612, 41.0130), (28.9632, 41.0118)),
    "The last piece of a line that brought water from springs more than a hundred kilometers away. Of its arches 921 meters still stand, with a boulevard running under them.", ruin=NEVER, wp="Aqueduct of Valens")
for name, start, names, way in [
    ("Mese", 330, "Divanyolu Caddesi|Yeniçeriler Caddesi|Ordu Caddesi", [(28.9779, 41.0080), (28.9745, 41.0083), (28.9713, 41.0086), (28.9672, 41.0091), (28.9640, 41.0096), (28.9595, 41.0098), (28.9524, 41.0098)]),
    ("Mese", 330, "Cerrahpa.a Caddesi|Koca Mustafapaşa Caddesi|İmrahor İlyasbey Caddesi", [(28.9524, 41.0098), (28.9490, 41.0094), (28.9450, 41.0081), (28.9431, 41.0076), (28.9372, 41.0053), (28.9330, 41.0018), (28.9296, 40.9980), (28.9262, 40.9950), (28.9226, 40.9930), (28.9170, 40.9912), (28.9133, 40.9900)]),
    ("Road to Charisius", 330, "Şehzadebaşı Caddesi|Macar Kardeşler Caddesi|Vezneciler Caddesi|Fevzipaşa Caddesi", [(28.9612, 41.0098), (28.9603, 41.0116), (28.9569, 41.0134), (28.9546, 41.0147), (28.9499, 41.0174), (28.9470, 41.0206), (28.9420, 41.0243), (28.9380, 41.0270), (28.9349, 41.0294), (28.9344, 41.0307)]),
    ("Long Portico", 330, "Uzunçarşı Caddesi.*", [(28.9668, 41.0092), (28.9674, 41.0130), (28.9676, 41.0158), (28.9684, 41.0178)]),
    ("Road to the Gate of Romanus", 413, "Turgut Özal Millet Caddesi", [(28.9524, 41.0098), (28.9480, 41.0118), (28.9420, 41.0142), (28.9340, 41.0177), (28.9262, 41.0216)]),
]:
    add(name, {"Mese": "Mese Hodos", "Long Portico": "Makros Embolos"}.get(name, ""), "street", start, line(*p.trace(names, 45, way, streets=True)),
        "The middle street, lined with porticoes and shops from the palace to the Golden Gate. Every triumph came down it." if name == "Mese" else "", ruin=NEVER, wp="Mese (Constantinople)" if name == "Mese" else None)

# Outside this line the long-distance roads run; inside, the streets above.
p.frame = [(28.9133, 40.9900), (28.9200, 41.0140), (28.9344, 41.0307), (28.9385, 41.0420), (28.9640, 41.0330), (28.9730, 41.0230), (28.9900, 41.0190), (28.9925, 41.0080), (28.9850, 40.9990), (28.9400, 40.9970), (28.9250, 40.9850)]

# ── How far the houses reached ───────────────────────────────────────────────
EAST = [*POINT, *PROSPHORION, *NEORION]
TOWN = [*GREEK, *(c for c in EAST if c[1] > 41.0108 and c[0] > 28.9762)]
OLDTOWN = [*SEVERAN, *(c for c in EAST if c[1] > 41.0084 and c[0] > 28.9743)]
INSIDE = [*NEW, *(c for c in MARMARA if c[0] > 28.937), *EAST, *(c for c in HORN if c[0] > 28.9595)]
ALL = [*LAND, *BLACHERNAE, *HORN[::-1], *EAST[::-1], *MARMARA[::-1]]
GALATA = curve("28.9677 41.0243 28.9690 41.0257 28.9720 41.0262 28.9760 41.0262 28.9796 41.0240 28.9770 41.0225 28.9720 41.0228")
for start, end, *rings in [
    (-657, 200, TOWN),
    (200, 330, OLDTOWN),
    (330, 413, INSIDE),
    (413, 750, ALL),
    (750, 950, INSIDE),
    (950, 1204, ALL, curve("28.9690 41.0240 28.9700 41.0250 28.9760 41.0248 28.9780 41.0232 28.9740 41.0226")),
    (1204, 1454, curve("28.9730 41.0030 28.9760 41.0070 28.9800 41.0100 28.9790 41.0140 28.9740 41.0150 28.9690 41.0175 28.9630 41.0205 28.9600 41.0235 28.9560 41.0275 28.9500 41.0305 28.9460 41.0360 28.9430 41.0395 28.9405 41.0378 28.9408 41.0340 28.9440 41.0310 28.9510 41.0240 28.9560 41.0190 28.9630 41.0140 28.9690 41.0090"),
     curve("28.9275 40.9945 28.9310 40.9960 28.9320 40.9990 28.9290 41.0000 28.9262 40.9975"), curve("28.9470 41.0190 28.9500 41.0215 28.9530 41.0195 28.9505 41.0170"), GALATA),
]:
    p.settled(start, end, *rings)

p.major = {"Hagia Sophia", "Hippodrome", "Great Palace", "Forum of Theodosius", "Holy Apostles", "Golden Gate", "Forum of Constantine", "Galata Tower",
           "Harbor of Theodosius", "Palace of Blachernae", "Chora Church"}

# ── Names on the ground ──────────────────────────────────────────────────────
for name, lon, lat, *years in [
    ("Byzantium", 28.9806, 41.0112, -657, 330), ("Acropolis", 28.9842, 41.0126, -657), ("Golden Horn", 28.9612, 41.0268, -657), ("Propontis", 28.9620, 40.9985, -657),
    ("Blachernae", 28.9432, 41.0368, 400), ("Xerolophos", 28.9395, 41.0045, 400), ("Lycus", 28.9400, 41.0165, -657), ("Sycae", 28.9745, 41.0243, -30, 1000), ("Galata", 28.9745, 41.0243, 1000),
    ("Psamathia", 28.9335, 41.0005, 330), ("Petrion", 28.9535, 41.0270, 400), ("Deuteron", 28.9330, 41.0225, 413),
    ("Venetians", 28.9672, 41.0168, 1082, 1204), ("Pisans", 28.9733, 41.0136, 1111, 1204), ("Genoese", 28.9780, 41.0132, 1155, 1204),
]:
    p.label(name, lon, lat, *years)

p.write()
