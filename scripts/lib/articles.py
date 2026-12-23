"""Which encyclopedia article is not about which record.

The articles came in by matching names, and a name is often enough for the wrong
one: the siege of Masada had the article on its cable car, Caesar's battle of the
Nile had Nelson's, an aqueduct of Palmyra the battle of 1941. The matches people
or checks have thrown out are listed in wiki/article-fixes.json:

  id -> { "not": [titles and QIDs that are about something else],
          "in":  [titles and QIDs of the town or island it lies in],
          "article": {title, qid, extract, thumbnail},   the right one, if any
          "picture": false }   the picture is of something else

`not` goes. `in` stays as a link to the place, without its text and picture: a
wreck off Kyrenia is not "a city on the northern coast of Cyprus".
"""

import json
import re
from pathlib import Path
from urllib.parse import quote, unquote

DATA = Path(__file__).resolve().parent.parent.parent / "src" / "data"
FIXES = DATA / "wiki" / "article-fixes.json"
ARTICLE = ("extract", "romanEraExtract", "thumbnail", "wikipediaUrl", "wikiTitle", "wikidataId",
           "wikidataUrl", "description", "descriptionSource", "romanRelevance", "wrongArticle")
# a picture named after the thing itself was not taken from the article
OWN_PICTURE = re.compile(r"amphi|anfite|arena|aqu|acqu|temple|tempio|theat|teatro|therm|mithr|villa|wreck|mine|quarr|roman", re.I)


def load():
    return json.load(open(FIXES))


def title_of(url):
    return unquote(url.split("/wiki/")[-1]).replace("_", " ").split("#")[0] if url else None


def url_of(title):
    return "https://en.wikipedia.org/wiki/" + quote(title.replace(" ", "_"), safe="(),:'–")


A_TOWN = re.compile(r"\b(?:city|cities|town|village|municipality|commune|comune|settlement|frazione|city-state|colony)\b", re.I)


def the_town_around(key, e, kinds):
    """Mines, aqueducts, arenas and wrecks were joined with Wikidata by the town:
    an item that is a town, and says nothing of a mine, is where the mine lies."""
    kind = kinds.get(key.partition(":")[0])
    cr = e.get("crossRef") or {}
    said, label, title = cr.get("wikidataDescription") or "", cr.get("label") or "", title_of(cr.get("wikiUrl"))
    if not kind or not cr.get("qid") or not A_TOWN.search(said) or re.search(kind, f"{said} {label} {title}", re.I):
        return None
    return {"in": [t for t in (cr["qid"], label, title) if t]}


def clean_ref(cr, fix):
    """Take what belongs to the wrong article out of a cross-reference record."""
    wrong, inside = set(fix.get("not", ())), set(fix.get("in", ()))
    title = title_of(cr.get("wikiUrl"))
    if title in wrong:
        cr.pop("wikiUrl")
    hit = title in wrong or title in inside
    if cr.get("containedInQid") in wrong:
        cr.pop("containedInQid")
        hit = True
    if cr.get("qid") in wrong | inside:
        q = cr.pop("qid")
        if q in inside:
            cr.setdefault("containedInQid", q)
        hit = True
    if hit or cr.get("containedInQid") in inside:
        for k in ("wikiExtract", "label", "wikidataDescription", "wdProps"):
            cr.pop(k, None)
        if not cr.get("descriptionSrc"):
            cr.pop("description", None)
        if cr.get("imageUrl") and not cr.get("imageSrc") and not OWN_PICTURE.search(cr["imageUrl"].split("/")[-1]):
            cr.pop("imageUrl")
    if fix.get("picture") is False:
        cr.pop("imageUrl", None)
    if fix.get("article"):
        cr["wikiUrl"] = url_of(fix["article"]["title"])
        cr["qid"] = fix["article"]["qid"]
    return cr


def clean_entry(e, fix):
    """The same for an entry of the knowledge store, which has the article's text."""
    flagged = set(fix.get("not", ())) | set(fix.get("in", ()))
    title = e.get("wikiTitle") or title_of(e.get("wikipediaUrl"))
    if title in flagged or e.get("wikidataId") in flagged or not title:
        for k in ARTICLE:
            e.pop(k, None)
    if title_of(e.get("wikipediaUrl")) in flagged:  # a text of our own, linked to the wrong article
        e.pop("wikipediaUrl")
    if fix.get("picture") is False:
        e.pop("thumbnail", None)
    if e.get("crossRef"):
        e["crossRef"] = clean_ref(dict(e["crossRef"]), fix)
        research = e["crossRef"].get("pleiadesDescription")
        if research and not e.get("description"):
            e["description"], e["descriptionSource"] = research, "pleiades"
    a = fix.get("article")
    if a:
        for k in ARTICLE:
            e.pop(k, None)
        e.update(wikiTitle=a["title"], wikipediaUrl=url_of(a["title"]), wikidataId=a["qid"],
                 extract=a["extract"], description=a["extract"], descriptionSource="generic")
        if a.get("thumbnail"):
            e["thumbnail"] = a["thumbnail"]
    return e
