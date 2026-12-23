export interface WikiEnrichment {
  wikiTitle: string
  wikidataId?: string
  resolvedVia: 'url' | 'pleiades' | 'name-search' | 'wikidata-search'
  confidence: number
  /** the article's opening; in the map's own stores only the sentence of the card */
  extract: string
  /** how long the opening is: a measure of how much is known of a place */
  length?: number
  romanEraExtract: string
  /** caption: what it shows, where that is a building of the town */
  thumbnail?: { url: string; width?: number; height?: number; caption?: string }
  wikipediaUrl: string
  wikidataUrl?: string
  fetchedAt: string

  /** 0.0–1.0 score of how Roman-era relevant the extract is */
  romanRelevance?: number
  /** If set, this article is likely wrong (disambiguation, modern namesake, etc.) */
  wrongArticle?: string

  // Structured data from Wikidata (populated by enrich-wikidata-structured)
  structured?: StructuredData
  images?: WikidataImage[]
  sourceQuality?: 'academic' | 'sourced' | 'unsourced'

  // Cross-reference data from academic sources (populated by enrich-cross-reference)
  crossRef?: CrossRefEnrichment

  // Resolved at merge time — the single best text for display (custom Roman > Pleiades > generic)
  description?: string
  /** curated: written for the atlas (city-texts.json) */
  descriptionSource?: 'custom' | 'pleiades' | 'generic' | 'curated' | 'record'
}

export interface StructuredData {
  inceptionYear?: number
  destructionYear?: number
  materials?: string[]
  dimensions?: { height?: string; area?: string; capacity?: number }
  architect?: string
  commissionedBy?: string
  heritageStatus?: string
  administrativeType?: string
  participants?: string[]
  casualties?: number
  winner?: string
  architecturalStyle?: string
  describedIn?: Array<{ title: string; author?: string; passage?: string }>
}

export interface WikidataImage {
  url: string
  caption: string
  license: string
  width?: number
  height?: number
}

export type WikiLookup = Record<string, WikiEnrichment>

// --- Wikidata structured data ---

export interface WikidataStructuredEntry {
  wikidataId: string
  structured: StructuredData
  images: WikidataImage[]
  describedInSources: Array<{
    title: string
    author?: string
    wikidataId: string
    passage?: string
  }>
  sourceQuality: 'academic' | 'sourced' | 'unsourced'
  claims: Array<{
    property: string
    label: string
    value: string
    sourced: boolean
    sourceRef?: string
  }>
  fetchedAt: string
}

export type WikidataStructuredLookup = Record<string, WikidataStructuredEntry>

// --- Loaders ---

import { loadJson, loadJsonRaw } from '@/data/loadJson'

export async function loadEntityWiki(): Promise<WikiLookup> {
  return loadJson<WikiLookup>(() => import('./entities-wiki.json'))
}

export async function loadAmphitheaterWiki(): Promise<WikiLookup> {
  return loadJson<WikiLookup>(() => import('./amphitheaters-wiki.json'))
}

export async function loadBuildingWiki(): Promise<WikiLookup> {
  return loadJson<WikiLookup>(() => import('./buildings-wiki.json'))
}

export async function loadBattleWiki(): Promise<WikiLookup> {
  return loadJson<WikiLookup>(() => import('./battles-wiki.json'))
}

/** Consolidated graph-keyed knowledge (ENTITY-MODEL.md): key = canonical
 *  node id. Single lookup replaces the per-layer wiki + cross-ref cascade. */
/** Popup knowledge for the core (empire-zoom) nodes — small, loads with
 *  the map. The minor-node tier streams behind it (see useWikiEnrichment). */
export async function loadKnowledgePlacesCore(): Promise<WikiLookup> {
  return loadJsonRaw<WikiLookup>(() => import('../knowledge/places-core.json?raw'))
}

export async function loadKnowledgePlacesMinor(): Promise<WikiLookup> {
  return loadJsonRaw<WikiLookup>(() => import('../knowledge/places-minor.json?raw'))
}

/** Full-fidelity places knowledge (all crossRef fields) — detail panel only.
 *  places.json is the slim popup tier; this loads on first Read more. */
export async function loadKnowledgePlacesDetail(): Promise<WikiLookup> {
  return loadJsonRaw<WikiLookup>(() => import('../knowledge/places-detail.json?raw'))
}

export async function loadKnowledgeFeaturesDetail(): Promise<WikiLookup> {
  return loadJsonRaw<WikiLookup>(() => import('../knowledge/features-detail.json?raw'))
}

export async function loadKnowledgeFeatures(): Promise<WikiLookup> {
  return loadJsonRaw<WikiLookup>(() => import('../knowledge/features.json?raw'))
}

