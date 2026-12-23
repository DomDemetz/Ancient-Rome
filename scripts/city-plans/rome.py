"""
The city plan of Rome: what stood where, and when.

shape   osm(...)   the surveyed outline of the remains, from OpenStreetMap
        others     drawn from the published dimensions where little or nothing
                   is left above ground; the app says so
start   when it was built (or first built on this spot)
ruin    when it fell out of use and into decay. Left out: 550, when the
        aqueducts were cut, the games had ended and the city had shrunk to a
        fraction of itself. NEVER for what stayed in use or stands; the
        churches did
end     when it was gone

Run: python3 scripts/city-plans/fetch.py rome <dir>, then python3 scripts/city-plans/rome.py <dir>
(needs shapely)
"""
from plan import NEVER, Plan, curve, points

p = Plan("rome", "Rome", center=(12.4855, 41.8925), years=(-1000, 1453), decay=550)
add, osm, rect, line, poly = p.add, p.osm, p.rect, p.line, p.poly
circle, ellipse, capsule, theater = p.circle, p.ellipse, p.capsule, p.theater


# ── The Forum ────────────────────────────────────────────────────────────────
add("Roman Forum", "Forum Romanum", "square", -600, osm("r1849832"),
    "The old marketplace, drained in the time of the kings. Elections, trials, funerals and politics happened here before they moved into larger rooms.", ruin=650, wp="Roman Forum")
add("Temple of Saturn", "Aedes Saturni", "temple", -497, osm("r1849835"),
    "The state treasury lay in its basement. The eight columns still standing come from a repair after a fire in the 4th century.", wp="Temple of Saturn")
add("Temple of Castor and Pollux", "Aedes Castoris", "temple", -484, osm("r1842061"),
    "Vowed after a battle in which two young horsemen were said to have fought for Rome. Its podium held a bank and an office for weights.", wp="Temple of Castor and Pollux")
add("Temple of Concord", "Aedes Concordiae", "temple", -121, osm("r1767601"),
    "Built by the consul Opimius after he had Gaius Gracchus and three thousand others killed. Somebody wrote on it that a work of discord had made a temple of concord.", wp="Temple of Concord")
add("Temple of Vespasian and Titus", "Templum Vespasiani", "temple", 87, osm("r1767603"),
    "Three columns of it stand. Vespasian's last joke, according to Suetonius, was that he felt himself turning into a god.", wp="Temple of Vespasian and Titus")
add("Temple of the Deified Caesar", "Aedes Divi Iulii", "temple", -29, osm("w131451819"),
    "Stands where Caesar's body was burned. Flowers are still laid here in March.", wp="Temple of Caesar")
add("Temple of Antoninus and Faustina", "Templum Faustinae", "temple", 141, osm("r1841090"),
    "The emperor built it for his wife and then joined her in it. A church since the Middle Ages, which is why it stands.", ruin=NEVER, wp="Temple of Antoninus and Faustina")
add("Temple of Vesta", "Aedes Vestae", "temple", -650, osm("r1842062"),
    "A round building with a fire in it that was not allowed to go out. Theodosius had it put out in 394.", ruin=394, wp="Temple of Vesta")
add("House of the Vestals", "Atrium Vestae", "house", -650, osm("r1842058"),
    "Six priestesses lived here, chosen as children and bound for thirty years. The house you see was rebuilt after the fire of 64.", ruin=394, wp="House of the Vestals")
add("Regia", "Regia", "civic", -600, osm("r1765429"),
    "By tradition the house of King Numa; later the office of the chief priest, where Caesar worked.", wp="Regia")
add("Basilica Aemilia", "Basilica Paulli", "basilica", -179, osm("r1766532"),
    "A hall for law and money. Coins melted into its floor in a fire, probably when the Goths took the city in 410.", ruin=410, wp="Basilica Aemilia")
add("Basilica Julia", "Basilica Iulia", "basilica", -46, osm("w131451564"),
    "Four courts could sit in it at once. People scratched board games into the steps while they waited.", wp="Basilica Julia")
add("Senate House", "Curia Iulia", "civic", -29, osm("r1841079"),
    "Begun by Caesar, rebuilt by Diocletian after a fire in 283. Around 630 it became a church and so kept its roof.", ruin=NEVER, wp="Curia Julia")
add("Old Senate House", "Curia Hostilia", "civic", -640, rect(12.48525, 41.89325, 28, 20, 40),
    "The first house of the Senate. In 52 BC a crowd burned it down as a funeral pyre for the politician Clodius.", end=-52, wp="Curia Hostilia")
add("Speakers' Platform", "Rostra", "civic", -44, osm("r13357829"),
    "Named for the bronze rams of captured ships fixed to its front. Cicero's head and hands were nailed up here in 43 BC.", wp="Rostra")
add("Arch of Septimius Severus", "Arcus Septimii Severi", "monument", 203, osm("w49824161"),
    "For victories over the Parthians. The name of his son Geta was chiseled off after his brother had him murdered.", ruin=NEVER, wp="Arch of Septimius Severus")
add("Arch of Augustus", "Arcus Augusti", "monument", -29, osm("r1841077"),
    "Set up for the victory at Actium, and again for the standards the Parthians gave back. Only its footing is left.", wp="Arch of Augustus, Rome")
add("Column of Phocas", "Columna Phocatis", "monument", 608, osm("w131451776"),
    "The last monument put up in the Forum, for one of the worst emperors Constantinople ever had.", ruin=NEVER, wp="Column of Phocas")
add("Records Office", "Tabularium", "civic", -78, rect(12.48330, 41.89318, 74, 42, 37),
    "Closed the Forum toward the Capitol. The medieval city hall stands on its arches to this day.", ruin=NEVER, wp="Tabularium")
add("Arch of Titus", "Arcus Titi", "monument", 81, osm("w23913953"),
    "Inside, Roman soldiers carry the menorah out of the Temple in Jerusalem.", ruin=NEVER, wp="Arch of Titus")
add("Temple of Romulus", "Templum Romuli", "temple", 307, osm("r1841089"),
    "Perhaps for the son of Maxentius who died young. Its bronze doors still turn in the old lock.", ruin=NEVER, wp="Temple of Romulus")
add("Basilica of Maxentius", "Basilica Nova", "basilica", 312, osm("r1841078"),
    "Begun by Maxentius, finished by the man who beat him. The vaults were 35 meters high; three of them stand.", wp="Basilica of Maxentius")
add("Temple of Venus and Roma", "Templum Veneris et Romae", "temple", 135, osm("r1841091"),
    "Hadrian drew it himself. The architect Apollodorus remarked that the seated goddesses would hit their heads if they got up.", wp="Temple of Venus and Roma")
add("Storehouses of Agrippa", "Horrea Agrippiana", "store", -20, osm("r13426221"),
    "Shops and grain stores behind the Forum, probably for cloth dealers.")
add("Santa Maria Antiqua", "Santa Maria Antiqua", "church", 550, rect(12.48558, 41.891, 30, 22, 128),
    "A church set into a hall of the palace. An earthquake buried it in 847 with its paintings on the walls.", end=847, wp="Santa Maria Antiqua")

# ── The fora of the emperors ─────────────────────────────────────────────────
NERVA = rect(12.4866, 41.89335, 135, 42, 48).minus(osm("r1899638")).minus(osm("r1766532"))
add("Forum of Caesar", "Forum Iulium", "square", -46, osm("r1841081"),
    "The land alone cost him a hundred million sesterces. He paid with the loot of Gaul.", wp="Forum of Caesar")
