import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import taxonomy from '@/data/taxonomy.json'
import {
  DARE_TYPE_LABELS,
  DARE_TYPE_TO_CATEGORY,
  NATURE_DARE_TYPES,
  SETTLEMENT_DARE_TYPES,
} from './settlementStyles'
import { SITE_TYPE_TO_LAYER } from './siteTypeLayers'

const codes = taxonomy.sources.dare as Record<string, string | null>
const nodes = JSON.parse(readFileSync('src/data/places/places.json', 'utf8')) as Array<{
  name: string
  dare?: { type: number }
}>

describe("DARE's type codes", () => {
  // Until 2026-12-23 the codes were guessed: 306 mountains were baths, 324
  // islands aqueducts and 218 capes mausoleums. The names give it away.
  it.each([
    [/ (Mons|Montes|M\.|Oros)$/, 46, 'Mountain'],
    [/ (Ins|Inss)\.$/, 47, 'Island'],
    [/ Pr\.$/, 50, 'Cape'],
    [/^Cataracta /, 43, 'Rapids'],
  ])('calls what is named %s what it is', (name, type, label) => {
    const named = nodes.filter((p) => p.dare && name.test(p.name))
    expect(named.length).toBeGreaterThan(5)
    const right = named.filter((p) => p.dare!.type === type)
    expect(right.length / named.length).toBeGreaterThan(0.9)
    expect(DARE_TYPE_LABELS[type]).toBe(label)
    expect(NATURE_DARE_TYPES.has(type)).toBe(true)
    expect(codes[type]).toBeNull()
  })

  it('has a word, and a home on the map, for every code in the data', () => {
    for (const t of new Set(nodes.flatMap((p) => p.dare?.type ?? []))) {
      expect(DARE_TYPE_LABELS[t], `${t}`).toBeDefined()
      if (NATURE_DARE_TYPES.has(t)) continue
      expect(DARE_TYPE_TO_CATEGORY[t], `${t}`).toBeDefined()
      if (!SETTLEMENT_DARE_TYPES.has(t))
        expect(SITE_TYPE_TO_LAYER[codes[t]!], `${t} ${codes[t]}`).toBeDefined()
    }
  })
})
