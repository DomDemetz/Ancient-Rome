# Scripts

~110 scripts in four working families plus an archive. When adding a script,
place it by family; when a one-shot patch has been applied and committed,
`git mv` it to `archive/`.

## The pipeline (wired, ordered)

`npm run build-data` → `build-data.sh` is the canonical rebuild. Order matters:

1. `build-entities.py` — canonical place nodes (DARE + Chandler + Hanson +
   Modelski + Pleiades + Vici + wd-settlements)
2. **Unified chunks** (STEP 1b): `build-unified-entities.ts` (regen preserves
   chunk-resident enrichments by id-merge) → `normalize-unified-qids.py` →
   `enforce-qid-tombstones.py` → `floor-estimated-dates.py` →
   `floor-era-named-dates.py` → `apply-event-caps.py` →
   `attach-nodes-to-unified.py`
   Then `fix-articles.py` (takes out the encyclopedia articles listed in
   `src/data/wiki/article-fixes.json`: matched by name, about something else) and
   `clean-battles.py` (one battle, one point, in the right year and place, and who won), and
   `pleiades-periods.py` (a period is its years, not the year in its middle).
3. `clean-places.py` (one node per city, populations with their sources' limits),
   then `attach-nodes-to-unified.py` once more (the nodes it merged and moved),
   `pack-shapes.ts` (territories and empires as TopoJSON), `build-empire-size.py`
   (the shape on the timeline, measured from the same borders), `integrate-orbis-nodes.py`
4. **Derived stores** (STEP 2b): `build-entity-table.py` →
   `build-entity-search.py` → `build-knowledge.py` → `build-sights.py` (what a city's
   page lists as nearby) → `build-manifest.py`.
   The entity table/search manifest MUST rebuild after any upstream date or
   QID change — MonumentLabels and search read them.
   The cards of the notable cities say what `src/data/wiki/city-texts.json` says
   (id → text, written by hand); the encyclopedia's opening is about the city of today.

`data-hygiene.sh` bundles the rerunnable cleanup passes.
Validation: `npm run validate` (schemas) and `npm run validate:entities`
(ratchet vs `validation-baseline.json` + `validate-golden.py`). The ratchet
only ever goes DOWN: fix at the pipeline, or justify the reset in the commit.

## The ground (`public/ground/`, rebuilt by hand)

Sea, lakes, rivers and relief are the project's own map tiles; nothing comes
from a tile service. Rebuild only when a source or the look changes:

1. `fetch-ground-sources.sh <dir>` — AWMC, Natural Earth (~900 MB, outside the repo)
2. `build-water-tiles.py <dir>/water` — the ancient coast by period, lakes, rivers
3. `build-ground-tint.py <dir>/tint` — vegetation color
4. `build-ground-tiles.ts <dir>/elevation --fetch` — relief z0-7; closer zooms are
   shaded in the browser by the same `src/features/map/ground/relief.ts`
5. `extend-to-sea.py <dir>/water territories`, then `... empires` — lets the borders run
   out under the sea.
   Rerun after `clip-to-land.py` or any change to `territories.json`, then
   `python3 scripts/correct-territories.py` (where the source's borders are wrong; needs shapely;
   the facts it must meet are in `src/data/territories/history.txt`),
   `python3 scripts/correct-empires.py` (the same for the other states, with their own
   `history.txt`; runs once on freshly extended shapes) and `npx tsx scripts/pack-shapes.ts`

A new Cliopatria release: `ingest-cliopatria.py <cliopatria.geojson>` → `clip-to-land.py
<ne_50m_land.json> empires` → `extend-to-sea.py <dir>/water empires` → `correct-empires.py` →
`pack-shapes.ts` → `build-empire-size.py` → `build-runtime-registry.py`, `build-entity-search.py`, `build-manifest.py`.
`npx vitest run src/data/empires` then says which facts the new release breaks.

`build-roads.py <roads.geojson>` packs Itiner-e's network for the browser and dates both road
networks by the year their land became Roman; rerun it after a change to `territories.json`.

`route-sea-lanes.py` lays ORBIS's sea lanes on the same water (after `enrich-temporal.ts`);
`check-coast.py` lists sites that stand in the sea and ports far from any water;
`place-grid-squares.py` (part of `build-data`) handles the sites known only to a map square.

`fix-water.py` + `water-corrections.json` keep modern reservoirs and canals out of
`dare/water.json`; `generate-dare-layers.ts` runs it.

## City plans (`src/data/city-plans/`)

`city-plans/rome.py`, `constantinople.py`, `pompeii.py` and `ostia.py` are tables: what stood in the city, from
when to when, with a line about each.
Outlines are the surveyed remains in OpenStreetMap, or drawn from published dimensions where
nothing is left (`rect`, `ellipse`, `theater`…; the app says which). `plan.py` holds the tools.

    python3 scripts/city-plans/fetch.py rome <dir>    # OpenStreetMap and article ids, ~30 MB
    python3 scripts/city-plans/rome.py <dir>          # needs shapely

A new city: a box in `fetch.py`, its own table, an entry in `src/data/city-plans/index.ts`, and
a few dated facts in `city-plans.test.ts`. Ostia's plan has Portus on it too. Where the shore has moved, `coast` draws the old one;
`old-shores.json` moves it on the map of the empire too (`build-water-tiles.py`).
Pompeii also has the walls inside the houses (`rooms`) and buildings nobody has dated (`seen`: known
only as standing when the city was buried). Each run also writes the city's rows in `names.json`,
the buildings the search can find on the plans.

## Ingest tools (`ingest-*`, `generate-*`, `process-*`)

One per dataset; rerunnable when a source updates (new Cliopatria release,
fresh vici dump, Wikidata battles refresh; `ingest-epigraphy.py` for a new EDH dump,
`ingest-pleiades-extent.py` for the size of ancient sites). Each writes into `src/data/` and
is followed by a `build-data` run.

## Enrichment tools (`enrich-*`, `fetch-*`, `match-*`, `backfill-*`)

Network sweeps (Wikipedia extracts, Wikidata QIDs/images, geo-matching).
Resumable by design; they cache under `src/data/downloads/` (gitignored).
After any QID-touching sweep, rerun `enforce-qid-tombstones.py` — wrong QIDs
tend to get re-matched (the validator's resurrected-qid rule catches misses).

## Adjudication (`resolve-*`, `apply-*`)

Plan-producing scripts (`resolve-same-qid-groups.py` → plan JSON) and their
appliers (`apply-same-qid-plan.py`, `apply-qid-verdicts.py`). Decisions land
in `src/data/review/qid-cleanup-log.json` (the tombstone ledger) and
`src/data/entities/same-qid-links.json` (adjudicated shared identity).

## `archive/`

Applied one-shot patches, incident fixes, and superseded versions — kept for
reference, not part of any flow. Nothing may reference `archive/` from live
code or pipeline scripts.
