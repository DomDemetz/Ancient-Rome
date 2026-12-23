"""The texts taken from Wikipedia and Pleiades, made fit for a card.

tidy(): Wikipedia's plain text drops the templates and keeps what stood around
them: "Bath (RP: , locally [ba(ː)θ]) is a city". Dates are written the way the
rest of the atlas writes them, 27 BC, not 27 B.C.

first_sentence(): what a card shows. Its twin is src/lib/prose.ts.
"""

import re

ANCIENT = re.compile(
    r"\bancient|\bRoman\b|archaeolog|\bruin|antiquit|prehistoric|\bwas (?:an?|the|one|founded)\b|\bBCE?\b|Etruscan|"
    r"Phoenician|Punic|Byzantine|Greek (?:city|colony|town)|necropolis|mythical|\bformer\b|Iron Age|Bronze Age|"
    r"Neolithic|\bextinct|\babandoned|\btell\b|Hellenistic|\bfort\b",
    re.I,
)


def about_today(text):
    """Does an article open with the town of today? "Toulon is a city in the
    Provence" does, "Motya was an ancient city" does not."""
    first = first_sentence(text)
    rest = text[len(first):].strip()
    opening = f"{first} {first_sentence(rest)}" if rest else first
    return bool(re.search(r"\b(?:is|are)\b", first)) and not ANCIENT.search(opening)


IPA = "ːˈˌθðʃʒŋɪʊɛɔəɑæʁʎβɣɾʀɲʔʕɟɨɯœøʏ̯̞̥̩̃"
SOUND = re.compile(rf"\s*\[[^\[\]]*[{IPA}][^\[\]]*\]|\s/[^/\s(]*[{IPA}][^/(]*/")
LANGUAGE = r"[A-Z][\w-]+(?: [A-Z]?[\w-]+){0,3}"
# what is left of an entry in the opening parentheses once its sound is gone
EMPTY = re.compile(
    rf"(?:also|or|locally|listen|pronounced|romanized|IPA|(?:also )?(?:US|UK|RP|GA|IPA)(?: also)?|{LANGUAGE} pronunciation)?:?"
    rf"|{LANGUAGE}:"
)
RESPELLED = re.compile(r"[a-zə]*-?(?:[A-Z]{2,}[a-z]*)(?:-[a-zA-Zə]+)*|(?:[a-zə]+-)+[A-Z]{2,}(?:-[a-zə]+)*")
# after "B.C." these begin a sentence; "in 30 B.C. Augustus settled" goes on
STARTERS = (
    "The It In Its This By A From However Later As Various Modern Discovered Thought Authors "
    "Cremona Pompeius Imperial Loyal Pausanias Becoming Canae"
).split()

ABBREVIATION = re.compile(
    r"(?:^|[\s(])(?:Sts?|Mt|C[mno]|Col|ca?|cf|fl|vol|nos?|pp?|Dr|Mrs?|e\.g|i\.e|lit|approx|(?:[A-Z]\.)*[A-HJ-UWYZ])\.$"
)


def _inside(m):
    text = m.group(1)
    kept = []
    for entry in text.split(";"):
        parts = [p.strip() for p in entry.split(",")]
        good = [p for p in parts if not EMPTY.fullmatch(p) and not RESPELLED.fullmatch(p)]
        if good:
            kept.append(", ".join(good) if len(good) < len(parts) else entry.strip())
    return f" ({'; '.join(kept)})" if kept else ""


def tidy(text):
    if not text:
        return text
    keep = rf"(?=\s+(?:{'|'.join(STARTERS)})\b|\s*$)"
    for old, new in ((r"\bB\.\s?C\.\s?E", "BCE"), (r"\bB\.\s?C", "BC"), (r"\bA\.\s?D", "AD")):
        text = re.sub(old + r"\." + keep, new + ".", text)
        text = re.sub(old + r"\.", new, text)
    had_sound = SOUND.search(text)
    text = re.sub(r"\s+(?:pronounced|(?:[A-Z]\w+ )?pronunciation:?)(?=[;,)])", "", SOUND.sub("", text))
    if had_sound or re.search(r"\(\s*(?:[;,)]|or\b)|\(\s|[;:,]\s*[;,)]", text):
        text = re.sub(r"\s*\(([^()]*)\)", _inside, text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\.(?=[;,] )(?<!etc\.)(?<!\b\w\.)", "", text)
    return re.sub(r" +([,;)])", r"\1", text).strip()


def first_sentence(text):
    if not text:
        return text
    # Wikidata's descriptions begin small: "human settlement in France"
    text = re.sub(r"\.? ?\n ?,", ",", text)
    text = re.sub(r" ?\n(?!\n) ?", " ", text)
    text = text[0].upper() + text[1:]
    for m in re.finditer(r"\.\s+(?=[A-ZÀ-ÖØ-ÞĀ-Ž\"“‘'(])", text):
        s = text[: m.start() + 1]
        if not ABBREVIATION.search(s):
            return s
    return text


NO_LABEL = re.compile(r"^(wikimedia|war memorial|protected area|building phasing|cultural (property|heritage))", re.I)
OF_TODAY = re.compile(
    r"^(human settlement|(italian |spanish |urban )?municipality|commune|comune|village|town|city|district|quarter|"
    r"locality|suburb|neighbou?rhood|hamlet|frazione|urban zone|seaside resort|spa town)\b"
    r"(?!.*\b(ancient|roman|former|ruined|classical|antiquity)\b)", re.I)


def label(text):
    """Wikidata's description as a sentence: "municipality in Tyrol, Austria" is
    what an ancient town has become. "" where it says nothing."""
    text = (text or "").strip()
    if not text or NO_LABEL.match(text):
        return ""
    if OF_TODAY.match(text):
        text = f"Today {'an' if text[0].lower() in 'aiou' and not text.lower().startswith('urb') else 'a'} {text}"
    text = text[0].upper() + text[1:]
    return text if text[-1] in ".!?" else text + "."


# the shorthand of the ports catalogue
PORT_WORDS = (
    (r"\bR (?=[A-Z])", "the river "),
    (r"^the river ", "River "),
    (r"\bBA\b", "Bronze Age"),
    (r"\bacc to\b", "according to"),
)


def port_name(name):
    """Ancient Ports gives lists: "Citharista, Kitharistes, Zao". The first is
    the name; the others stay in the record. "Port at 35.12, 24.55" is none."""
    if name.startswith("Port at "):
        return ""
    name = name.split(",")[0].strip()
    for old, new in PORT_WORDS:
        name = re.sub(old, new, name)
    return name


def title(name):
    name = re.sub(r"\s{2,}", " ", name.split("THORS-AdG")[0])  # "LaseaTHORS-AdG-AncientPortsVol-III.pdf"
    return name[:1].upper() + name[1:]
