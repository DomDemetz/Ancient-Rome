import { useEffect, useState } from 'react'
import type { PlaceNode } from '@/data/places'
import { goTo, loadSiteSearch, siteItem, type SearchItem } from '@/features/search/searchItems'
import { Section } from './DetailShell'
import { kmBetween } from '@/lib/geo'
import { formatKm } from './place'

const WITHIN_KM = 20
const FIRST = 5

interface Sight {
  item: SearchItem
  km: number
  picture: string
  worth: number
}

/** Twice as well known is worth a walk of three kilometers more. */
const WALK_KM = 3

/** "…/thumb/4/42/Pont_du_Gard_BLS.jpg/330px-Pont_du_Gard_BLS.jpg" → the file */
const fileOf = (picture: string) => /([^/]+?)(\?.*)?$/.exec(picture)?.[1]?.replace(/^\d+px-/, '')

/** What stands around a place: with a picture before without, the well-known
 *  before the merely near. Only what the atlas can say something about: a bare
 *  dot is no recommendation. */
async function sightsAround(place: PlaceNode): Promise<Sight[]> {
  const [rows, known] = await Promise.all([
    loadSiteSearch(),
    import('@/data/registry/sights.json').then(
      (m) => m.default as unknown as Record<string, [string, number]>,
    ),
  ])
  const seen = new Set<string>()
  return rows
    .filter((r) => r.k in known)
    .map((r) => {
      const [picture, languages] = known[r.k]!
      const km = kmBetween(place, { lat: r.la, lng: r.lo })
      return { item: siteItem(r), km, picture, worth: Math.log2(1 + languages) - km / WALK_KM }
    })
    .filter(({ item, km }) => km <= WITHIN_KM && item.detail !== place.id)
    .sort((a, b) => Number(!a.picture) - Number(!b.picture) || b.worth - a.worth)
    .filter(({ item, picture }) => {
      // the bridge and its aqueduct show the same picture: one of them will do
      const again = [item.name, picture && fileOf(picture)].filter((s) => !!s) as string[]
      if (again.some((s) => seen.has(s))) return false
      again.forEach((s) => seen.add(s))
      return true
    })
}

export function Nearby({ place }: { place: PlaceNode }) {
  const [found, setFound] = useState<{ of: string; sights: Sight[] } | null>(null)
  const [all, setAll] = useState(false)
  useEffect(() => {
    let gone = false
    sightsAround(place).then(
      (sights) => !gone && setFound({ of: place.id, sights }),
      () => {}, // offline: the page stands without it
    )
    return () => {
      gone = true
    }
  }, [place])

  const sights = found?.of === place.id ? found.sights : []
  if (sights.length === 0) return null
  return (
    <Section title="To see nearby">
      <ul className="-mx-2">
        {sights.slice(0, all ? 60 : FIRST).map(({ item, km, picture }) => (
          <li key={item.id}>
            <button
              onClick={() => goTo(item)}
              className="flex w-full items-center gap-3.5 rounded-lg p-2 text-left transition-colors hover:bg-ivory/5"
            >
              {picture ? (
                <img
                  src={picture}
                  alt=""
                  loading="lazy"
                  className="h-14 w-18 shrink-0 rounded-md bg-porphyry-soft object-cover"
                />
              ) : (
                <span className="flex h-14 w-18 shrink-0 items-center justify-center rounded-md bg-porphyry-soft">
                  <span className="size-3 rounded-full" style={{ backgroundColor: item.color }} />
                </span>
              )}
              <span className="min-w-0">
                <span className="line-clamp-2 text-[15px] leading-snug text-ivory">
                  {item.name}
                </span>
                <span className="block text-sm text-ivory-dim">
                  {item.category}, {formatKm(km)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!all && sights.length > FIRST && (
        <button
          onClick={() => setAll(true)}
          className="mt-2 h-11 w-full rounded-xl bg-porphyry-soft text-[15px] text-ivory transition-colors hover:bg-ivory/20"
        >
          Show {Math.min(60, sights.length) - FIRST} more
        </button>
      )}
    </Section>
  )
}