add("Temple of Venus Genetrix", "Aedes Veneris Genetricis", "temple", -46, osm("r1809171"),
    "Venus, from whom Caesar's family said it descended. He put a golden statue of Cleopatra next to her.", wp="Temple of Venus Genetrix")
add("Forum of Augustus", "Forum Augustum", "square", -2, osm("r1899638"),
    "The high wall at the back kept out the fires of the Subura. An owner refused to sell, and the corner is still crooked.", wp="Forum of Augustus")
add("Temple of Mars the Avenger", "Templum Martis Ultoris", "temple", -2, osm("r13353050"),
    "Vowed before the battle against Caesar's murderers and finished forty years later.", wp="Temple of Mars Ultor")
add("Forum of Nerva", "Forum Transitorium", "square", 97, NERVA,
    "A narrow leftover between the other squares that Domitian built and Nerva opened.", wp="Forum of Nerva")
add("Temple of Peace", "Templum Pacis", "square", 75, rect(12.48721, 41.89285, 125, 108, 48).minus(NERVA).minus(osm("r1766532")),
    "A garden with a temple, paid for by the war in Judaea and hung with its treasures. A marble map of the whole city, 18 by 13 meters, covered one wall later.", wp="Temple of Peace, Rome")
add("Forum of Trajan", "Forum Traiani", "square", 112, osm("r1754380"),
    "The largest of them, cut out of the hill and paid for with Dacian gold. When Constantius II first saw it in 357, he gave up the idea of building anything like it.", wp="Trajan's Forum")
add("Basilica Ulpia", "Basilica Ulpia", "basilica", 112, osm("r2051623"),
    "Trajan's law court, 170 meters long, with a roof of gilded bronze.", wp="Basilica Ulpia")
add("Trajan's Column", "Columna Traiani", "monument", 113, osm("r3376015"),
    "Two hundred meters of carved war wind around it. The emperor's ashes lay in the base.", ruin=NEVER, wp="Trajan's Column")
add("Trajan's Markets", "Mercatus Traiani", "store", 110, osm("r13353039", "r13353038"),
    "Six floors of offices and shops that hold up the cut hillside.", wp="Trajan's Market")
add("Militia Tower", "Torre delle Milizie", "monument", 1200, osm("r13427102"),
    "A family fortress of the Middle Ages. It has leaned since the earthquake of 1349.", ruin=NEVER, wp="Torre delle Milizie")

# ── The Capitol ──────────────────────────────────────────────────────────────
add("Temple of Jupiter Best and Greatest", "Aedes Iovis Optimi Maximi", "temple", -509, rect(12.48185, 41.89222, 62, 54, 152),
    "The most important temple of the state. Every triumph ended here. It burned down three times and was rebuilt more richly each time.", wp="Temple of Jupiter Optimus Maximus")
add("Temple of Juno Moneta", "Aedes Iunonis Monetae", "temple", -344, rect(12.48335, 41.89385, 40, 24, 125),
    "The mint was next door, and the word money comes from her name. The exact spot is not known; a church stands on the hilltop.", wp="Temple of Juno Moneta")
add("Santa Maria in Aracoeli", "Sancta Maria in Capitolio", "church", 700, rect(12.4834, 41.8939, 62, 30, 125),
    "The church of the city government in the Middle Ages, on the old citadel.", wp="Santa Maria in Aracoeli")
add("Apartment block", "Insula", "house", 110, osm("w125226020"),
    "Shops below, rooms above, getting smaller with every floor. Most Romans lived like this, a few hundred to a house.", wp="Insula dell'Ara Coeli")

# ── The Palatine ─────────────────────────────────────────────────────────────
add("Huts of the first settlers", "Casa Romuli", "house", -900, osm("r1805341"),
    "Post holes of Iron Age huts. The Romans kept one repaired for centuries and said it had been Romulus's.", wp="Hut of Romulus")
add("Temple of the Great Mother", "Aedes Magnae Matris", "temple", -191, osm("r1860921"),
    "The goddess came from Asia Minor as a black stone, brought in on the advice of an oracle in the war against Hannibal.", wp="Temple of Cybele (Palatine)")
add("House of Augustus", "Domus Augusti", "house", -36, osm("w132581385"),
    "Suetonius says he slept in the same small bedroom for forty years.", wp="House of Augustus")
add("House of Livia", "Domus Liviae", "house", -40, osm("r1860919"),
    "Known by a water pipe with her name on it. The painted walls are still there.")
add("Temple of Apollo on the Palatine", "Templum Apollinis Palatini", "temple", -28, osm("w132881964"),
    "Built next to Augustus's house, with a Greek and a Latin library.", wp="Temple of Apollo Palatinus")
add("Palace of Tiberius", "Domus Tiberiana", "palace", 54, osm("r1860920"),
    "The first planned palace on the hill, most of it Nero's work on a terrace above the Forum.", ruin=750, wp="Domus Tiberiana")
add("State rooms of the palace", "Domus Flavia", "palace", 92, osm("r1857984"),
    "Domitian's throne room and dining hall. He had the walls of the walkway polished like mirrors to see who was behind him. It did not help.", ruin=750, wp="Flavian Palace")
add("Private palace", "Domus Augustana", "palace", 92, osm("r1805347"),
    "Where the emperors lived for the next three hundred years. The hill's name, Palatium, became the word palace.", ruin=750, wp="Domus Augustana")
add("Palace garden", "Hippodromus Palatii", "garden", 92, osm("r1805355"),
    "Shaped like a racetrack, 160 meters long, and used as a sunken garden.", wp="Palace of Domitian")
add("Palace of Severus", "Domus Severiana", "palace", 205, osm("r1805359"),
    "Baths and terraces on brick arches, built out beyond the edge of the hill.", ruin=750, wp="Baths of Septimius Severus")
add("Septizodium", "Septizodium", "monument", 203, rect(12.48872, 41.88565, 92, 16, "r1805354"),
    "A fountain front of three storeys for visitors arriving by the Via Appia. A pope had the last of it taken down in 1588 for building stone.", ruin=NEVER, wp="Septizodium")
add("Temple of Elagabalus", "Elagabalium", "temple", 221, osm("r1836975"),
    "For a black stone from Emesa that the young emperor drove through the streets in a chariot. After his murder the temple went to Jupiter.", wp="Elagabalium")

# ── The valley of the Colosseum ──────────────────────────────────────────────
add("Nero's lake", "Stagnum Neronis", "water", 64, rect(12.4923, 41.8903, 205, 175, 110),
    "After the great fire Nero took the middle of the city for a palace with a park. Vespasian drained the lake and gave the ground to the public.", end=71, wp="Domus Aurea")
add("Golden House", "Domus Aurea", "palace", 64, rect(12.49535, 41.89155, 240, 62, 97),
    "At last, said Nero, he could begin to live like a human being. Trajan filled the rooms with rubble and built baths on top.", end=104, wp="Domus Aurea")
add("Colosseum", "Amphitheatrum Flavium", "show", 80, (osm("r1834818") | ellipse(12.49233, 41.89023, 188, 156, 113)).minus(ellipse(12.49233, 41.89023, 83, 48, 113)),
    "Fifty thousand seats on Nero's lake. The last gladiators fought around 435, the last animal hunts were in 523.", ruin=523, wp="Colosseum")
