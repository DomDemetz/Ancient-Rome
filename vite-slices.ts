import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { stateKey, type StateRecord } from './src/data/empires/record.ts'
import { SLICES, sliceOf } from './src/lib/slice.ts'

const STORES: Record<string, string[]> = {
  knowledge: ['knowledge/places-detail.json', 'knowledge/features-detail.json'],
  'cross-reference': ['wiki/cross-reference.json'],
  places: ['places/places.json'],
}

const DATA = path.resolve(import.meta.dirname, 'src/data')
const read = (file: string) => JSON.parse(readFileSync(path.join(DATA, file), 'utf8'))

/** Every site of the map by the ids that its page can have, and the source
 *  records behind it: what a page opened from a link knows of it. */
function sites(): Record<string, object> {
  const out: Record<string, object> = {}
  const atlas = 'entities/atlas'
  for (const file of readdirSync(path.join(DATA, atlas))) {
    if (!file.endsWith('.json') || ['sources.json', 'chunks.json'].includes(file)) continue
    for (const { i, d, n, k, st, la, lo, s, e, w } of read(`${atlas}/${file}`)) {
      const site = { n, k, st, la, lo, s, e, w }
      out[i] = site
      if (d) out[d] ??= site
    }
  }
  for (const { id, name, year, lat, lng, ...battle } of read('battles/battles.json'))
    out[`battle:${id}`] = { n: name, k: 'battle', la: lat, lo: lng, s: year, e: year, battle }
  const pages = read('knowledge/features-detail.json')
  for (const [id, src] of Object.entries<string[]>(read(`${atlas}/sources.json`))) {
    // most sites have one source, which is the id itself
    out[id] = src.length === 1 && src[0] === id && out[id] ? out[id] : { ...out[id], src }
    // the others can have a page as well: the temple of Vittel is in two lists
    for (const other of src) if (pages[other]) out[other] ??= out[id]
  }
  return out
}

/** The other states by name (src/data/empires/record.ts): how large each was
 *  when, its text, and its battles with Rome. The map's own files have the
 *  borders, fifteen megabytes of them. */
function states(): Record<string, object> {
  const out: Record<string, StateRecord> = {}
  for (const file of readdirSync(path.join(DATA, 'empires')).filter((f) => /^era-/.test(f)))
    for (const { properties: p } of read(`empires/${file}`).objects.shapes.geometries) {
      const s = (out[stateKey(p.id)] ??= { n: p.name, wp: p.wp, q: p.qid, l: p.label, z: [] })
      if (s.z.some(([from]) => from === p.from)) continue // in the files of two ages
      if (s.z.every(([, , area]) => area < p.area)) s.l = p.label
      s.z.push([p.from, p.to, p.area])
    }
  const seshat = read('empires/seshat.json')
  const texts = read('empires/texts.json')
  const knownAs = read('empires/known-as.json')
  const battles: {
    id: string
    name: string
    year: number
    lat: number
    lng: number
    combatants: string
  }[] = read('battles/battles.json')
  for (const s of Object.values(out)) {
    s.z.sort((a, b) => a[0] - b[0])
    s.c = seshat[s.n]?.c?.replaceAll(' · ', ', ')
    const { sides = [], said, text, article, middle } = knownAs[s.n] ?? {}
    s.x = text ?? texts[s.n]?.x
    if (article === false) s.wp = undefined
    if (middle) s.l = middle // its largest piece lay in Spain
    s.said = said
    const [from, to] = [s.z[0]![0], s.z.at(-1)![1]]
    s.b = battles
      .filter((b) => b.year >= from - 1 && b.year <= to + 1)
      .filter((b) => b.combatants.split(/ vs |[/;,] ?| and /).some((x) => sides.includes(x)))
      .sort((a, b) => a.year - b.year)
      .map((b) => [b.id, b.name, b.year, b.lat, b.lng])
  }
  return out
}

const BUILT: Record<string, () => Record<string, object>> = { sites, states }

/**
 * `virtual:slices/knowledge` is a list of loaders, one for each slice of the
 * store. The big files stay whole in the repository, where the build scripts
 * and tests read them; only what is served is cut.
 */
export function slices(): Plugin {
  const cut = new Map<string, string[]>()
  function slicesOf(store: string): string[] {
    let parts = cut.get(store)
    if (!parts) {
      const rows = Array.from({ length: SLICES }, (): Record<string, unknown> => ({}))
      for (const whole of BUILT[store] ? [BUILT[store]()] : STORES[store]!.map(read))
        for (const [key, row] of Object.entries(whole)) {
          const id = Array.isArray(whole) ? (row as { id: string }).id : key
          rows[sliceOf(id)]![id] = row
        }
      parts = rows.map((r) => JSON.stringify(r))
      cut.set(store, parts)
    }
    return parts
  }
  return {
    name: 'slices',
    resolveId: (id) => (id.startsWith('virtual:slice') ? `\0${id}` : null),
    load(id) {
      const [, kind, store, n] = /^\0virtual:(slices?)\/([\w-]+)(?:\/(\d+))?$/.exec(id) ?? []
      if (!store) return null
      if (kind === 'slices')
        return `export default [${Array.from({ length: SLICES }, (_, i) => `() => import('virtual:slice/${store}/${i}')`)}]`
      return `export default JSON.parse(${JSON.stringify(slicesOf(store)[Number(n)])})`
    },
  }
}
