import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import L from 'leaflet'
import { coversView, settleNames } from './steadyZoom'
import { viewportAt } from '@/hooks/useMapViewport'

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  min: { x: x0, y: y0 },
  max: { x: x1, y: y1 },
})

describe('coversView', () => {
  it('knows when a stretched picture no longer fills the screen', () => {
    expect(coversView(box(-10, -10, 110, 110), box(0, 0, 100, 100))).toBe(true)
    expect(coversView(box(25, 25, 75, 75), box(0, 0, 100, 100))).toBe(false)
    expect(coversView(box(-10, 5, 110, 110), box(0, 0, 100, 100))).toBe(false)
  })
})

describe('a zoom', () => {
  let map: L.Map
  beforeEach(() => {
    const el = document.createElement('div')
    Object.defineProperties(el, { clientWidth: { value: 800 }, clientHeight: { value: 600 } })
    document.body.append(el)
    map = L.map(el, { center: [41.9, 12.5], zoom: 6, renderer: L.svg() })
  })
  afterEach(() => {
    map.remove()
    document.body.innerHTML = ''
  })

  it('has a view four times as large one step out, with a margin around it', () => {
    const near = viewportAt(map, map.getCenter(), 6)
    const far = viewportAt(map, map.getCenter(), 5)
    const width = (b: L.LatLngBounds) => b.getEast() - b.getWest()
    expect(width(far.view) / width(near.view)).toBeCloseTo(2)
    expect(far.bounds.contains(far.view)).toBe(true)
    expect(near.view.contains(map.getCenter())).toBe(true)
  })

  it('sends names away on a flight and brings them back when it lands', () => {
    const stop = settleNames(map)
    const el = map.getContainer()
    const zoom = vi.spyOn(map, 'getZoom')
    map.fire('zoomstart')
    zoom.mockReturnValue(6.2)
    map.fire('zoom', { flyTo: true })
    expect(el.classList.contains('map-flying')).toBe(false)
    zoom.mockReturnValue(4.5)
    map.fire('zoom', { flyTo: true })
    expect(el.classList.contains('map-flying')).toBe(true)
    map.fire('zoomend')
    expect(el.classList.contains('map-flying')).toBe(false)
    stop()
  })
})