add("Gladiators' school", "Ludus Magnus", "show", 92, osm("r1894844"),
    "Barracks and a small training arena, joined to the Colosseum by a tunnel.", ruin=435, wp="Ludus Magnus")
add("Meta Sudans", "Meta Sudans", "monument", 90, osm("r1835448"),
    "A fountain shaped like a turning post that seemed to sweat. Mussolini had the stump removed in 1936.", wp="Meta Sudans")
add("Colossus of Nero", "Colossus Neronis", "monument", 75, osm("w709011412"),
    "A bronze Nero 30 meters tall, given the rays of the sun god after his death. The arena next to it took its name.", wp="Colossus of Nero")
add("Arch of Constantine", "Arcus Constantini", "monument", 315, osm("w23590989"),
    "For the victory at the Milvian Bridge, with reliefs taken from monuments of Trajan, Hadrian and Marcus Aurelius.", ruin=NEVER, wp="Arch of Constantine")
add("Baths of Titus", "Thermae Titi", "bath", 80, rect(12.4929, 41.8918, 120, 105, 97),
    "Opened in haste together with the Colosseum.", wp="Baths of Titus")
add("Baths of Trajan", "Thermae Traiani", "bath", 109, rect(12.49606, 41.89253, 330, 215, 122).minus(rect(12.4964, 41.8943, 125, 85, 345)),
    "By Apollodorus of Damascus, and the pattern for all the great baths after it. They stand on Nero's palace.", ruin=537, wp="Baths of Trajan")
add("Seven Halls", "Septem Salae", "store", 109, osm("w201950170"),
    "The reservoir of Trajan's baths, with room for eight million liters.")
add("Temple of the Deified Claudius", "Templum Divi Claudii", "temple", 70, rect(12.4934, 41.8874, 200, 180, 158),
    "Begun by his widow, who may have poisoned him, turned into a fountain by Nero and finished by Vespasian.", wp="Temple of Claudius")

# ── Circus, river harbor, cattle market ──────────────────────────────────────
add("Circus Maximus", "Circus Maximus", "show", -550, capsule(12.48515, 41.88605, 621, 118, 127),
    "Room for some 150,000 people. Twelve chariots, seven laps. The last race was run in 549.", ruin=549, wp="Circus Maximus")
add("Temple of Portunus", "Aedes Portuni", "temple", -80, osm("w251331418"),
    "The god of the river harbor. It became a church in 872 and is one of the best kept temples anywhere.", ruin=NEVER, wp="Temple of Portunus")
add("Temple of Hercules Victor", "Aedes Herculis Victoris", "temple", -120, osm("w251342364"),
    "The oldest marble building left in Rome, paid for by a merchant, perhaps from oil.", ruin=NEVER, wp="Temple of Hercules Victor")
add("Temples of Fortuna and Mater Matuta", "Area Sacra Sancti Omoboni", "temple", -570, osm("w111669472"),
    "Two temples side by side. Under them lies the oldest temple found in Rome, from the time of the kings.", wp="Sant'Omobono Area")
add("Arch of Janus", "Ianus Quadrifrons", "monument", 340, osm("w52924046"),
    "A four-way arch where cattle dealers could get out of the rain.", ruin=NEVER, wp="Arch of Janus")
add("Temples of the vegetable market", "Forum Holitorium", "temple", -260, osm("w123530979", "w123530980").grow(7),
    "Three small temples in a row. A church was built through the middle of them and still uses their columns.", wp="Forum Holitorium")
add("Santa Maria in Cosmedin", "Sancta Maria in Cosmedin", "church", 550, rect(12.48163, 41.88808, 46, 24, 130),
    "Church of the Greeks who fled here from Constantinople. The Mouth of Truth in its porch was probably a drain cover.", wp="Santa Maria in Cosmedin")
add("River harbor", "Emporium", "store", -193, osm("r5660515"),
    "Half a kilometer of quay with stone rings for the barges from Ostia.", wp="Emporium (Rome)")
add("Porticus Aemilia", "Porticus Aemilia", "store", -174, rect(12.47435, 41.88075, 487, 60, "r17192321"),
    "A warehouse of 294 pillars and concrete vaults behind the quay, nearly half a kilometer long.", wp="Porticus Aemilia")
add("Granaries of Galba", "Horrea Galbana", "store", -100, rect(12.4752, 41.8790, 200, 150, "r17192321"),
    "Grain, oil and wine for a city that produced none of them. Each courtyard had 140 rooms.", wp="Horrea Galbae")
add("Monte Testaccio", "Mons Testaceus", "hill", 50, osm("w23921018"),
    "A hill of broken pots: the remains of some fifty million oil jars, most of them from Spain.", ruin=NEVER, wp="Monte Testaccio")
add("Pyramid of Cestius", "Sepulcrum Cestii", "tomb", -12, osm("w432946457"),
    "A praetor's tomb from the years when Egypt was in fashion. By his will it had to be finished in 330 days.", ruin=NEVER, wp="Pyramid of Cestius")

# ── The Field of Mars ────────────────────────────────────────────────────────
add("Theater of Marcellus", "Theatrum Marcelli", "show", -13, osm("w86217821") | theater(12.47922, 41.89163, 130, 228),
    "Begun by Caesar and named by Augustus for his nephew. People have lived in it since the Middle Ages.", ruin=NEVER, wp="Theatre of Marcellus")
add("Portico of Octavia", "Porticus Octaviae", "square", -27, rect(12.4790, 41.8929, 132, 119, 41),
    "A walled court with two temples, two libraries and a collection of Greek art. The fish market moved into its porch later and stayed until 1885.", wp="Porticus Octaviae")
add("Temple of Apollo the Healer", "Aedes Apollinis Sosiani", "temple", -431, osm("w182282759"),
    "Vowed in a plague. Rebuilt by Sosius, who had fought for Antony and was pardoned.", wp="Temple of Apollo Sosianus")
add("Temple of Bellona", "Aedes Bellonae", "temple", -296, osm("w998844739"),
    "The Senate met foreign envoys here, outside the sacred boundary. War on overseas enemies was declared by throwing a spear over a column in front of it.", wp="Temple of Bellona, Rome")
add("Circus Flaminius", "Circus Flaminius", "square", -221, rect(12.47700, 41.89238, 260, 100, 131),
    "An open square, in spite of its name. Triumphal processions lined up here.", wp="Circus Flaminius")
add("Temple A", "Aedes Iuturnae", "temple", -241, osm("w125566963"),
    "One of four temples in a row that came to light in 1926. Which god belongs to which is still argued about.", wp="Largo di Torre Argentina")
add("Temple B", "Aedes Fortunae Huiusce Diei", "temple", -101, osm("w125566965"),
    "To the Luck of the Present Day, vowed in the battle that destroyed the Cimbri.", wp="Largo di Torre Argentina")
add("Temple C", "Aedes Feroniae", "temple", -290, osm("w125566967"),
    "The oldest of the four at Largo Argentina.", wp="Largo di Torre Argentina")
add("Temple D", "Aedes Larum Permarinorum", "temple", -179, osm("w125566969"),
    "The largest of the four, half of it still under the street.", wp="Largo di Torre Argentina")
add("Theater of Pompey", "Theatrum Pompei", "show", -55, theater(12.47415, 41.89524, 156, 87),
    "Rome's first theater of stone. The houses of today still follow the curve of the seats.", wp="Theatre of Pompey")
