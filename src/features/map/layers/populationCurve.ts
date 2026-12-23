import type { PlaceNode, PlacePopulationPoint } from '@/data/places'
import { inWindow } from './temporal'

/** Estimates further apart than this say nothing about the years between:
 *  Syracuse had 100,000 people in 200 BC and 8,000 in 1374, but no straight
 *  line joins the two. Mirror: MAX_GAP in scripts/clean-places.py. */
const MAX_GAP = 400
/** How long a lone estimate stands for its city, either way. */
const HOLD = 50

/**
 * Population at a year along the dated estimates; null where none is near.
 *
 * No extrapolation: outside the curve the node falls back to its DARE
 * styling. (Clamping made Baghdad "populated" in 117 AD — the merged node
 * inherits DARE's wide span, but its curve only starts in 763.)
 */
export function popAt(points: PlacePopulationPoint[], year: number): number | null {
  let before: PlacePopulationPoint | undefined
  let after: PlacePopulationPoint | undefined
  for (const p of points) {
    if (p.year <= year) before = p
    else {
      after = p
      break
    }
  }
  if (before && after && after.year - before.year <= MAX_GAP) {
    const t = (year - before.year) / (after.year - before.year)
    return Math.round(before.population + t * (after.population - before.population))
  }
  if (before && year - before.year <= HOLD) return before.population
  if (after && after.year - year <= HOLD) return after.population
  return null
}

/** Hanson's estimates are for the cities of the Roman world at their height. */
const EST_FROM = -100
const EST_TO = 450

/** People in the place that year: the dated curve, else the size its ruins
 *  suggest while Rome stood. */
export function sizeAt(p: PlaceNode, year: number): number | null {
  if (!inWindow(p.startYear, p.endYear, year)) return null
  const dated = p.populations ? popAt(p.populations, year) : null
  if (dated != null) return dated || null // 0: it lay in ruins (Carthage, 146 to 44 BC)
  return p.est && year >= EST_FROM && year <= EST_TO ? p.est : null
}

const ROME = 'pl-423025'
const CONSTANTINOPLE = 'pl-520998'

/** The two capitals are on the map whether or not somebody counted. */
export function isCapital(p: PlaceNode, year: number): boolean {
  return p.id === ROME || (p.id === CONSTANTINOPLE && year >= 330)
}

/** How many cities the map names at a zoom, and how small they may be. The
 *  biggest OF THEIR TIME: a fixed bar of 120,000 people named eight cities in
 *  the second century and none but Constantinople and Antioch in the seventh. */
function quota(zoom: number): [count: number, floor: number] {
  if (zoom <= 4) return [12, 30_000]
  if (zoom === 5) return [24, 20_000]
  if (zoom === 6) return [70, 10_000]
  if (zoom === 7) return [Infinity, 6_000]
  return [Infinity, 0]
}

const ranked = new WeakMap<PlaceNode[], { year: number; sizes: number[] }>()

/** The population from which on a city is named at this zoom and year. */
export function namedFrom(places: PlaceNode[], year: number, zoom: number): number {
  const [count, floor] = quota(zoom)
  if (count === Infinity) return floor
  let r = ranked.get(places)
  if (!r || r.year !== year) {
    const sizes: number[] = []
    for (const p of places) {
      if (!p.populations && !p.est) continue
      const n = sizeAt(p, year)
      if (n != null) sizes.push(n)
    }
    r = { year, sizes: sizes.sort((a, b) => b - a) }
    ranked.set(places, r)
  }
  return Math.max(floor, r.sizes[count - 1] ?? 0)
}
