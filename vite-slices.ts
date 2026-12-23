import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { SLICES, sliceOf } from './src/lib/slice.ts'

const STORES: Record<string, string[]> = {
  knowledge: ['knowledge/places-detail.json', 'knowledge/features-detail.json'],
  'cross-reference': ['wiki/cross-reference.json'],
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
      for (const file of STORES[store]!) {
        const whole = readFileSync(path.resolve(import.meta.dirname, 'src/data', file), 'utf8')
        for (const [id, row] of Object.entries(JSON.parse(whole))) rows[sliceOf(id)]![id] = row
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
