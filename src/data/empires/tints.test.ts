import type { Polygon } from 'geojson'
import { describe, expect, it } from 'vitest'
import { tintStates, type State } from '../../../scripts/lib/tint-states'
import { parseFamily } from './tints'

const square = (x: number, y: number): Polygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [x, y],
      [x + 1, y],
      [x + 1, y + 1],
      [x, y + 1],
      [x, y],
    ],
  ],
})
const state = (name: string, x: number, y: number, more: Partial<State> = {}): State => ({
  name,
  from: 0,
  to: 100,
  geometry: square(x, y),
  ...more,
})

describe('the colors of the states', () => {
  it('differ between neighbors and stay with a state through time', () => {
    const grid = [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((y) => state(`${x}${y}`, x, y)))
    const later = state('00', 0, 0, { from: 101, to: 200 })
    const tints = new Map(tintStates([...grid, later], []).map((s) => [s.name, s.tint]))
    for (const x of [0, 1, 2, 3])
      for (const y of [0, 1, 2, 3])
        for (const next of [`${x + 1}${y}`, `${x}${y + 1}`])
          if (tints.has(next)) expect(tints.get(`${x}${y}`)).not.toBe(tints.get(next))
    expect(new Set(tintStates([grid[0]!, later], []).map((s) => s.tint)).size).toBe(1)
  })

  it('vassals share their realm’s tint and differ in shade', () => {
    const [a, b] = tintStates(
      ['A', 'B'].map((n, i) => state(n, i, 0, { memberOf: '(Realm);(Duke)' })),
      [],
    )
    expect(a!.tint).toBe(b!.tint)
    expect(a!.shade).not.toBe(b!.shade)
    expect(parseFamily('(Realm);(Duke)')).toBe('Realm')
  })
})
