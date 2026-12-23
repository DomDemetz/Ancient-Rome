import type { PlaceNode } from '@/data/places'
import { SEATS } from '@/data/places/seats'
import { DARE_TYPE_LABELS, NATURE_DARE_TYPES } from '@/features/map/layers/settlementStyles'
import { approximateNote } from '@/features/map/layers/approximate'
import {
  nameNote,
  PROVINCE_SUFFIX,
  plainName,
  TRADE_ROLE_LABELS,
} from '@/features/map/layers/placeTooltip'
import { formatYear } from '@/lib/geo'
import { inProvince } from '@/lib/province'
import type { DetailFact } from './DetailShell'

const COMPASS: Record<string, string> = {
  N: 'north',
  NE: 'northeast',
  E: 'east',
  SE: 'southeast',
  S: 'south',
  SW: 'southwest',
  W: 'west',
  NW: 'northwest',
}

const CAPITALS: Record<string, string> = {
  'pl-423025': 'Capital of the empire',
  'pl-520998': 'Capital of the empire from 330 AD',
}

/** "City in the province of Asia, today Efes" */
export function placeLine(p: PlaceNode, title: string, province?: string): string {
  const type = p.dare?.type
  const kind =
    p.populations || p.est ? 'City' : (type != null && DARE_TYPE_LABELS[type]) || 'Settlement'
  const of = SEATS[p.id]?.of
  const parts = [
    CAPITALS[p.id] ??
      (of
        ? `Capital of the province of ${of}`
        : province
          ? `${kind} in ${inProvince(province)}`
          : kind),
  ]
  const now = p.modern ?? (p.name !== title ? p.name : undefined)
  if (now && now !== title) parts.push(`today ${now}`)
  if (p.near) {
    const [city, km, way] = p.near
    // "Viminacium (1)", "Unknown (3)": the gazetteer's way to tell two apart
    const name = plainName(city.replace(/ \(\d+\)$/, '')).replace(PROVINCE_SUFFIX, '')
    if (name !== 'Unknown') parts.push(`${km} km ${COMPASS[way] ?? way} of ${name}`)
  }
  return parts.join(', ')
}

/** What the map knows of a place beside its record. */
export function placeFacts(p: PlaceNode): DetailFact[] {
  const facts: DetailFact[] = []
  const nature = p.dare?.type != null && NATURE_DARE_TYPES.has(p.dare.type)
  const note = nameNote(p.name)
  if (note) facts.push({ label: 'Name', value: note })
  if (!nature && p.startYear !== 0)
    facts.push({ label: 'First known', value: formatYear(p.startYear) })
  if (!nature && p.endYear !== 0 && p.endYear < 1453)
    facts.push({ label: 'Last known', value: formatYear(p.endYear) })
  if (p.orbis)
    facts.push({ label: 'Trade', value: TRADE_ROLE_LABELS[p.orbis.type] ?? 'Trade site' })
  if (p.vici?.length) facts.push({ label: 'Excavated sites', value: String(p.vici.length) })
  if (p.within) facts.push({ label: 'Position', value: approximateNote(p.within) })
  return facts
}

/** "300 m", "4 km": how far one would walk */
export const formatKm = (km: number) =>
  km < 0.95 ? `${Math.max(1, Math.round(km * 10)) * 100} m` : `${Math.round(km)} km`
