/**
 * Which state wears which color: neighbors must be told apart at a glance.
 * Two states are neighbors when their borders run through the same cells of a
 * 0.1 degree grid in the same years. Each realm (a state with its vassals)
 * takes the tint farthest from those around it, Rome's red and
 * Constantinople's purple and the bare ground included; vassals differ among themselves by shade.
 */
import type { MultiPolygon, Polygon } from 'geojson'
import { parseFamily, TINTS, tintOf } from '../../src/data/empires/tints'

type Geometry = Polygon | MultiPolygon
export interface State {
  name: string
  memberOf?: string
  from: number
  to: number
  geometry: Geometry
}
interface Roman {
  year: number
  east: boolean
  geometry: Geometry
}

const WEST = '#a35d50'
const EAST = '#7e5a86'
/** land nobody holds, as the relief shows it */
const GROUND = '#8f7d50'
const CELL = 0.1

function cells(g: Geometry): Set<number> {
  const out = new Set<number>()
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  for (const ring of polygons.flat()) {
    for (let i = 1; i < ring.length; i++) {
      const [ax = 0, ay = 0] = ring[i - 1]!
      const [bx = 0, by = 0] = ring[i]!
      const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) / CELL) || 1
      for (let k = 0; k < n; k++) {
        const x = Math.floor((ax + ((bx - ax) * k) / n + 180) / CELL)
        const y = Math.floor((ay + ((by - ay) * k) / n + 90) / CELL)
        out.add(x * 10000 + y)
      }
    }
  }
  return out
}

/** CIE Lab, where equal steps look about equally large. */
function lab(hex: string): [number, number, number] {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const apart = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]!))

/** Two colors this far apart are never confused; closer costs steeply more. */
const clash = (d: number) => Math.min(100, (30 / Math.max(d, 1)) ** 2)

type Graph = Map<string, Map<string, number>>

function link(graph: Graph, a: string, b: string, weight: number) {
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    const row = graph.get(x) ?? new Map<string, number>()
    row.set(y, (row.get(y) ?? 0) + weight)
    graph.set(x, row)
  }
}

/** The assignment of `options` with the least clash, by repeated improvement
 *  from the best-connected node down. `fixed` nodes keep what they have. */
function assign(names: string[], graph: Graph, cost: number[][], fixed: Map<string, number>) {
  const own = cost.length - fixed.size
  const chosen = new Map(fixed)
  const uses = new Array<number>(own).fill(0)
  const total = (n: string) => [...(graph.get(n)?.values() ?? [])].reduce((a, b) => a + b, 0)
  const order = [...names].sort((a, b) => total(b) - total(a) || (a < b ? -1 : 1))
  for (let round = 0, changed = true; changed && round < 50; round++) {
    changed = false
    for (const name of order) {
      const old = chosen.get(name)
      if (old !== undefined) uses[old]!--
      const price = Array.from({ length: own }, (_, c) => {
        // a trace of the uses so far keeps the whole range in play
        let sum = uses[c]! * 1e-4
        for (const [other, weight] of graph.get(name) ?? []) {
          const theirs = chosen.get(other)
          if (theirs !== undefined) sum += weight * cost[c]![theirs]!
        }
        return sum
      })
      const best = price.indexOf(Math.min(...price))
      const next = old !== undefined && price[old]! <= price[best]! + 1e-3 ? old : best
      uses[next]!++
      if (next !== old) changed = true
      chosen.set(name, next)
    }
  }
  return chosen
}

export function tintStates<T extends State>(states: T[], roman: Roman[]) {
  const family = (s: State) => parseFamily(s.memberOf) ?? s.name
  const last = Math.max(...roman.map((r) => r.year))
  const all = [
    ...states.map((s) => ({ name: s.name, family: family(s), from: s.from, to: s.to, s })),
    ...roman.map((r) => {
      const later = roman.filter((o) => o.east === r.east && o.year > r.year).map((o) => o.year)
      const name = r.east ? EAST : WEST
      return { name, family: name, from: r.year, to: Math.min(last, ...later) - 1, s: r }
    }),
  ]
  const at = new Map<number, number[]>()
  all.forEach(({ s }, i) => {
    for (const c of cells(s.geometry)) {
      const list = at.get(c)
      if (list) list.push(i)
      else at.set(c, [i])
    }
  })
  const shared = new Map<number, number>()
  for (const list of at.values())
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [all[list[i]!]!, all[list[j]!]!]
        if (a.name === b.name || a.from > b.to || b.from > a.to) continue
        const key = list[i]! * all.length + list[j]!
        shared.set(key, (shared.get(key) ?? 0) + 1)
      }
  const realms: Graph = new Map()
  const vassals: Graph = new Map()
  for (const [key, n] of shared) {
    const [a, b] = [all[Math.floor(key / all.length)]!, all[key % all.length]!]
    const years = Math.min(a.to, b.to) - Math.max(a.from, b.from) + 1
    const weight = Math.sqrt(n * years)
    if (a.family === b.family) link(vassals, a.name, b.name, weight)
    else link(realms, a.family, b.family, weight)
  }

  // most states border on open land somewhere; it counts for a fifth
  for (const [name, row] of [...realms])
    if (name !== WEST && name !== EAST)
      link(realms, name, GROUND, 1 + [...row.values()].reduce((a, b) => a + b, 0) / 5)

  const colors = [...TINTS, WEST, EAST, GROUND]
  const tint = assign(
    [...new Set(states.map(family))],
    realms,
    colors.map((a) => colors.map((b) => clash(apart(a, b)))),
    new Map([
      [WEST, TINTS.length],
      [EAST, TINTS.length + 1],
      [GROUND, TINTS.length + 2],
    ]),
  )
  const steps = [0, -2, 2, -1, 1]
  const shade = assign(
    [...new Set(states.filter((s) => family(s) !== s.name).map((s) => s.name))],
    vassals,
    steps.map((a) => steps.map((b) => clash(apart(tintOf(0, a), tintOf(0, b)) * 2))),
    new Map(),
  )
  return states.map((s) => ({
    ...s,
    tint: tint.get(family(s))!,
    shade: family(s) === s.name ? 0 : steps[shade.get(s.name)!]!,
  }))
}
