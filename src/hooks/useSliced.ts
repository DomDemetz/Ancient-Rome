import { useEffect, useSyncExternalStore } from 'react'
import type { CrossRefEnrichment, WikiEnrichment } from '@/data/wiki'
import { sliceOf } from '@/lib/slice'

interface Stores {
  /** the full records of the places and of everything else, by id */
  knowledge: WikiEnrichment
  /** what the source databases say, by their own ids ("pleiades:423025") */
  'cross-reference': CrossRefEnrichment
}

const LISTS = {
  knowledge: () => import('virtual:slices/knowledge'),
  'cross-reference': () => import('virtual:slices/cross-reference'),
}

const slices = new Map<string, Record<string, unknown>>()
const asked = new Set<string>()
const listeners = new Set<() => void>()

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

async function load(store: keyof Stores, n: number, key: string) {
  let slice = {}
  try {
    const { default: list } = await LISTS[store]()
    slice = (await list[n]!()).default
  } catch {
    // the page then shows what the map knows; the next visit asks again
    asked.delete(key)
  }
  slices.set(key, slice)
  for (const cb of listeners) cb()
}

/** One record of a big store: undefined while its slice is on the way, null
 *  where there is none (or no id to look for). */
export function useSliced<S extends keyof Stores>(
  store: S,
  id: string | null,
): Stores[S] | null | undefined {
  const n = id === null ? -1 : sliceOf(id)
  const key = `${store}/${n}`
  const slice = useSyncExternalStore(subscribe, () => slices.get(key))

  useEffect(() => {
    if (n < 0 || asked.has(key)) return
    asked.add(key)
    void load(store, n, key)
  }, [store, n, key])

  if (id === null) return null
  return slice && ((slice[id] as Stores[S] | undefined) ?? null)
}
