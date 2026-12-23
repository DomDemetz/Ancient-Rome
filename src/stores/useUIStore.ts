import { create } from 'zustand'
import type { StoryMark } from '@/types'

interface UIState {
  detailPanelOpen: boolean
  isMobile: boolean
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
  // Measurement aids. They live here, not in the layer store: presets and
  // story steps rewrite the layer set, and a classroom's grid must survive that.
  showGraticule: boolean
  showScaleBar: boolean
  rulerActive: boolean
  // On desktop the open panel takes its own column and the map gives way.
  layersPanelOpen: boolean
}

interface UIActions {
  toggleDetail: (open?: boolean) => void
  setMobile: (isMobile: boolean) => void
  setActiveStoryId: (id: string | null) => void
  setStoryMarks: (marks?: StoryMark[], dots?: [number, number][]) => void
  setPlanTarget: (name: string | null) => void
  setBattleTarget: (id: string | null) => void
  toggleGraticule: () => void
  toggleScaleBar: () => void
  toggleRuler: () => void
  setLayersPanelOpen: (open: boolean) => void
}

/** First-time discoverability: new visitors see the presets and 20+ layers
 *  at once. Desktop only — a full-screen drawer would be intrusive on a
 *  phone. Decided before first paint, so the map is born at its final size. */
function firstVisitOnDesktop(): boolean {
  try {
    return !localStorage.getItem('layersPanelSeen') && window.innerWidth >= 768
  } catch {
    return false
  }
}

const initialState: UIState = {
  detailPanelOpen: false,
  isMobile: false,
  activeStoryId: null,
  storyMarks: [],
  storyDots: [],
  planTarget: null,
  battleTarget: null,
  showGraticule: false,
  showScaleBar: false,
  rulerActive: false,
  layersPanelOpen: firstVisitOnDesktop(),
}

export const useUIStore = create<UIState & UIActions>((set) => ({
  ...initialState,

  toggleDetail: (open) =>
    set((state) => ({
      detailPanelOpen: open !== undefined ? open : !state.detailPanelOpen,
    })),

  setMobile: (isMobile) => set({ isMobile }),

  setActiveStoryId: (id) => set({ activeStoryId: id }),

  setStoryMarks: (storyMarks = [], storyDots = []) => set({ storyMarks, storyDots }),

  setPlanTarget: (planTarget) => set({ planTarget }),
  setBattleTarget: (battleTarget) => set({ battleTarget }),

  toggleGraticule: () => set((state) => ({ showGraticule: !state.showGraticule })),

  toggleScaleBar: () => set((state) => ({ showScaleBar: !state.showScaleBar })),

  toggleRuler: () => set((state) => ({ rulerActive: !state.rulerActive })),

  setLayersPanelOpen: (layersPanelOpen) => set({ layersPanelOpen }),
}))

export function getInitialUIState(): UIState {
  return { ...initialState }
}
