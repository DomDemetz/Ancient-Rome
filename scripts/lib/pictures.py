"""Which picture stands on a town's card.

Wikipedia's article on a living city opens with its skyline, its beach, a
collage or, in Gaza and Rafah, the war. Told by the file names, in this order:
a picture of something ancient, from the article or from Wikidata; a building
of the town that the atlas knows; the article's picture as long as it does not
name something modern; none.
"""

import re
import unicodedata
from urllib.parse import unquote

import prose

ANCIENT = re.compile(
    r"roman(?!ia)|r[öo]misch|anci(?!en(?:ne)? (?:gare|mairie|[eé]cole|h[oô]tel|h[oô]pital))|antik|antic|antiq|ruin|temple|tempio|templo\b|theat|teatro (?!stab)|amphi|anfit|\barch\b|\barco\b"
    r"|\barena|coloss|frigidar|agora|forum|foro\b|acrop|museum|museo|mosa[ií]|archaeo|archeo|arqueo|arch[äa]o|scavi|excav|nymph|baths|mithr"
    r"|\btermas?\b|\bterme (?:rom|di|vesp)|thermes|column|coin|stele|inscri|relief|aqued|acued|city wall|necrop|pyram|stadium of|odeon"
    r"|bouleut|hippod|circus of|tomb|mausol|obelis[kq]|sanctuary|site of|triomph|triumph|tetrapyl",
    re.I,
)
MODERN = re.compile(
    r"skyline|collage|kolaj|montage|station|\bgare\b|bahnhof|stazione|estaci[oó]n|bombeiros|feuerwehr|pompiers|train|tram|railway|hotel|clock|town ?hall|city ?hall|mairie|rathaus|municipio"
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
    parts = unquote((url or "").split("?")[0]).rsplit("/", 2)
    name = re.sub(r"^\d+px-", "", parts[-1])
    # Commons calls the small copy of a file with a long name just that
    return parts[-2] if name == "thumbnail.jpg" and len(parts) > 2 else name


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


# modern whatever the town is called: the mairie of Saint-Paul-lès-Romans
TOWN_HALL = re.compile(r"mairie|rathaus|municipio|ayuntamiento|bahnhof", re.I)


def item_picture(url):
    """Can Wikidata's picture head a page? Not a map or a coat of arms, and not
    the town hall or the station of today. Commons turns a TIFF into a JPEG where
    it is asked for by its name and a width. The plan of Cannae is called
    "destruction", which is the Romans' and not Gaza's."""
    name = file_name(url)
    if "Special:FilePath" in url:
        name = re.sub(r"\.tiff?$", ".jpg", name, flags=re.I)
    shown = name.replace("_", " ")
    return not NO_PICTURE.search(name) and not TOWN_HALL.search(shown) and bool(
        ANCIENT.search(shown) or "battle" in shown.lower() or not MODERN.search(shown))


# These lists were joined with Wikidata by the town, so the picture was often of
# something else in it: the file name or the item must speak of the thing itself.
OF_KIND = {
    "amphitheater": r"am(?:ph|f|ph)i|anfi|arena|ar[eè]nes|coloss|theat|teatr|th[eé][aâ]tre|circus|gladiat|ludus",
    "aqueduct": r"aqu?[aeé]+?du|acued|acqued|aqua (?!vit)|cistern|castell|water|wasser|\bponte?\b|puente|bridge"
                r"|kemer|br[uü]cke|nymph|siphon|qanat",
    "mine": r"\bmin(?:e|es|a|as|ing|era|ier|iera|iere|ière)\b|miner|quarr|\bcav[ae]s?\b|latomi|shaft|galer|gallery|adit\b|gold|silver"
            r"|copper|\blead\b|\btin\b|marble|marmor|marmi|granit|porph|metal|steinbr|canter|carri[eè]re|bergwerk|smelt|slag|furnace"
            r"|m[eé]dulas|\bcorta\b|obelisk|kalkbrenn|lime ?kiln|stollen",
    "shipwreck": r"ship|wreck|[eé]pave|relitto|\bnav[ei]\b|galere|barca|\bboat|anchor|ancre|ancora|am(?:ph|f)or|anfor|\bhull\b|pecio|wrack|schiff|skip",
}
# an item that is a whole place is not the one site in it
A_TOWN = re.compile(r"\b(?:city|town|village|municipality|commune|comune|settlement|castle|church|island|polis|colony)\b", re.I)
CHURCH = re.compile(
    r"church|basilica|basilika|abbey|abbazia|chapel|capilla|cathedral|catedral|duomo|\bdom\b|iglesia|ermita|[eé]glise|chiesa|kirche|kloster"
    r"|monast|convent|priory|minster|baptist|\bsaint|\bst\b|\bsan(?:ta|to)?\b|\bs\.|agi[ao]s?\b|deir|\bmosque|mosqu[eé]e|synagog|t[uü]rbe", re.I)
TODAY = re.compile(
    r"^(?:today\b|(?:human settlement|(?:\w+ )?municipality|(?:\w+ )?commune|(?:\w+ )?comune|village|town|city|district|frazione|locality"
    r"|hamlet|suburb|quarter|parish)\b(?!.*\b(?:ancient|roman|former|ruined)\b))", re.I)


def stems(name):
    plain = unicodedata.normalize("NFKD", name or "").encode("ascii", "ignore").decode().lower()
    return {w[:5] for w in re.findall(r"[a-z]{4,}", plain)}


def is_of(key, e, url, site):
    """Is this a picture of the site, and not of the town around it? The aqueduct
    of Athens had a latrine, the Pont du Gard the temple of Nîmes, a gold mine the
    town hall. `site` is its row in the entity table."""
    cr = e.get("crossRef") or {}
    name = words(url)
    group = key.partition(":")[0]
    kind = OF_KIND.get(group)
    label, said = cr.get("label") or e.get("wikiTitle") or "", cr.get("wikidataDescription") or ""
    named = bool(said and stems(label) & stems(site.get("name")) and not TODAY.search(said) and not A_TOWN.search(said))
    if kind:
        if re.search(kind, name, re.I):
            return True
        if cr.get("containedInQid"):
            return False
        return bool(re.search(kind, f"{label} {said}", re.I)) or group == "mine" and named
    if ANCIENT.search(name) or named:
        return True
    if MODERN.search(name):
        return False
    itself = f"{site.get('name')} {site.get('subtype')} {site.get('kind')}"
    if CHURCH.search(name) and not CHURCH.search(itself):
        return False
    called = stems(site.get("name"))
    if len(called) > 1 and called <= stems(name):
        return True  # Ponte Sisto Roma.jpg
    if cr.get("containedInQid"):
        return bool(called & stems(name) - stems(label))
    return not TODAY.search(said) and not prose.about_today(e.get("extract") or "") or bool(
        CHURCH.search(itself) and CHURCH.search(name))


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
    text = e.get("extract") or ""
    if item and (ANCIENT.search(words(item["url"])) or
                 text and not LIVING.search(text[:400]) and not MODERN.search(words(item["url"]))):
        return item  # of Masada from the air, where the text is about Masada
    return picture or (None if own and modern else own)
