import { useEffect, useState } from 'react'
import { DetailLink } from './DetailShell'
import { isByHand, linkFor } from './recordLink'

/**
 * Linked provenance for the detail panel: resolves the entity's merged
 * source keys (atlas/sources.json, lazy on first panel open) and renders
 * one link per source RECORD — the vici.org page, the Pleiades place,
 * the DARE place, the Wikidata item. The atlas's receipts row: every dot
 * can show exactly where it came from.
 */

let _cache: Record<string, string[]> | null = null
let _promise: Promise<Record<string, string[]>> | null = null
function loadSources(): Promise<Record<string, string[]>> {
  if (_cache) return Promise.resolve(_cache)
  if (!_promise) {
    _promise = import('@/data/entities/atlas/sources.json?raw').then((m) => {
      _cache = JSON.parse(m.default) as Record<string, string[]>
      return _cache
    })
  }
  return _promise
}

export function RecordSourceLinks({
  lookupKeys,
  skipUrls,
}: {
  lookupKeys: string[]
  skipUrls?: string[]
}) {
  const [links, setLinks] = useState<Array<{ label: string; url: string }>>([])
  const [byHand, setByHand] = useState(false)

  useEffect(() => {
    let live = true
    loadSources().then((idx) => {
      if (!live) return
      const keys = lookupKeys.map((k) => idx[k]).find((v) => v?.length) ?? []
      const out: Array<{ label: string; url: string }> = []
      const seen = new Set<string>(skipUrls ?? [])
      for (const key of keys) {
        const l = linkFor(key)
        if (l && !seen.has(l.url)) {
          seen.add(l.url)
          out.push(l)
        }
      }
      setLinks(out)
      setByHand(keys.length > 0 && keys.every(isByHand))
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(lookupKeys), JSON.stringify(skipUrls)])

  if (byHand)
    return <span className="text-sm text-ivory-dim">Our own list. The place is approximate.</span>
  if (!links.length) return null
  return (
    <>
      {links.map((l) => (
        <DetailLink key={l.url} href={l.url} label={l.label} />
      ))}
    </>
  )
}
