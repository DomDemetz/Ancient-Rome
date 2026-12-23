import { describe, expect, it } from 'vitest'
import sizes from '@/data/territories/empire-size.json'
import { loadTerritories } from '@/data'
import { empireShape } from './empireShape'

const total = (year: number) => {
  const [, west = 0, east = 0] = sizes.filter(([y]) => y! <= year).at(-1)!
  return west + east
}

describe('the size of the empire on the timeline', () => {
  it('has a point for every year the borders change', async () => {
    const years = new Set((await loadTerritories()).map((s) => s.year))
    expect(sizes.map(([y]) => y)).toEqual([...years].sort((a, b) => a - b))
  })

  it('peaks under Trajan and comes back under Justinian', () => {
    const peak = sizes.reduce((a, b) => (b[1]! + b[2]! > a[1]! + a[2]! ? b : a))
    expect(peak[0]).toBeGreaterThanOrEqual(114)
    expect(peak[0]).toBeLessThanOrEqual(117)
    expect(total(560)).toBeGreaterThan(total(500))
    expect(total(1453)).toBe(0)
  })

  it('draws both halves from the first year to the last, and lies flat after 1453', () => {
    const { west, east } = empireShape(-753, 1453)
    const xs = (path: string) => path.match(/[\d.]+(?=,)/g)!.map(Number)
    expect(Math.min(...xs(west))).toBe(0)
    expect(Math.max(...xs(east))).toBe(1453 + 753)
    expect(empireShape(1500, 2000).west).toBe('M0,100.0 500,100.0 500,100.0 0,100.0Z')
  })
})
