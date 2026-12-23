import { useEffect, useRef } from 'react'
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
import {
  RECORD_PARAMS,
  useFeatureDetailStore,
  type FeatureFallback,
} from '@/stores/useFeatureDetailStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { ALL_LAYER_KEYS, useMapLayerStore } from '@/stores/useMapLayerStore'
import { pageNow } from '@/features/shell/room'
import type { useStoryMode } from '@/features/stories/useStoryMode'
import { stories } from '@/data'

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

/** The open record as a URL value: ?place=pl-900001 */
export function recordToParam(): [name: string, id: string] | null {
  const { featureId, featureLayer } = useFeatureDetailStore.getState()
  const name = Object.entries(RECORD_PARAMS).find(([, layer]) => layer === featureLayer)?.[0]
  return name && featureId ? [name, featureId] : null
}

/** What an entry of the browser's history remembers: Back leads to the page that
 *  was open before, in its year and at its place on the map. */
interface Entry {
  /** names the open page; another name is another entry */
  page: string
  /** the page one step back */
  from?: string
  story: string | null
  step: number
  entity: string | null
  record: [id: string, layer: string, entityId?: string, fallback?: FeatureFallback] | null
  year: number
  view: { lat: number; lng: number; zoom: number } | null
}

const entryNow = (): Entry | null => window.history.state?.usr ?? null

export function useURLSync(storyMode: ReturnType<typeof useStoryMode>) {
  const [, setSearchParams] = useSearchParams()
  // the router hands out a new function with every step: the listeners below
  // must outlive the step they are told about
  const latest = useRef({ storyMode, setSearchParams })
  useEffect(() => {
    latest.current = { storyMode, setSearchParams }
  })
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
    // a page that opens by itself (a link's story, a step back) belongs to the
    // entry it opens in; only what a hand has opened gets one of its own
    let touched = false
    const touch = () => void (touched = true)
    // closing a page is a step back of our own: the map stays where it is
    let closing = false

    function describe(): Entry {
      const { featureId, featureLayer, featureEntityId, featureFallback } =
        useFeatureDetailStore.getState()
      const { selectedId: entity } = useSelectionStore.getState()
      const { activeStoryId: story, isMobile, layersPanelOpen } = useUIStore.getState()
      const open = pageNow()
      const page =
        // on a phone the layers take the page's place
        isMobile && layersPanelOpen
          ? 'layers'
          : [open ?? 'map', open === 'story' ? story : (featureId ?? entity)]
              .filter(Boolean)
              .join(' ')
      return {
        page,
        story,
        step: latest.current.storyMode.stepIndex,
        entity,
        record:
          featureId && featureLayer
            ? [featureId, featureLayer, featureEntityId ?? undefined, featureFallback ?? undefined]
            : null,
        year: useTimelineStore.getState().currentYear,
        view: useMapNavStore.getState().mapView,
      }
    }

    function reopen({ page, story, step, entity, record, year, view }: Entry) {
      const { activeStory, enter, exit } = latest.current.storyMode
      if (activeStory && activeStory.id !== story) exit()
      const told = stories.find((s) => s.id === story)
      if (told && activeStory !== told) enter(told, step)
      const ui = useUIStore.getState()
      if (page === 'start' || page === 'stories') ui.setPage(page)
      else if (page === 'map') ui.setPage(null)
      if (ui.isMobile) ui.setLayersPanelOpen(page === 'layers')
      select(entity)
      if (record) useFeatureDetailStore.getState().openFeature(...record)
      else useFeatureDetailStore.getState().closeFeature()
      setYear(year)
      if (view) useMapNavStore.getState().flyTo(view.lat, view.lng, view.zoom)
    }

    function onPopState() {
      const entry = entryNow()
      if (!closing && entry) {
        touched = false
        reopen(entry)
      }
      closing = false
      scheduleSync()
    }

    function scheduleSync() {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        if (closing) return
        const was = entryNow()
        const entry = describe()
        const turned = touched && !!was && was.page !== entry.page
        if (turned && was.from === entry.page) {
          closing = true
          window.history.back()
          return
        }
        entry.from = turned ? was.page : was?.from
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
        if (
          next.toString() === new URLSearchParams(window.location.search).toString() &&
          JSON.stringify(entry) === JSON.stringify(was)
        )
          return
        latest.current.setSearchParams(next, { replace: !turned, state: entry })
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
    window.addEventListener('popstate', onPopState)
    for (const type of ['pointerdown', 'keydown', 'click'])
      window.addEventListener(type, touch, true)
    scheduleSync()
    return () => {
      window.removeEventListener('popstate', onPopState)
      for (const type of ['pointerdown', 'keydown', 'click'])
        window.removeEventListener(type, touch, true)
      unsubs.forEach((u) => u())
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [select, setYear])
}
