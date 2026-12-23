import { useCallback, useState } from 'react'
import { measureToParam, recordToParam } from '@/app/useURLSync'
import { ALL_LAYER_KEYS, useMapLayerStore } from '@/stores/useMapLayerStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { useTimelineStore } from '@/stores/useTimelineStore'

/** Copies a link that opens on the same scene, with the same page beside it. */
export function useShareLink(): { copied: boolean; share: () => void } {
  const [copied, setCopied] = useState(false)

  const share = useCallback(async () => {
    const state = useMapLayerStore.getState()
    const year = Math.round(useTimelineStore.getState().currentYear)
    const view = useMapNavStore.getState().mapView
    const params = new URLSearchParams()
    params.set('year', String(year))
    if (view) {
      params.set('lat', view.lat.toFixed(3))
      params.set('lng', view.lng.toFixed(3))
      params.set('z', String(view.zoom))
    }
    const layers = ALL_LAYER_KEYS.filter(
      (k) => (state as unknown as Record<string, unknown>)[k] === true,
    ).map((k) => {
      const bare = k.slice(4)
      return bare.charAt(0).toLowerCase() + bare.slice(1)
    })
    if (layers.length) params.set('layers', layers.join(','))
    const ds = Object.entries(state.datasetState)
      .filter(([, v]) => v?.show)
      .map(([id]) => id)
    if (ds.length) params.set('ds', ds.join(','))
    const measure = measureToParam()
    if (measure) params.set('measure', measure)
    const record = recordToParam()
    if (record) params.set(...record)
    const url = `${location.origin}${location.pathname}?${params.toString()}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard unavailable — the URL bar still reflects year via ?year */
    }
  }, [])

  return { copied, share }
}
