import { describe, expect, it } from 'vitest'
import battles from '@/data/battles/battles.json'
import { stories } from '@/data'
import { CHRONICLE, lastBefore, nextWhilePlaying, READING_MS } from './happenings'

const YEARS_PER_SECOND = 50

describe('what happened', () => {
  it('goes forward, in lines that fit', () => {
    for (const [i, e] of CHRONICLE.entries()) {
      if (i) expect(e.year, e.text).toBeGreaterThanOrEqual(CHRONICLE[i - 1]!.year)
      expect(e.text.length, e.text).toBeLessThan(66)
      expect(e.text).not.toMatch(/\.$|—/)
    }
  })

  it('leads to a story step of its time, or to a battle of its year', () => {
    for (const { year, text, story, battle } of CHRONICLE) {
      if (story) {
        const step = stories.find((s) => s.id === story[0])?.steps[story[1]]
        expect(step, text).toBeDefined()
        expect(Math.abs(step!.year! - year), `${text}: ${step!.title}`).toBeLessThanOrEqual(100)
      }
      if (battle) {
        const b = battles.find((x) => x.id === battle)
        expect(b, text).toBeDefined()
        expect(Math.abs(b!.year - year), text).toBeLessThanOrEqual(6)
      }
    }
  })

  it('speaks for a quarter of a century', () => {
    expect(lastBefore(-210)?.text).toMatch(/Cannae/)
    expect(lastBefore(-800)).toBeNull()
    expect(lastBefore(-150)?.year).toBe(-168)
    expect(lastBefore(1000)).toBeNull()
  })

  it('leaves time to read while the years run, and leaves out no great turn for a small one', () => {
    let shown = null as ReturnType<typeof lastBefore>
    let since = 0
    const told: [year: number, forMs: number][] = []
    for (let ms = 0; ms < 44_000; ms += 16) {
      const next = nextWhilePlaying(shown, ms - since, -753 + (ms / 1000) * YEARS_PER_SECOND)
      if (next === shown) continue
      if (shown && next) told.push([shown.year, ms - since])
      shown = next
      since = ms
    }
    expect(told.length).toBeGreaterThan(18)
    for (const [year, forMs] of told) expect(forMs, String(year)).toBeGreaterThanOrEqual(READING_MS)
  })

  it('begins again with the years', () => {
    const late = CHRONICLE.at(-1)!
    expect(nextWhilePlaying(late, 100, -753)?.year).toBe(-753)
  })
})
