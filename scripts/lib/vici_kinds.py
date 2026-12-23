"""What a vici.org site is, from vici's own category.

ingest-vici.ts folds vici's 25 categories into a dozen site types. What that
lost is kept in registry/vici-categories.json and put back here: a Sardinian
nuraghe is a watchtower to vici, not a fort, and "industry" is, in vici's
words, "a workshop or an industry, for example a harbor or mine". Taken for
mines, 2,600 presses, cisterns, harbors and potteries were drawn as mines.
"""

import json
import re
from pathlib import Path

REG = Path(__file__).resolve().parent.parent.parent / "src" / "data" / "registry"

# the first pattern that fits wins; the name speaks before the description
INDUSTRY = [(kind, re.compile(p, re.I)) for kind, p in [
    ("lighthouse", r"lighthouse|\bpharos\b|leuchtturm"),
    ("press", r"(oil|olive|wine|grape)[ -]?(press|mill)|winepress|\bpress(house|room|ing)?\b|torcular|trapetum|ölpresse|weinpresse|kelter|huilerie|almazara|pressoir|frantoio|\blagar\b|winery"),
    ("cistern", r"cistern|zisterne|citerne|aljibe|algibe|reservoir|water ?tank|water ?pool"),
    ("dam", r"\bdams?\b|\bpresa\b|barrage|staudamm|\bweir\b"),
    ("port", r"\bport(us|o)?\b|harbou?r|hafen|\bhaven\b|\bmol[eo]\b|\bpiers?\b|breakwater|shipyard|ship-?sheds?|\bquays?\b|\bkade\b|anchorage|embarcadero|puerto|neoria|\bdocks?\b"),
    ("workshop", r"potter|kilns?\b|töpfer|ziegel|tuilerie|tegul|\bfours?\b|\bofen|öfen|\bovens?\b|\bforn[oi]\b|fornac|figlina|\bhornos?\b|atelier|workshop|officina|werkplatz|craft|amphora|\btiles?\b|brick|\bglass|garum|salting|cetari|\bfish|salaz|saltern|\bsalinas?\b|saltwork|foundry|smithy|schmiede|\bdye|purple|fuller|textile|tanner|\bmint\b|potier|alfar|ceramic|keramik|céramique|sigillata|kalkofen|kalkbren|\blime ?(kiln|burn)|baker|\bmills?\b|watermill|molino|mühle|moulin|mulino|\bforge"),
    ("mine", r"\bmin(e|es|ing|ning|as?|iera|ería)\b|quarr|\bquary|canter[ai]|\bcava\b|\bcave (di|de)\b|steinbr|steengroeve|carri[eè]re|bergbau|bergwerk|pingen|pozzolana|\bgold|\bcopper|\bsilver|\blead\b|\btin\b|\biron\b(?! age)|marble|slag|\badit|opencast|lapicid|pedreira|extraction|smelt|verhüttung"),
    ("farm", r"\bfarms?\b|farming|farmstead|bauernhof"),
    ("bath", r"thermae|\bbaths?\b"),
    ("cemetery", r"cemetery|necropolis"),
    ("forum", r"\bagora\b|\bforum\b|macellum|\bmarket\b|mercato"),
    ("building", r"granar|horre[au]|warehouse|storehouse|magazine|speicher|\bsilos?\b"),
]]

# (site type we ship, vici's category) -> kind
FINER = {
    ("fort", "watchtower"): "watchtower",
    ("fort", "camp"): "camp",
    ("settlement", "mansio"): "road-station",
    ("other", "building"): "building",
    ("other", "shipwreck"): "shipwreck",
}
SUBTYPE = {("temple", "altar"): "altar", ("road", "milestone"): "milestone"}


def load_categories():
    """vici id ("vici-123") -> vici's category, where the site type lost it"""
    with open(REG / "vici-categories.json") as f:
        return {f"vici-{i}": cat for cat, ids in json.load(f).items() for i in ids}


def industry_kind(name, description):
    """(kind, subtype) of a site vici files under industry"""
    for text in (name or "", description or ""):
        for kind, pattern in INDUSTRY:
            if pattern.search(text):
                return kind, "granary" if kind == "building" else None
    return "workshop", "industrial site"  # vici says no more, so neither do we
