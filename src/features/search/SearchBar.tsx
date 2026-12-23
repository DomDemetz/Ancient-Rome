import { useState, useRef, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import Fuse from 'fuse.js'
import { useShallow } from 'zustand/shallow'
import { Search, X } from 'lucide-react'
import { connections, entities } from '@/data'
import citiesSearchJson from '@/data/registry/cities-search.json'

// Tiny build-time manifest of the Chandler cities (see ENTITY-MODEL.md):
// name, coords, lifespan within the atlas window, and peak-population year.
interface CitySearchEntry {
  id: string
  n: string
  lat: number
  lng: number
  s: number
  e: number
  p: number
  /** ancient name */
  a?: string
}
const CITY_SEARCH = citiesSearchJson as CitySearchEntry[]

import emperorsSearchJson from '@/data/registry/emperors-search.json'
import battlesSearchJson from '@/data/registry/battles-search.json'
import empiresSearchJson from '@/data/registry/empires-search.json'
import peopleSearchJson from '@/data/registry/people-search.json'
interface EmperorSearchEntry {
  id: string
  n: string
  s: number
  e: number
  d: string
}
interface BattleSearchEntry {
  id: string
  n: string
  y: number
  lat: number
  lng: number
}
interface PersonSearchEntry {
  id: string
  n: string
  lat: number
  lng: number
  b: number
  d: number | null
  r: string
}
// Rows from registry/entity-search.json — generated from the canonical
// entity table (scripts/build-entity-search.py), one row per real-world
// entity with duplicates already collapsed. `k` is the cross-reference
// detail key the panel opens with.
interface SiteSearchEntry {
  k: string
  n: string
  t: string
  st?: string
  la: number
  lo: number
  s?: number
  e?: number
  f?: number
  u?: number
  a?: string
}
const EMPEROR_SEARCH = emperorsSearchJson as EmperorSearchEntry[]
const BATTLE_SEARCH = battlesSearchJson as BattleSearchEntry[]
const EMPIRE_SEARCH = empiresSearchJson as CitySearchEntry[]
const PEOPLE_SEARCH = peopleSearchJson as PersonSearchEntry[]

let _siteSearchCache: SiteSearchEntry[] | null = null
let _siteSearchPromise: Promise<SiteSearchEntry[]> | null = null
function loadSiteSearch(): Promise<SiteSearchEntry[]> {
  if (_siteSearchCache) return Promise.resolve(_siteSearchCache)
  if (!_siteSearchPromise) {
    _siteSearchPromise = Promise.all([
      import('@/data/registry/entity-search.json'),
      import('@/data/city-plans/names.json'),
    ]).then(([sites, names]) => {
      _planNames = names.default as unknown as PlanNames
      _siteSearchCache = sites.default as SiteSearchEntry[]
      return _siteSearchCache
    })
  }
  return _siteSearchPromise
}
// Buildings on the city plans that have no record of their own, by city
// (scripts/city-plans/plan.py)
type PlanNames = Record<
  string,
  Array<[name: string, latin: string, lat: number, lng: number, from: number, to: number]>
>
let _planNames: PlanNames = {}
// NOT eagerly loaded: the 2.4 MB entity manifest waits for the first
// search interaction instead of taxing every visitor's boot
import { useSelectionStore } from '@/stores/useSelectionStore'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useFilterStore } from '@/stores/useFilterStore'
import { requestPlacesDetail, useMapLayerStore } from '@/stores/useMapLayerStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useUIStore } from '@/stores/useUIStore'
import { entityColors, entityLabels } from '@/lib/colors'
import { SITE_TYPE_TO_LAYER } from '@/features/map/layers/siteTypeLayers'
import { DATASET_REGISTRY } from '@/data/datasetRegistry'

// kind chips take THE palette (registry fillColor) — one temple gold everywhere
const KIND_COLORS: Record<string, string> = Object.fromEntries(
  DATASET_REGISTRY.map((d) => [d.id, d.fillColor]),
)
import {
  DARE_TYPE_LABELS,
  DARE_TYPE_TO_SITE_TYPE,
  NATURE_DARE_TYPES,
  SETTLEMENT_DARE_TYPES,
} from '@/features/map/layers/settlementStyles'
import { commonName } from '@/data/emperors/names'
import { CITY_PLANS } from '@/data/city-plans'
import { natureName } from '@/features/map/layers/placeTooltip'
import { formatYear } from '@/lib/geo'
import { Input } from '@/ui/input'
import type { Entity } from '@/types'

const MAX_RESULTS = 8

