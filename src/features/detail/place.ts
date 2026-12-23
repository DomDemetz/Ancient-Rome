import type { PlaceNode } from '@/data/places'
import { DARE_TYPE_LABELS, NATURE_DARE_TYPES } from '@/features/map/layers/settlementStyles'
import { approximateNote } from '@/features/map/layers/approximate'
import { TRADE_ROLE_LABELS } from '@/features/map/layers/placeTooltip'
import { formatYear } from '@/lib/geo'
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

/** "City in the province of Asia, today Efes" */
export function placeLine(p: PlaceNode, title: string, province?: string): string {
  const type = p.dare?.type
  const kind =
    p.populations || p.est ? 'City' : (type != null && DARE_TYPE_LABELS[type]) || 'Settlement'
  const parts = [province ? `${kind} in the province of ${province}` : kind]
  const now = p.modern ?? (p.name !== title ? p.name : undefined)
  if (now && now !== title) parts.push(`today ${now}`)
  if (p.near) {
    const [city, km, way] = p.near
    parts.push(`${km} km ${COMPASS[way] ?? way} of ${city}`)
  }
  return parts.join(', ')
}

/** What the map knows of a place beside its record. */
export function placeFacts(p: PlaceNode): DetailFact[] {
  const facts: DetailFact[] = []
  const nature = p.dare?.type != null && NATURE_DARE_TYPES.has(p.dare.type)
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
