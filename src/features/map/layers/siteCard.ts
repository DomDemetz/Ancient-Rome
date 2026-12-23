import type { AtlasEntity } from '@/data/entities/atlas'
import { formatSpan } from '@/lib/geo'
import { battleTitle } from './battleWindow'
import { approximateNote } from './approximate'

type Site = Pick<AtlasEntity, 'k' | 'n' | 'st' | 's' | 'e' | 'w'>

const QUARRIED = new Set(['marble', 'limestone', 'granite', 'porphyry'])

/** "road-station" is a "Road station" */
const inWords = (raw: string) => raw.charAt(0).toUpperCase() + raw.slice(1).replace(/[-_]/g, ' ')

/** "Milestone", "Gold mine", "Shipwreck, amphora": what kind of thing it is. */
export function siteKind({ k, st }: Site): string {
  if (k === 'battle') return '' // its name says so
  if (!st || st === 'unknown') return k === 'other' ? '' : inWords(k)
  if (k === 'shipwreck') return inWords(`${k}, ${st}`)
  if (k === 'mine') return inWords(`${st} ${QUARRIED.has(st) ? 'quarry' : 'mine'}`)
  return inWords(st)
}

/** What the map knows of a site, in the words of its card and of its page. */
export function siteCard(e: Site) {
  return {
    title: e.n ? (e.k === 'battle' ? battleTitle(e.n) : e.n) : inWords(e.k),
    kind: siteKind(e),
    dates: formatSpan(e.s, e.e),
    position: e.w ? approximateNote(e.w) : undefined,
  }
}
