import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isSeat, SEATS } from './seats'

const core = JSON.parse(readFileSync(join(__dirname, 'places-core.json'), 'utf8')) as Array<{
  id: string
  startYear: number
  endYear: number
}>

describe('the seats of the governors', () => {
  it('are places that the map of the empire has, and that stood by then', () => {
    const byId = new Map(core.map((p) => [p.id, p]))
    const wrong = Object.entries(SEATS).filter(([id, seat]) => {
      const p = byId.get(id)
      return !p || seat.from >= seat.to || (p.startYear || -9999) > seat.from
    })
    expect(wrong.map(([id]) => id)).toEqual([])
  })

  it('name every corner of the empire under Trajan', () => {
    const now = Object.keys(SEATS).filter((id) => isSeat(id, 117))
    expect(now.length).toBeGreaterThan(30)
    expect(now).toContain('pl-79574') // Londinium
    expect(isSeat('pl-79393', 117)).toBe(false) // Camulodunum, until Boudica
  })
})
