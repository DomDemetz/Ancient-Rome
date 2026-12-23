import { useMemo } from 'react'
import { requestKnowledgePlacesMinor, useWikiEnrichment } from '@/hooks/useWikiEnrichment'
import type { WikiLookup } from '@/data/wiki'

/**
 * ONE knowledge lookup for entities (standardization pass, 2026-07-11).
 *
 * Knowledge ships in two tiered stores for good reasons (places core paints
 * before minor streams; features stay slim until the panel opens) — but
 * consumers must not know that. This facade resolves an entity by its id
 * and optional detail key across both stores and says which panel layer
 * owns the result. It replaces per-consumer branching on key shape
 * (the old `isNode` regex in AtlasLayer).
 */

export const NODE_KEY = /^(dare|pl|wd|ch|chgis)-/

/** The full record behind an id, whichever popup or search row it came from:
 *  which store holds it follows from the id, not from who asks. */
export const detailStoreOf = (id: string) =>
  NODE_KEY.test(id) ? 'knowledge-places-detail' : 'knowledge-features-detail'

export interface KnowledgeHit {
  entry: WikiLookup[string] | undefined
  /** data-wiki-layer value the detail panel expects for this entry */
  layerName: 'knowledge-features' | 'knowledge-places'
  /** the key the entry was found under (feed to popups/panel as data-wiki-id) */
  key: string
}

/** enabled=false subscribes without loading: the features store is 6.2 MB,
 *  so map layers enable it on the first popup, not at boot. */
export function useEntityKnowledge(enabled = true) {
  const features = useWikiEnrichment(enabled ? 'knowledge-features' : null)
  const places = useWikiEnrichment(enabled ? 'knowledge-places' : null)

  return useMemo(
    () => ({
      /** id = entity id; detailKey = adjudicated fallback (may be a node id) */
      resolve(id: string, detailKey?: string): KnowledgeHit {
        const isNode = !!detailKey && NODE_KEY.test(detailKey)
        if (isNode) {
          const key = detailKey!
          // a minor node's knowledge waits for the zoom-7 tier; a popup
          // asking for one pulls it in (lands for the next open)
          if (places && !places[key]) requestKnowledgePlacesMinor()
          return { entry: places?.[key], layerName: 'knowledge-places', key }
        }
        if (features?.[id]) {
          return { entry: features[id], layerName: 'knowledge-features', key: id }
        }
        const key = detailKey ?? id
        return { entry: features?.[key], layerName: 'knowledge-features', key }
      },
    }),
    [features, places],
  )
}
