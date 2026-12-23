import L from 'leaflet'

/**
 * Leaflet draws lines, areas and dots on a canvas a little larger than the
 * view, and during a zoom only stretches that picture: zooming out, the empire
 * shrank to a rectangle in the middle of the screen until the zoom was over,
 * and zooming in, every dot swelled to double its size and snapped back.
 *
 * Here the canvas is drawn anew for the coming view as the zoom begins, and
 * moves into place while the old picture moves along and fades. A flight or a
 * pinch, which has no coming view, is redrawn whenever its picture runs out;
 * so is a long drag.
 *
 * Private API throughout (leaflet 1.9 is frozen); revisit on upgrade.
 */

interface View {
  center: L.LatLng
  zoom: number
}

type ZoomingMap = L.Map & { _animatingZoom?: boolean }

interface CanvasRenderer {
  options: L.RendererOptions
  _map?: ZoomingMap
  _container: HTMLCanvasElement
  _bounds: L.Bounds
  _center: L.LatLng
  _zoom: number
  _drawFirst?: unknown
  _redrawRequest?: number | null
  _layers: Record<string, { _project(): void }>
  _leaving?: HTMLCanvasElement
  /** the canvas already shows the view this zoom ends in */
  _arrived?: boolean
  _update(): void
  _updateTransform(center: L.LatLng, zoom: number): void
}

/** Panes whose areas are opaque and made translucent as a whole: two pictures
 *  on top of each other look like one, so nothing has to fade. */
const SOLID = new Set(['territoryFill', 'empiresFill'])

const MOVE = 'transform 0.25s cubic-bezier(0, 0, 0.25, 1)'

/** Does a picture `have` px around `center` still fill the view? */
export function coversView(
  have: { min: { x: number; y: number }; max: { x: number; y: number } },
  view: { min: { x: number; y: number }; max: { x: number; y: number } },
): boolean {
  return (
    have.min.x <= view.min.x &&
    have.min.y <= view.min.y &&
    have.max.x >= view.max.x &&
    have.max.y >= view.max.y
  )
}

const base = L.Renderer.prototype as unknown as CanvasRenderer & {
  getEvents(): Record<string, L.LeafletEventHandlerFn>
}
const canvas = L.Canvas.prototype as unknown as CanvasRenderer & {
  getEvents(): Record<string, L.LeafletEventHandlerFn>
}
const leafletUpdate = canvas._update
const leafletEvents = canvas.getEvents
const leafletDestroy = (canvas as unknown as { _destroyContainer(): void })._destroyContainer

function drawHere(r: CanvasRenderer) {
  // whatever asked for a redraw gets it now, not once more in the next frame
  if (r._redrawRequest) L.Util.cancelAnimFrame(r._redrawRequest)
  for (const id in r._layers) r._layers[id]._project()
  leafletUpdate.call(r)
  r._updateTransform(r._center, r._zoom)
}

function runsOut(r: CanvasRenderer): boolean {
  const map = r._map!
  const zoom = map.getZoom()
  const half = map
    .getSize()
    .multiplyBy(0.5 + (r.options.padding ?? 0.1))
    .multiplyBy(map.getZoomScale(zoom, r._zoom))
  const at = map.project(r._center, zoom)
  const middle = map.project(map.getCenter(), zoom)
  const view = map.getSize().divideBy(2)
  return !coversView(
    { min: at.subtract(half), max: at.add(half) },
    { min: middle.subtract(view), max: middle.add(view) },
  )
}

function dropLeaving(r: CanvasRenderer) {
  if (!r._leaving) return
  r._leaving.remove()
  r._leaving.width = 0 // Safari keeps the memory otherwise
  r._leaving = undefined
}

/** The old picture, set aside to move and fade on its own. */
function setAside(r: CanvasRenderer, to: View) {
  dropLeaving(r)
  const own = r._container
  const copy = document.createElement('canvas')
  copy.width = own.width
  copy.height = own.height
  copy.style.cssText = own.style.cssText
  copy.style.pointerEvents = 'none'
  copy.className = 'leaflet-zoom-animated'
  copy.getContext('2d')?.drawImage(own, 0, 0)
  copy.style.transition = 'none'
  own.before(copy)
  void copy.offsetWidth
  copy.style.transition = MOVE
  r._leaving = copy
  r._container = copy
  r._updateTransform(to.center, to.zoom)
  r._container = own
}

