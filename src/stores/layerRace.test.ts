import { describe, it, expect, vi } from 'vitest'

// files that arrive when the test says so
const waiting = vi.hoisted(() => new Map<string, () => void>())
vi.mock('@/data/entities/atlas', () => ({
  loadAtlasCategory: (kind: string) =>
    new Promise((done) => waiting.set(kind, () => done([{ i: kind }]))),
}))

import { useMapLayerStore } from './useMapLayerStore'

const shown = () =>
  Object.entries(useMapLayerStore.getState().datasetState)
    .filter(([, d]) => d.show)
    .map(([id]) => id)

describe('a layer that is switched off while its file is on the way', () => {
  it('stays off when the file lands, and the preset stays chosen', async () => {
    void useMapLayerStore.getState().toggleDataset('mine')
    await vi.waitFor(() => expect(waiting.has('mine')).toBe(true))
    // what a preset without mines does, minus loading its own files
    useMapLayerStore.getState().setLayers([])
    useMapLayerStore.setState({ activePreset: 'world' })
    waiting.get('mine')!()
    await vi.waitFor(() =>
      expect(useMapLayerStore.getState().datasetState.mine.data).toHaveLength(1),
    )
    expect(shown()).toEqual([])
    expect(useMapLayerStore.getState().activePreset).toBe('world')
  })

  it('and comes on again if it is asked for again meanwhile', async () => {
    void useMapLayerStore.getState().toggleDataset('villa')
    await vi.waitFor(() => expect(waiting.has('villa')).toBe(true))
    void useMapLayerStore.getState().toggleDataset('villa')
    expect(shown()).toEqual([])
    void useMapLayerStore.getState().toggleDataset('villa')
    waiting.get('villa')!()
    await vi.waitFor(() =>
      expect(useMapLayerStore.getState().datasetState.villa.data).toHaveLength(1),
    )
    expect(shown()).toEqual(['villa'])
  })
})
