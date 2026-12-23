import { stories } from '@/data'
import { kmBetween } from '@/lib/geo'

/** A step this close in is set in a town, not in a region. */
const TOWN_ZOOM = 12
const TOWN_KM = 6

/** Where each story speaks of a place by one of its names, or is set in it. */
export function stepsAbout(names: string[], at?: { lat: number; lng: number }) {
  const said = new RegExp(
    `(^|[^\\p{L}])(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`,
    'u',
  )
  return stories.flatMap((story) => {
    const index = story.steps.findIndex(
      (s) =>
        said.test(`${s.title} ${s.content}`) ||
        (at &&
          s.mapCenter &&
          (s.mapZoom ?? 0) >= TOWN_ZOOM &&
          kmBetween(at, { lat: s.mapCenter[0], lng: s.mapCenter[1] }) < TOWN_KM),
    )
    return index < 0 ? [] : [{ story, index, step: story.steps[index]! }]
  })
}
