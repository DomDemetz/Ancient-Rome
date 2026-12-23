import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { SLICES, sliceOf } from './src/lib/slice.ts'

const STORES: Record<string, string[]> = {
  knowledge: ['knowledge/places-detail.json', 'knowledge/features-detail.json'],
  'cross-reference': ['wiki/cross-reference.json'],
  places: ['places/places.json'],
  sites: [],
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
      for (const whole of store === 'sites' ? [sites()] : STORES[store]!.map(read))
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