add("Portico of Pompey", "Porticus Pompei", "garden", -55, rect(12.47552, 41.8953, 175, 135, 87),
    "A garden with plane trees behind the stage. The Senate met in a hall at its far end on 15 March 44 BC, and Caesar was killed there.", wp="Theatre of Pompey")
add("Theater of Balbus", "Theatrum Balbi", "show", -13, theater(12.47795, 41.8943, 92, 87),
    "The smallest of the three theaters. On the day it opened the Tiber was so high that Balbus came by boat.", wp="Theatre of Balbus")
add("Crypta Balbi", "Crypta Balbi", "square", -13, osm("w125241566"),
    "The courtyard behind the theater. Its layers run from Augustus to the 20th century without a gap.", ruin=NEVER, wp="Theatre of Balbus")
add("Pantheon", "Pantheon", "temple", 126, osm("r3374342"),
    "Its dome of plain concrete, 43 meters across, is still the largest of its kind. The front names Agrippa, who built the one before it.", ruin=NEVER, wp="Pantheon, Rome")
add("Agrippa's Pantheon", "Pantheum Agrippae", "temple", -27, osm("r3374342"),
    "The first one, by Augustus's friend Agrippa. It burned in 80 and again in 110.", end=110, wp="Pantheon, Rome")
add("Basilica of Neptune", "Basilica Neptuni", "basilica", -25, rect(12.4769, 41.8981, 45, 19, 87),
    "For the naval victories of Agrippa; rebuilt by Hadrian against the back of the Pantheon.", wp="Basilica of Neptune")
add("Baths of Agrippa", "Thermae Agrippae", "bath", -19, rect(12.47695, 41.8972, 120, 80, 357),
    "The first of the great public baths, left to the people in his will, free of charge.", ruin=537, wp="Baths of Agrippa")
add("Voting enclosure", "Saepta Iulia", "square", -26, rect(12.47822, 41.8979, 310, 118, 357),
    "Planned by Caesar for elections. By the time it was finished there was little left to vote on, and it became a market for luxuries.", wp="Saepta Julia")
add("Temple of Isis and Serapis", "Iseum Campense", "temple", -43, rect(12.47945, 41.8977, 215, 60, 357),
    "The Egyptian gods had a whole precinct. The small obelisks on the squares nearby were dug up here.", wp="Temple of Isis and Serapis")
add("Baths of Nero", "Thermae Neronianae", "bath", 62, rect(12.4751, 41.8990, 190, 120, 87),
    "What is worse than Nero, asked Martial, and what is better than Nero's baths? Rebuilt by Alexander Severus.", ruin=537, wp="Baths of Nero")
add("Stadium of Domitian", "Stadium Domitiani", "show", 86, osm("w4247138").grow(24).minus(osm("w4247138")),
    "For Greek athletics, which the Romans never quite took to. Piazza Navona is its track.", wp="Stadium of Domitian")
add("Odeon of Domitian", "Odeum Domitiani", "show", 92, theater(12.4733, 41.8968, 100, 0),
    "A concert hall for ten thousand. A palace took over the curve of its front.", wp="Odeon of Domitian")
add("Temple of the Deified Hadrian", "Hadrianeum", "temple", 145, osm("w130920782"),
    "Eleven columns stand in the wall of what was later the stock exchange.", ruin=NEVER, wp="Temple of Hadrian")
add("Column of Marcus Aurelius", "Columna Marci Aurelii", "monument", 193, osm("w201735339").grow(3),
    "His wars on the Danube in a spiral, with more suffering in it than Trajan's.", ruin=NEVER, wp="Column of Marcus Aurelius")
add("Column of Antoninus Pius", "Columna Antonini Pii", "monument", 161, circle(12.47742, 41.90155, 5),
    "A plain column of red granite. Only the carved base survives.", wp="Column of Antoninus Pius")
add("Altar of Peace", "Ara Pacis", "monument", -9, rect(12.4791, 41.9032, 14, 13, 343),
    "The family of Augustus walks around it in marble. It stood here by the Via Flaminia; the pieces were moved to the river in 1938.", wp="Ara Pacis")
add("Mausoleum of Augustus", "Mausoleum Augusti", "tomb", -28, osm("r2709954"),
    "A mound of 89 meters across, planted with cypresses, for himself and everyone he outlived.", ruin=410, wp="Mausoleum of Augustus")

# ── Across the river ─────────────────────────────────────────────────────────
add("Mausoleum of Hadrian", "Mausoleum Hadriani", "tomb", 139, osm("r2720817"),
    "The tomb of the emperors to Caracalla, then the strongest fortress in the city. In 537 its defenders threw the statues at the Goths.", ruin=NEVER, wp="Mausoleum of Hadrian")
add("Circus of Nero", "Circus Gaii et Neronis", "show", 40, capsule(12.4556, 41.9014, 540, 100, 268),
    "Caligula's private racetrack. Tacitus has Christians die here after the fire of 64. Its obelisk stands in front of St Peter's today.", end=200, wp="Circus of Nero")
add("St Peter's", "Basilica Sancti Petri", "church", 333, rect(12.4540, 41.90222, 120, 64, 89) | rect(12.45515, 41.90222, 64, 60, 89),
    "Constantine had a cemetery filled in to build it over one grave. It stood until 1506.", wp="Old St. Peter's Basilica")
add("Santa Maria in Trastevere", "Titulus Callixti", "church", 340, osm("w51368975"),
    "One of the oldest parishes in the city; most of the present building is from 1140.", wp="Santa Maria in Trastevere")
add("Santa Cecilia", "Titulus Caeciliae", "church", 450, rect(12.47595, 41.8876, 62, 28, 133),
    "Over a Roman house said to be the martyr's own.", wp="Santa Cecilia in Trastevere")
add("Tiber Island", "Insula Tiberina", "store", -291, rect(12.47805, 41.89055, 36, 22, 130),
    "The snake of the healing god Aesculapius swam ashore here during a plague. There has been a hospital on the island ever since, with gaps.", ruin=NEVER, wp="Tiber Island")

# ── Quirinal, Viminal, Esquiline ─────────────────────────────────────────────
add("Temple of Serapis", "Templum Serapidis", "temple", 215, rect(12.4857, 41.8982, 135, 98, 305),
    "Columns of 21 meters, the tallest in Rome. A corner of the gable lies in a garden there, weighing a hundred tons.", wp="Temple of Serapis (Quirinal Hill)")
add("Baths of Constantine", "Thermae Constantinianae", "bath", 315, rect(12.4878, 41.8982, 130, 105, 45),
    "The last of the great baths, fitted into what space was left on the Quirinal.", ruin=537, wp="Baths of Constantine (Rome)")
add("Baths of Diocletian", "Thermae Diocletiani", "bath", 306, rect(12.4977, 41.9036, 370, 365, 56),
    "The largest baths of the empire, for three thousand people at a time. Michelangelo turned the central hall into a church.", ruin=537, wp="Baths of Diocletian")
add("Gardens of Sallust", "Horti Sallustiani", "garden", -40, ellipse(12.4945, 41.9075, 620, 330, 62),
    "Laid out by the historian with money from his province, later the emperors' favorite park. The Goths burned it in 410.", ruin=410, wp="Gardens of Sallust")
add("Pavilion of Hadrian", "Aula Hadriani", "palace", 126, osm("w204049099"),
    "The domed summer hall of the gardens of Sallust, now fourteen meters below the street.", ruin=410, wp="Gardens of Sallust")
