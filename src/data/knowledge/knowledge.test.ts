import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { detailStoreOf } from '@/hooks/useEntityKnowledge'
import { appendWikiTooltip } from '@/lib/wiki-popup'
import type { WikiLookup } from '@/data/wiki'
import placesRaw from './places.json?raw'
import fortsRaw from '../vici/fort.json?raw'
import settlementsRaw from '../vici/settlement.json?raw'
import mergedRaw from '../registry/vici-merged.json?raw'

// The consolidated graph-keyed knowledge store is the single lookup path
// for place popups (ENTITY-MODEL.md). These tests pin the chain the
// browser exercises: node id -> knowledge entry -> rendered popup.
const places = JSON.parse(placesRaw) as WikiLookup

describe('knowledge/places.json', () => {
  it('has Rome under its canonical node id, with extract and inline crossRef', () => {
    const rome = places['pl-423025']
    expect(rome).toBeDefined()
    expect(rome.extract).toMatch(/Rome/)
    expect(rome).toHaveProperty('crossRef')
    // provenance `sources` lives only in places-detail.json now — the slim
    // popup tier dropped it (nothing at runtime read it)
  })

  it('renders through appendWikiTooltip keyed by node id (popup chain)', () => {
    const html = appendWikiTooltip(
      '<div class="map-tooltip-title">Rome</div>',
      'pl-423025',
      places,
      'knowledge-places',
    )
    expect(html).toContain('Tiber')
    expect(html).toContain('data-wiki-layer="knowledge-places"')
    expect(html).toContain('data-wiki-id="pl-423025"')
  })
})

describe('the side panel', () => {
  // "Details" on 24,000 towns said "No record found": the popup sent their node
  // ids to a store keyed by something else
  it('looks for every record in the store that holds it', () => {
    for (const store of ['places-detail', 'features-detail']) {
      const ids = Object.keys(JSON.parse(readFileSync(join(__dirname, `${store}.json`), 'utf8')))
      expect(ids.length).toBeGreaterThan(5000)
      expect(ids.filter((id) => detailStoreOf(id) !== `knowledge-${store}`)).toEqual([])
    }
  })
})

describe('the texts of the cities', () => {
  const texts = JSON.parse(
    readFileSync(join(__dirname, '../wiki/city-texts.json'), 'utf8'),
  ) as Record<string, string>

  it('stand on the card, whole, and are short enough for it', () => {
    for (const [id, text] of Object.entries(texts)) {
      expect(places[id]?.description, id).toBe(text)
      expect(places[id].descriptionSource, id).toBe('curated')
      expect(text.length, id).toBeLessThan(330)
    }
    expect(appendWikiTooltip('', 'pl-79574', places, 'knowledge-places')).toContain('Boudica')
  })
})

describe('vici chunks', () => {
  it('fort chunk matches the ViciSiteRecord contract', () => {
    const forts = JSON.parse(fortsRaw) as Record<string, unknown>[]
    expect(forts.length).toBeGreaterThan(10000)
    for (const k of ['id', 'name', 'lat', 'lng', 'siteType', 'startYear', 'endYear']) {
      expect(forts[0]).toHaveProperty(k)
    }
  })

  it('contains no node-merged settlement points (the node draws the city)', () => {
    const merged = new Set(JSON.parse(mergedRaw) as string[])
    const settlements = JSON.parse(settlementsRaw) as { id: string }[]
    expect(settlements.filter((s) => merged.has(s.id))).toHaveLength(0)
  })
})

describe('unified-nodes join (UI adoption chain)', () => {
  it('the Flavian Amphitheatre resolves to Rome for the popup anchor line', async () => {
    const join = JSON.parse((await import('../registry/unified-nodes.json?raw')).default) as Record<
      string,
      { node: string; name: string; km: number; rel: string }
    >
    const fl = join['amphitheater:flavian-amphitheater']
    expect(fl).toBeDefined()
    expect(fl.name).toBe('Rome')
    expect(fl.km).toBeLessThan(2)
  })
})
