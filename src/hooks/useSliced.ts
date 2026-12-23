import { useEffect, useSyncExternalStore } from 'react'
import type { AtlasEntity } from '@/data/entities/atlas'
import type { Battle } from '@/data/battles'
import type { StateRecord } from '@/data/empires/record'
import type { PlaceNode } from '@/data/places'
import type { CrossRefEnrichment, WikiEnrichment } from '@/data/wiki'
import { sliceOf } from '@/lib/slice'

/** A site as the map has it, and the source records it was joined from. */
export type Site = Partial<AtlasEntity> & { src?: string[]; battle?: Battle }

interface Stores {
  /** the full records of the places and of everything else, by id */
  knowledge: WikiEnrichment
  /** what the source databases say, by their own ids ("pleiades:423025") */
  'cross-reference': CrossRefEnrichment
  /** the places, for a link to one that the map has not loaded */
  places: PlaceNode
  /** what the map has under an id, and from which sources */
  sites: Site
  /** the other states, by stateKey */
  states: StateRecord
}

const LISTS = {
  knowledge: () => import('virtual:slices/knowledge'),
  'cross-reference': () => import('virtual:slices/cross-reference'),
  places: () => import('virtual:slices/places'),
  sites: () => import('virtual:slices/sites'),
  states: () => import('virtual:slices/states'),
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
