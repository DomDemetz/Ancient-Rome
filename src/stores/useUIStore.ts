import { create } from 'zustand'
import type { StoryMark } from '@/types'

/** What stands in the page beside the map (on a phone: in the sheet) when
 *  neither a story nor a record is open. */
export type Page = 'start' | 'stories' | null

/** How far the phone's sheet is pulled up. */
export type Detent = 'peek' | 'half' | 'full'

interface UIState {
  isMobile: boolean
  page: Page
  sheet: Detent
  // Id of the active guided tour, or null. Mirrored here (not just in
  // useStoryMode's local state) so useURLSync can own the ?story param in its
  // single write path rather than a competing writer racing it.
  activeStoryId: string | null
  /** what the current story step points at on the map */
  storyMarks: StoryMark[]
  storyDots: [number, number][]
  /** a building somebody searched for: its city plan opens it on arrival */
  planTarget: string | null
  /** a battle picked in the search: its card opens when the map gets there */
  battleTarget: string | null
  showTerritories: boolean
  // Measurement aids. They live here, not in the layer store: presets and
  // story steps rewrite the layer set, and a classroom's grid must survive that.
  showGraticule: boolean
  showScaleBar: boolean
  rulerActive: boolean
  layersPanelOpen: boolean
}

interface UIActions {
  setMobile: (isMobile: boolean) => void
  setPage: (page: Page) => void
  setSheet: (sheet: Detent) => void
  /** a record opens: it takes the page's place, and the phone's sheet comes up */
  makeRoomForRecord: () => void
  setActiveStoryId: (id: string | null) => void
  setStoryMarks: (marks?: StoryMark[], dots?: [number, number][]) => void
  setPlanTarget: (name: string | null) => void
  setBattleTarget: (id: string | null) => void
  toggleTerritories: () => void
  toggleGraticule: () => void
  toggleScaleBar: () => void
  toggleRuler: () => void
  setLayersPanelOpen: (open: boolean) => void
}

const linked = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)

/** The start page greets whoever comes to the bare address. A link with a
 *  scene in it (a year, a view, a story) opens on that scene. */
function firstPage(): Page {
  return linked.size ? null : 'start'
}

const initialState: UIState = {
  isMobile: typeof window !== 'undefined' && window.innerWidth <= 768,
  page: firstPage(),
  // a link to a place, a person or a story has something to read
  sheet:
    firstPage() ||
    ['place', 'person', 'emperor', 'state', 'entity', 'story'].some((p) => linked.has(p))
      ? 'half'
      : 'peek',
  activeStoryId: null,
  storyMarks: [],
  storyDots: [],
  planTarget: null,
  battleTarget: null,
  showTerritories: true,
  showGraticule: false,
  showScaleBar: false,
  rulerActive: false,
  layersPanelOpen: false,
}

export const useUIStore = create<UIState & UIActions>((set) => ({
  ...initialState,

  setMobile: (isMobile) => set({ isMobile }),
  setPage: (page) => set({ page, sheet: page ? 'half' : 'peek' }),
  setSheet: (sheet) => set({ sheet }),

  makeRoomForRecord: () =>
    set((s) => ({
      page: null,
      sheet: 'half',
      layersPanelOpen: s.layersPanelOpen && !s.isMobile,
    })),

  setActiveStoryId: (id) =>
    set(id ? { activeStoryId: id, page: null, sheet: 'half' } : { activeStoryId: null }),

  setStoryMarks: (storyMarks = [], storyDots = []) => set({ storyMarks, storyDots }),

  setPlanTarget: (planTarget) => set({ planTarget }),
  setBattleTarget: (battleTarget) => set({ battleTarget }),

  toggleTerritories: () => set((state) => ({ showTerritories: !state.showTerritories })),

  toggleGraticule: () => set((state) => ({ showGraticule: !state.showGraticule })),

  toggleScaleBar: () => set((state) => ({ showScaleBar: !state.showScaleBar })),

  toggleRuler: () => set((state) => ({ rulerActive: !state.rulerActive })),

  setLayersPanelOpen: (layersPanelOpen) =>
    set(layersPanelOpen ? { layersPanelOpen, sheet: 'half' } : { layersPanelOpen }),
}))

export function getInitialUIState(): UIState {
  return { ...initialState }
}
