export interface Step {
  from: number
  to: number
  size: number
}

/** A size that holds until it changes, as the stretches in which it held. */
export function steps(size: (year: number) => number, from: number, to: number): Step[] {
  const out: Step[] = []
  for (let year = from; year < to; year++) {
    const now = size(year)
    const last = out.at(-1)
    if (last?.size === now) last.to = year + 1
    else out.push({ from: year, to: year + 1, size: now })
  }
  return out
}

export const largest = (of: Step[]): Step =>
  of.reduce((a, b) => (b.size > a.size ? b : a), { from: 0, to: 0, size: 0 })

/** As exactly as borders of the time are known: 2.7 million, 340,000. */
export function roundArea(km2: number): string {
  if (km2 >= 1e6) return `${Number((km2 / 1e6).toFixed(1))} million km²`
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(km2)) - 1)
  return `${(Math.round(km2 / unit) * unit).toLocaleString('en')} km²`
}
