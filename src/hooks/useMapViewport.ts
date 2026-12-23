import { useCallback, useSyncExternalStore } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import type { LatLng, LatLngBounds, Map as LeafletMap } from 'leaflet'

/** Dots and names are kept this far beyond the edge (in screens), so that a
 *  drag brings them in instead of waiting for its end. */
const MARGIN = 0.15

export interface Viewport {
  zoom: number
  /** what can be seen */
  view: LatLngBounds
  /** what is drawn: the view and a margin around it */
  bounds: LatLngBounds
}

export function viewportAt(map: LeafletMap, center: LatLng, zoom: number): Viewport {
  const middle = map.project(center, zoom)
  const half = map.getSize().divideBy(2)
  const view = L.latLngBounds(
    map.unproject(middle.subtract(half), zoom),
    map.unproject(middle.add(half), zoom),
  )
  return { zoom, view, bounds: view.pad(MARGIN) }
}

interface Watch {
  current: Viewport
  subscribe(onChange: () => void): () => void
}

const watches = new WeakMap<LeafletMap, Watch>()

function watch(map: LeafletMap): Watch {
  const known = watches.get(map)
  if (known) return known
  const listeners = new Set<() => void>()
  const self: Watch = {
    current: viewportAt(map, map.getCenter(), map.getZoom()),
    subscribe(onChange) {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
  }
  watches.set(map, self)

  const go = (center: LatLng, zoom: number) => {
    const next = viewportAt(map, center, zoom)
    if (zoom === self.current.zoom && next.view.equals(self.current.view, 1e-9)) return
    self.current = next
    for (const tell of listeners) tell()
  }
  const here = () => go(map.getCenter(), map.getZoom())
  map.on('zoomanim', (e) => go(e.center, e.zoom))
  map.on('zoomend moveend resize', here)
  map.on('move', () => {
    // a flight reports when it lands, a drag when it runs out of margin
    if (map.getZoom() === self.current.zoom && !self.current.bounds.contains(map.getBounds()))
      here()
  })
  return self
}

/** The map's view, for deciding what to draw. A zoom reports the view it is
 *  going to as it starts, so that everything has changed by the time it ends.
 *  One watch for all layers: they change together, before the next frame. */
export function useMapViewport(): Viewport & { map: LeafletMap } {
  const map = useMap()
  const at = useSyncExternalStore(
    useCallback((onChange) => watch(map).subscribe(onChange), [map]),
    () => watch(map).current,
  )
  return { map, ...at }
}
