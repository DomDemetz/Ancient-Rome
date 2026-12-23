import { loadJsonRaw } from '@/data/loadJson'

/** One section of the detailed road network, between two places
 *  (scripts/build-roads.py; Itiner-e, CC BY-NC 4.0). */
export interface DetailRoad {
  /** "Capua-Beneventum" */
  name: string
  main: boolean
  /** how sure the course is: surveyed, known only roughly, or supposed */
  course: 'certain' | 'conjectured' | 'hypothetical'
  /** never lay on Roman ground */
  beyond: boolean
  startYear: number
  endYear: number
  territoryYear: number
  declineYear: number | null
  /** "Claudius (46 CE)" */
  by?: string
  /** ancient itineraries and the road's own name, comma separated */
  in?: string
  lines: Array<Array<[lat: number, lng: number]>>
  /** south, west, north, east */
  box: [number, number, number, number]
}

type Row = [
  name: number,
  flags: number,
  start: number,
  end: number,
  roman: number,
  lost: number,
  by: number,
  inn: number,
  ...lines: string[],
]
interface Pack {
  names: string[]
  by: string[]
  in: string[]
  roads: Row[]
}

/** Google's polyline encoding at 0.0001 degree. */
export function decodeLine(s: string): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let i = 0
  let lat = 0
  let lng = 0
  const next = () => {
    let shift = 0
    let n = 0
    let b: number
    do {
      b = s.charCodeAt(i++) - 63
      n |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    return n & 1 ? ~(n >> 1) : n >> 1
  }
  while (i < s.length) {
    lat += next()
    lng += next()
    out.push([lat / 1e4, lng / 1e4])
  }
  return out
}

export function unpackRoads(pack: Pack): DetailRoad[] {
  return pack.roads.map((r) => {
    const [name, flags, startYear, endYear, territoryYear, lost, by, inn, ...enc] = r
    const lines = enc.map(decodeLine)
    const box: DetailRoad['box'] = [90, 180, -90, -180]
    for (const line of lines)
      for (const [lat, lng] of line) {
        if (lat < box[0]) box[0] = lat
        if (lng < box[1]) box[1] = lng
        if (lat > box[2]) box[2] = lat
        if (lng > box[3]) box[3] = lng
      }
    return {
      name: pack.names[name] ?? '',
      main: (flags & 1) !== 0,
      course: flags & 2 ? 'certain' : flags & 4 ? 'hypothetical' : 'conjectured',
      beyond: (flags & 8) !== 0,
      startYear,
      endYear,
      territoryYear,
      declineYear: lost || null,
      by: pack.by[by],
      in: pack.in[inn],
      lines,
      box,
    }
  })
}

export async function loadDetailRoads(): Promise<DetailRoad[]> {
  return unpackRoads(await loadJsonRaw<Pack>(() => import('./roads.pack.json?raw')))
}
