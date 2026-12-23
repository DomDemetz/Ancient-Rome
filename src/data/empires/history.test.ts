/// <reference types="node" />
import { readFileSync } from 'node:fs'
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import type { Polygon } from 'geojson'
import { describe, expect, it } from 'vitest'
import { dedupeEmpires, loadEmpiresEra } from '.'

/**
 * The other states against history.txt: who held which city in which year. The
 * source had 57 of the first 672 facts wrong or missing, among them Assyria on
 * the lake of its rival Urartu and an Athens without a state.
 */
const facts = readFileSync('src/data/empires/history.txt', 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [city = '', lng, lat, ...held] = l.split(/\s+/)
    return { city, at: [Number(lng), Number(lat)] as [number, number], held }
  })

describe('the borders of the other states', () => {
  it('agree with what is known of the cities', async () => {
    const states = dedupeEmpires(...(await Promise.all([1, 2, 3, 4].map(loadEmpiresEra))))
    const shapes = states.map((e) => {
      const g = e.geometry as Polygon
      const rings = (e.geometry.type === 'Polygon'
        ? [g.coordinates]
        : g.coordinates) as unknown as [number, number][][][]
      const xs = rings.flatMap((p) => p[0]!.map((c) => c[0]))
      const ys = rings.flatMap((p) => p[0]!.map((c) => c[1]))
      const span = (a: number[], f: (x: number, y: number) => number) => a.reduce((x, y) => f(x, y))
      return {
        e,
        box: [span(xs, Math.min), span(ys, Math.min), span(xs, Math.max), span(ys, Math.max)],
      }
    })
    // a harbor may stand a hair outside a coast drawn at 1 km
    const steps = [0, 0.05, -0.05].flatMap((dx) => [0, 0.05, -0.05].map((dy) => [dx, dy] as const))
    const wrong: string[] = []
    let n = 0
    for (const { city, at, held } of facts) {
      const here = shapes
        .filter(
          ({ box: [w = 0, s = 0, e = 0, n = 0] }) =>
            at[0] > w - 0.1 && at[0] < e + 0.1 && at[1] > s - 0.1 && at[1] < n + 0.1,
        )
        .filter(({ e }) =>
          steps.some(([dx, dy]) =>
            booleanPointInPolygon([at[0] + dx, at[1] + dy], e.geometry as Polygon),
          ),
        )
      for (const fact of held) {
        n++
        const [year, names = ''] = fact.split(':')
        const now = here
          .filter(({ e }) => e.from <= Number(year) && e.to >= Number(year))
          .map(({ e }) => `${e.name} ${e.memberOf ?? ''}`)
        const known = names.split('/').map((s) => s.replaceAll('_', ' '))
        if (!now.some((s) => known.some((k) => s.includes(k))))
          wrong.push(`${city} ${fact}, is ${now.join(' and ') || 'nobody'}`)
      }
    }
    expect(n).toBeGreaterThan(1000)
    expect(wrong).toEqual([])
  })
})
