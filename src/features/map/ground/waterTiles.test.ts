/// <reference types="node" />
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseIndex, periodKey, sourceFor, variantAt, type WaterTile } from './waterTiles'

const ix = parseIndex({
  '2': { sea: [], file: ['2_1'] },
  '4': { sea: ['6_6'], file: ['8_6'] },
  '7': { sea: [], file: ['68_47'] },
  window: [58, 36, 87, 60],
  extent: { '2': 4096, '4': 4096, '7': 8192 },
})

describe('sourceFor', () => {
  it('uses the deepest level that is not finer than the map tile', () => {
    expect(sourceFor(ix, 3, 4, 2)).toEqual({ level: 2, x: 2, y: 1 })
    expect(sourceFor(ix, 6, 34, 23)).toEqual({ level: 4, x: 8, y: 5 })
    expect(sourceFor(ix, 10, 545, 380)).toEqual({ level: 7, x: 68, y: 47 })
  })

  it('falls back to level 4 outside the detailed window', () => {
    expect(sourceFor(ix, 10, 200, 380)).toEqual({ level: 4, x: 3, y: 5 })
  })

  it('wraps around the date line', () => {
    expect(sourceFor(ix, 4, -8, 6)).toEqual(sourceFor(ix, 4, 8, 6))
    expect(sourceFor(ix, 4, 24, 6)).toEqual(sourceFor(ix, 4, 8, 6))
  })
})

const gulf: WaterTile = {
  s: 1,
  p: [
    {
      box: [0, 0, 100, 100],
      v: [
        { from: -5000, to: -490, r: [[0, 0, 9, 0, 0, 9]] },
        { from: -490, to: 300, r: [[0, 0, 5, 0, 0, 5]] },
      ],
    },
  ],
}

describe('coasts that moved', () => {
  it('a period runs from its first year up to, not including, the next', () => {
    const place = gulf.p![0]
    expect(variantAt(place, -491)).toBe(place.v[0].r)
    expect(variantAt(place, -490)).toBe(place.v[1].r)
    expect(variantAt(place, 300)).toBeNull()
  })

  it('the key changes exactly when the picture does', () => {
    expect(periodKey(gulf, -600)).toBe(periodKey(gulf, -500))
    expect(periodKey(gulf, -490)).not.toBe(periodKey(gulf, -491))
    expect(periodKey({ s: 1 }, -600)).toBe(periodKey({ s: 1 }, 600))
  })
})

describe('the built tiles', () => {
  const root = 'public/ground/water'
  const real = parseIndex(JSON.parse(readFileSync(`${root}/index.json`, 'utf8')))
  const tile = (level: number, id: string): WaterTile =>
    real.sea[level].has(id)
      ? { s: 1 }
      : real.file[level].has(id)
        ? (JSON.parse(readFileSync(`${root}/${level}/${id}.json`, 'utf8')) as WaterTile)
        : {}
  /** Is there water at lon/lat in that year? Even-odd, like the canvas. */
  const wet = (lon: number, lat: number, year: number, level = 7): boolean => {
    const n = 2 ** level
    const s = Math.sin((lat * Math.PI) / 180)
    const gx = ((lon + 180) / 360) * n
    const gy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n
    const [tx, ty] = [Math.floor(gx), Math.floor(gy)]
    const e = real.extent[level]
    const [px, py] = [(gx - tx) * e, (gy - ty) * e]
    const t = tile(level, `${tx}_${ty}`)
    const place = t.p?.find(
      ({ box: [x0, y0, x1, y1], v }) =>
        px >= x0 && px < x1 && py >= y0 && py < y1 && v.some((q) => q.from <= year && year < q.to),
    )
    const rings = (place && variantAt(place, year)) ?? t.s
    if (!rings || rings === 1) return rings === 1
    let inside = false
    for (const r of rings) {
      const pts: Array<[number, number]> = [[r[0], r[1]]]
      for (let i = 2; i < r.length; i += 2) {
        const [x, y] = pts[pts.length - 1]
        pts.push([x + r[i], y + r[i + 1]])
      }
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i]
        const [xj, yj] = pts[j]
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    return inside
  }

  it('the bays of Ephesus and Miletus silt up as the centuries pass', () => {
    // [lon, lat]: still water under the empire; water only for the Greeks
    const [ephesusBay, ephesusPlain] = [[27.323, 37.974] as const, [27.354, 37.98] as const]
    const [miletusBay, miletusPlain] = [[27.336, 37.545] as const, [27.404, 37.657] as const]
    for (const [lon, lat] of [ephesusBay, miletusBay]) {
      expect([wet(lon, lat, -600), wet(lon, lat, 100), wet(lon, lat, 1000)]).toEqual([
        true,
        true,
        false,
      ])
    }
    for (const [lon, lat] of [ephesusPlain, miletusPlain]) {
      expect([wet(lon, lat, -600), wet(lon, lat, 100)]).toEqual([true, false])
    }
  })

  it('no level leaves a hole in the open ocean', () => {
    for (const [lon, lat] of [
      [-20, 70],
      [-12, 68],
      [-40, 40],
      [5, 40],
      [18, 35],
      [60, 10],
      [150, 0],
    ])
      expect([lon, lat, wet(lon, lat, 100, 4), wet(lon, lat, 100, 2)]).toEqual([
        lon,
        lat,
        true,
        true,
      ])
  })

  it('Rome, Alexandria and Lake Nasser’s valley are dry land', () => {
    for (const [lon, lat] of [
      [12.48, 41.89],
      [29.9, 31.18],
      [32.3, 23.2],
    ])
      expect(wet(lon, lat, 100)).toBe(false)
  })
})