add("Gardens of Lucullus", "Horti Lucullani", "garden", -60, ellipse(12.4838, 41.9067, 330, 230, 160),
    "The general Lucullus brought home cherries, a fortune and a taste for gardens. Messalina had a later owner killed to get them, and was killed in them.", ruin=410, wp="Gardens of Lucullus")
add("Camp of the Praetorians", "Castra Praetoria", "camp", 23, poly((12.5038, 41.9078), (12.50808, 41.90901), (12.50997, 41.90533), (12.5057, 41.9041)),
    "The emperor's guard, all in one place. In 193 they auctioned off the empire from the top of this wall.", ruin=312, wp="Castra Praetoria")
add("Portico of Livia", "Porticus Liviae", "garden", -7, rect(12.4964, 41.8943, 115, 75, 345),
    "Built by Augustus on the site of a palace he had inherited and found too large. One vine shaded the whole walk.", wp="Porticus Liviae")
add("Gardens of Maecenas", "Horti Maecenatis", "garden", -35, ellipse(12.5022, 41.8935, 360, 230, 155),
    "Laid over an old burial ground of the poor by the friend of Virgil and Horace.", ruin=410, wp="Gardens of Maecenas")
add("Hall of Maecenas", "Auditorium Maecenatis", "house", -30, rect(12.50139, 41.89389, 25, 13, 300),
    "Perhaps a dining room, with a curved staircase down which water ran.", wp="Auditorium of Maecenas")
add("Nymphaeum of Alexander", "Nymphaeum Alexandri", "monument", 226, osm("w345702226"),
    "A public fountain as big as a house at the end of an aqueduct.")
add("Santa Maria Maggiore", "Basilica Liberiana", "church", 434, osm("w131564482"),
    "The mosaics above the columns have been there since the 430s.", wp="Santa Maria Maggiore")
add("San Pietro in Vincoli", "Basilica Eudoxiana", "church", 439, rect(12.49307, 41.8938, 62, 30, 107),
    "Built by the empress Eudoxia for the chains of Peter.", wp="San Pietro in Vincoli")
add("Temple of Minerva Medica", "Nymphaeum Hortorum Licinianorum", "palace", 310, osm("r13471829"),
    "Not a temple but a ten-sided dining hall. Its dome fell in 1828.", wp="Temple of Minerva Medica (nymphaeum)")

# ── Caelian, Lateran, the southeast ──────────────────────────────────────────
add("Porta Maggiore", "Porta Praenestina", "gate", 52, osm("r13394492"),
    "Two aqueducts cross two roads. Claudius left the stone rough, Aurelian made it a gate.", ruin=NEVER, wp="Porta Maggiore")
add("Tomb of the Baker", "Sepulcrum Eurysacis", "tomb", -30, osm("w585473524"),
    "Eurysaces, freedman, baker, contractor. The round holes are probably dough kneaders.", ruin=NEVER, wp="Tomb of Eurysaces the Baker")
add("Underground basilica", "Basilica subterranea", "temple", 25, osm("w382363018"),
    "A secret meeting hall seven meters underground, sealed soon after it was built and found in 1917 when the railway sank.", end=60, wp="Porta Maggiore Basilica")
add("Amphitheatrum Castrense", "Amphitheatrum Castrense", "show", 220, ellipse(12.5150, 41.8876, 88, 76, 100),
    "The emperors' own arena. Sixty years later the city wall was built through it.", ruin=275, wp="Amphitheatrum Castrense")
add("Santa Croce in Gerusalemme", "Basilica Hierusalem", "church", 325, rect(12.51635, 41.88785, 75, 36, 105),
    "A hall of the palace of Helena, made into a church for what she brought from Jerusalem.", wp="Santa Croce in Gerusalemme")
add("Lateran Basilica", "Basilica Constantiniana", "church", 324, osm("r36444"),
    "The first official church of the empire, on the barracks of the guard cavalry that had fought for the losing side. Still the pope's cathedral.", wp="Archbasilica of Saint John Lateran")
add("Lateran Baptistery", "Baptisterium", "church", 325, circle(12.5043, 41.88615, 19),
    "The model for eight-sided baptisteries everywhere.", wp="Lateran Baptistery")
add("Santo Stefano Rotondo", "Sancti Stephani", "church", 470, osm("r1576101"),
    "A round church 65 meters across, over a camp of soldiers from the provinces.", wp="Santo Stefano Rotondo")
add("Santi Giovanni e Paolo", "Titulus Pammachii", "church", 410, osm("w375936632"),
    "Under the floor is a whole Roman street front with painted rooms.", wp="Santi Giovanni e Paolo al Celio")
add("San Clemente", "Titulus Clementis", "church", 385, rect(12.49756, 41.8893, 65, 30, 113),
    "Three levels down: a church of the 12th century, one of the 4th, a shrine of Mithras.", wp="Basilica of San Clemente al Laterano")
add("Santi Quattro Coronati", "Titulus Aemilianae", "church", 595, osm("w202880841"),
    "A fortified monastery that guarded the way to the Lateran.", wp="Santi Quattro Coronati")

# ── Aventine and the south ───────────────────────────────────────────────────
add("Santa Sabina", "Titulus Sabinae", "church", 432, rect(12.47975, 41.88445, 56, 26, 45),
    "The best preserved church of its time. Its cypress doors have one of the first pictures of the Crucifixion.", wp="Santa Sabina")
add("Baths of Decius", "Thermae Decianae", "bath", 252, rect(12.4841, 41.8834, 85, 60, 40),
    "Smaller baths for the wealthy families on the Aventine. Palladio drew the plan.", ruin=537, wp="Baths of Decius")
add("Baths of Caracalla", "Thermae Antoninianae", "bath", 216, osm("r13476232"),
    "Sixteen hundred bathers, two libraries, and furnaces that burned ten tons of wood a day.", ruin=537, wp="Baths of Caracalla")
add("Tomb of the Scipios", "Sepulcrum Scipionum", "tomb", -280, osm("w254710670"),
    "The family that beat Hannibal buried its dead by the Via Appia for 130 years.", wp="Tomb of the Scipios")
add("St Paul's Outside the Walls", "Basilica Sancti Pauli", "church", 386, rect(12.4767, 41.8586, 150, 70, 97),
    "Built over the apostle's grave on the road to Ostia, and larger than St Peter's.", wp="Basilica of Saint Paul Outside the Walls")
add("Circus of Maxentius", "Circus Maxentii", "show", 311, osm("r1650490"),
    "The best preserved racetrack of the ancient world. It may have been used only once.", ruin=312, wp="Circus of Maxentius")
add("Tomb of Romulus", "Mausoleum Romuli", "tomb", 309, osm("w51706579"),
    "Not the founder: the son of the emperor Maxentius.", wp="Mausoleum of Maxentius")
add("Tomb of Caecilia Metella", "Sepulcrum Caeciliae Metellae", "tomb", -20, osm("r5267846"),
    "Known to us only by her tomb. In 1303 it became the tower of a castle that charged tolls.", ruin=NEVER, wp="Tomb of Caecilia Metella")
add("San Lorenzo Outside the Walls", "Basilica Sancti Laurentii", "church", 330, rect(12.52055, 41.90253, 85, 30, 100),
    "Over the grave of the martyr Lawrence.", wp="Basilica di San Lorenzo fuori le mura")

