import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface Row {
  i: string
  n?: string
  s?: number
  e?: number
  f?: number
  u?: number
  la: number
  lo: number
}
const rows = (kind: string) =>
  JSON.parse(readFileSync(`src/data/entities/atlas/${kind}.json`, 'utf8')) as Row[]
// (what ended before our era is not the Roman thing of that name)
const early = (kind: string, year: number, where: (r: Row) => boolean = () => true) =>
  rows(kind)
    .filter((r) => r.s != null && r.s !== 0 && r.s < year && !(r.e && r.e < 0) && where(r))
    .map((r) => `${r.n ?? r.i} ${r.s}`)

/** well inside the province, away from any drawn border */
const britain = (r: Row) => r.la > 50.8 && r.la < 55 && r.lo > -4 && r.lo < 1.2
const dacia = (r: Row) => r.la > 45.3 && r.la < 46.8 && r.lo > 22.8 && r.lo < 24.5

describe('nothing Roman stands before Rome (floor-roman-kinds.py)', () => {
  it.each(['villa', 'road-station', 'amphitheater'])('no %s in Britain before Claudius', (k) => {
    expect(early(k, 43, britain)).toEqual([])
  })

  it('no period-dated fort in Britain or Dacia before its conquest', () => {
    const roman = (r: Row) => r.s === -30 || r.s === -27
    expect(early('fort', 43, (r) => britain(r) && roman(r))).toEqual([])
    expect(early('fort', 106, (r) => dacia(r) && roman(r))).toEqual([])
  })

  it('undated villas and marching camps keep to the Roman centuries', () => {
    // (an open end is fine: beyond the borders nobody can say)
    for (const kind of ['villa', 'camp', 'road-station']) {
      const undated = rows(kind).filter((r) => r.s == null && britain(r))
      expect(undated.length).toBeGreaterThan(5)
      expect(undated.filter((r) => (r.f ?? 0) < 43 || (r.u ?? 9999) > 500)).toEqual([])
    }
    const late = rows('villa').filter((r) => (r.e ?? r.u ?? 9999) >= 1200)
    expect(late.length).toBeLessThan(rows('villa').length / 40)
  })

  it('nothing of a kind before the first of its kind', () => {
    expect(early('road-station', -312)).toEqual([])
    expect(early('lighthouse', -300)).toEqual([])
    expect(early('basilica', -184)).toEqual([])
    expect(early('church', 230)).toEqual([])
    const mithraeum = (r: Row) => /mithr(a?eum|äum)|mitreo/i.test(r.n ?? '')
    expect(early('temple', 80, mithraeum)).toEqual([])
    expect(early('sanctuary', 80, mithraeum)).toEqual([])
  })
})
