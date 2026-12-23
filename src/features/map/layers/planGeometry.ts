import type { LineString, MultiPolygon, Polygon } from 'geojson'

type XY = [x: number, y: number]
type Ring = ReadonlyArray<readonly number[]>

export function inRing([x, y]: XY, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi = 0, yi = 0] = ring[i]!
    const [xj = 0, yj = 0] = ring[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Inside its walls, open middle included: a click on the Colosseum's arena
 *  means the Colosseum. */
export function inArea(at: XY, g: Polygon | MultiPolygon): boolean {
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  return polygons.some(([outer]) => !!outer && inRing(at, outer))
}

/** Distance from a point to a path; both in the same flat units. */
export function distanceToPath([x, y]: XY, path: Ring): number {
  let best = Infinity
  for (let i = 1; i < path.length; i++) {
    const [ax = 0, ay = 0] = path[i - 1]!
    const [bx = 0, by = 0] = path[i]!
    const [dx, dy] = [bx - ax, by - ay]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y))
  }
  return best
}

/** What is left of a line [lat, lng] outside a ring [lng, lat]. */
export function cutOut(
  line: Array<[lat: number, lng: number]>,
  ring: ReadonlyArray<XY>,
): Array<Array<[number, number]>> {
  const out: Array<Array<[number, number]>> = []
  let run: Array<[number, number]> = []
  const flush = () => {
    if (run.length > 1) out.push(run)
    run = []
  }
  for (let i = 1; i < line.length; i++) {
    const [aLat, aLng] = line[i - 1]!
    const [bLat, bLng] = line[i]!
    const stops = [0, 1]
    for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
      const [px, py] = ring[j]!
      const [qx, qy] = ring[k]!
      const [rx, ry, sx, sy] = [bLng - aLng, bLat - aLat, qx - px, qy - py]
      const d = rx * sy - ry * sx
      if (!d) continue
      const t = ((px - aLng) * sy - (py - aLat) * sx) / d
      const u = ((px - aLng) * ry - (py - aLat) * rx) / d
      if (t > 0 && t < 1 && u >= 0 && u <= 1) stops.push(t)
    }
    stops.sort((a, b) => a - b)
    const at = (t: number): [number, number] => [aLat + (bLat - aLat) * t, aLng + (bLng - aLng) * t]
    for (let k = 1; k < stops.length; k++) {
      const [from, to] = [stops[k - 1]!, stops[k]!]
      const [midLat, midLng] = at((from + to) / 2)
      if (inRing([midLng, midLat], ring)) flush()
      else {
        if (!run.length) run.push(at(from))
        run.push(at(to))
      }
    }
  }
  flush()
  return out
}

/** Where a name goes: the middle of the largest piece; for a line its middle
 *  and the angle it runs there (degrees, readable from the left). */
export function anchorOf(g: Polygon | MultiPolygon | LineString): {
  at: XY
  size: XY
  angle: number
} {
  if (g.type === 'LineString') {
    const c = g.coordinates as XY[]
    const legs = c.slice(1).map((p, i) => Math.hypot(p[0] - c[i]![0], p[1] - c[i]![1]))
    let left = legs.reduce((a, b) => a + b, 0) / 2
    let i = 0
    while (i < legs.length - 1 && left > legs[i]!) left -= legs[i++]!
    const [a, b] = [c[i]!, c[i + 1]!]
    const t = left / (legs[i] || 1)
    const k = Math.cos((a[1] * Math.PI) / 180)
    let angle = (Math.atan2(a[1] - b[1], (b[0] - a[0]) * k) * 180) / Math.PI
    if (angle > 90) angle -= 180
    if (angle < -90) angle += 180
    return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], size: [0, 0], angle }
  }
  const boxes = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => {
    const xs = p[0]!.map((c) => c[0]!)
    const ys = p[0]!.map((c) => c[1]!)
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const
  })
  const area = (b: (typeof boxes)[number]) => (b[2] - b[0]) * (b[3] - b[1])
  const [w, s, e, n] = boxes.reduce((a, b) => (area(b) > area(a) ? b : a))
  return { at: [(w + e) / 2, (s + n) / 2], size: [e - w, n - s], angle: 0 }
}

export function shift<G extends Polygon | MultiPolygon | LineString>(
  g: G,
  dLng: number,
  dLat: number,
): G {
  const move = (c: unknown): unknown =>
    Array.isArray(c) && typeof c[0] === 'number'
      ? [c[0] + dLng, (c[1] as number) + dLat]
      : (c as unknown[]).map(move)
  return { ...g, coordinates: move(g.coordinates) } as G
}

/** The walls of rooms as Leaflet wants them, from a first point and steps in
 *  millionths of a degree: [lng, lat, dLng, dLat, …] */
export function roomLines(lines: number[][]): Array<Array<[lat: number, lng: number]>> {
  return lines.map((steps) => {
    const out: Array<[number, number]> = []
    let [lng, lat] = [0, 0]
    for (let i = 1; i < steps.length; i += 2) {
      lng += steps[i - 1]!
      lat += steps[i]!
      out.push([lat / 1e6, lng / 1e6])
    }
    return out
  })
}
