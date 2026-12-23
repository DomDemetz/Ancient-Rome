/// <reference types="node" />
import { readFileSync } from 'node:fs'
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import { describe, expect, it } from 'vitest'
import { loadTerritories } from '@/data'

/**
 * The borders against history.txt: which city was Roman in which year. The
 * source had 76 of its first 465 lines wrong, among them Rome itself until
 * 337 BC, southern Gaul before Caesar and Numidia in the 4th century.
 */
const facts = readFileSync('src/data/territories/history.txt', 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [city = '', lng, lat, ...years] = l.split(/\s+/)
    return { city, at: [Number(lng), Number(lat)] as [number, number], years }
  })

describe('the borders of Rome', () => {
  it('agree with what is known of the cities', async () => {
    const snaps = await loadTerritories()
    const roman = ([x, y]: [number, number], year: number) =>
      ['rome', 'eastern-empire'].some((id) => {
        const now = snaps
          .filter((s) => s.id === id && s.year <= year)
          .reduce((a, b) => (!a || b.year > a.year ? b : a), snaps[0]!)
        return (
          now.id === id && now.status !== 'lost' && booleanPointInPolygon([x, y], now.boundaries)
        )
      })
    const wrong: string[] = []
    for (const { city, at, years } of facts)
      for (const y of years) {
        const year = Number(y.slice(0, -1))
        // a harbor may stand a hair outside a coast drawn at 1 km
        const near = [0, 0.03, -0.03].flatMap((dx) =>
          [0, 0.03, -0.03].map((dy) => [at[0] + dx, at[1] + dy] as [number, number]),
        )
        const is = y.endsWith('+') ? near.some((p) => roman(p, year)) : roman(at, year)
        if (is !== y.endsWith('+')) wrong.push(`${city} ${y}`)
      }
    expect(facts.length).toBeGreaterThan(90)
    expect(wrong).toEqual([])
  })
})
