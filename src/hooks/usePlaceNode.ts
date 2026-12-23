import type { PlaceNode } from '@/data/places'
import { useMapLayerStore } from '@/stores/useMapLayerStore'
import { useSliced } from './useSliced'

/** The place on the map behind a record, whichever of its keys was asked for.
 *  Far out the map has the larger places only; a link can name any. */
export function usePlaceNode(id: string): PlaceNode | undefined {
  const [kind, key] = id.split(':')
  const onMap = useMapLayerStore((s) => {
    if (!id) return undefined
    if (kind === 'pleiades') return s.placesData?.find((p) => p.pid === key)
    if (kind === 'settlement') return s.placesData?.find((p) => p.dare?.id === key)
    return s.placesData?.find((p) => p.id === id)
  })
  const linked = useSliced('places', !onMap && /^(pl|dare|wd|orbis)-/.test(id) ? id : null)
  return onMap ?? linked ?? undefined
}
