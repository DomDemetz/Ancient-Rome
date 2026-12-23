import L from 'leaflet'

/** Leaflet fades every tile in over 200 ms, also one that was ready before the
 *  eye could miss it — and then the plain ground glimmers through wherever a
 *  zoom uncovers new map. Such a tile is simply there; only a late one fades. */
const QUICK_MS = 250

export function atOnce(layer: L.GridLayer, done: L.DoneCallback): L.DoneCallback {
  const asked = performance.now()
  return (error, tile) => {
    const map = (layer as unknown as { _map?: { _fadeAnimated: boolean } })._map
    if (!map || !map._fadeAnimated || performance.now() - asked > QUICK_MS) return done(error, tile)
    map._fadeAnimated = false
    done(error, tile)
    map._fadeAnimated = true
  }
}

/** Mixed into the ground's grid layers. Zooming in, the tiles at the edge of the
 *  screen are not wanted in the coming view, but still seen on the way there. */
export const keepWhileZooming = {
  _pruneTiles(this: L.GridLayer & { _map?: { _animatingZoom?: boolean } }) {
    if (this._map?._animatingZoom) return
    ;(L.GridLayer.prototype as unknown as { _pruneTiles(): void })._pruneTiles.call(this)
  },
}
