import { create } from 'zustand'
import { useSelectionStore } from './useSelectionStore'
import { useUIStore } from './useUIStore'

export interface FeatureFallback {
  title?: string
  kind?: string
  dates?: string
  /** where it stands: ringed on the map while its record is open */
  at?: [lat: number, lng: number]
}

interface FeatureDetailState {
  featureId: string | null
  featureLayer: string | null
  /** absorbed narrative-graph entity for this feature, if any */
  featureEntityId: string | null
  /** minimal record carried from the popup — the panel renders this when
   *  no knowledge entry exists (every dot deserves a panel) */
  featureFallback: FeatureFallback | null
}

interface FeatureDetailActions {
  openFeature: (id: string, layer: string, entityId?: string, fallback?: FeatureFallback) => void
  closeFeature: () => void
}

/** The records a link can open, by the name of their parameter. */
export const RECORD_PARAMS = {
  place: 'crossref',
  person: 'people',
  emperor: 'emperors',
  state: 'empires',
}

/** ?place=pl-900001: known before the map is drawn, which leaves room for the page */
function recordOfLink(): { featureId: string | null; featureLayer: string | null } {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    for (const [name, featureLayer] of Object.entries(RECORD_PARAMS)) {
      const featureId = params.get(name)
      if (featureId) return { featureId, featureLayer }
    }
  }
  return { featureId: null, featureLayer: null }
}

export const useFeatureDetailStore = create<FeatureDetailState & FeatureDetailActions>((set) => ({
  ...recordOfLink(),
  featureEntityId: null,
  featureFallback: null,

  openFeature: (id, layer, entityId, fallback) => {
    // Close entity detail panel synchronously to prevent dual-render flash
    useSelectionStore.getState().select(null)
    useUIStore.getState().makeRoomForRecord()
    set({
      featureId: id,
      featureLayer: layer,
      featureEntityId: entityId ?? null,
      featureFallback: fallback ?? null,
    })
  },
  closeFeature: () =>
    set({ featureId: null, featureLayer: null, featureEntityId: null, featureFallback: null }),
}))