export async function loadSettlementWiki(): Promise<WikiLookup> {
  return loadJson<WikiLookup>(() => import('./settlements-wiki.json'))
}

export async function loadEmperorWiki(): Promise<WikiLookup> {
  try {
    return await loadJson<WikiLookup>(() => import('./emperors-wiki.json'))
  } catch {
    return {}
  }
}

export async function loadLegionWiki(): Promise<WikiLookup> {
  try {
    return await loadJson<WikiLookup>(() => import('./legions-wiki.json'))
  } catch {
    return {}
  }
}

export async function loadAqueductWiki(): Promise<WikiLookup> {
  try {
    return await loadJson<WikiLookup>(() => import('./aqueducts-wiki.json'))
  } catch {
    return {}
  }
}

export async function loadPortWiki(): Promise<WikiLookup> {
  try {
    return await loadJson<WikiLookup>(() => import('./ports-wiki.json'))
  } catch {
    return {}
  }
}

export async function loadWikidataStructured(): Promise<WikidataStructuredLookup> {
  try {
    return await loadJson<WikidataStructuredLookup>(() => import('./wikidata-structured.json'))
  } catch {
    return {}
  }
}

// --- Cross-reference data (academic sources) ---

export interface CrossRefEnrichment {
  name?: string
  ancientName?: string
  greekName?: string
  modernName?: string
  province?: string
  provinceSrc?: string
  startYear?: number
  endYear?: number
  pleiadesDescription?: string
  /** Ancient text mentions — name-matched only, never spatially attributed */
  ancientTextMentions?: number
  ancientAuthors?: string[]
  tradeRole?: string
  combatants?: string
  commander?: string
  outcome?: string
  capacity?: number
  dimensions?: string
  buildingType?: string
  imageUrl?: string
  wikidataDescription?: string
  description?: string
  qid?: string
  label?: string
  wikiUrl?: string
  wikiExtract?: string
  containedInQid?: string
  sources?: string[]
  wdProps?: {
    inception?: number
    dissolved?: number
    architect?: string
    commissionedBy?: string
    heritageStatus?: string
    heritageStatuses?: string[]
    height?: string
    width?: string
    length?: string
    area?: string
    material?: string
    materials?: string[]
    architecturalStyle?: string
    commonsCategory?: string
    officialWebsite?: string
    namedAfter?: string
  }
}

export type CrossRefLookup = Record<string, CrossRefEnrichment>

export async function loadCrossReference(): Promise<CrossRefLookup> {
  try {
    return await loadJsonRaw<CrossRefLookup>(() => import('./cross-reference.json?raw'))
  } catch {
    return {}
  }
}

function hasCustomRomanExtract(wiki: { romanEraExtract?: string; extract?: string }): boolean {
  if (!wiki.romanEraExtract || !wiki.extract) return false
  return wiki.extract.slice(0, 80) !== wiki.romanEraExtract.slice(0, 80)
}

/** Map layer names to their cross-reference key prefixes */
const LAYER_SINGULAR: Record<string, string> = {
  cities: 'city',
  amphitheaters: 'amphitheater',
  battles: 'battle',
  buildings: 'building',
  settlements: 'settlement',
  entities: 'entity',
}

/**
 * Merge base wiki enrichment with Wikidata structured data and cross-reference data.
 */
export function mergeStructuredData(
  wiki: WikiLookup,
  structured: WikidataStructuredLookup,
  crossRef?: CrossRefLookup,
  layer?: string,
): WikiLookup {
  const merged: WikiLookup = {}
  const prefix = layer ? (LAYER_SINGULAR[layer] ?? layer.replace(/s$/, '')) : ''
  for (const [id, entry] of Object.entries(wiki)) {
    const wd = structured[id]
    // Cross-ref keys are prefixed: "settlement:2", "amphitheater:flavian-amphitheater", etc.
    const cr = crossRef?.[`${prefix}:${id}`] ?? crossRef?.[id]

    const base = {
      ...entry,
      ...(wd
        ? { structured: wd.structured, images: wd.images, sourceQuality: wd.sourceQuality }
        : {}),
      ...(cr ? { crossRef: cr } : {}),
    }

    const isCustom = hasCustomRomanExtract(base)
    const pleiades = cr?.pleiadesDescription
    if (isCustom) {
      base.description = base.romanEraExtract!
      base.descriptionSource = 'custom'
    } else if (pleiades) {
      base.description = pleiades
      base.descriptionSource = 'pleiades'
    } else {
      base.description = base.romanEraExtract || base.extract
      base.descriptionSource = 'generic'
    }

    merged[id] = base
  }
  return merged
}
