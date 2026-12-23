import type { PlaceNode } from '@/data/places'
import { useMapLayerStore } from '@/stores/useMapLayerStore'

/** The place on the map behind a record, whichever of its keys was asked for. */
export function usePlaceNode(id: string): PlaceNode | undefined {
  const [kind, key] = id.split(':')
  return useMapLayerStore((s) => {
    if (!id) return undefined
    if (kind === 'pleiades') return s.placesData?.find((p) => p.pid === key)
    if (kind === 'settlement') return s.placesData?.find((p) => p.dare?.id === key)
    return s.placesData?.find((p) => p.id === id)
  })
}
