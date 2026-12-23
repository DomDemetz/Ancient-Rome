export interface Emperor {
  id: string
  name: string
  reignStart: number
  reignEnd: number
  born: number | null
  died: number | null
  birthPlace: string | null
  birthLat: number | null
  birthLng: number | null
  dynasty: string | null
  riseType: string
  causeOfDeath: string | null
  description: string
  source: string
  /** which court, while the empire had two (286–480) */
  half?: 'west' | 'east'
}

import { loadJson } from '@/data/loadJson'

export async function loadEmperors(): Promise<Emperor[]> {
  return loadJson<Emperor[]>(() => import('./emperors.json'))
}

/** Who ruled that year. Of several emperors at once the file names the senior
 *  one first; with a court in the West and one in the East it is one for each. */
export function rulersOf(emperors: Emperor[], year: number): Emperor[] {
  const now = emperors.filter((e) => e.reignStart <= year && e.reignEnd >= year)
  const [west, east] = ['west', 'east'].map((h) => now.find((e) => e.half === h))
  return west && east ? [west, east] : now.slice(0, 1)
}