# ── Bridges ──────────────────────────────────────────────────────────────────
for name, latin, start, shape, text, kw in [
    ("Pons Sublicius", "Pons Sublicius", -620, line((12.47865, 41.88815), (12.48015, 41.88745), width=6),
     "The first bridge, of wood and without a nail, so that it could be taken apart. Horatius is said to have held it alone.", dict(ruin=600, wp="Pons Sublicius")),
    ("Pons Aemilius", "Pons Aemilius", -142, line((12.47865, 41.88915), (12.48035, 41.88943), width=9),
     "The first bridge of stone. One arch of it stands in the river, and the Romans call it the Broken Bridge.", dict(wp="Pons Aemilius")),
    ("Pons Fabricius", "Pons Fabricius", -62, osm("r5676411"),
     "In use since 62 BC. The builder's guarantee is carved on both sides.", dict(wp="Pons Fabricius")),
    ("Pons Cestius", "Pons Cestius", -46, osm("r5676410"),
     "The other half of the crossing by the island.", dict(wp="Pons Cestius")),
    ("Pons Agrippae", "Pons Agrippae", -12, line((12.4679, 41.8937), (12.46895, 41.8947), width=8),
     "Known from a boundary stone and four piers found in the river bed.", dict(wp="Pons Agrippae", ruin=400)),
    ("Pons Neronianus", "Pons Neronianus", 60, line((12.4638, 41.9012), (12.4648, 41.9002), width=8),
     "Led to Nero's circus. Its piers show when the river is low.", dict(wp="Pons Neronianus", ruin=400)),
    ("Pons Aelius", "Pons Aelius", 134, osm("w134399943"),
     "Hadrian's way to his own tomb. The three arches in the middle are his.", dict(wp="Ponte Sant'Angelo")),
    ("Pons Aurelius", "Pons Aurelius", 147, osm("r5676442"),
     "Fell in a flood in 791 and was called the Broken Bridge until Sixtus IV rebuilt it.", dict(wp="Pons Aurelius", end=791)),
    ("Pons Probi", "Pons Probi", 280, line((12.4697, 41.8804), (12.4714, 41.8797), width=8),
     "The last bridge of the ancient city, taken down in the 15th century.", dict(wp="Pons Probi")),
]:
    add(name, latin, "bridge", start, shape, text, **{"ruin": NEVER, **kw})

# ── Walls ────────────────────────────────────────────────────────────────────
SERVIAN = p.trace("Mura Serviane", 40, [
    (12.4803, 41.8913), (12.4808, 41.8921), (12.4812, 41.8932), (12.4822, 41.8944), (12.4833, 41.8951),
    (12.4850, 41.8962), (12.48679, 41.89645), (12.4861, 41.8977), (12.4850, 41.8993), (12.4862, 41.9008), (12.4885, 41.9022),
    (12.4915, 41.9047), (12.49375, 41.9049), (12.49435, 41.9063), (12.4966, 41.9078), (12.49889, 41.90722),
    (12.50015, 41.9041), (12.5011, 41.9026), (12.5017, 41.9019), (12.5024, 41.8979), (12.5014, 41.8958), (12.5005, 41.8928),
    (12.4990, 41.8905), (12.4986, 41.8880), (12.4972, 41.8864), (12.49517, 41.88562), (12.4930, 41.8848), (12.4905, 41.8839),
    (12.4903, 41.8822), (12.4887, 41.8806), (12.4870, 41.8786), (12.4846, 41.8783), (12.4838, 41.8797), (12.4829, 41.8803), (12.4822, 41.8804),
    (12.4796, 41.8808), (12.4781, 41.8823), (12.4776, 41.8838), (12.4785, 41.8851), (12.4797, 41.8868), (12.4803, 41.8881)])
add("Servian Wall", "Murus Servii Tullii", "wall", -378, line(*SERVIAN),
    "Eleven kilometers of tufa blocks, put up after the Gauls had walked in. Hannibal came as far as this wall and turned around. Its line is known from the pieces that are left.", ruin=-30, wp="Servian Wall")
AURELIAN = p.trace("Mura Aureliane", 45, points("""
    12.4718 41.9110 12.4755 41.9113 12.4772 41.9117 12.4808 41.9128 12.4815 41.9109 12.4816 41.9104 12.4852 41.9078 12.4880 41.9095
    12.4904 41.9096 12.4921 41.9107 12.4937 41.9108 12.4981 41.9108 12.4987 41.9106 12.5015 41.9092 12.5025 41.9083 12.5039 41.9079
    12.5081 41.9090 12.5100 41.9053 12.5093 41.9049 12.5072 41.9044 12.5072 41.9040 12.5074 41.9027 12.5085 41.9004 12.5103 41.8975
    12.5144 41.8936 12.5150 41.8925 12.5155 41.8918 12.5149 41.8909 12.5189 41.8891 12.5177 41.8878 12.5155 41.8876 12.5150 41.8872 12.5145 41.8876
    12.5089 41.8857 12.5057 41.8849 12.5061 41.8845 12.5048 41.8841 12.5031 41.8833 12.5011 41.8833 12.4987 41.8825 12.4987 41.8812
    12.5002 41.8794 12.5024 41.8781 12.5027 41.8774 12.5025 41.8765 12.5022 41.8762 12.5035 41.8748 12.5032 41.8741 12.5015 41.8735 12.5010 41.8732
    12.4971 41.8732 12.4950 41.8740 12.4941 41.8742 12.4933 41.8739 12.4927 41.8738 12.4923 41.8742 12.4882 41.8777 12.4874 41.8771
    12.4858 41.8764 12.4823 41.8766 12.4812 41.8766 12.4806 41.8763 12.4770 41.8747 12.4744 41.8731 12.4720 41.8733"""))
ACROSS = p.trace("Mura Aureliane", 45, points(
    "12.4704 41.8805 12.4676 41.8838 12.4615 41.8884 12.4655 41.8897 12.4660 41.8904 12.4677 41.8922 12.4688 41.8929 12.4695 41.8922"))
add("Aurelian Walls", "Muri Aureliani", "wall", 275, line(*AURELIAN),
    "Nineteen kilometers in five years, with a tower every hundred feet and whatever stood in the way built in. They kept their job until 1870.", ruin=NEVER, wp="Aurelian Walls")
add("Aurelian Walls", "Muri Aureliani", "wall", 275, line(*ACROSS),
    "The part across the river, up to the mills on the Janiculum.", ruin=NEVER, wp="Aurelian Walls")
add("Leonine Wall", "Civitas Leonina", "wall", 852, line(*p.trace("Passetto di Borgo", 45, points(
    "12.4668 41.9024 12.4655 41.9034 12.4600 41.9032 12.4572 41.9034 12.4545 41.9048 12.4520 41.9043 12.4500 41.9030 12.4512 41.9012 12.4545 41.9002 12.4590 41.9000 12.4616 41.9003 12.4634 41.9008"))),
    "Six years earlier Arab raiders had robbed St Peter's, which lay outside the walls. Leo IV closed the gap.", ruin=NEVER, wp="Leonine City")

