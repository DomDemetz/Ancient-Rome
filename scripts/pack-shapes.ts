/**
 * Packs the political shapes for the browser (see src/data/topo.ts):
 *   territories/territories.json -> territories/territories.topo.json
 *   empires/empires.json         -> empires/era-<n>.topo.json, one per era:
 *     a 117 AD view needs the shapes of 0-500, not five thousand years. A
 *     shape that spans a boundary is in both (the loader drops doubles).
 *     Each state gets its color here, so that no two neighbors share one.
 * The plain GeoJSON files stay the source every other script reads.
 *
 * Run: npx tsx scripts/pack-shapes.ts [territories|empires]   (default: both)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { topology } from 'topojson-server'
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import { EMPIRE_ERAS } from '../src/data/empires/eras'
import { tintStates, type State } from './lib/tint-states'

/** Grid of the stored points: 0.001 degree is about 100 m. */
const STEP = 0.001

const data = (p: string) => fileURLToPath(new URL(`../src/data/${p}`, import.meta.url))
const read = <T>(p: string) => JSON.parse(readFileSync(data(p), 'utf8')) as T

type Shape = { properties: object; geometry: Polygon | MultiPolygon }

function pack(shapes: Shape[], out: string) {
  // on the grid BEFORE the arcs are cut, or equal borders would not match
  const snap = (c: unknown): unknown =>
    Array.isArray(c) ? c.map(snap) : Math.round((c as number) / STEP)
  const topo = topology({
    shapes: {
      type: 'FeatureCollection',
      features: shapes.map(({ geometry, properties }) => ({
        type: 'Feature',
        properties,
        geometry: { type: geometry.type, coordinates: snap(geometry.coordinates) },
      })),
    } as FeatureCollection,
  })
  topo.arcs = topo.arcs.map((arc) => {
    let [x, y] = [0, 0]
    const steps: number[][] = []
    for (const [ax, ay] of arc) {
      if (steps.length && ax === x && ay === y) continue
      steps.push([ax - x, ay - y])
      ;[x, y] = [ax, ay]
    }
    // an arc needs two points, even one that shrank to a spot
    if (steps.length === 1) steps.push([0, 0])
    return steps
  })
  topo.transform = { scale: [STEP, STEP], translate: [0, 0] }
  delete topo.bbox
  const text = JSON.stringify(topo) + '\n'
  writeFileSync(data(out), text)
  const kb = (n: number) => `${Math.round(n / 1024)} KB`
  console.log(
    `${out}: ${shapes.length} shapes, ${kb(text.length)}, ${kb(gzipSync(text).length)} gzip`,
  )
}

interface Snapshot {
  boundaries: { properties: object; geometry: Shape['geometry'] }
}

const only = process.argv[2]
if (only !== 'empires') {
  const snaps = read<Snapshot[]>('territories/territories.json')
  pack(
    snaps.map(({ boundaries, ...rest }) => ({
      properties: { ...rest, name: (boundaries.properties as { name?: string }).name },
      geometry: boundaries.geometry,
    })),
    'territories/territories.topo.json',
  )
}
if (only !== 'territories') {
  const rome = read<Array<Snapshot & { year: number; status: string; controlledBy?: string }>>(
    'territories/territories.json',
  ).filter((s) => s.status !== 'lost')
  const empires = tintStates(
    read<State[]>('empires/empires.json'),
    rome.map((s) => ({
      year: s.year,
      east: s.controlledBy === 'constantinople',
      geometry: s.boundaries.geometry,
    })),
  )
  EMPIRE_ERAS.forEach(([lo, hi], i) =>
    pack(
      empires
        .filter((e) => e.from < hi && e.to >= lo)
        .map(({ geometry, ...properties }) => ({ geometry, properties })),
      `empires/era-${i}.topo.json`,
    ),
  )
}
