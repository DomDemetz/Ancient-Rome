import { describe, it, expect } from 'vitest'
import L from 'leaflet'
import { keepOnTop, raiseCities, TO_BACK, underDots } from './lineOrder'

const line = (color: string, n = 1) => {
  const g = L.geoJSON(
    Array.from({ length: n }, (_, i) => ({
      type: 'Feature' as const,
      properties: { i },
      geometry: { type: 'LineString' as const, coordinates: [[0, i], [1, i]] }, // prettier-ignore
    })),
    { style: (f) => ({ color, className: `${color}${f!.properties.i}` }) },
  )
  return g
}
const painted = (map: L.Map) =>
  [...map.getContainer().querySelectorAll('.leaflet-overlay-pane path')].map(
    (p) => p.getAttribute('class')!.split(' ')[0],
  )

describe('lines lie under dots', () => {
  it('in whatever order the layers arrive', () => {
    const el = document.createElement('div')
    const map = L.map(el, { center: [0, 0], zoom: 2, renderer: L.svg() })
    const dot = L.circleMarker([0, 0], { className: 'rome' }).addTo(map)
    const itinere = line('minor').on(underDots('itinere')).addTo(map)
    const roads = line('major', 2).on(underDots('roads')).addTo(map)
    expect(painted(map)).toEqual(['minor0', 'major0', 'major1', 'rome'])

    // a new year brings a new road layer; the old one is gone
    roads.remove()
    line('later').on(underDots('roads')).addTo(map)
    expect(painted(map)).toEqual(['minor0', 'later0', 'rome'])

    itinere.remove()
    line('back').on(underDots('itinere')).addTo(map)
    L.polyline([[0, 0], [1, 1]], { className: 'lane' }).on(TO_BACK).addTo(map) // prettier-ignore
    expect(painted(map)).toEqual(['lane', 'back0', 'later0', 'rome'])
    dot.remove()
  })
  it('and a great city over the dots that came after it', () => {
    const map = L.map(document.createElement('div'), {
      center: [0, 0],
      zoom: 2,
      renderer: L.svg(),
    })
    const dot = (className: string) => L.circleMarker([0, 0], { className }).addTo(map)
    const rome = dot('rome')
    keepOnTop(rome, true)
    dot('port')
    raiseCities()
    expect(painted(map)).toEqual(['port', 'rome'])
    keepOnTop(rome, false)
    dot('villa')
    raiseCities()
    expect(painted(map)).toEqual(['port', 'rome', 'villa'])
  })
})
