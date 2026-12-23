/// <reference types="node" />
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { loadTerritories } from './loader'
import { EMPIRE_ERAS, loadEmpiresEra, type EmpireShape } from './empires'

/** All points of a shape, on the 0.001 grid the packed file uses. */
function points(c: unknown, out = new Set<string>()): Set<string> {
  const a = c as unknown[]
  if (typeof a[0] === 'number') out.add((a as number[]).map((v) => Math.round(v * 1000)).join())
  else for (const x of a) points(x, out)
  return out
}
const read = (p: string) => JSON.parse(readFileSync(`src/data/${p}`, 'utf8'))

// a packed file that lags behind its source would show old borders unnoticed
describe('packed shapes equal their source (else: npx tsx scripts/pack-shapes.ts)', () => {
  it('territories', async () => {
    const source = read('territories/territories.json')
    const packed = await loadTerritories()
    expect(packed.map((s) => [s.id, s.year, s.label, s.status])).toEqual(
      source.map((s: (typeof packed)[number]) => [s.id, s.year, s.label, s.status]),
    )
    packed.forEach((s, i) => {
      const [a, b] = [s, source[i]].map((q) => points(q.boundaries.geometry.coordinates))
      expect(`${s.label}: ${a.size}`).toBe(`${s.label}: ${b.size}`)
      expect([...b].every((p) => a.has(p))).toBe(true)
    })
  })

  it('empires, the era of the default view', async () => {
    const [lo, hi] = EMPIRE_ERAS[2]
    const source = (read('empires/empires.json') as EmpireShape[]).filter(
      (e) => e.from < hi && e.to >= lo,
    )
    const packed = await loadEmpiresEra(2)
    expect(packed.length).toBe(source.length)
    packed.forEach((e, i) => {
      const { geometry, ...rest } = source[i]
      expect(e).toMatchObject(rest)
      expect(points(e.geometry.coordinates).size).toBe(points(geometry.coordinates).size)
    })
  })
})
