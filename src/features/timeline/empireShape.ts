import sizes from '@/data/territories/empire-size.json'

/** [year, Rome (after 395 its western half), the eastern half], thousands of
 *  square kilometers, each holding until the next (scripts/build-empire-size.py) */
const SIZES = sizes as Array<[year: number, west: number, east: number]>
const PEAK = Math.max(...SIZES.map(([, west, east]) => west + east))

/** Square kilometers of the Roman state, both halves together. */
export function romeSize(year: number): number {
  const now = SIZES.findLast(([from]) => from <= year)
  return now ? (now[1] + now[2]) * 1000 : 0
}

/** The outlines of both halves over a stretch of years, one unit wide per year
 *  and 100 high at the peak. The east stands on the ground, the west on it. */
export function empireShape(min: number, max: number): { west: string; east: string } {
  const top = (v: number) => (100 - (v / PEAK) * 100).toFixed(1)
  const steps = SIZES.filter(([y]) => y < max)
  const outline = (
    upper: (s: (typeof SIZES)[number]) => number,
    lower: (s: (typeof SIZES)[number]) => number,
  ) => {
    const there: string[] = []
    const back: string[] = []
    steps.forEach((s, i) => {
      const from = Math.max(0, s[0] - min)
      const to = (steps[i + 1]?.[0] ?? max) - min
      if (to <= 0) return
      there.push(`${from},${top(upper(s))} ${to},${top(upper(s))}`)
      back.push(`${to},${top(lower(s))} ${from},${top(lower(s))}`)
    })
    return there.length ? `M${there.join(' ')} ${back.reverse().join(' ')}Z` : ''
  }
  return {
    west: outline(
      ([, w, e]) => w + e,
      ([, , e]) => e,
    ),
    east: outline(
      ([, , e]) => e,
      () => 0,
    ),
  }
}
