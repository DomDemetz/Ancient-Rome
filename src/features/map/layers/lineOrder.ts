import type L from 'leaflet'

/**
 * Lines lie under dots, whichever arrives first.
 *
 * All of them share one canvas (a second one on top would swallow the clicks
 * meant for the first), and a canvas paints in order of arrival: roads that
 * finished loading after the towns buried Rome under forty strokes.
 */
const TOP_TO_BOTTOM = ['limes', 'roads', 'aqueducts', 'itinere', 'water'] as const
type LineLayer = (typeof TOP_TO_BOTTOM)[number]

const onMap = new Map<LineLayer, L.LayerGroup>()

/** Event handlers that keep a line layer in its place; make them once per layer. */
export function underDots(name: LineLayer): L.LeafletEventHandlerFnMap {
  return {
    add: (e) => {
      onMap.set(name, e.target)
      for (const n of TOP_TO_BOTTOM) {
        // back to front, so that the layer keeps its own order
        for (const path of onMap.get(n)?.getLayers().reverse() ?? []) (path as L.Path).bringToBack()
      }
    },
    remove: (e) => {
      if (onMap.get(name) === e.target) onMap.delete(name)
    },
  }
}

/**
 * And the great cities lie over the small dots: a harbor with its town's
 * coordinate drew a blue eye into Rome, Carthage and Alexandria.
 */
const cities = new Set<L.CircleMarker>()

export function keepOnTop(marker: L.CircleMarker, onTop: boolean) {
  if (onTop) cities.add(marker)
  else cities.delete(marker)
}

export function raiseCities() {
  for (const m of cities) m.bringToFront()
}

/** The same for lines that are drawn one by one: below everything else. */
export const TO_BACK: L.LeafletEventHandlerFnMap = {
  add: (e) => (e.target as L.Path).bringToBack(),
}
