import type { LineString, MultiPolygon, Polygon } from 'geojson'
import { loadJsonRaw } from '@/data/loadJson'

/** What a building or line on a city plan is; decides its color and its place
 *  in the drawing order (CityPlanLayer). */
export type PlanKind =
  | 'temple'
  | 'square'
  | 'basilica'
  | 'civic'
  | 'monument'
  | 'house'
  | 'palace'
  | 'show'
  | 'bath'
  | 'store'
  | 'tomb'
  | 'garden'
  | 'camp'
  | 'church'
  | 'gate'
  | 'bridge'
  | 'water'
  | 'harbor'
  | 'cistern'
  | 'hill'
  | 'wall'
  | 'aqueduct'
  | 'chain'
  | 'street'
  | 'ash'

export interface PlanFeature {
  name: string
  latin: string
  kind: PlanKind
  from: number
  /** first year without it */
  to?: number
  /** from here on out of use and falling apart */
  ruin?: number
  text?: string
  /** outline from published dimensions, not from a survey of the remains */
  drawn?: 1
  /** Wikipedia article */
  wp?: string
  qid?: string
  /** the atlas's own record of it */
  record?: string
  /** known only as it was found: nobody can say when it was built */
  seen?: 1
  /** named before all others */
  major?: 1
  /** m² */
  area: number
  geometry: Polygon | MultiPolygon | LineString
}

export interface CityPlan {
  id: string
  name: string
  years: [number, number]
  /** the year a disaster ended everything on it */
  buried?: number
  /** inside, the plan's streets replace the long-distance roads */
  frame: Array<[lng: number, lat: number]>
  river: Polygon | MultiPolygon | null
  /** the old shore and a strip of sea along it, over the map's coarser coast */
  sea?: { shore: LineString; area: Polygon | MultiPolygon }
  /** how far the houses reached, roughly */
  settled: Array<{ from: number; to: number; geometry: Polygon | MultiPolygon }>
  /** the walls of rooms, each as a first point and the steps from there, in
   *  millionths of a degree (see roomLines) */
  rooms?: { from: number; to: number; lines: number[][] }
  labels: Array<[name: string, lng: number, lat: number, from: number, to?: number]>
  features: PlanFeature[]
}

/** Built by scripts/city-plans/. */
export const CITY_PLANS: Array<{
  id: string
  /** south, west, north, east */
  box: [number, number, number, number]
  /** where to look at it from */
  view: [lat: number, lng: number, zoom: number]
  years: [number, number]
  /** the city's own dots among the places: gone where its plan can be read */
  nodes: string[]
  load: () => Promise<{ default: string }>
}> = [
  {
    id: 'rome',
    box: [41.85, 12.44, 41.925, 12.535],
    view: [41.893, 12.484, 14],
    years: [-1000, 1453],
    nodes: ['pl-423025', 'wd-Q18287233'],
    load: () => import('./rome.json?raw'),
  },
  {
    id: 'constantinople',
    box: [40.98, 28.905, 41.045, 29.0],
    view: [41.0135, 28.953, 14],
    years: [-657, 1453],
    nodes: ['pl-520998', 'pl-520985'],
    load: () => import('./constantinople.json?raw'),
  },
  {
    id: 'ostia',
    box: [41.744, 12.236, 41.79, 12.308],
    view: [41.7539, 12.2875, 16],
    years: [-400, 1453],
    nodes: ['pl-900029', 'dare-16710', 'pl-422948'],
    load: () => import('./ostia.json?raw'),
  },
  {
    id: 'pompeii',
    box: [40.744, 14.475, 40.757, 14.502],
    view: [40.7505, 14.4872, 16],
    years: [-600, 1453],
    nodes: [
      'pl-433032',
      'pl-222138654',
      'pl-456321707',
      'pl-538911200',
      'pl-599902893',
      'pl-680072866',
      'pl-762217869',
      'pl-984330149',
      'pl-984330151',
    ],
    load: () => import('./pompeii.json?raw'),
  },
]

const cache = new Map<string, Promise<CityPlan>>()

export function loadCityPlan(id: string): Promise<CityPlan> {
  let plan = cache.get(id)
  if (!plan) {
    const entry = CITY_PLANS.find((p) => p.id === id)
    if (!entry) throw new Error(`no city plan "${id}"`)
    plan = loadJsonRaw<CityPlan>(entry.load)
    // a lost connection must not leave the city empty for good
    plan.catch(() => cache.delete(id))
    cache.set(id, plan)
  }
  return plan
}