for name, latin, start, at, wp in [
    ("Porta Collina", "Porta Collina", -378, (12.49889, 41.90722), "Porta Collina"),
    ("Porta Esquilina", "Porta Esquilina", -378, (12.50135, 41.89577), "Porta Esquilina"),
    ("Porta Capena", "Porta Capena", -378, (12.4905, 41.88394), "Porta Capena"),
    ("Porta Caelimontana", "Porta Caelimontana", -378, (12.49517, 41.88562), "Arch of Dolabella"),
    ("Porta del Popolo", "Porta Flaminia", 275, (12.47597, 41.9115), "Porta del Popolo"),
    ("Porta Pinciana", "Porta Pinciana", 275, (12.4884, 41.90945), "Porta Pinciana"),
    ("Porta Salaria", "Porta Salaria", 275, (12.4981, 41.9107), "Porta Salaria"),
    ("Porta Nomentana", "Porta Nomentana", 275, (12.50206, 41.90856), "Porta Nomentana"),
    ("Porta Tiburtina", "Porta Tiburtina", 275, (12.5103, 41.8975), "Porta Tiburtina"),
    ("Porta Asinaria", "Porta Asinaria", 275, (12.50869, 41.88569), "Porta Asinaria"),
    ("Porta Metronia", "Porta Metrovia", 275, (12.4987, 41.8822), "Porta Metronia"),
    ("Porta Latina", "Porta Latina", 275, (12.5025, 41.8765), "Porta Latina"),
    ("Porta San Sebastiano", "Porta Appia", 275, (12.50181, 41.8735), "Porta San Sebastiano"),
    ("Porta San Paolo", "Porta Ostiensis", 275, (12.4815, 41.8767), "Porta San Paolo"),
    ("Porta San Pancrazio", "Porta Aurelia", 275, (12.4615, 41.8884), "Porta San Pancrazio"),
    ("Porta Settimiana", "Porta Septimiana", 275, (12.4676, 41.8922), "Porta Settimiana"),
]:
    add(name, latin, "gate", start, circle(*at, 9), "", wp=wp, ruin=NEVER)

# ── Aqueducts ────────────────────────────────────────────────────────────────
add("Aqua Claudia", "Aqua Claudia", "aqueduct", 52, line((12.5290, 41.8850), (12.5235, 41.8872), (12.5189, 41.8890), (12.5152, 41.8914)),
    "Its arches cross the plain for ten kilometers. It brought two thousand liters a second.", ruin=537, wp="Aqua Claudia")
add("Nero's branch of the Aqua Claudia", "Arcus Neroniani", "aqueduct", 64, line(*p.trace("Aqua Neroniana|Acquedotto Claudio|Acquedotto Neroniano", 40, [
    (12.5152, 41.8914), (12.5127, 41.8903), (12.5095, 41.8886), (12.5073, 41.8878), (12.5040, 41.8866), (12.4985, 41.8853), (12.4958, 41.8852), (12.4944, 41.8861), (12.4925, 41.8872), (12.4895, 41.8871)])),
    "Carried water over the Caelian for Nero's lake, and later for the palace.", ruin=537, wp="Aqua Claudia")
add("Aqua Marcia", "Aqua Marcia", "aqueduct", -144, line((12.5152, 41.8914), (12.5148, 41.8930), (12.5103, 41.8975), (12.5075, 41.9010), (12.5030, 41.9035)),
    "The coldest and best water in the city, said Pliny. Two later aqueducts ran on top of it.", ruin=537, wp="Aqua Marcia")
add("Aqua Virgo", "Aqua Virgo", "aqueduct", -19, line((12.4905, 41.9112), (12.4865, 41.9060), (12.4843, 41.9026), (12.4830, 41.9010), (12.4800, 41.8996), (12.4772, 41.8985)),
    "Almost all of it is underground, so the Goths missed it. It still feeds the Trevi fountain.", ruin=NEVER, wp="Aqua Virgo")

# ── Streets, along the modern ones that follow them ──────────────────────────
for latin, start, names, way in [
    ("Via Sacra", -600, "Via Sacra|Clivus Capitolinus", [(12.4903, 41.8903), (12.4887, 41.8906), (12.4868, 41.8919), (12.4855, 41.8925), (12.4845, 41.8928), (12.4840, 41.8925), (12.4828, 41.8923)]),
    ("Vicus Tuscus", -600, "Vicus Tuscus|Via di San Teodoro", [(12.4849, 41.8921), (12.4852, 41.8914), (12.4841, 41.8893), (12.4824, 41.8883)]),
    ("Argiletum", -600, "Via della Madonna dei Monti|Via Leonina", [(12.4858, 41.8931), (12.4882, 41.8938), (12.4910, 41.8942), (12.4932, 41.8947)]),
    ("Clivus Suburanus", -600, "Via in Selci|Via di San Martino ai Monti|Via di San Vito", [(12.4932, 41.8947), (12.4960, 41.8946), (12.4990, 41.8956), (12.50135, 41.8958)]),
    ("Vicus Patricius", -400, "Via Urbana", [(12.4932, 41.8947), (12.4950, 41.8968), (12.4965, 41.8981)]),
    ("Alta Semita", -500, "Via del Quirinale|Via Venti Settembre", [(12.4868, 41.8985), (12.4885, 41.9003), (12.4935, 41.9045), (12.4985, 41.9080)]),
    ("Via Lata", -220, "Via del Corso", [(12.4826, 41.8953), (12.4820, 41.8967), (12.4795, 41.9025), (12.4765, 41.9104)]),
    ("Via Flaminia", -220, "Via Flaminia", [(12.4765, 41.9104), (12.4758, 41.9118), (12.4742, 41.9156)]),
    ("Via Recta", -20, "Via dei Coronari", [(12.4749, 41.9006), (12.4727, 41.9005), (12.4670, 41.9006), (12.4648, 41.9002)]),
    ("Via Appia", -312, "Via delle Terme di Caracalla|Via di Porta San Sebastiano|Via Appia Antica", [(12.4905, 41.8839), (12.4938, 41.8812), (12.4965, 41.8791), (12.4995, 41.8762), (12.5018, 41.8735), (12.5024, 41.8690), (12.503, 41.867)]),
    ("Via Latina", -330, "Via di Porta Latina|Via Latina", [(12.4965, 41.8791), (12.5000, 41.8777), (12.5025, 41.8765), (12.5070, 41.8744), (12.515, 41.8731)]),
    ("Via Ostiensis", -350, "Via Marmorata|Via Ostiense", [(12.4785, 41.8868), (12.4772, 41.8830), (12.4796, 41.8780), (12.4815, 41.8767), (12.4806, 41.8740), (12.4795, 41.8679)]),
    ("Via Tiburtina", -286, "Via di Porta San Lorenzo|Via Tiburtina", [(12.50135, 41.8958), (12.5060, 41.8968), (12.5103, 41.8975), (12.5175, 41.9001)]),
    ("Via Labicana", -400, "Via Casilina", [(12.50135, 41.8958), (12.5065, 41.8940), (12.5151, 41.8914), (12.5210, 41.8890), (12.5247, 41.8878)]),
    ("Via Praenestina", -400, "Via Prenestina", [(12.5152, 41.8915), (12.5230, 41.8914), (12.5273, 41.8912)]),
    ("Via Nomentana", -400, "Via Nomentana", [(12.4985, 41.9080), (12.5020, 41.9087), (12.5042, 41.9113), (12.5149, 41.9184)]),
    ("Via Salaria", -400, "Via Piave|Via Salaria", [(12.4988, 41.9075), (12.4981, 41.9107), (12.4971, 41.9181)]),
    ("Via Aurelia", -241, "Via della Lungaretta|Via di San Pancrazio|Via Aurelia Antica", [(12.4787, 41.8891), (12.4745, 41.8896), (12.4695, 41.8893), (12.4615, 41.8884), (12.4575, 41.8874), (12.4540, 41.8882)]),
    ("Via Septimiana", 200, "Via della Lungara", [(12.4695, 41.8893), (12.4677, 41.8922), (12.4655, 41.8955), (12.4635, 41.8983)]),
    ("Via Portuensis", -100, "Via Portuense", [(12.4745, 41.8894), (12.4738, 41.8840), (12.4702, 41.8808), (12.4675, 41.8745), (12.4663, 41.8722)]),
    ("Vicus Caeli Montis", -400, "Via di San Paolo della Croce|Via di Santo Stefano Rotondo|Clivo di Scauro", [(12.4895, 41.8866), (12.4925, 41.8862), (12.4952, 41.8856), (12.4990, 41.8857), (12.5025, 41.8872), (12.5087, 41.8857)]),
    ("Via Tuscolana", -400, "Via Tuscolana", [(12.4938, 41.8898), (12.4985, 41.8886), (12.5025, 41.8872), (12.5060, 41.8868)]),
    ("Clivus Publicius", -238, "Clivo dei Publicii|Via di Santa Prisca", [(12.4812, 41.8874), (12.4830, 41.8858), (12.4838, 41.8830), (12.4836, 41.8804)]),
    ("Via Ardeatina", -300, "", [(12.4908, 41.8836), (12.4925, 41.8810), (12.4937, 41.8776), (12.4944, 41.8741), (12.4962, 41.8684)]),
    ("Via Triumphalis", -300, "", [(12.4638, 41.9012), (12.4620, 41.9028), (12.4590, 41.9048), (12.4559, 41.9069)]),
    ("Via Cornelia", -100, "", [(12.4638, 41.9012), (12.4600, 41.9019), (12.4560, 41.9022), (12.4500, 41.9012), (12.446, 41.9018)]),
    ("Vicus Piscinae Publicae", -300, "Viale Aventino", [(12.4895, 41.8845), (12.4870, 41.8825), (12.4838, 41.8803)]),
]:
    add(latin, latin, "street", start, line(*p.trace(names, 35, way, streets=True)), "", ruin=NEVER)

