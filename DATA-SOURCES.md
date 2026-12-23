# Data Sources & Attribution

This project is an interactive atlas built on top of open scholarly data about the
ancient world. **The underlying geographic and historical data is not ours** — it comes
from the public archaeological and digital-humanities commons listed below. We are
grateful to these projects and reproduce their required attribution here.

The application code, the narrative/editorial content, and the interface are our own
(see `LICENSE`). The data carries the licenses of its respective sources.

## Core place & geography data

| Source                                                                              | What we use                                                                   | License                                                                                                    | Attribution                                                                                                                          |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Pleiades](https://pleiades.stoa.org/)                                              | Ancient places, coordinates, names                                            | **CC-BY 3.0** ✅                                                                                           | Ancient World Mapping Center & Institute for the Study of the Ancient World                                                          |
| [AWMC geodata](https://github.com/AWMC/geodata)                                     | Ancient coast by period, lakes, rivers, roads                                 | **ODbL 1.0** ✅ — _share-alike_                                                                            | AWMC; derived from the Barrington Atlas & OpenStreetMap                                                                              |
| [DARE](https://imperium.ahlfeldt.se/)                                               | Roads, settlements, provinces, water                                          | **CC-BY-SA 3.0** ✅ — _share-alike_                                                                        | Johan Åhlfeldt (Digital Atlas of the Roman Empire)                                                                                   |
| [Mapterhorn](https://mapterhorn.com/)                                               | Elevation behind the relief (tiles baked to z7, live beyond)                  | open terrain data, credits per source at [mapterhorn.com/attribution](https://mapterhorn.com/attribution/) |
| [Natural Earth](https://www.naturalearthdata.com/)                                  | Vegetation color of the land; coast, lakes, rivers beyond the ancient sources | **Public domain** ✅                                                                                       |
| [ORBIS v2](https://github.com/emeeks/orbis_v2)                                      | Route network / travel model                                                  | **MIT** ✅                                                                                                 | Elijah Meeks & Walter Scheidel, Stanford University                                                                                  |
| [Vici.org](https://vici.org/)                                                       | Archaeological sites                                                          | **CC-BY-SA 3.0** ✅ — _share-alike_                                                                        | René Voorburg / Vici.org contributors                                                                                                |
| [Cliopatria (Seshat)](https://github.com/Seshat-Global-History-Databank/cliopatria) | World polity shapes over time                                                 | **CC-BY 4.0** ✅ verified                                                                                  | Seshat Global History Databank (Nature Sci Data 2025)                                                                                |
| [DARMC / Mapping Past Societies](https://darmc.harvard.edu/)                        | Late-antique provinces (AD 303–324, AD 500); Islamic conquest phases 622–750  | **CC-BY-NC-SA 4.0** ⚠️ _non-commercial, share-alike_ (verified 2026-07-11)                                 | Harvard University; Barrington-derived. Fetched via harvard-cga.maps.arcgis.com FeatureServer (Roman_World 15–16, Medieval_World 71) |
| [Seshat Databank](https://seshat-db.com/)                                           | Polity capitals & descriptions (live API)                                     | **CC-BY** (per Zenodo release) ✅ verified 2026-07-11                                                      | Seshat Global History Databank; joined to Cliopatria via SeshatID                                                                    |
| [Wikidata](https://www.wikidata.org/)                                               | Structured entity data                                                        | **CC0** (public domain)                                                                                    | Wikidata contributors                                                                                                                |
| [Wikipedia](https://en.wikipedia.org/)                                              | Entity descriptions / enrichment                                              | text under **CC-BY-SA 4.0**                                                                                | Wikipedia contributors                                                                                                               |

## Layer-specific data

| Source                                                                                            | Layer                      | License                                                         | Attribution                                                                                                                                         |
| ------------------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Itiner-e](https://zenodo.org/records/17122148)                                                   | Roman roads from zoom 7 in | **CC-BY-NC 4.0** ⚠️ _non-commercial_                            | de Soto, Pažout, Brughmans et al.                                                                                                                   |
| [Hanson 2016, Cities Database](http://oxrep.classics.ox.ac.uk/databases/cities/) (OxREP)          | City sizes, Roman height   | none stated; asks to be cited ⚠️ checked 2026-12-23             | Hanson, J. W. (2016). Cities Database (OXREP databases). Version 1.0. DOI 10.5287/bodleian:eqapevAn8                                                |
| [Chandler / Modelski](https://doi.org/10.6084/m9.figshare.2059494), digitized by Reba et al. 2016 | City sizes over time       | none stated on FigShare ⚠️ checked 2026-12-23                   | Reba, Reitsma & Seto (2016), Scientific Data 3:160034                                                                                               |
| [OxREP](https://oxrep.classics.ox.ac.uk/)                                                         | Mines, shipwrecks          | OxREP terms _(confirm)_ ⚠️                                      | Oxford Roman Economy Project                                                                                                                        |
| [Epigraphic Database Heidelberg](https://edh.ub.uni-heidelberg.de/data)                           | Inscriptions               | **CC-BY-SA 4.0** ✅ verified 2026-12-23                         | EDH, Heidelberg Academy of Sciences: counted per place and half century (`ingest-epigraphy.py`). Mostly Latin; Rome and Italy are far from complete |
| DARMC / OxREP                                                                                     | Shipwrecks                 | **CC-BY-NC-SA 4.0** (DARMC/MAPS) ✅ verified — _non-commercial_ | DARMC, Harvard / OxREP                                                                                                                              |
| [Roman-Battles-Droid](https://github.com/rharriso/Roman-Battles-Droid)                            | Battles (classical)        | **no explicit license** ⚠️ verified 2026-07-04                  | rharriso — attribution given; plan: re-source from Wikidata (CC0)                                                                                   |
| [roman-amphitheaters](https://github.com/roman-amphitheaters/roman-amphitheaters)                 | Amphitheaters              | **Unlicense** (public domain) ✅ verified                       | Sebastian Heath et al.                                                                                                                              |
| Sciences-Po cross-verified database                                                               | Notable people             | **CC-BY-SA** ⚠️                                                 | Sciences-Po                                                                                                                                         |
| [Pelagios / Peripleo / Recogito](https://pelagios.org/)                                           | Place gazetteer links      | CC-BY _(confirm)_ ⚠️                                            | Pelagios Network                                                                                                                                    |
| [iDAI.gazetteer](https://idai.world/)                                                             | Archaeological sites       | DAI terms _(confirm)_ ⚠️                                        | Deutsches Archäologisches Institut                                                                                                                  |

✅ = license verified 2026-07-01 against the source (or the source's own attribution string).
⚠️ = confirm the exact terms before relying on this layer commercially.

## ⚠️ Important: one source is non-commercial

**Itiner-e** (the detailed Roman roads, shown from zoom 7) is **CC-BY-NC 4.0** — _non-commercial_.

- ✅ Fine for this project's current use: a free, open-source, non-commercial atlas.
- ❌ It would **block any commercial use** of those roads. If this ever becomes a
  paid product, obtain a commercial license or take it out
  (`src/data/itinere/` and `DetailRoadLayer`): `RoadLayer` then draws DARE's
  network at every zoom, as it does while the detailed one loads.

## Share-alike sources

**AWMC (ODbL), DARE (CC-BY-SA), and Vici (CC-BY-SA)** are copyleft _on the data_:

- Any dataset we redistribute that is derived from them must be offered under
  compatible share-alike terms. We therefore keep our integrated data **open**.
- This does **not** restrict our application **code** or original **narrative
  content** — those are separate works under our own `LICENSE`.

## The ancient coastline: what is evidence and what is our choice

The sea follows AWMC's open-water work, which corrects OpenStreetMap's coast to
antiquity and dates five periods (archaic to 490 BC, classical to 330, hellenistic to
30 BC, roman to AD 300, late to 640). Where AWMC is silent we chose, and say so:

- **Before 490 BC** the archaic shore stands for all earlier centuries.
- **Pella and Oiniadai**: open water until 330 BC (AWMC's classical shape), land after.
- **Utica**: the hellenistic shape until 30 BC, then the late one, since the Bagradas
  had silted the bay by the empire. AWMC has no roman shape there.
- **Tiber**: today's course from OpenStreetMap (`scripts/rivers-close.json`). AWMC's line, drawn
  for 1:500,000, ran up to a kilometer west of the city; today's passes under every known
  bridge. Below 41.77 north it takes the loop past Ostia that a flood cut off in 1557.
- **Shore at Ostia and Portus** (`scripts/old-shores.json`): AWMC's coast lies up to a kilometer
  out to sea from the baths and the synagogue that stood on the beach, and cuts through the
  harbor of Portus. Ours follows the town, after `File:OstiaAntica-SchemaRegioni.jpg` on
  Wikimedia Commons (CC BY-SA 3.0), and the finds at Portus; north of 41.79 and south of 41.745
  the line is our guess.
- **Head of the Persian Gulf**: AWMC's late shape for all of antiquity. It surely lay
  further north in earlier centuries; how far is disputed.
- **After AD 640** the undated base coast is shown.
- **Relief is today's**: silted plains (Ephesus, the Po delta) keep their modern height
  under the ancient water line. Reservoirs are left out of the water, though their flat
  surface can still be seen in the elevation.

- **Borders and islands**: Cliopatria's polity shapes stop short of the coast and leave out
  small islands. We let each one run to the ancient shore and give it the small islands
  close by that no other state holds (`scripts/extend-to-sea.py`). From 133 BC Rome also
  gets the outer Aegean islands, one island on from the next, and between 30 BC and AD 430,
  when no one else held a Mediterranean shore, those up to 100 km out.
- **Borders, corrected** (`scripts/correct-territories.py`): Cliopatria counts Numidia, Rome's
  ally, as Roman from 212 to 198 BC; it leaves out the East in 31 BC because Antony held it;
  and it holds the line of the Antonine Wall from 154 to 183 instead of 142 to about 162.
- **Sea lanes**: ORBIS's lanes follow a coarse mesh that crosses headlands and islands. We
  keep ports, corridor and ORBIS's distances and lay the line over water.

`public/ground/water/` is derived from AWMC geodata and is offered under the **ODbL**.

## Sites known only to a map square

About 670 of the Pleiades sites carry "rough" precision: a square of the Barrington Atlas,
0.25 to 1 degree wide. Pleiades gives the square's center as coordinate. We show such a site
as a hollow ring in the middle of the square's land and say how far off it may be.

## What a site is

Vici.org's own category decides (`src/data/registry/vici-categories.json`): a nuraghe is a
watchtower, not a fort. Its "industry" covers harbors, cisterns, presses and potteries as well
as mines; there the site's name and description decide (`scripts/lib/vici_kinds.py`), and where
they say nothing the popup reads "Workshop · industrial site".

Until December 2026 the atlas showed 400 oil and wine presses credited to OxREP and Pleiades.
They had been compiled without a source: of the 318 credited to OxREP, 7 lie within a
kilometer of one of the 232 located presses in OxREP's database. They are gone; the presses
shown now are Vici.org's. About 350 mines and quarries and 210 shipwrecks from the same
compilation are still shown. Most name real mines and wrecks, but their coordinates are
approximate and "OxREP" is not where they were taken from.

## Attribution in the product

The running app surfaces these credits in two visible places (a license _requirement_):

- The **map attribution control** (bottom of the map) names the tile and data sources,
  expanding as layers are toggled on.
- The **landing-page footer** credits the core sources and links back here.
