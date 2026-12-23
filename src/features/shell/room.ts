import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useSelectionStore } from '@/stores/useSelectionStore'
import { useUIStore, type Page } from '@/stores/useUIStore'

/**
 * The map fills the window and the pages lie on top of it, so nothing on it
 * jumps when one opens. What a page covers is told here, once: a place that is
 * asked for goes to the middle of what can still be seen.
 */
export const PAGE_WIDTH = 408
export const LAYERS_WIDTH = 340
/** the phone's sheet at its lowest: the handle and the timeline */
export const SHEET_PEEK = 128
/** how much of the screen the sheet takes when half open */
export const SHEET_HALF = 0.56

export type OpenPage = 'record' | 'entity' | 'story' | Page

/** A record opened during a story lies on top of it, and closing it leads back. */
function openPage(
  featureId: string | null,
  selectedId: string | null,
  story: string | null,
  page: Page,
): OpenPage {
  if (featureId) return 'record'
  if (selectedId) return 'entity'
  return story ? 'story' : page
}

/** What is open right now, for whoever is not a component. */
export function pageNow(): OpenPage {
  const { activeStoryId, page } = useUIStore.getState()
  const { featureId } = useFeatureDetailStore.getState()
  return openPage(featureId, useSelectionStore.getState().selectedId, activeStoryId, page)
}

export function usePage(): OpenPage {
  const featureId = useFeatureDetailStore((s) => s.featureId)
  const selectedId = useSelectionStore((s) => s.selectedId)
  const story = useUIStore((s) => s.activeStoryId)
  const page = useUIStore((s) => s.page)
  return openPage(featureId, selectedId, story, page)
}

/** Changes with whatever is open: as the key of the part that scrolls it lets
 *  every page begin at its top. */
export function usePageKey(): string {
  const page = usePage()
  const record = useFeatureDetailStore((s) => s.featureId)
  const entity = useSelectionStore((s) => s.selectedId)
  return [page, record ?? entity].join(' ')
}

export interface Room {
  left: number
  right: number
  bottom: number
}

/** What the pages cover of the map right now, in pixels. */
export function coveredNow(): Room {
  const ui = useUIStore.getState()
  const page = pageNow()
  if (ui.isMobile) {
    const up = (page || ui.layersPanelOpen) && ui.sheet !== 'peek'
    const bottom = up ? Math.round(window.innerHeight * SHEET_HALF) - SHEET_PEEK : 0
    return { left: 0, right: 0, bottom }
  }
  return {
    left: page ? PAGE_WIDTH : 0,
    right: ui.layersPanelOpen ? LAYERS_WIDTH : 0,
    bottom: 0,
  }
}

/** From the middle of the map to the middle of what can be seen of it. */
export function middleOffset({ left, right, bottom }: Room = coveredNow()): [x: number, y: number] {
  return [(left - right) / 2, -bottom / 2]
}