/** Where a city has a plan, a building is best seen from close by. */
const onPlan = (lat: number, lng: number) =>
  CITY_PLANS.some(({ box: [s, w, n, e] }) => lat > s && lat < n && lng > w && lng < e)

/** Names everybody types that the records of these cities do not carry. */
const CITY_ALSO: Record<string, string> = { Constantinople: 'Istanbul', Ilium: 'Troy' }

// Maps search categories to their layer visibility flag and toggle action.
// `dataset` entries use the registry-driven datasetState system.
const LAYER_MAP: Record<string, { show?: string; toggle?: string; dataset?: string }> = {
  Road: { show: 'showRoads', toggle: 'toggleRoads' },
  Settlement: { show: 'showSettlements', toggle: 'toggleSettlements' },
  Battle: { show: 'showBattles', toggle: 'toggleBattles' },
  Legion: { show: 'showLegions', toggle: 'toggleLegions' },
  Amphitheater: { dataset: 'amphitheater' },
  Aqueduct: { show: 'showAqueducts', toggle: 'toggleAqueducts' },
  Building: { dataset: 'building' },
  City: { show: 'showCities', toggle: 'toggleCities' },
  Emperor: { show: 'showEmperors', toggle: 'toggleEmperors' },
  Empire: { show: 'showEmpires', toggle: 'toggleEmpires' },
  Person: { show: 'showNotablePeople', toggle: 'toggleNotablePeople' },
  Shipwreck: { dataset: 'shipwreck' },
  Mine: { dataset: 'mine' },
  'Religious site': { dataset: 'sanctuary' },
  Sanctuary: { dataset: 'sanctuary' },
  Cemetery: { dataset: 'cemetery' },
  Press: { dataset: 'press' },
  Port: { dataset: 'port' },
  Villa: { dataset: 'villa' },
  Temple: { dataset: 'temple' },
  Bridge: { dataset: 'bridge' },
  Tomb: { dataset: 'tomb' },
  // lettered by the place layer (NatureNames)
  Mountain: { show: 'showSettlements', toggle: 'toggleSettlements' },
  Island: { show: 'showSettlements', toggle: 'toggleSettlements' },
  Cape: { show: 'showSettlements', toggle: 'toggleSettlements' },
  Rapids: { show: 'showSettlements', toggle: 'toggleSettlements' },
}

interface SearchItem {
  id: string
  name: string
  category: string
  color: string
  lat?: number
  lng?: number
  entityId?: string // for graph entities
  year?: number // for time-filtered features (battle/shipwreck/legion) — jump the timeline so the marker is actually visible on arrival
  lifespan?: [number, number] // cities: only jump time if outside this range
  zoom?: number // flyTo zoom override (empires want ~4, not 9)
  sub?: string // right-aligned secondary line (reign, year, role) — eight Constantines need telling apart
  siteType?: string // parent entity type — resolves the dot layer regardless of display subtype
  detail?: string // whose record the side panel opens
  alt?: string // alternative names from cross-reference (Colosseum for Flavian Amphitheater)
}

// non-kind search categories (emperors, empires, battles...) keep bespoke
// colors; every atlas KIND resolves through KIND_COLORS above
const CATEGORY_COLORS: Record<string, string> = {
  road: '#d4a74a',
  settlement: '#5b8dd9',
  nature: '#b9d0df',
  city: '#f59e0b',
  emperor: '#d4af37',
  empire: '#818cf8',
  battle: '#e74c3c',
  legion: '#c0392b',
  amphitheater: '#d4a574',
  shipwreck: '#3498db',
  mine: '#c88c5a',
  quarry: '#c9b896',
  gold: '#ffd700',
  silver: '#c0c0c0',
  copper: '#b87333',
  iron: '#434343',
  lighthouse: '#f5c542',
  aqueduct: '#3498db',
  religion: '#9b59b6',
  building: '#f0c040',
  press: '#8b6914',
  port: '#e67e22',
  person: '#a855f7',
  tomb: '#9ca3af',
  villa: '#84cc16',
  temple: '#d946ef',
  bridge: '#38bdf8',
}

/** lower case, without accents: Zürich, Málaga, İzmir as people type them */
function plain(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
}

