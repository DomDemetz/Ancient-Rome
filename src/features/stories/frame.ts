import type { StoryMark } from '@/types'
import { labelProjector } from '@/features/map/layers/labelCollision'

export interface View {
  lat: number
  lng: number
  zoom: number
}

// what a marked place needs around it: its name to one side, the buttons above
const NAME = 118
const EDGE = 16
const TOP = 64
const BOTTOM = 34

/** The view of a story step, moved as little as it takes for every marked
 *  place to be on screen, a step or two further out if they lie far apart.
 *  On a phone the names may then run off the edge; where not even the places fit
 *  (half the world) the view stays as it is. */
export function frame(view: View, marks: StoryMark[] = [], width: number, height: number): View {
  const far = Math.min(4, view.zoom)
  const tries = []
  for (let zoom = view.zoom; zoom >= far; zoom--) tries.push([zoom, NAME])
  tries.push([far, EDGE])
  for (const [zoom, name] of tries) {
    const { pxPerDegX, x, y } = labelProjector(zoom)
    // where the center may lie so that each mark is in view
    let [west, east, north, south] = [-Infinity, Infinity, -Infinity, Infinity]
    for (const { at, side } of marks) {
      const px = x(at[1])
      const py = y(at[0])
      const half = side === 'top' || side === 'bottom' ? name / 2 : EDGE
      west = Math.max(west, px + (side ? half : name) - width / 2)
      east = Math.min(east, px - (side === 'left' ? name : half) + width / 2)
      north = Math.max(north, py + BOTTOM - height / 2)
      south = Math.min(south, py - TOP + height / 2)
    }
    if (west > east || north > south) continue
    const cx = Math.min(east, Math.max(west, x(view.lng)))
    const cy = Math.min(south, Math.max(north, y(view.lat)))
    if (cx === x(view.lng) && cy === y(view.lat))
      return zoom === view.zoom ? view : { ...view, zoom }
    const n = Math.PI * (1 - (2 * cy) / (pxPerDegX * 360))
    return { lat: (Math.atan(Math.sinh(n)) * 180) / Math.PI, lng: cx / pxPerDegX, zoom }
  }
  return view
}