L.Canvas.include({
  getEvents(this: CanvasRenderer) {
    return {
      ...leafletEvents.call(this),
      move: (this as unknown as { _onMove: L.LeafletEventHandlerFn })._onMove,
    }
  },

  _onAnimZoom(this: CanvasRenderer, to: View) {
    const map = this._map!
    if (!this._drawFirst) return base._updateTransform.call(this, to.center, to.zoom)
    const from: View = { center: map.getCenter(), zoom: map.getZoom() }
    setAside(this, to)

    // Leaflet moves the map to its new view right after this event, and the
    // layers answer in a microtask of their own (useMapViewport): draw once,
    // when both are done
    void Promise.resolve()
      .then(() => Promise.resolve())
      .then(() => {
        if (!this._map?._animatingZoom || !this._container) return dropLeaving(this)
        this._map._animatingZoom = false // or Leaflet refuses to draw
        drawHere(this)
        this._map._animatingZoom = true
        this._arrived = true

        const style = this._container.style
        const out = to.zoom < from.zoom
        const fades = !SOLID.has(this.options.pane ?? '')
        style.transition = 'none'
        this._updateTransform(from.center, from.zoom)
        if (fades) style.opacity = '0'
        void this._container.offsetWidth
        // Zooming out, the new picture fills the screen from the start; zooming
        // in, it begins as a rectangle in the middle, so it shows itself late.
        style.transition = fades ? `${MOVE}, opacity ${out ? '0.12s' : '0.1s 0.04s'} linear` : MOVE
        style.opacity = ''
        this._updateTransform(this._center, this._zoom)
        const old = this._leaving?.style
        if (old && fades) {
          old.transition = `${MOVE}, opacity ${out ? '0.12s 0.03s' : '0.1s 0.07s'} linear`
          old.opacity = '0'
        }
      })
  },

  _onZoom(this: CanvasRenderer) {
    const map = this._map!
    if (this._arrived) return
    if (this._drawFirst && (runsOut(this) || map.getZoomScale(map.getZoom(), this._zoom) > 2))
      drawHere(this)
    else this._updateTransform(map.getCenter(), map.getZoom())
  },

  _onZoomEnd(this: CanvasRenderer) {
    if (this._arrived) return
    for (const id in this._layers) this._layers[id]._project()
  },

  _onMove(this: CanvasRenderer) {
    if (this._arrived || this._map!._animatingZoom || !this._drawFirst) return
    if (runsOut(this)) leafletUpdate.call(this)
  },

  _update(this: CanvasRenderer) {
    if (!this._arrived || this._map!._animatingZoom) return leafletUpdate.call(this)
    // the end of a zoom: the picture has been there since it began
    this._arrived = false
    this._container.style.transition = ''
    dropLeaving(this)
    const { _bounds: drawn, _zoom: zoom } = this
    base._update.call(this)
    if (zoom === this._zoom && drawn.equals(this._bounds)) return
    drawHere(this)
  },

  _destroyContainer(this: CanvasRenderer) {
    dropLeaving(this)
    leafletDestroy.call(this)
  },
})

/** What names and marks do while the map zooms. One that enters is placed for
 *  the coming view at once: it may fade in there, but not fly in from the
 *  corner. On a flight those of the place left behind would crowd into a heap;
 *  they step back until it lands, in a pinch the names alone. */
export function settleNames(map: L.Map): () => void {
  const fresh = new Set<HTMLElement>()
  const added = (e: L.LayerEvent) => {
    if (!(map as ZoomingMap)._animatingZoom) return
    const layer = e.layer as unknown as { _container?: HTMLElement; _icon?: HTMLElement }
    const mark =
      e.layer instanceof L.Marker
        ? layer._icon
        : e.layer instanceof L.Tooltip || e.layer instanceof L.Popup
          ? layer._container
          : undefined
    if (!mark) return
    mark.style.transition = 'opacity 0.18s ease'
    fresh.add(mark)
  }
  const el = map.getContainer()
  let from = map.getZoom()
  const starts = () => (from = map.getZoom())
  const zooms = (e: L.LeafletEvent & { flyTo?: boolean; pinch?: boolean }) => {
    const by = map.getZoom() - from
    if (e.flyTo && Math.abs(by) > 0.4) el.classList.add('map-flying')
    if (e.pinch) el.classList.toggle('map-pinched', by < -0.6)
  }
  const settled = () => {
    el.classList.remove('map-flying', 'map-pinched')
    for (const mark of fresh) mark.style.transition = ''
    fresh.clear()
  }
  map.on('layeradd', added)
  map.on('zoomstart', starts)
  map.on('zoom', zooms)
  map.on('zoomend', settled)
  return () => {
    map.off('layeradd', added)
    map.off('zoomstart', starts)
    map.off('zoom', zooms)
    map.off('zoomend', settled)
  }
}
