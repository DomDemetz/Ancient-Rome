import { loadJsonRaw } from '@/data/loadJson'

/** Inscriptions of one ancient place, counted from the EDH records themselves
 *  (scripts/ingest-epigraphy.py). */
export interface EpigraphyPlace {
  /** ancient name, or the modern one where the ancient is unknown */
  n: string
  /** modern name, if different */
  m?: string
  la: number
  lo: number
  /** all inscriptions, dated or not */
  c: number
  /** index of the first half century in `h` */
  b?: number
  /** per half century: inscriptions whose dating covers it */
  h?: number[]
}

/** map dots and legend */
export const INSCRIPTION_COLOR = '#9fd8c0'

const FIRST_YEAR = -600
const STEP = 50

/** Inscriptions dated to the half century of this year, and its first year. */
export function inscriptionsAround(p: EpigraphyPlace, year: number): { n: number; from: number } {
  const bin = Math.floor((year - FIRST_YEAR) / STEP)
  return { n: p.h?.[bin - (p.b ?? 0)] ?? 0, from: FIRST_YEAR + bin * STEP }
}

export async function loadEpigraphy(): Promise<EpigraphyPlace[]> {
  return loadJsonRaw<EpigraphyPlace[]>(() => import('./epigraphy.json?raw'))
}
