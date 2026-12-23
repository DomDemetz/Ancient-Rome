import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSelectionStore } from '@/stores/useSelectionStore'
import {
  useTimelineStore,
  ROMAN_MIN,
  ROMAN_MAX,
  FULL_MIN,
  FULL_MAX,
} from '@/stores/useTimelineStore'
import { useUIStore } from '@/stores/useUIStore'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { ALL_LAYER_KEYS, useMapLayerStore } from '@/stores/useMapLayerStore'

/** Active layers as a compact URL value: showEmpires → empires.
 *  A shared link must carry the SCENE — recipients used to get their own
 *  default layers, so "look at the 1223 world" opened as Roman roads. */
export function layersToParam(): string {
  const s = useMapLayerStore.getState() as unknown as Record<string, unknown>
  return ALL_LAYER_KEYS.filter((k) => s[k])
    .map((k) => k.replace(/^show/, '').toLowerCase())
    .join(',')
}

export function datasetsToParam(): string {
  const ds = useMapLayerStore.getState().datasetState
  return Object.keys(ds)
    .filter((id) => ds[id]?.show)
    .join(',')
}

/** Measurement aids as a URL value (?measure=grid,scale) — a teacher's link
 *  opens with the grid already on. */
export function measureToParam(): string {
  const { showGraticule, showScaleBar } = useUIStore.getState()
  return [showGraticule && 'grid', showScaleBar && 'scale'].filter(Boolean).join(',')
}

/** The records a link can open, by the name of their parameter. */
const RECORD_PARAMS = { place: 'crossref', person: 'people', emperor: 'emperors', state: 'empires' }

/** The open record as a URL value: ?place=pl-900001 */
export function recordToParam(): [name: string, id: string] | null {
  const { featureId, featureLayer } = useFeatureDetailStore.getState()
  const name = Object.entries(RECORD_PARAMS).find(([, layer]) => layer === featureLayer)?.[0]
  return name && featureId ? [name, featureId] : null
}

export function useURLSync() {
  const [, setSearchParams] = useSearchParams()
  const select = useSelectionStore((s) => s.select)
  const setYear = useTimelineStore((s) => s.setYear)

  // Read URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)

    const yearParam = params.get('year')
    if (yearParam) {
      const y = Number(yearParam)
      if (Number.isFinite(y)) {
        const rounded = Math.round(y)
        if (rounded < ROMAN_MIN || rounded > ROMAN_MAX) {
          const { toggleFullTimeline, fullTimeline } = useTimelineStore.getState()
          if (!fullTimeline) toggleFullTimeline()
          setYear(Math.max(FULL_MIN, Math.min(FULL_MAX, rounded)))
        } else {
          setYear(rounded)
        }
      }
    }

    const entityId = params.get('entity')
    if (entityId) select(entityId)
    for (const [name, layer] of Object.entries(RECORD_PARAMS)) {
      const id = params.get(name)
      if (id) useFeatureDetailStore.getState().openFeature(id, layer)
    }

    const measure = (params.get('measure') ?? '').split(',')
    useUIStore.setState({
      showGraticule: measure.includes('grid'),
      showScaleBar: measure.includes('scale'),
    })
    // ?lat&lng&z is read by MapView: a shared link opens there, without a
    // flight from Rome over a map that is still loading
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Write URL on state changes — single batched update to prevent race
  useEffect(() => {
    let rafId: number | null = null

    function scheduleSync() {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        const selectedId = useSelectionStore.getState().selectedId
        const { currentYear } = useTimelineStore.getState()
        const { activeStoryId, page } = useUIStore.getState()
        const mapView = useMapNavStore.getState().mapView
        // NEVER write an unchanged URL. The layer-store subscription fires on
        // every data load, and identical replaceState churn trips Safari's
        // hard quota (~100/30s) — the thrown SecurityError put the whole app
        // in an error-remount loop on iPhones while Chrome showed nothing.
        const next = new URLSearchParams(window.location.search)
        if (selectedId) next.set('entity', selectedId)
        else next.delete('entity')
        next.set('year', String(currentYear))
        if (activeStoryId) next.set('story', activeStoryId)
        else next.delete('story')
        if (mapView) {
          next.set('lat', mapView.lat.toFixed(2))
          next.set('lng', mapView.lng.toFixed(2))
          next.set('z', String(mapView.zoom))
        }
        const layers = layersToParam()
        if (layers) next.set('layers', layers)
        else next.delete('layers')
        const ds = datasetsToParam()
        if (ds) next.set('ds', ds)
        else next.delete('ds')
        const measure = measureToParam()
        if (measure) next.set('measure', measure)
        else next.delete('measure')
        const record = recordToParam()
        for (const name of Object.keys(RECORD_PARAMS)) next.delete(name)
        if (record) next.set(...record)
        // the start page is the bare address: reloaded or passed on it is there again
        if (page === 'start') for (const name of [...next.keys()]) next.delete(name)
        if (next.toString() === new URLSearchParams(window.location.search).toString()) return
        setSearchParams(next, { replace: true })
      })
    }

    const unsubs = [
      useSelectionStore.subscribe(scheduleSync),
      useUIStore.subscribe(scheduleSync),
      useFeatureDetailStore.subscribe(scheduleSync),
      // layer toggles change the shareable scene; data loads also fire this
      // subscription, but the identical-URL guard above makes those no-ops
      useMapLayerStore.subscribe(scheduleSync),
      // Sync the year too, but not on every playback frame — only once the user
      // has stopped (or just paused), so the URL stays a shareable snapshot
      // without thrashing during autoplay.
      useTimelineStore.subscribe((s, prevState) => {
        if (s.playing) return
        if (s.currentYear !== prevState.currentYear || prevState.playing) scheduleSync()
      }),
      useMapNavStore.subscribe((s, prevState) => {
        if (s.mapView !== prevState.mapView) scheduleSync()
      }),
    ]
    return () => {
      unsubs.forEach((u) => u())
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [setSearchParams])
}
