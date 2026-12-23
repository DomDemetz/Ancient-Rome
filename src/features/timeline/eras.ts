export interface Era {
  label: string
  /** where the full name finds no room */
  short?: string
  start: number
  end: number
}

/** The stretches named under the shape: click one to go there. */
export const ROMAN_STRETCHES: Era[] = [
  { label: 'Kingdom', start: -753, end: -509 },
  { label: 'Republic', start: -509, end: -27 },
  { label: 'Empire', start: -27, end: 284 },
  { label: 'Late Empire', short: 'Late', start: 284, end: 476 },
  { label: 'Byzantium', start: 476, end: 1453 },
]

/** What the year is called, finer than the stretches. */
export const ROMAN_ERAS: Era[] = [
  { label: 'Kingdom', start: -753, end: -509 },
  { label: 'Republic', start: -509, end: -27 },
  { label: 'Early Empire', start: -27, end: 117 },
  { label: 'High Empire', start: 117, end: 235 },
  { label: 'Third-century crisis', start: 235, end: 284 },
  { label: 'Late Empire', start: 284, end: 476 },
  { label: 'Early Byzantium', start: 476, end: 800 },
  { label: 'Middle Byzantium', start: 800, end: 1204 },
  { label: 'Late Byzantium', start: 1204, end: 1453 },
]

export const FULL_ERAS: Era[] = [
  { label: 'Early cities', start: -3700, end: -3000 },
  { label: 'Early Bronze Age', start: -3000, end: -2000 },
  { label: 'Late Bronze Age', start: -2000, end: -1200 },
  { label: 'Bronze Age collapse', start: -1200, end: -800 },
  { label: 'Iron Age', start: -800, end: -509 },
  { label: 'Classical', start: -509, end: -27 },
  { label: 'Roman Empire', start: -27, end: 476 },
  { label: 'Early Middle Ages', start: 476, end: 1000 },
  { label: 'High Middle Ages', start: 1000, end: 1453 },
  { label: 'Early modern', start: 1453, end: 1800 },
  { label: 'Modern', start: 1800, end: 2024 },
]

export const eraOf = (eras: Era[], year: number): Era =>
  eras.find((e) => year >= e.start && year < e.end) ?? eras[eras.length - 1]!
