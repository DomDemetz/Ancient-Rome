import { useCallback, useEffect, useRef, useState } from 'react'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { useMapLayerStore, ALL_LAYER_KEYS } from '@/stores/useMapLayerStore'
import { useUIStore } from '@/stores/useUIStore'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { PAGE_WIDTH, SHEET_HALF } from '@/features/shell/room'
import type { Story } from '@/types'
import { frame } from './frame'

/** What the reader had on screen before the story, to give back at the end. */
interface ViewSnapshot {
  year: number
  layers: string[]
  view: { lat: number; lng: number; zoom: number } | null
  layersPanelOpen: boolean
}

const SWEEP_MS = 1600

/** The years between two steps run past, so that the borders are seen to move.
 *  Returns the stop button; a hand on the timeline stops it as well. */
function sweepTo(year: number): () => void {
  const { currentYear: from, setYear, pause } = useTimelineStore.getState()
  pause()
  if (from === year || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    setYear(year)
    return () => {}
  }
  let raf = 0
  let shown = from
  const began = performance.now()
  const tick = (now: number) => {
    // somebody else moved the year: it is theirs
    if (useTimelineStore.getState().currentYear !== shown) return
    const t = Math.min(1, Math.max(0, (now - began) / SWEEP_MS))
    const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
    shown = Math.round(from + (year - from) * eased)
    setYear(shown)
    if (t < 1) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

export function useStoryMode() {
  const [activeStory, setActiveStory] = useState<Story | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const before = useRef<ViewSnapshot | null>(null)
  const stopSweep = useRef<() => void>(() => {})
  useEffect(() => () => stopSweep.current(), [])

  /** Show a step: its year, its view, its layers. */
  const show = useCallback((story: Story, index: number, opening = false) => {
    const step = story.steps[index]
    if (!step) return
    setStepIndex(index)
    stopSweep.current()
    if (step.year !== undefined) {
      if (opening) useTimelineStore.getState().setYear(step.year)
      else stopSweep.current = sweepTo(step.year)
    }
    if (step.mapCenter) {
      const [lat, lng] = step.mapCenter
      const zoom = step.mapZoom ?? 5
      // a phone shows a third of the width: one step back, but not so far
      // that the sites (from zoom 5) are gone
      const { isMobile } = useUIStore.getState()
      const phoneZoom = step.phoneZoom ?? (zoom > 5 && zoom < 12 ? zoom - 1 : zoom)
      const at = { lat, lng, zoom: isMobile ? phoneZoom : zoom }
      // the room the map has beside the text, or above it
      const width = window.innerWidth - (isMobile ? 0 : PAGE_WIDTH)
      const height = window.innerHeight * (isMobile ? 1 - SHEET_HALF : 1) - (isMobile ? 0 : 104)
      const v = frame(at, step.marks, width, height)
      useMapNavStore.getState().flyTo(v.lat, v.lng, v.zoom)
    }
    if (step.layers) useMapLayerStore.getState().setLayers(step.layers)
    useUIStore.getState().setStoryMarks(step.marks, step.dots)
    // a record opened in the last step has nothing to do with this one
    useSelectionStore.getState().select(null)
    useFeatureDetailStore.getState().closeFeature()
  }, [])

  const enter = useCallback(
    (story: Story, step = 0) => {
      // from one story straight into the next: the first view is the one to return to
      if (!before.current) {
        const layers = useMapLayerStore.getState()
        before.current = {
          year: useTimelineStore.getState().currentYear,
          layers: [
            ...ALL_LAYER_KEYS.filter((k) => layers[k]),
            ...Object.keys(layers.datasetState)
              .filter((id) => layers.datasetState[id].show)
              .map((id) => `showDataset:${id}`),
          ],
          view: useMapNavStore.getState().mapView,
          layersPanelOpen: useUIStore.getState().layersPanelOpen,
        }
      }
      setActiveStory(story)
      // Mirrored into the UI store so that useURLSync writes ?story from its one
      // place, and the map can make room.
      useUIStore.getState().setActiveStoryId(story.id)
      useUIStore.getState().setLayersPanelOpen(false)
      show(story, step, true)
    },
    [show],
  )

  const exit = useCallback(() => {
    stopSweep.current()
    const was = before.current
    before.current = null
    if (was) {
      useTimelineStore.getState().setYear(was.year)
      useMapLayerStore.getState().setLayers(was.layers)
      if (was.view) {
        useMapNavStore.getState().flyTo(was.view.lat, was.view.lng, was.view.zoom)
      }
      useUIStore.getState().setLayersPanelOpen(was.layersPanelOpen)
    }
    setActiveStory(null)
    setStepIndex(0)
    useUIStore.getState().setActiveStoryId(null)
    useUIStore.getState().setStoryMarks()
  }, [])

  const goTo = useCallback(
    (index: number) => {
      if (activeStory) show(activeStory, index)
    },
    [activeStory, show],
  )

  return { activeStory, stepIndex, enter, exit, goTo }
}
