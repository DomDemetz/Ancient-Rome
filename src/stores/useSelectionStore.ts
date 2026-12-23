import { create } from 'zustand'
import { ENTITY_RECORDS } from '@/data/entities/records'
import { useFeatureDetailStore } from './useFeatureDetailStore'
import { useUIStore } from './useUIStore'

interface SelectionState {
  /** the entity of the connections graph whose page is open */
  selectedId: string | null
}

interface SelectionActions {
  select: (id: string | null) => void
}

const initialState: SelectionState = { selectedId: null }

export const useSelectionStore = create<SelectionState & SelectionActions>((set) => ({
  ...initialState,

  select: (id) => {
    // Rome, Vespasian, the Colosseum: their page is the one with everything
    const record = id && ENTITY_RECORDS.get(id)
    if (record) {
      const [layer, recordId] = record
      useFeatureDetailStore.getState().openFeature(recordId, layer, id)
      return
    }
    // Close wiki detail panel synchronously to prevent dual-render flash.
    // Import is at top of file — no circular issue since both stores
    // only reference each other inside action functions, not at init.
    if (id !== null) {
      useFeatureDetailStore.getState().closeFeature()
      useUIStore.getState().makeRoomForRecord()
    }
    set({ selectedId: id })
  },
}))

export function getInitialSelectionState(): SelectionState {
  return { ...initialState }
}
