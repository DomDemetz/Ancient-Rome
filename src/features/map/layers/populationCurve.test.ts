import { describe, expect, it } from 'vitest'
import type { PlaceNode } from '@/data/places'
import placesRaw from '@/data/places/places-core.json?raw'
import { isCapital, namedFrom, popAt, sizeAt } from './populationCurve'
import { displayName } from './placeTooltip'

const places = JSON.parse(placesRaw) as PlaceNode[]
const byId = new Map(places.map((p) => [p.id, p]))
const named = (year: number, zoom: number) => {
  const from = namedFrom(places, year, zoom)
  return places
    .filter((p) => isCapital(p, year) || (sizeAt(p, year) ?? 0) >= from)
    .map((p) => displayName(p, year))
}

describe('popAt', () => {
  const curve = [
    { year: -200, population: 100_000 },
    { year: 100, population: 40_000 },
    { year: 1374, population: 8_000 },
  ]
  it('joins estimates that are near each other', () => {
    expect(popAt(curve, -50)).toBe(70_000)
    expect(popAt(curve, 100)).toBe(40_000)
  })
  it('draws no line over a gap of centuries', () => {
    expect(popAt(curve, 140)).toBe(40_000)
    expect(popAt(curve, 600)).toBeNull()
    expect(popAt(curve, 1340)).toBe(8_000)
  })
  it('does not reach beyond the curve', () => {
    expect(popAt(curve, -300)).toBeNull()
    expect(popAt(curve, 1453)).toBeNull()
  })
})

describe('the cities of a year', () => {
  it('keeps every curve inside the atlas: one later point at most', () => {
    for (const p of places)
      expect((p.populations ?? []).filter((q) => q.year > 1453).length, p.name).toBeLessThan(2)
  })
  it('has no city before it was founded', () => {
    // Chandler's list for AD 100 was filed under 100 BC
    expect(sizeAt(byId.get('pl-79574')!, -90)).toBeNull() // London
    expect(sizeAt(byId.get('pl-79574')!, 100)).toBe(30_000)
    expect(sizeAt(byId.get('pl-893952')!, 117)).toBeNull() // Baghdad
  })
  it('puts Roman Capua where Capua was', () => {
    expect(sizeAt(byId.get('dare-21762')!, 100)).toBeGreaterThan(100_000)
    expect(byId.get('pl-432763')!.populations).toBeUndefined()
  })
  it('names the great cities of each age, Rome always', () => {
    expect(named(-740, 5)).toContain('Rome')
    expect(named(117, 5)).toEqual(expect.arrayContaining(['Rome', 'Alexandria', 'Antioch']))
    // the 846,000 people at the end of its curve were Memphis, Tennessee's
    expect(sizeAt(byId.get('pl-736963')!, 117)).toBeLessThan(50_000)
    expect(sizeAt(byId.get('pl-736963')!, 700)).toBeNull()
    expect(named(700, 5)).toEqual(expect.arrayContaining(['Rome', 'Damascus', 'Constantinople']))
    for (const year of [-200, 117, 420, 700, 1200]) expect(named(year, 5).length).toBeLessThan(30)
  })
  it('calls them by the name they had', () => {
    const lyon = byId.get('pl-167717')!
    expect(displayName(lyon, 117)).toBe('Lugdunum')
    expect(displayName(lyon, 1200)).toBe('Lyon')
  })
})
