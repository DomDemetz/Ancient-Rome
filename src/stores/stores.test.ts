import { describe, it, expect, beforeEach } from 'vitest'
import { useSelectionStore, getInitialSelectionState } from './useSelectionStore'
import { useFilterStore, getInitialFilterState } from './useFilterStore'
import { useFeatureDetailStore } from './useFeatureDetailStore'
import { useUIStore, getInitialUIState } from './useUIStore'
import { useTimelineStore, getInitialTimelineState } from './useTimelineStore'

// Reset stores before each test
beforeEach(() => {
  useSelectionStore.setState(getInitialSelectionState())
  useFilterStore.setState(getInitialFilterState())
  useUIStore.setState(getInitialUIState())
  useTimelineStore.setState(getInitialTimelineState())
})

// ── Selection Store ──────────────────────────────────────────────────────────

describe('useSelectionStore', () => {
  it('starts with null selectedId', () => {
    expect(useSelectionStore.getState().selectedId).toBeNull()
  })

  it('select() sets selectedId', () => {
    useSelectionStore.getState().select('entity-1')
    expect(useSelectionStore.getState().selectedId).toBe('entity-1')
  })

  it('opens the full record of whoever has one', () => {
    useSelectionStore.getState().select('first-punic-war')
    useSelectionStore.getState().select('vespasian')
    expect(useSelectionStore.getState().selectedId).toBeNull()
    expect(useFeatureDetailStore.getState()).toMatchObject({
      featureId: 'vespasian',
      featureLayer: 'emperors',
      featureEntityId: 'vespasian',
    })
    useFeatureDetailStore.getState().closeFeature()
  })
})

// ── Filter Store ─────────────────────────────────────────────────────────────

describe('useFilterStore', () => {
  it('starts with empty entityTypes', () => {
    expect(useFilterStore.getState().entityTypes).toEqual([])
  })

  it('starts with yearRange [-753, 476]', () => {
    expect(useFilterStore.getState().yearRange).toEqual([-753, 476])
  })

  it('setFilter() updates a field', () => {
    useFilterStore.getState().setFilter('searchQuery', 'Caesar')
    expect(useFilterStore.getState().searchQuery).toBe('Caesar')
  })

  it('setFilter() updates entityTypes array', () => {
    useFilterStore.getState().setFilter('entityTypes', ['person', 'event'])
    expect(useFilterStore.getState().entityTypes).toEqual(['person', 'event'])
  })

  it('setFilter() updates yearRange', () => {
    useFilterStore.getState().setFilter('yearRange', [-100, 100])
    expect(useFilterStore.getState().yearRange).toEqual([-100, 100])
  })

  it('resetFilters() resets to defaults', () => {
    useFilterStore.getState().setFilter('searchQuery', 'Caesar')
    useFilterStore.getState().setFilter('yearRange', [-100, 100])
    useFilterStore.getState().resetFilters()
    expect(useFilterStore.getState().searchQuery).toBe('')
    expect(useFilterStore.getState().yearRange).toEqual([-753, 476])
    expect(useFilterStore.getState().entityTypes).toEqual([])
  })

  it('saveSnapshot() captures current state', () => {
    useFilterStore.getState().setFilter('searchQuery', 'Augustus')
    useFilterStore.getState().saveSnapshot()
    const snapshot = useFilterStore.getState().snapshot
    expect(snapshot?.searchQuery).toBe('Augustus')
  })

  it('restoreSnapshot() restores saved state', () => {
    useFilterStore.getState().setFilter('searchQuery', 'Brutus')
    useFilterStore.getState().saveSnapshot()
    useFilterStore.getState().setFilter('searchQuery', 'Caesar')
    useFilterStore.getState().restoreSnapshot()
    expect(useFilterStore.getState().searchQuery).toBe('Brutus')
  })

  it('restoreSnapshot() does nothing if no snapshot', () => {
    useFilterStore.getState().setFilter('searchQuery', 'Caesar')
    useFilterStore.getState().restoreSnapshot() // snapshot is null
    expect(useFilterStore.getState().searchQuery).toBe('Caesar')
  })
})

// ── UI Store ──────────────────────────────────────────────────────────────────

describe('useUIStore', () => {
  it('greets with the start page, and a record takes its place', () => {
    expect(useUIStore.getState().page).toBe('start')
    useFeatureDetailStore.getState().openFeature('pl-900001', 'crossref')
    expect(useUIStore.getState()).toMatchObject({ page: null, sheet: 'half' })
  })

  it('a story takes the place of the page', () => {
    useUIStore.getState().setPage('stories')
    useUIStore.getState().setActiveStoryId('pompeii')
    expect(useUIStore.getState()).toMatchObject({ page: null, activeStoryId: 'pompeii' })
  })

  it('on a phone a record closes the layers, which share the sheet with it', () => {
    useUIStore.setState({ isMobile: true, layersPanelOpen: true })
    useUIStore.getState().makeRoomForRecord()
    expect(useUIStore.getState().layersPanelOpen).toBe(false)
    useUIStore.setState({ isMobile: false, layersPanelOpen: true })
    useUIStore.getState().makeRoomForRecord()
    expect(useUIStore.getState().layersPanelOpen).toBe(true)
  })

  it('setMobile() sets isMobile', () => {
    useUIStore.getState().setMobile(true)
    expect(useUIStore.getState().isMobile).toBe(true)
  })
})

// ── Timeline Store ───────────────────────────────────────────────────────────

describe('useTimelineStore', () => {
  it('starts not playing', () => {
    expect(useTimelineStore.getState().playing).toBe(false)
  })

  it('starts at year -753', () => {
    expect(useTimelineStore.getState().currentYear).toBe(-753)
  })

  it('starts at speed 1', () => {
    expect(useTimelineStore.getState().speed).toBe(1)
  })

  it('play() sets playing to true', () => {
    useTimelineStore.getState().play()
    expect(useTimelineStore.getState().playing).toBe(true)
  })

  it('pause() sets playing to false', () => {
    useTimelineStore.getState().play()
    useTimelineStore.getState().pause()
    expect(useTimelineStore.getState().playing).toBe(false)
  })

  it('setYear() updates currentYear', () => {
    useTimelineStore.getState().setYear(44)
    expect(useTimelineStore.getState().currentYear).toBe(44)
  })

  it('setYear() accepts negative years', () => {
    useTimelineStore.getState().setYear(-44)
    expect(useTimelineStore.getState().currentYear).toBe(-44)
  })

  it('setSpeed() updates speed', () => {
    useTimelineStore.getState().setSpeed(5)
    expect(useTimelineStore.getState().speed).toBe(5)
  })

  it('setScrubbing() updates isScrubbing', () => {
    useTimelineStore.getState().setScrubbing(true)
    expect(useTimelineStore.getState().isScrubbing).toBe(true)
  })
})
