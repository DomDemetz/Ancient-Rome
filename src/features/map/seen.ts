import L from 'leaflet'
import { coveredNow, middleOffset } from '@/features/shell/room'

/** Where the map's own middle must be for a place to stand in the middle of
 *  what can be seen of it beside the open page. */
export function centerFor(lat: number, lng: number, zoom: number): L.LatLng {
  const crs = L.CRS.EPSG3857
  const [x, y] = middleOffset()
  return crs.pointToLatLng(crs.latLngToPoint(L.latLng(lat, lng), zoom).subtract([x, y]), zoom)
}

/** The other way round: what stands in the middle of the part that can be seen. */
export function seenMiddle(map: L.Map): L.LatLng {
  const at = map.getSize().divideBy(2).add(middleOffset())
  return map.containerPointToLatLng(at)
}

const EDGE = 70

/** Moves the map as little as it takes to bring a place out from under a page. */
export function reveal(map: L.Map, place: L.LatLngExpression) {
  const { x, y } = map.latLngToContainerPoint(place)
  const { left, right, bottom } = coveredNow()
  const size = map.getSize()
  const by = (at: number, min: number, max: number) =>
    at < min ? at - min : at > max ? at - max : 0
  const move: [number, number] = [
    by(x, left + EDGE, size.x - right - EDGE),
    by(y, EDGE, size.y - bottom - EDGE),
  ]
  if (move[0] || move[1]) map.panBy(move)
}
