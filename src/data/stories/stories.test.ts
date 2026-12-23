import { describe, expect, it } from 'vitest'
import stories from './stories.json'
import { ALL_LAYER_KEYS } from '@/stores/useMapLayerStore'
import { StorySchema } from '@/data/schemas'

const entities = import.meta.glob<{ default: Array<{ id: string }> }>('/src/data/entities/*.json', {
  eager: true,
})
const known = new Set(
  Object.values(entities).flatMap((m) =>
    Array.isArray(m.default) ? m.default.map((e) => e.id) : [],
  ),
)
const steps = stories.flatMap((s) => s.steps.map((step) => ({ ...step, story: s.id })))

describe('stories', () => {
  // the app checks this when it starts, and one bad step keeps the whole map away
  it('have the shape the app accepts', () => {
    for (const s of stories) expect(StorySchema.safeParse(s).error?.issues ?? [], s.id).toEqual([])
  })

  it('open records that exist, each once', () => {
    for (const s of steps) {
      expect(
        s.entityIds.filter((id) => !known.has(id)),
        s.id,
      ).toEqual([])
      expect(new Set(s.entityIds).size, s.id).toBe(s.entityIds.length)
    }
  })

  it('switch on layers that exist', () => {
    const keys = new Set<string>(ALL_LAYER_KEYS)
    for (const s of steps)
      expect(
        s.layers.filter((k) => !keys.has(k) && !k.startsWith('showDataset:')),
        s.id,
      ).toEqual([])
  })

  it('stay inside the timeline and move forward in time', () => {
    for (const s of stories) {
      const years = s.steps.map((x) => x.year)
      expect(Math.min(...years)).toBeGreaterThanOrEqual(-753)
      expect(Math.max(...years)).toBeLessThanOrEqual(1453)
      expect(years, s.id).toEqual([...years].sort((a, b) => a - b))
    }
  })
})
