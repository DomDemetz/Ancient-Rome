/**
 * Reads the water tiles built by scripts/build-water-tiles.py: the ancient
 * sea (by period), lakes and rivers. Pure data access — WaterGround draws.
 */

/** [x0, y0, dx, dy, ...] in tile units */
type Delta = number[]

export interface WaterTile {
  /** sea: 1 = the whole tile, else even-odd rings */
  s?: 1 | Delta[]
  /** places whose coast moved: inside the box a variant replaces `s` */
  p?: Array<{
    box: [number, number, number, number]
    v: Array<{ from: number; to: number; r: Delta[] }>
  }>
  l?: Delta[]
  /** [rank, x0, y0, dx, dy, ...] — 0 great, 1 regional, 2 minor */
  w?: Delta[]
}

export interface WaterIndex {
  levels: number[]
  extent: Record<number, number>
  /** tile columns/rows [x0, y0, x1, y1] covered by the deepest level */
  window: [number, number, number, number]
  sea: Record<number, Set<string>>
  file: Record<number, Set<string>>
}

export interface TileRef {
  level: number
  x: number
  y: number
}

const ROOT = `${import.meta.env.BASE_URL}ground/water/`
const SEA: WaterTile = { s: 1 }
const LAND: WaterTile = {}

interface RawIndex {
  [level: string]: unknown
  window: [number, number, number, number]
  extent: Record<string, number>
}

export function parseIndex(raw: RawIndex): WaterIndex {
  const levels = Object.keys(raw.extent)
    .map(Number)
    .sort((a, b) => a - b)
  const of = (kind: 'sea' | 'file') =>
    Object.fromEntries(
      levels.map((l) => [l, new Set((raw[l] as Record<string, string[]>)[kind])]),
    ) as Record<number, Set<string>>
  return {
    levels,
    extent: Object.fromEntries(levels.map((l) => [l, raw.extent[l]])),
    window: raw.window,
    sea: of('sea'),
    file: of('file'),
  }
}

/** The source tile for a map tile: the deepest level that is not finer than
 *  the map tile and covers it. `x` may lie beyond the date line. */
export function sourceFor(ix: WaterIndex, z: number, x: number, y: number): TileRef {
  const n = 2 ** z
  const wx = ((x % n) + n) % n
  for (let i = ix.levels.length - 1; i > 0; i--) {
    const level = ix.levels[i]
    if (level > z) continue
    const d = 2 ** (z - level)
    const sx = Math.floor(wx / d)
    const sy = Math.floor(y / d)
    const deepest = i === ix.levels.length - 1
    const [x0, y0, x1, y1] = ix.window
    if (!deepest || (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1)) return { level, x: sx, y: sy }
  }
  const level = ix.levels[0]
  const d = 2 ** (z - level)
  return { level, x: Math.floor(wx / d), y: Math.floor(y / d) }
}

let indexPromise: Promise<WaterIndex> | null = null
export function loadWaterIndex(): Promise<WaterIndex> {
  indexPromise ??= fetch(`${ROOT}index.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`water index: ${r.status}`)
      return r.json() as Promise<RawIndex>
    })
    .then(parseIndex)
    .catch((e) => {
      indexPromise = null // a dropped connection must not cost the coast for good
      throw e
    })
  return indexPromise
}

const cache = new Map<string, Promise<WaterTile>>()
export function loadWaterTile(ix: WaterIndex, { level, x, y }: TileRef): Promise<WaterTile> {
  const id = `${x}_${y}`
  if (ix.sea[level].has(id)) return Promise.resolve(SEA)
  if (!ix.file[level].has(id)) return Promise.resolve(LAND)
  const key = `${level}/${id}`
  let hit = cache.get(key)
  if (!hit) {
    hit = fetch(`${ROOT}${key}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`water ${key}: ${r.status}`)
        return r.json() as Promise<WaterTile>
      })
      .catch((e) => {
        cache.delete(key)
        throw e
      })
    cache.set(key, hit)
  }
  return hit
}

/** The variant of a moving coast that holds in `year`, or null for the base. */
export function variantAt(
  place: NonNullable<WaterTile['p']>[number],
  year: number,
): Delta[] | null {
  return place.v.find((v) => v.from <= year && year < v.to)?.r ?? null
}

/** Which variants a tile shows in `year` — equal keys mean equal pictures. */
export function periodKey(tile: WaterTile, year: number): string {
  return (tile.p ?? []).map((p) => p.v.findIndex((v) => v.from <= year && year < v.to)).join()
}