# Inside this line the plan's own streets stand in for the long-distance roads,
# which meet them at its corners (points those roads run through).
p.frame = [(12.446, 41.9018), (12.4559, 41.9069), (12.4742, 41.9156), (12.4971, 41.9181), (12.5149, 41.9184), (12.5175, 41.9001),
           (12.5273, 41.8912), (12.5247, 41.8878), (12.515, 41.8731), (12.503, 41.867), (12.4962, 41.8684), (12.4795, 41.8679),
           (12.4663, 41.8722), (12.4540, 41.8882)]

# ── How far the houses reached ───────────────────────────────────────────────
# Rough on purpose: known from cemeteries (always outside), walls, boundary
# stones and finds, not from house plans.
# the river's bend, which the wall did not close
BANK = points("""12.4722 41.9108 12.4732 41.9088 12.4745 41.9068 12.4743 41.9048 12.4728 41.9030 12.4700 41.9020 12.4660 41.9016 12.4640 41.9004 12.4638 41.8990 12.4655 41.8970 12.4680 41.8942 12.4700 41.8922
    12.4640 41.8890 12.4690 41.8838 12.4712 41.8806 12.4702 41.8790 12.4702 41.8770 12.4722 41.8733""")
WALLED = AURELIAN + BANK[::-1]
for start, end, *rings in [
    (-1000, -600, curve("12.4838 41.8898 12.4852 41.8905 12.4872 41.8902 12.4882 41.8888 12.4880 41.8872 12.4862 41.8872 12.4842 41.8882")),
    (-600, -378, curve("12.4806 41.8885 12.4806 41.8915 12.4818 41.8940 12.4838 41.8948 12.4860 41.8965 12.4868 41.8990 12.4895 41.9015 12.4930 41.9030 12.4960 41.8995 12.4995 41.8960 12.4990 41.8920 12.4970 41.8895 12.4960 41.8868 12.4915 41.8850 12.4895 41.8850 12.4850 41.8878 12.4822 41.8872")),
    (-378, -100, SERVIAN),
    (-100, 14, SERVIAN, curve("12.4803 41.8913 12.4775 41.8925 12.4735 41.8950 12.4745 41.8985 12.4790 41.8990 12.4822 41.8975 12.4835 41.8950"), curve("12.4700 41.8920 12.4745 41.8912 12.4785 41.8893 12.4785 41.8868 12.4758 41.8845 12.4720 41.8870 12.4690 41.8895"), curve("12.4785 41.8848 12.4742 41.8815 12.4735 41.8785 12.4765 41.8775 12.4796 41.8805")),
    (14, 450, WALLED, ACROSS),
    (450, 550, curve("12.4700 41.9010 12.4745 41.9050 12.4800 41.9035 12.4850 41.8995 12.4900 41.9010 12.4965 41.9000 12.5030 41.8950 12.5010 41.8890 12.5080 41.8870 12.5060 41.8850 12.4960 41.8850 12.4905 41.8840 12.4850 41.8800 12.4790 41.8800 12.4775 41.8830 12.4790 41.8870 12.4770 41.8915 12.4715 41.8925 12.4660 41.8970"), curve("12.4700 41.8920 12.4745 41.8912 12.4785 41.8893 12.4785 41.8868 12.4758 41.8845 12.4720 41.8870 12.4690 41.8895")),
    (550, 1453, curve("12.4662 41.9005 12.4705 41.9012 12.4752 41.9030 12.4790 41.9005 12.4812 41.8975 12.4835 41.8955 12.4845 41.8930 12.4815 41.8915 12.4815 41.8885 12.4803 41.8875 12.4798 41.8895 12.4770 41.8915 12.4715 41.8925 12.4670 41.8965"), curve("12.4700 41.8918 12.4745 41.8910 12.4782 41.8893 12.4782 41.8872 12.4755 41.8862 12.4725 41.8878 12.4695 41.8895"), curve("12.4575 41.9012 12.4575 41.9032 12.4635 41.9032 12.4655 41.9025 12.4632 41.9010")),
]:
    p.settled(start, end, *rings)

p.major = {"Colosseum", "Pantheon", "Circus Maximus", "Roman Forum", "Baths of Caracalla", "Baths of Diocletian", "Baths of Trajan",
           "Camp of the Praetorians", "Mausoleum of Hadrian", "Mausoleum of Augustus", "St Peter's", "Lateran Basilica",
           "Theater of Pompey", "Stadium of Domitian", "Temple of Jupiter Best and Greatest", "Monte Testaccio", "Forum of Trajan"}

# ── Names on the ground ──────────────────────────────────────────────────────
for name, lon, lat, start in [
    ("Palatine", 12.4868, 41.8885, -753), ("Capitol", 12.4825, 41.8932, -753), ("Aventine", 12.4808, 41.8828, -753),
    ("Caelian", 12.4965, 41.8862, -753), ("Esquiline", 12.4990, 41.8948, -753), ("Viminal", 12.4935, 41.8992, -753),
    ("Quirinal", 12.4888, 41.9007, -753), ("Pincian", 12.4822, 41.9092, -753), ("Janiculum", 12.4630, 41.8925, -753),
    ("Vatican", 12.4535, 41.9045, -753), ("Campus Martius", 12.4752, 41.9035, -753), ("Trans Tiberim", 12.4718, 41.8868, -200),
    ("Subura", 12.4915, 41.8954, -600), ("Velabrum", 12.4826, 41.8903, -600), ("Oppian", 12.4975, 41.8912, -753),
]:
    p.label(name, lon, lat, start)

p.write(river=p.river())
