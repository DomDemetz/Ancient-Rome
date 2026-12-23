"""Which picture stands on a town's card.

Wikipedia's article on a living city opens with its skyline, its beach, a
collage or, in Gaza and Rafah, the war. Told by the file names, in this order:
a picture of something ancient, from the article or from Wikidata; a building
of the town that the atlas knows; the article's picture as long as it does not
name something modern; none.
"""

import re
from urllib.parse import unquote

ANCIENT = re.compile(
    r"roman(?!ia)|r[öo]misch|anci|antik|antic|antiq|ruin|temple|tempio|templo\b|theat|teatro (?!stab)|amphi|anfit|\barch\b|\barco\b"
    r"|\barena|coloss|frigidar|agora|forum|foro\b|acrop|museum|museo|mosa[ií]|archaeo|archeo|arqueo|arch[äa]o|scavi|excav|nymph|baths|mithr"
    r"|\btermas?\b|\bterme (?:rom|di|vesp)|thermes|column|coin|stele|inscri|relief|aqued|acued|city wall|necrop|pyram|stadium of|odeon"
    r"|bouleut|hippod|circus of|tomb|mausol|obelisk|sanctuary|site of|triomph|triumph|tetrapyl",
    re.I,
)
MODERN = re.compile(
    r"skyline|collage|kolaj|montage|station|train|tram|railway|hotel|clock|town ?hall|city ?hall|mairie|rathaus|municipio"
    r"|ayuntamiento|casino|beach|plage|playa|night|nocturn|de nuit|sign in|airport|destruct|images of war|downtown"
    r"|city.cent|centre.?ville|shops|street|\brue\b|boulevard|marina\b|skyscraper|new abdali|new akhmim|from space"
    r"|iss\d|linux|railway|kranh|trevi fountain|plaza|pla[çc]a|pra[çc]a|piazza|place de|(?<!registan)square|meydan|sazova|maidan",
    re.I,
)
# a coat of arms, a PDF, and maps: the card stands on one
NO_PICTURE = re.compile(
    r"\.pdf|\.tiff?|\.xcf|_COA|blason|coat_of_arms|[_(]location|dimos_|map(pa?)?[_.]|_map\b|(?<!logische_)karte"
    r"|-en\.png|_routes|_world_|legend\.|dacia(_forts)?\.png|dioecesis|territory|environs|liburnia_|fossat|fossar"
    r"|proconsularis_spqr|schenkelgau|atropatene|555ad|limes1|battles_|^(?!.*(plan|battle)).*\.svg",
    re.I,
)
# an article that opens so is about the town of today
LIVING = re.compile(
    r"\bis (?:a|an|the|one of)\b(?![^.]{0,60}\b(?:ancient|former|ruined|archaeolog|lost)\b)[^.]{0,90}\b(?:city|town|comune|commune|municipality|village|capital|resort|port|district|suburb|prefecture|metropolis)\b"
)
BUILDINGS = ("amphitheater:", "building:", "aqueduct:", "religion:", "pleiades:")
RANK = (
    (5, r"colosseum|maison carr|arena|temple of (?!vesp)|arch of (?!dol)"),
    (4, r"amphithea|theat(?:er|re)|\btemple|\barch\b|arc de|arco|aula palatina|hippodrome|mausoleum"),
    (3, r"\bbaths?\b|thermae|bridge|ponte|puente|pont\b|porta\b|gate|walls|forum|circus|mithr|basilica (?!of)"),
    (2, r"aqueduct|villa|tomb|necropolis"),
)
# where the longest article is not the one everybody knows
BEST_KNOWN = {
    "pl-423025": "amphitheater:flavian-amphitheater",
    "pl-148142": "building:353133531",
    "pl-148217": "building:438050385",
    "pl-256155": "building:683849730",
    "pl-727070": "building:941771944",
    "pl-432815": None,  # Puteoli: the villa at Posillipo is Naples'
}


def file_name(url):
    name = unquote((url or "").split("?")[0].rsplit("/", 1)[-1])
    return re.sub(r"^\d+px-", "", name)


def words(url):
    return file_name(url).replace("_", " ")


def from_file_name(url):
    """What a file name says without its numbers, dates and codes."""
    name = words(url).rsplit(".", 1)[0]
    name = re.sub(r"\s*(?:-\s*)?panoramio.*$|\s+on \w+ \d+, \d{4}$", "", name, flags=re.I)
    return re.sub(r"(?:[\s(]+(?:PA)?\d[\d\-.)]*)+$", "", name).strip(" -,")


def usable(thumb):
    if isinstance(thumb, str):
        thumb = {"url": thumb}
    return thumb if thumb and not NO_PICTURE.search(file_name(thumb["url"])) else None


def rank(key, e):
    if not e.get("wikiTitle"):
        return 0
    return next((n for n, p in RANK if re.search(p, e["wikiTitle"], re.I)), 0)


def of_buildings(features, join):
    """Town -> the picture of its best known building, and how good it is."""
    best = {}
    for key, e in features.items():
        node = (join.get(key) or {}).get("node")
        t = e.get("thumbnail")
        if not node or not t or not key.startswith(BUILDINGS) or MODERN.search(words(t["url"])):
            continue
        n = rank(key, e)
        if BEST_KNOWN.get(node, key) is None:
            continue
        if BEST_KNOWN.get(node) == key:
            n = 9
        if not n and not ANCIENT.search(words(t["url"])):
            continue
        order = (n, len(e.get("extract") or ""), key)
        if node not in best or order > best[node][0]:
            best[node] = (order, {**t, "caption": e.get("wikiTitle") or from_file_name(t["url"])})
    return {node: (order[0], t) for node, (order, t) in best.items()}


def for_town(e, building):
    """The picture for this entry, or None. e holds the encyclopedia's text."""
    if building and building[0] == 9:
        return building[1]
    own = e.get("thumbnail")
    if own:
        name = words(own["url"])
        modern = MODERN.search(name)
        if ANCIENT.search(name) or not modern and not LIVING.search((e.get("extract") or "")[:400]):
            return own
    n, picture = building or (0, None)
    if n:
        return picture
    item = usable((e.get("crossRef") or {}).get("imageUrl"))
    if item and ANCIENT.search(words(item["url"])):
        return item
    return picture or (None if own and modern else own)
