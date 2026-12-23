#!/usr/bin/env python3
"""One battle, one point, in the right place and year. Runs after
build-unified-entities.ts and fix-articles.py, and is safe to run again.

- Wikidata counts a year zero: its -479 is 480 BC. The battles from there stood a
  year late before our era (Marathon in 489, Salamis in 479).
- The lists the battles come from name the same battle twice and three times
  (Bedriacum, the Milvian Bridge, Sarmizegetusa), and Wikidata's list has it again.
- Some stood at another place of the same name: Resaena in Israel, the Lycus of
  Pompey's battle in Ionia, Tzirallum on the Black Sea.
- FOUGHT fills in who fought whom and how it ended where the lists say "Unknown" or
  have it the wrong way round (the Cremera as a victory). The outcome is Rome's; in a
  civil war it is that of the side named first. After the battles' articles on
  Wikipedia, read on 2026-12-23; Ottolobus after Livy 31, Daphne after Zosimus 1.52.
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from atomic_json import dump_atomic  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "src" / "data"

# the same battle under another name or number: the record that goes -> the one that stays
SAME = {
    "battle-of-allia-river": "battle-of-the-allia",
    "battle-of-ausculum": "battle-of-asculum",
    "wd-battle-of-suessula--342": "battle-of-suessola",
    "battle-of-lilybaeum-naval": "battle-of-lilybaeum",
    "battle-of-callicinus": "battle-of-callinicus",
    "battle-of-bagbrades": "battle-of-the-great-plains",
    "wd-battle-of-beneventum--211": "wd-second-battle-of-beneventum--211",
    "wd-siege-of-carthage--148": "battle-of-carthage",
    "wd-battle-of-asculum--88": "battle-of-asculum-social",
    "battle-of-colline-gate": "battle-of-the-colline-gate",
    "wd-battle-of-the-silarius-river--70": "battle-of-the-silarus-river",
    "battle-of-nicopolis-pontic": "battle-of-the-lycus",
    "battle-of-argentoratum": "battle-of-vosges",
    "battle-of-sabis-river": "battle-of-the-sabis",
    "wd-ambiorix-s-revolt--53": "battle-of-aduatuca",
    "battle-of-philippi": "second-battle-of-philippi",
    "battle-of-perugia": "siege-of-perusia",
    "battle-of-the-weser-river": "battle-of-idistaviso",
    "wd-battle-of-londinium-60": "battle-of-colchester-61",
    "battle-of-bedriacum": "first-battle-of-bedriacum",
    "second-battle-of-bedriacum": "second-battle-of-bedriacum-69",
    "wd-battles-of-bedriacum-69": "first-battle-of-bedriacum",
    "wd-battle-of-tapae-87": "battle-of-tapae-87",
    "wd-third-battle-of-tapae-101": "second-battle-of-tapae",
    "battle-of-sarmisegetuza": "siege-of-sarmizegetusa-regia",
    "battle-of-sarmizegetusa": "siege-of-sarmizegetusa-regia",
    "wd-battle-of-sarmisegetusa-106": "siege-of-sarmizegetusa-regia",
    "wd-battle-of-adamclisi-101": "battle-of-tropheum-traiani-adamclisi",
    "battle-of-cyzicus-193-actual": "battle-of-cyzicus-193",
    "battle-of-immae-218": "battle-of-antioch",
    "battle-of-resaena-243": "battle-of-resaena",
    "wd-battle-of-verona-249": "battle-of-verona-249",
    "battle-of-philippopolis": "battle-of-philippopolis-250",
    "battle-of-abrittus": "battle-of-abritus",
    "battle-of-forum-terebronii": "battle-of-abritus",
    "battle-of-milan-260": "battle-of-mediolanum",
    "wd-battle-of-pavia-271": "battle-of-pavia",
    "wd-battle-of-ch-lons-274": "battle-of-chalons-274",
    "battle-of-margum": "battle-of-margum-285",
    "battle-of-milvian-bridge": "battle-of-the-milvian-bridge",
    "battle-of-campus-ergenus": "battle-of-tzirallum",
    "battle-of-campus-ardiensis": "battle-of-mardia",
    "wd-battle-of-adrianople-324-324": "battle-of-adrianople-324",
    "battle-of-ravenna": "battle-of-rimini-432",
    "wd-siege-of-tolosa-439": "first-battle-of-toulouse",
    "battle-of-campus-mauriacus": "battle-of-the-catalaunian-plains",
    "wd-battle-of-the-maureaco-fields-451": "battle-of-the-catalaunian-plains",
    "battle-of-nedao-455": "battle-of-nedao",
    "sack-of-rome": "sack-of-rome-by-vandals",
    "wd-battle-of-ravenna-476": "battle-of-ravenna-476",
}
# where and when, against the lists: Barrington Atlas places and the encyclopedia's coordinates
MOVED = {
    "battle-of-numistro": (40.75, 15.49),
    "battle-of-the-upper-baetis": (38.03, -3.62),
    "battle-of-suthul": (36.467, 7.433),
    "battle-of-cyzicus": (40.388, 27.87),
    "battle-of-the-lycus": (40.305, 37.831),
    "battle-of-the-nile": (30.9, 31.117),
    "battle-of-resaena": (36.85, 40.067),
    "battle-of-tzirallum": (41.15, 27.8),
    "battle-of-singara": (36.323, 41.864),
    "battle-of-the-cremera": (42.029, 12.424),
    "battle-of-pometia": (41.59, 12.78),
    "battle-of-the-bagradas-river": (36.88, 9.965),
    "battle-of-the-save": (45.48, 16.37),
}
YEARS = {"battle-of-suessola": -343, "battle-of-castrum-album": -141, "battle-of-noreia": -113,
         "battle-of-mons-colubrarius": 438, "battle-of-mount-gaurus": -343, "battle-of-vesuvius": -340,
         "battle-of-trifanum": -340, "battle-of-ottolobus": -200, "battle-of-gythium": -195,
         "battle-of-mount-garganus": -72, "battle-of-daphne-271": 272, "battle-of-callinicum-298": 296}
TEXT = {
    "battle-of-suessola": ("Battle of Suessula", "Battle of Suessula (343 BC). Third Roman victory of the First Samnite War."),
    "battle-of-noreia": ("Battle of Noreia", "Battle of Noreia (113 BC). The Cimbri and Teutones defeat a consular army in the eastern Alps."),
    "battle-of-the-lycus": ("Battle of the Lycus", "Battle of the Lycus (66 BC). Pompey's night attack destroys the last army of Mithridates in Pontus."),
    "battle-of-tzirallum": ("Battle of Tzirallum", "Battle of Tzirallum (313 AD). Licinius defeats Maximinus Daia near Heraclea in Thrace."),
    "battle-of-idistaviso": ("Battle of Idistaviso", None),
    "second-battle-of-tapae": ("Battle of Tapae (101 AD)", "Battle of Tapae (101 AD). Trajan pushes into Dacia through the pass of the Iron Gates of Transylvania."),
    "battle-of-tapae-87": ("First Battle of Tapae", None),
    "first-battle-of-tapae": ("Second Battle of Tapae", None),
    "battle-of-the-upper-baetis": ("Battle of the Upper Baetis", "Battle of the Upper Baetis (211 BC). The brothers Publius and Gnaeus Scipio are defeated and killed in Spain."),
    "battle-of-colchester-61": ("Sack of Londinium", "Boudica burns Londinium (61 AD) before her defeat at Watling Street."),
    "second-battle-of-bedriacum-69": ("Second Battle of Bedriacum", None),
    "battle-of-margum-285": ("Battle of the Margus", None),
    "battle-near-burdigala": ("Battle of Burdigala", None),
    "battle-of-forum-julii": ("Battle of Forum Julii", None),
    "battle-of-mutina-i": ("Battle of Mutina (72 BC)", None),
    "battle-of-mutina-ii": ("Battle of Mutina (43 BC)", None),
    "battle-of-gythium": ("Siege of Gythium", None),
    "battle-of-mount-garganus": ("Battle of Mount Garganus", None),
    "battle-of-daphne-271": ("Battle of Daphne", None),
    "battle-of-callinicum-298": ("Battle of Callinicum", None),
    "artaxata": ("Capture of Artaxata", None),
    "tigranocerta": ("Capture of Tigranocerta", None),
    "battle-of-camulodunum": ("Destruction of Camulodunum", None),
    "battle-of-mons-colubrarius": ("Battle of Mons Colubrarius", "Battle of Mons Colubrarius (438 AD). Aetius defeats the Visigoths."),
}

RR, RE, WE, EE = "Roman Republic", "Roman Empire", "Western Roman Empire", "Eastern Roman Empire"
CAESAR = "Caesar vs Pompey and his allies"
# outcome, who fought, commander, and a text where the old one said nothing or was wrong
FOUGHT = {
    "battle-of-the-cremera": ("defeat", f"{RR} vs Veii", "Kaeso Fabius Vibulanus", "The Fabii guard the frontier against Veii as a family. They are lured into an ambush with a herd of cattle and killed."),
    "battle-of-pometia": ("victory", f"{RR} vs Pometia and the Aurunci", "Opiter Verginius and Spurius Cassius", "The town surrenders to the siege engines and is razed. Its exact place is not known."),
    "battle-of-aricia": ("victory", f"{RR} vs Aurunci", "Publius Servilius Priscus", "The Aurunci march on Rome to help the Volsci and are beaten at Aricia."),
    "battle-of-suessola": ("victory", f"{RR} vs Samnites", "Marcus Valerius Corvus", None),
    "battle-of-vesuvius": ("victory", f"{RR} vs Latin League", "Titus Manlius Torquatus and Publius Decius Mus", "The consul Decius Mus rides into the Latin line to his death, and Manlius wins the day with his reserve."),
    "battle-of-imbrinium": ("victory", f"{RR} vs Samnites", "Quintus Fabius Maximus Rullianus", "Rullianus attacks against the dictator's orders, and wins."),
    "battle-of-aquilonia": ("victory", f"{RR} vs Samnites", "Lucius Papirius Cursor", "A small troop raises a great cloud of dust and passes for a second Roman army. The exact place is not known."),
    "battle-of-populonia": ("victory", f"{RR} vs Etruscans and Boii", "Quintus Aemilius Papus", "Scouts find the Boii in ambush, and the consul surrounds them instead."),
    "battle-of-cape-hermaeum": ("victory", f"{RR} vs Carthage", "Servius Fulvius Paetinus Nobilior and Marcus Aemilius Paullus", "The Roman fleet beats the Carthaginians and picks up the survivors of Africa. On the way home a storm sinks most of it."),
    "battle-of-lilybaeum": ("victory", f"{RR} vs Carthage", "Marcus Aemilius Lepidus", "Twenty Roman ships are waiting and take seven Carthaginian ones."),
    "second-battle-of-capua": ("victory", f"{RR} vs Carthage and Capua", "Quintus Fulvius Flaccus and Appius Claudius Pulcher", "Hannibal cannot break the siege, not even by marching on Rome, and Capua falls."),
    "battle-of-ottolobus": ("victory", f"{RR} vs Macedon", "Publius Sulpicius Galba", "Roman cavalry beats that of Philip V, who barely gets away."),
    "battle-of-the-aous": ("victory", f"{RR} vs Macedon", "Titus Quinctius Flamininus", "A shepherd leads the Romans over a hidden path behind the lines of Philip V."),
    "battle-of-gythium": ("victory", f"{RR} and allies vs Sparta", "Titus Quinctius Flamininus", "Sparta loses its port. The garrison may leave."),
    "battle-of-myonessus": ("victory", f"{RR} and Rhodes vs Seleucid Empire", "Lucius Aemilius Regillus", None),
    "battle-of-mount-olympus": ("victory", f"{RR} and Pergamum vs Galatians", "Gnaeus Manlius Vulso", "The Romans storm the camp of the Galatians on the mountain."),
    "battle-of-ancyra": ("victory", f"{RR} and Pergamum vs Galatians", "Gnaeus Manlius Vulso", "The Galatian center breaks at the first charge."),
    "battle-of-noreia": ("defeat", f"{RR} vs Cimbri and Teutones", "Gnaeus Papirius Carbo", None),
    "battle-near-burdigala": ("defeat", f"{RR} vs Tigurini", "Lucius Cassius Longinus", "The consul Cassius rides into an ambush and dies. What is left of his army is sent home under the yoke."),
    "battle-of-the-tolenus": ("defeat", f"{RR} vs Marsi", "Publius Rutilius Lupus", "The Marsi ambush the consul at his bridge, and he dies of his wounds. Marius crosses further down and takes their camp."),
    "battle-of-acerrae": ("draw", f"{RR} vs Samnite rebels", "Lucius Julius Caesar", "The consul stops the rebels of Papius Mutilus at Acerrae. Neither side wins."),
    "battle-of-fucine-lake": ("defeat", f"{RR} vs Marsi", "Lucius Porcius Cato", "The consul Cato is killed while he storms a camp of the Marsi."),
    "battle-of-the-colline-gate": ("victory", "Sulla vs Marians and Samnites", "Lucius Cornelius Sulla", None),
    "battle-of-mutina-i": ("defeat", f"{RR} vs Slave Revolt", "Gaius Cassius Longinus", "The governor tries to keep Spartacus from the Alps and barely escapes alive."),
    "battle-of-picenum": ("defeat", f"{RR} vs Slave Revolt", "Lucius Gellius and Gnaeus Lentulus Clodianus", "Spartacus defeats both consuls."),
    "battle-of-mount-garganus": ("victory", f"{RR} vs Slave Revolt", "Lucius Gellius", "Crixus, who had left Spartacus with some thirty thousand men, is killed with most of them."),
    "battle-of-artaxata": ("victory", f"{RR} vs Armenia", "Lucius Licinius Lucullus", None),
    "battle-of-ilerda": ("victory", CAESAR, "Julius Caesar", None),
    "battle-of-the-bagradas-river": ("defeat", CAESAR, "Gaius Scribonius Curio", "Curio follows a retreat that is a trap. The cavalry of King Juba surrounds and destroys his army."),
    "battle-of-pharsalus": ("victory", CAESAR, "Julius Caesar", None),
    "battle-of-dyrrhachium": ("defeat", CAESAR, "Julius Caesar", None),
    "battle-of-zela": ("victory", f"{RR} vs Pontus", "Julius Caesar", "Caesar routs King Pharnaces and reports to Rome: I came, I saw, I conquered."),
    "battle-of-ruspina": ("victory", "Caesar vs the allies of Pompey", "Julius Caesar", None),
    "battle-of-thapsus": ("victory", "Caesar vs the allies of Pompey", "Julius Caesar", None),
    "battle-of-munda": ("victory", "Caesar vs the sons of Pompey", "Julius Caesar", None),
    "battle-of-forum-gallorum": ("victory", "The Senate vs Mark Antony", "Gaius Vibius Pansa, Aulus Hirtius and Octavian", None),
    "battle-of-mutina-ii": ("victory", "The Senate vs Mark Antony", "Aulus Hirtius, Decimus Brutus and Octavian", "Antony gives up the siege of the town. The consul Hirtius dies in his camp."),
    "first-battle-of-philippi": ("draw", "Antony and Octavian vs Brutus and Cassius", "Octavian and Mark Antony", "Brutus takes Octavian's camp, Antony that of Cassius, who believes that all is lost and has himself killed."),
    "second-battle-of-philippi": ("victory", "Antony and Octavian vs Brutus and Cassius", "Octavian and Mark Antony", None),
    "battle-of-caer-caradoc": ("victory", f"{RE} vs Ordovices and Silures", "Publius Ostorius Scapula", None),
    "artaxata": ("victory", f"{RE} vs Armenia", "Gnaeus Domitius Corbulo", "King Tiridates leaves by night, the city surrenders, and the Romans burn it down."),
    "tigranocerta": ("victory", f"{RE} vs Armenia", "Gnaeus Domitius Corbulo", "The second capital of Armenia opens its gates, and Rome puts a king of its own on the throne."),
    "battle-of-camulodunum": ("defeat", f"{RE} vs Iceni and Trinovantes", "", "Boudica's rebels destroy the town. The last defenders hold the temple of Claudius for two days."),
    "battle-of-tropheum-traiani-adamclisi": ("victory", f"{RE} vs Dacia and its allies", "Trajan", None),
    "battle-of-antioch": ("defeat", "Macrinus vs Elagabalus", "Macrinus", "The guard breaks through at first, but the emperor Macrinus runs away too early. A boy of fourteen takes his throne."),
    "battle-of-hormuz": ("defeat", "Parthian Empire vs Sasanians", "Artabanus IV of Parthia", None),
    "battle-of-spoleto": ("defeat", "Aemilianus vs Valerian", "Aemilianus", None),
    "battle-of-placentia": ("defeat", f"{RE} vs Juthungi", "Aurelian", "The Juthungi fall on the tired Roman army in a forest."),
    "battle-of-fano": ("victory", f"{RE} vs Juthungi", "Aurelian", "Aurelian pins the Juthungi against the river, where many of them drown."),
    "battle-of-pavia": ("victory", f"{RE} vs Juthungi", "Aurelian", "Aurelian catches the Juthungi on their way home, in the open plain."),
    "battle-of-daphne-271": ("victory", f"{RE} vs Palmyrene Empire", "Aurelian", "After Immae a rear guard of Zenobia holds a hill at Daphne, above Antioch. Aurelian's men storm it."),
    "battle-of-callinicum-298": ("defeat", f"{RE} vs Sasanian Empire", "Galerius", "King Narseh beats Galerius between Carrhae and Callinicum. Two years later Galerius takes revenge at Satala."),
    "battle-of-singara": ("draw", f"{RE} vs Sasanian Empire", "Constantius II", "The Romans break into the Persian camp by night and are driven out again. Both sides lose very many men."),
    "battle-of-mons-seleucus": ("victory", "Constantius II vs Magnentius", "Constantius II", "The last battle of the usurper Magnentius, who then kills himself."),
    "battle-of-thessalonica": ("defeat", f"{EE} vs Goths", "Theodosius I", "The new army of Theodosius is beaten by the Goths of Fritigern."),
    "battle-of-the-frigidus": ("victory", "Theodosius I vs Eugenius and Arbogast", "Theodosius I", None),
    "battle-of-arles-425": ("victory", f"{WE} vs Visigoths", "Flavius Aetius", "Aetius and his Huns drive the Visigoths of Theodoric from the walls of Arles."),
    "battle-of-rimini-432": ("defeat", "Aetius vs Bonifacius", "Flavius Aetius", None),
    "battle-of-mons-colubrarius": ("victory", f"{WE} vs Visigoths", "Flavius Aetius", None),
}


def bc(y):
    return f"{-y} BC" if y < 0 else f"{y} AD"


def clean(rows, year, prefix=""):
    bare = lambda r: r["id"][len(prefix):]  # noqa: E731
    did = {"years": 0, "twice": 0}
    for r in rows:
        m = re.search(r"--(\d+)$", r["id"])
        if m and bare(r).startswith("wd-") and r[year] == -int(m.group(1)):
            old = r[year]
            r[year] = old - 1
            if "endYear" in r:
                r["endYear"] -= 1
            r["description"] = r.get("description", "").replace(bc(old), bc(old - 1))
            did["years"] += 1
    gone = {i for i in SAME if any(bare(r) == SAME[i] for r in rows) or prefix == ""}
    first = {}
    # the atlas's own record goes before Wikidata's: it says who fought and how it ended
    for r in sorted(rows, key=lambda r: bare(r).startswith("wd-")):
        i = bare(r)
        if i in gone or not r.get("qid"):
            continue
        for other in first.get(r["qid"], ()):
            if i.startswith("wd-") and abs(other - r[year]) <= 1:
                gone.add(i)
                break
        else:
            first.setdefault(r["qid"], []).append(r[year])
    out = []
    for r in rows:
        i = bare(r)
        if i in gone:
            did["twice"] += 1
            continue
        if i in MOVED:
            r["lat"], r["lng"] = MOVED[i]
        if i in YEARS:
            r[year] = YEARS[i]
            if "endYear" in r:
                r["endYear"] = YEARS[i]
        if i in TEXT:
            r["name"] = TEXT[i][0]
            r["description"] = TEXT[i][1] or r["description"]
        if i in FOUGHT:
            outcome, sides, who, text = FOUGHT[i]
            (r["props"] if "props" in r else r).update(outcome=outcome, combatants=sides, commander=who)
            if text:
                r["description"] = f"{r['name'].split(' (')[0]} ({bc(r[year])}). {text}"
        elif i in YEARS:
            r["description"] = re.sub(r"\(\d+ (BC|AD)\)", f"({bc(r[year])})", r["description"], count=1)
        facts = r["props"] if "props" in r else r
        if i in COMMANDERS:
            facts["commander"] = COMMANDERS[i]
        if i in SIDES:
            facts["combatants"] = SIDES[i]
        out.append(r)
    print(f"  {len(rows)} -> {len(out)} {did}")
    return out


# the lists ran two names into one, or wrote a remark where the name belongs
COMMANDERS = {
    "battle-of-silva-arsia": "Lucius Junius Brutus and Publius Valerius Publicola",
    "battle-of-tifernum": "Fabius Maximus Rullianus",
    "battle-of-agrigentum": "Lucius Postumius Megellus and Quintus Mamilius Vitulus",
    "battle-of-the-lipari-islands": "Boodes and Hannibal Gisco",
    "battle-of-tunis": "Marcus Atilius Regulus",
    "battle-of-the-upper-baetis": "Hasdrubal Barca, Mago Barca and Hasdrubal Gisco",
    "battle-of-grumentum": "Hannibal",
    "first-battle-of-lamia": "Philip V",
    "second-battle-of-lamia": "Philip V",
    "battle-of-colchester-61": "",
    "battle-of-nicaea": "Septimius Severus",
    "battle-of-hormuz": "Artabanus IV",
    "battle-of-abritus": "Decius",
    "battle-of-barbalissos": "",
    "battle-of-reims": "Julian",
    "battle-of-strasbourg": "Julian",
    "battle-of-adrianople": "Valens",
    "battle-of-argentovaria": "Nannienus and Mallobaudes",
    "sack-of-rome-by-alaric": "",
    "battle-of-vienne": "",
    "battle-of-the-utus": "Arnegisclus",
    "battle-of-nedao": "Ardaric",
    "sack-of-rome-by-vandals": "",
    "battle-of-ravenna-476": "",
}
SIDES = {
    "battle-of-silva-arsia": "Rome vs Tarquinii and Veii",
    "battle-of-thermae": "Carthage vs Roman Republic",  # Hamilcar's: the side of the commander comes first
}


for name, year, prefix, shape in (
    ("battles/battles.json", "year", "", {"indent": 2}),
    ("battles/wikidata-battles.json", "year", "", {"indent": 2}),
    ("unified/battle.json", "startYear", "battle:", {"separators": (",", ":")}),
):
    path = DATA / name
    raw = path.read_text()
    print(name)
    dump_atomic(clean(json.loads(raw), year, prefix), path, ensure_ascii=False, **shape)
    if raw.endswith("\n"):
        with open(path, "a") as h:
            h.write("\n")

path = DATA / "wiki" / "cross-reference.json"
raw = path.read_text()
refs = json.loads(raw)
gone = [refs.pop(f"battle:{i}") for i in SAME if f"battle:{i}" in refs]
print(f"wiki/cross-reference.json\n  {len(gone)} of the battles that went")
if gone:
    dump_atomic(refs, path, ensure_ascii=False, separators=(",", ":"))
    if raw.endswith("\n"):
        with open(path, "a") as h:
            h.write("\n")