export function SearchBar() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [siteSearch, setSiteSearch] = useState<SiteSearchEntry[]>(_siteSearchCache ?? [])
  const [activeIdx, setActiveIdx] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const select = useSelectionStore((s) => s.select)
  const setFilter = useFilterStore((s) => s.setFilter)
  const flyTo = useMapNavStore((s) => s.flyTo)
  const setYear = useTimelineStore((s) => s.setYear)
  const isMobile = useUIStore((s) => s.isMobile)

  const layerData = useMapLayerStore(
    useShallow((s) => ({
      roadsData: s.roadsData,
      placesData: s.placesData,
      legionsData: s.legionsData,
    })),
  )

  useEffect(() => {
    if (open && !_siteSearchCache) loadSiteSearch().then(setSiteSearch)
  }, [open])

  // minor places are searchable only through placesData's detail tier,
  // which the map otherwise fetches at zoom 7
  const placesLoaded = layerData.placesData != null
  useEffect(() => {
    if (open && placesLoaded) requestPlacesDetail()
  }, [open, placesLoaded])

  // Build a unified search index from all data sources
  const searchItems = useMemo(() => {
    const items: SearchItem[] = []

    // Entities (people, events, locations, etc.). People that also exist in
    // the notable-people manifest are skipped: the manifest row carries
    // coordinates and a working detail panel, while the bare graph entity
    // dead-ended in "Person not found" (Julius Caesar appeared twice and
    // the first result was the broken one).
    const manifestPeople = new Set(PEOPLE_SEARCH.map((p) => p.n.toLowerCase()))
    // Coordinates for entities that don't carry their own: follow the graph
    // to a connected entity that does, preferring explicitly locational
    // connections. The Colosseum has no coordinates field, but it IS
    // located_in Rome — searching it must still take you there.
    const coordsById = new Map<string, { lat: number; lng: number }>()
    for (const e of entities) {
      const c = (e as Entity & { coordinates?: { lat: number; lng: number } }).coordinates
      if (c) coordsById.set(e.id, c)
    }
    const LOCATIONAL = new Set(['located_in', 'happened_in', 'built', 'founded'])
    const inheritedCoords = (id: string): { lat: number; lng: number } | undefined => {
      let fallback: { lat: number; lng: number } | undefined
      for (const c of connections) {
        const other = c.source === id ? c.target : c.target === id ? c.source : null
        if (!other) continue
        const oc = coordsById.get(other)
        if (!oc) continue
        if (LOCATIONAL.has(c.connectionType)) return oc
        fallback ??= oc
      }
      return fallback
    }
    for (const e of entities) {
      if (e.entityType === 'person' && manifestPeople.has(e.name.toLowerCase())) continue
      const item: SearchItem = {
        id: `entity-${e.id}`,
        name: e.name,
        category: entityLabels[e.entityType] || e.entityType,
        color: entityColors[e.entityType] || '#95a5a6',
        entityId: e.id,
      }
      const own = coordsById.get(e.id) ?? inheritedCoords(e.id)
      if (own) {
        item.lat = own.lat
        item.lng = own.lng
        // a building stands somewhere in its city: land on it, not on the city
        const site =
          e.entityType === 'infrastructure' &&
          siteSearch.find(
            (r) =>
              (r.n === e.name || r.a?.startsWith(e.name)) &&
              Math.hypot(r.la - own.lat, r.lo - own.lng) < 0.1,
          )
        if (site) {
          item.lat = site.la
          item.lng = site.lo
          item.zoom = onPlan(site.la, site.lo) ? 16 : 12
          const from = site.s ?? site.f
          if (from != null) {
            item.year = from
            item.lifespan = [from, site.e ?? site.u ?? 1500]
          }
        }
      }
      items.push(item)
    }

    // Roads (from GeoJSON features)
    if (layerData.roadsData) {
      const seen = new Set<string>()
      for (const f of layerData.roadsData.features) {
        const name = f.properties?.name
        if (!name || seen.has(name)) continue
        seen.add(name)
        // Get centroid of first geometry coordinates
        const coords = getFeatureCentroid(f)
        items.push({
          id: `road-${name}`,
          name,
          category: 'Road',
          color: CATEGORY_COLORS.road,
          ...coords,
        })
      }
    }

    // Emperors — searching "Justinian" jumps the timeline to his reign
    for (const e of EMPEROR_SEARCH) {
      items.push({
        id: `emperor-${e.id}`,
        name: commonName({ id: e.id, name: e.n }),
        alt: e.n,
        category: 'Emperor',
        color: CATEGORY_COLORS.emperor,
        year: Math.round((e.s + e.e) / 2), // mid-reign, so the banner shows them
        sub: `r. ${formatYear(e.s)} \u2013 ${formatYear(e.e)}`,
      })
    }

    // Battles — always searchable via manifest (replaces lazy layer indexing)
    for (const b of BATTLE_SEARCH) {
      items.push({
        id: `battle-${b.id}`,
        name: b.n,
        category: 'Battle',
        color: CATEGORY_COLORS.battle,
        lat: b.lat,
        lng: b.lng,
        year: b.y,
        sub: formatYear(b.y),
      })
    }

    // World polities — searching "Sasanian Empire" turns the world on
    for (const e of EMPIRE_SEARCH) {
      items.push({
        id: `empire-${e.id}`,
        name: e.n,
        category: 'Empire',
        color: CATEGORY_COLORS.empire,
        lat: e.lat,
        lng: e.lng,
        year: e.p,
        lifespan: [e.s, e.e],
        zoom: 4,
        sub: `${formatYear(e.s)} \u2013 ${formatYear(e.e)}`,
      })
    }

    // Notable people — searchable via manifest; clicking flies to birthplace
    for (const p of PEOPLE_SEARCH) {
      items.push({
        id: `person-${p.id}`,
        name: p.n,
        category: 'Person',
        color: CATEGORY_COLORS.person,
        lat: p.lat,
        lng: p.lng,
        // mid-life, same convention as emperors' mid-reign — `p.b > 0`
        // rejected every BC birth, so Caesar arrived at his death year
        year:
          p.b !== 0 && p.d != null
            ? Math.round((p.b + p.d) / 2)
            : p.b !== 0
              ? p.b
              : (p.d ?? undefined),
        sub: p.r,
      })
    }

    // Notable buildings & archaeological sites — one row per canonical
    // entity (duplicates across silos already collapsed in the table)
    const siteLabels: Record<string, string> = {
      building: 'Building',
      amphitheater: 'Amphitheater',
      tomb: 'Tomb',
      villa: 'Villa',
      temple: 'Temple',
      sanctuary: 'Sanctuary',
      cemetery: 'Cemetery',
      bridge: 'Bridge',
      mine: 'Mine',
      aqueduct: 'Aqueduct',
      shipwreck: 'Shipwreck',
      religion: 'Religious site',
      'religious-site': 'Religious site',
      press: 'Oil/Wine Press',
      port: 'Port',
      harbour: 'Harbour',
      lighthouse: 'Lighthouse',
      quarry: 'Quarry',
      gold: 'Gold Mine',
      silver: 'Silver Mine',
      copper: 'Copper Mine',
      iron: 'Iron Mine',
    }
    for (const s of siteSearch) {
      const entry: SearchItem = {
        id: `site-${s.k}`,
        detail: s.k,
        name: s.n,
        category: siteLabels[s.st ?? s.t] ?? siteLabels[s.t] ?? s.t,
        color:
          KIND_COLORS[s.t] ||
          CATEGORY_COLORS[s.st ?? s.t] ||
          CATEGORY_COLORS[s.t] ||
          CATEGORY_COLORS.building,
        lat: s.la,
        lng: s.lo,
        alt: s.a,
        // monument-scale landing: at the default z9 an intra-city site is
        // one anonymous pixel inside its city's dot cluster (Circus Maximus
        // "found but I can't see it on the map"). z12 separates the dot,
        // and MonumentLabels prints its name right there.
        zoom: onPlan(s.la, s.lo) ? 16 : 12,
        siteType: s.t,
      }
      // attestation window: lets selection jump the timeline so the
      // marker is actually visible on arrival (sites lacked this before)
      const from = s.s ?? s.f
      if (from != null) {
        entry.year = from
        entry.lifespan = [from, s.e ?? s.u ?? 1500]
      }
      if (s.s != null) {
        entry.sub = s.e != null ? `${formatYear(s.s)} – ${formatYear(s.e)}` : formatYear(s.s)
      }
      items.push(entry)
    }

    for (const [city, rows] of Object.entries(siteSearch.length ? _planNames : {}))
      for (const [name, latin, lat, lng, from, to] of rows)
        items.push({
          id: `plan-${city}-${name}`,
          name,
          category: city,
          color: CATEGORY_COLORS.building!,
          lat,
          lng,
          alt: latin,
          sub: latin,
          year: from,
          lifespan: [from, to],
          zoom: 17,
        })

    // Major cities (Chandler) — always searchable; the manifest is tiny
    const modernOf = new Map(
      layerData.placesData?.flatMap((p) => (p.populations && p.modern ? [[p.id, p.modern]] : [])),
    )
    for (const c of CITY_SEARCH) {
      const modern = CITY_ALSO[c.n] ?? modernOf.get(c.id)
      items.push({
        id: `city-${c.id}`,
        name: c.n,
        category: 'City',
        color: CATEGORY_COLORS.city,
        lat: c.lat,
        lng: c.lng,
        year: c.p,
        lifespan: [c.s, c.e],
        alt: modern,
        sub: c.a ?? (modern !== c.n ? modern : undefined),
      })
      if (c.a)
        items.push({ ...items[items.length - 1], id: `city-${c.id}-ancient`, name: c.a, sub: c.n })
    }

    // Canonical places (minor settlements; major cities come from the
    // eager manifest above — skip population nodes to avoid duplicates)
    if (layerData.placesData) {
      for (const p of layerData.placesData) {
        if (p.populations) continue
        // structural DARE nodes render through the atlas — route their
        // layer toggle by kind so selecting one turns on the right Sites
        // category instead of Settlements
        const structural = p.dare?.type != null && !SETTLEMENT_DARE_TYPES.has(p.dare.type)
        const entry: SearchItem = {
          id: `settlement-${p.id}`,
          detail: p.id,
          name: p.name,
          category: 'Settlement',
          color: CATEGORY_COLORS.settlement,
          lat: p.lat,
          lng: p.lng,
          alt: p.modern,
        }
        const nature = p.dare?.type != null && NATURE_DARE_TYPES.has(p.dare.type)
        if (nature) {
          entry.name = natureName(p.name)
          entry.category = DARE_TYPE_LABELS[p.dare!.type!]!
          entry.color = CATEGORY_COLORS.nature!
          entry.sub = p.modern
        } else if (structural) {
          const label = DARE_TYPE_LABELS[p.dare!.type!]
          entry.siteType = DARE_TYPE_TO_SITE_TYPE[p.dare!.type!]
          if (label) entry.category = label
          entry.color = KIND_COLORS[entry.siteType ?? ''] ?? entry.color
        }
        if (p.startYear !== 0 && !nature) {
          entry.year = p.startYear
          if (p.endYear !== 0) {
            entry.lifespan = [p.startYear, p.endYear]
            entry.sub = `${formatYear(p.startYear)} – ${formatYear(p.endYear)}`
          } else {
            entry.sub = formatYear(p.startYear)
          }
        }
        items.push(entry)
        if (p.ancient) items.push({ ...entry, id: `${entry.id}-ancient`, name: p.ancient[0] })
      }
    }

    // Legions
    if (layerData.legionsData) {
      for (const l of layerData.legionsData) {
        const base = l.bases[0]
        if (!base) continue
        items.push({
          id: `legion-${l.id}`,
          name: l.name,
          category: 'Legion',
          color: CATEGORY_COLORS.legion,
          lat: base.lat,
          lng: base.lng,
          // A base's fromYear is guaranteed inside the legion's active range,
          // so the deployment marker will render at that year.
          year: base.fromYear,
        })
      }
    }

    return items
  }, [layerData, siteSearch])

  const fuse = useMemo(
    () =>
      new Fuse(searchItems, {
        keys: [
          { name: 'name', weight: 2 },
          { name: 'alt', weight: 1 },
        ],
        threshold: 0.3,
        ignoreDiacritics: true,
      }),
    [searchItems],
  )

  const results = useMemo(() => {
    if (!query.trim()) return []
    // The misspellings people actually type: Fuse's threshold absorbs missing
    // or wrong letters, but TRANSPOSITIONS of famous names slip through —
    // "ceasar" returned Albina di Cesarea and no Julius Caesar.
    const ALIASES: Record<string, string> = {
      ceasar: 'caesar',
      cesar: 'caesar',
      caeser: 'caesar',
      collosseum: 'colosseum',
      coliseum: 'colosseum',
      coloseum: 'colosseum',
      constantinopel: 'constantinople',
      constantinopole: 'constantinople',
      byzantinium: 'byzantium',
      karthago: 'carthage',
      hadrians: "hadrian's",
      trajans: "trajan's",
      agustus: 'augustus',
      jeruslem: 'jerusalem',
      alexandira: 'alexandria',
      antiochia: 'antioch',
    }
    const normalized = plain(query)
      .split(/\s+/)
      .map((w) => ALIASES[w] ?? w)
      .join(' ')
    const raw = fuse.search(normalized, { limit: 200 })
    const q = plain(query.trim())
    const PRIORITY: Record<string, number> = {
      City: 0,
      // legacy graph markers rank below cities: same name+coords dedupe
      // then keeps the richer City result (flies, time-jumps, and its node
      // popup carries the entity connections anyway)
      Location: 1,
      Emperor: 1,
      Battle: 1,
      Legion: 2,
      Amphitheater: 3,
      Building: 3,
      Temple: 3,
      Person: 2,
      Port: 3,
      Road: 3,
      Villa: 4,
      Tomb: 4,
      Bridge: 4,
      Mine: 4,
      Aqueduct: 4,
      Settlement: 5,
      Mountain: 3,
      Island: 3,
      Cape: 5,
      Rapids: 5,
    }
    // Rank against the alias-normalized query too: "ceasar" normalizes to
    // "caesar", and "Julius Caesar" contains it as a WHOLE WORD — that must
    // beat Caesarea's substring match, or the most famous Roman loses his
    // own misspelled name to a port city.
    const nq = normalized
    const wordRe = new RegExp(`(^|[^a-z])${nq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z'’])`)
    // how well one name answers: exact, whole word (exact-grade: "caesar" IS
    // one of Julius Caesar's name tokens; a category edge must not hand him to
    // the port city Caesarea), beginning
    const grade = (name: string) => {
      const n = plain(name)
      if (n === q || n === nq) return -6
      if (wordRe.test(n)) return -4
      return n.startsWith(q) || n.startsWith(nq) ? -1 : 0
    }
    // "Etna" is Aetna Mons, "Bregenz" is Brigantium: today's name counts as
    // well, though a mere word of it (every emperor was a Caesar) counts less
    const altGrade = (name: string) => {
      const g = grade(name)
      return g === -4 ? -2.5 : g / 1.1
    }
    const rank = (item: SearchItem) =>
      Math.min(grade(item.name), item.alt ? altGrade(item.alt) : 0) + (PRIORITY[item.category] ?? 4)
    raw.sort((a, b) => {
      const aRank = rank(a.item)
      const bRank = rank(b.item)
      if (aRank !== bRank) return aRank - bRank
      // the manifests are in order: emperors as they ruled (eleven Constantines),
      // people by fame (Julius Caesar before Gaius)
      const cat = a.item.category
      if (cat === b.item.category && (cat === 'Emperor' || cat === 'Person'))
        return a.refIndex - b.refIndex
      return (a.score ?? 1) - (b.score ?? 1)
    })
    const seen = new Set<string>()
    const catCount: Record<string, number> = {}
    const out: SearchItem[] = []
    for (const r of raw) {
      const dedup = `${r.item.name}|${r.item.lat?.toFixed(2)},${r.item.lng?.toFixed(2)}`
      if (seen.has(dedup)) continue
      seen.add(dedup)
      const inName = grade(r.item.name) < 0
      const inAlt = !!r.item.alt && grade(r.item.alt) < 0
      const isExactish = inAlt || plain(r.item.name).startsWith(q)
      const cat = r.item.category
      const cc = catCount[cat] ?? 0
      if (cc >= (isExactish ? 4 : 2)) continue
      catCount[cat] = cc + 1
      // say why it is here: the name that was typed
      out.push(inAlt && !inName ? { ...r.item, sub: r.item.alt } : r.item)
      if (out.length >= MAX_RESULTS) break
    }
    return out
  }, [fuse, query])

  // Reset keyboard highlight when the result set changes — done during
  // render (React's "adjust state when props change" pattern), not in an
  // effect, to avoid a cascading re-render.
  const [prevResults, setPrevResults] = useState(results)
  if (prevResults !== results) {
    setPrevResults(results)
    setActiveIdx(-1)
  }

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Cmd+K / Ctrl+K global shortcut to focus search; Escape to close
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        if (isMobile) {
          setMobileOpen(true)
        } else {
          inputRef.current?.focus()
          setOpen(true)
        }
      }
      if (e.key === 'Escape') {
        setOpen(false)
        setMobileOpen(false)
        inputRef.current?.blur()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isMobile])

  function handleSelect(item: SearchItem) {
    setQuery(item.name)
    setOpen(false)
    setMobileOpen(false)

    // If it's a graph entity, select it
    if (item.entityId) {
      select(item.entityId)
      setFilter('searchQuery', item.name)
    }

    // Ensure the layer is visible
    // Site rows resolve their layer by parent TYPE: display subtypes
    // (circus, basilica, forum...) have no LAYER_MAP entries, and selecting
    // them left the dot layer off — a search ring around an empty spot.
    const layerInfo =
      (item.siteType && SITE_TYPE_TO_LAYER[item.siteType]) || LAYER_MAP[item.category]
    if (layerInfo) {
      if (layerInfo.dataset) {
        const ds = useMapLayerStore.getState().datasetState[layerInfo.dataset]
        if (!ds?.show) {
          useMapLayerStore.getState().toggleDataset(layerInfo.dataset)
        }
      } else if (layerInfo.show) {
        const state = useMapLayerStore.getState() as unknown as Record<string, unknown>
        const isVisible = state[layerInfo.show]
        if (!isVisible) {
          // site-type entries carry only `show`; the toggle name is derived
          const toggleName =
            (layerInfo as { toggle?: string }).toggle ?? layerInfo.show.replace(/^show/, 'toggle')
          const toggle = state[toggleName] as () => void
          toggle()
        }
      }
    }

    // Time-filtered features (battles, legions, shipwrecks) only render near
    // their own year. Jump the timeline so the marker is actually on screen
    // when we arrive — otherwise the user lands on an empty spot.
    if (item.year != null) {
      if (item.lifespan) {
        // Cities live across a range — only jump if it doesn't exist "now"
        const now = useTimelineStore.getState().currentYear
        if (now < item.lifespan[0] || now > item.lifespan[1]) setYear(item.year)
      } else {
        setYear(item.year)
      }
    }

    // People from the manifest: open the detail sidepanel with their
    // Wikipedia extract. Only manifest ids embed a QID — entity-sourced
    // people fed the panel a raw entity id and got "Person not found".
    if (item.category === 'Person' && item.id.startsWith('person-')) {
      const qid = item.id.replace('person-', '')
      useFeatureDetailStore.getState().openFeature(qid, 'people', qid)
    }

    // sites and settlements: their record in the side panel
    if (item.detail)
      useFeatureDetailStore.getState().openFeature(item.detail, 'crossref', undefined, {
        title: item.name,
        kind: item.category,
        dates: / (BC|AD)/.test(item.sub ?? '') ? item.sub : undefined,
      })

    useUIStore.getState().setPlanTarget(item.id.startsWith('plan-') ? item.name : null)
    useUIStore
      .getState()
      .setBattleTarget(item.category === 'Battle' ? item.id.replace('battle-', '') : null)

    // If it has coordinates, fly there
    if (item.lat != null && item.lng != null) {
      flyTo(item.lat, item.lng, item.zoom ?? 9, true)
    }
  }

  function handleSearchKeyDown(e: React.KeyboardEvent) {
    if (!open || results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => (i < results.length - 1 ? i + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => (i > 0 ? i - 1 : results.length - 1))
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault()
      handleSelect(results[activeIdx])
    }
  }

  // Empty state: an empty dropdown is a dead end — suggest the range
  const SUGGESTIONS = ['Rome', 'Justinian I', 'Battle of Actium', 'Sasanian Empire', 'Alexandria']
  const emptyHints = open && !query.trim() && (
    <div
      className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-white/[0.06] bg-black/95 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] px-3 py-2.5"
      style={{ zIndex: 1001 }}
    >
      <p className="text-[9px] uppercase tracking-[0.16em] text-slate-500 mb-1.5">
        Search cities, emperors, battles, empires
      </p>
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((sug) => (
          <button
            key={sug}
            onMouseDown={(e) => {
              e.preventDefault()
              setQuery(sug)
            }}
            className="px-2.5 py-1 rounded-full border border-amber-500/25 text-[11px] text-amber-200/80 hover:bg-amber-500/10 transition-colors"
          >
            {sug}
          </button>
        ))}
      </div>
    </div>
  )

  const noResults = open && query.trim().length > 1 && results.length === 0 && (
    <div
      className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-white/[0.06] bg-black/95 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] px-3 py-3"
      style={{ zIndex: 1001 }}
    >
      <p className="text-[11px] text-slate-500 text-center">
        No results for &ldquo;{query.trim()}&rdquo;
      </p>
      <div className="flex flex-wrap gap-1.5 mt-2 justify-center">
        {SUGGESTIONS.map((sug) => (
          <button
            key={sug}
            onMouseDown={(e) => {
              e.preventDefault()
              setQuery(sug)
            }}
            className="px-2.5 py-1 rounded-full border border-amber-500/25 text-[11px] text-amber-200/80 hover:bg-amber-500/10 transition-colors"
          >
            {sug}
          </button>
        ))}
      </div>
    </div>
  )

  const resultsDropdown = open && results.length > 0 && (
    <ul
      className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-white/[0.06] bg-black/95 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] overflow-hidden"
      role="listbox"
      style={{ zIndex: 1001 }}
    >
      {results.map((item, i) => (
        <li key={item.id} role="option" aria-selected={i === activeIdx}>
          <button
            className={`w-full flex items-center gap-2 px-3 py-2.5 min-h-[44px] text-left text-xs transition-colors ${i === activeIdx ? 'bg-amber-500/[0.10] border-l-2 border-amber-500/50' : 'hover:bg-white/[0.04] active:bg-white/[0.06] border-l-2 border-transparent'}`}
            onMouseDown={(e) => {
              e.preventDefault()
              handleSelect(item)
            }}
            onMouseEnter={() => setActiveIdx(i)}
          >
            <span
              className="size-2 rounded-full shrink-0"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-[9px] uppercase tracking-[0.14em] text-slate-500 shrink-0 w-[106px] truncate">
              {item.category}
            </span>
            <span className="text-slate-100 truncate">{item.name}</span>
            {item.sub && (
              <span className="ml-auto pl-2 text-[10px] text-slate-500 shrink-0 tabular-nums">
                {item.sub}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  )

  // Mobile: icon trigger + overlay
  if (isMobile) {
    return (
      <>
        <button
          onClick={() => {
            setMobileOpen(true)
            setOpen(true)
          }}
          className="flex items-center justify-center size-9 min-h-[44px] min-w-[44px] rounded-lg text-slate-500 active:text-white transition-colors"
          aria-label="Search"
        >
          <Search className="size-4" />
        </button>
        {/* Portaled to body: the TopBar's backdrop-blur makes it the containing
            block for fixed descendants, which trapped this overlay in the 44px
            header strip — the scrim covered nothing and the map's floating
            buttons (z-1001) painted over the results. */}
        {mobileOpen &&
          createPortal(
            <>
              {/* Backdrop scrim */}
              <div
                className="fixed inset-0 z-[1099] bg-black/60 backdrop-blur-sm"
                onClick={() => {
                  setMobileOpen(false)
                  setOpen(false)
                  setQuery('')
                }}
              />
              <div
                className="fixed inset-x-0 top-0 z-[1100] bg-[#0a0a0c] p-3 border-b border-white/[0.06] shadow-lg"
                style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
              >
                <div ref={containerRef} className="relative">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-500 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search places & layers..."
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value)
                          setOpen(true)
                        }}
                        onFocus={() => setOpen(true)}
                        onKeyDown={handleSearchKeyDown}
                        autoFocus
                        className="w-full rounded-xl h-10 pl-9 pr-3 text-sm bg-white/[0.04] border border-white/[0.06] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/30 focus:shadow-[0_0_20px_rgba(245,158,11,0.08)]"
                      />
                    </div>
                    <button
                      onClick={() => {
                        setMobileOpen(false)
                        setOpen(false)
                        setQuery('')
                      }}
                      className="flex items-center justify-center size-9 min-h-[44px] min-w-[44px] rounded-full text-slate-500 hover:text-slate-100 transition-colors"
                      aria-label="Close search"
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                  {resultsDropdown}
                  {noResults}
                  {emptyHints}
                </div>
              </div>
            </>,
            document.body,
          )}
      </>
    )
  }

  // Desktop
  return (
    <div ref={containerRef} className="relative w-80 lg:w-96 mx-2">
      <div className="relative rounded-xl bg-white/[0.03] border border-white/[0.08] focus-within:border-amber-500/30 focus-within:bg-white/[0.05] focus-within:shadow-[0_0_24px_rgba(245,158,11,0.06)] transition-all">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-500 pointer-events-none" />
        <Input
          ref={inputRef}
          type="text"
          placeholder="Search places & layers..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleSearchKeyDown}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-autocomplete="list"
          className="pl-8 pr-12 h-8 text-sm bg-transparent border-none text-white placeholder:text-slate-500 focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-600 bg-white/[0.05] px-1.5 py-0.5 rounded pointer-events-none">
          ⌘K
        </span>
      </div>

      {resultsDropdown}
      {noResults}
      {emptyHints}
    </div>
  )
}

/** Extract a centroid from a GeoJSON feature for flyTo */
function getFeatureCentroid(
  feature: import('geojson').Feature,
): { lat: number; lng: number } | Record<string, never> {
  const geom = feature.geometry
  if (!geom) return {}

  if (geom.type === 'Point') {
    return { lat: geom.coordinates[1], lng: geom.coordinates[0] }
  }

  // For LineString, MultiLineString, etc. — average the coordinates
  const coords: number[][] = []
  function collect(c: unknown) {
    if (Array.isArray(c)) {
      if (typeof c[0] === 'number') {
        coords.push(c as number[])
      } else {
        for (const sub of c) collect(sub)
      }
    }
  }
  collect((geom as { coordinates: unknown }).coordinates)

  if (coords.length === 0) return {}

  // Use midpoint of the line rather than average (more representative)
  const mid = coords[Math.floor(coords.length / 2)]
  return { lat: mid[1], lng: mid[0] }
}
