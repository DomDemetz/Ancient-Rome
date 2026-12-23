import { filePage } from '@/lib/picture'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SLICES, sliceOf } from '@/lib/slice'
import { SETTLEMENT_DARE_TYPES } from '@/features/map/layers/settlementStyles'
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
  // ids to a store keyed by something else. Now there is one, cut into slices.
  it('finds every record in its slice, and the slices stay small', () => {
    const [places, features] = ['places-detail', 'features-detail'].map((store) =>
      JSON.parse(readFileSync(join(__dirname, `${store}.json`), 'utf8')),
    ) as [WikiLookup, WikiLookup]
    expect(Object.keys(places).length).toBeGreaterThan(5000)
    // both stores are served as one: an id may be in one of them only
    expect(Object.keys(places).filter((id) => id in features)).toEqual([])
    const size = new Array<number>(SLICES).fill(0)
    for (const [id, row] of Object.entries({ ...places, ...features }))
      size[sliceOf(id)]! += JSON.stringify(row).length
    expect(Math.max(...size)).toBeLessThan(300_000)
  })
})

describe('what the records claim', () => {
  // an import once took the colors of a heat map for "mentions in ancient
  // texts" and made up who had written them, on 4,900 towns
  it('names no invented authors', () => {
    for (const file of [
      'places-detail',
      'features-detail',
      'places-core',
      'places-minor',
      'features',
    ])
      expect(readFileSync(join(__dirname, `${file}.json`), 'utf8')).not.toMatch(
        /ancientAuthors|ancientTextMentions|Pelagios/,
      )
    expect(readFileSync(join(__dirname, '../wiki/cross-reference.json'), 'utf8')).not.toMatch(
      /ancientAuthors|ancientTextMentions|Pelagios/,
    )
  })
})

describe('the texts of the cities', () => {
  const texts = JSON.parse(
    readFileSync(join(__dirname, '../wiki/city-texts.json'), 'utf8'),
  ) as Record<string, string>

  it('stand on the card, whole, and are short enough for it', () => {
    for (const [id, text] of Object.entries(texts)) {
      expect(places[id]?.extract, id).toBe(text)
      expect(places[id].descriptionSource, id).toBe('curated')
      expect(text.length, id).toBeLessThan(330)
    }
    expect(appendWikiTooltip('', 'pl-79574', places, 'knowledge-places')).toContain('Boudica')
  })
})

describe('what a card says', () => {
  const said = [placesRaw, readFileSync(join(__dirname, 'features.json'), 'utf8')].flatMap((raw) =>
    Object.entries(JSON.parse(raw) as WikiLookup).flatMap(([id, e]) =>
      e.extract ? [`${id}: ${e.extract}`] : [],
    ),
  )

  it('is a sentence, not one cut off at "Mt."', () => {
    expect(said.length).toBeGreaterThan(8000)
    expect(said.filter((t) => /\b(St|Mt|ca?|cf|[AB]\.[DC])\.$/.test(t))).toEqual([])
  })

  it('has none of what is left of a pronunciation: "Bath (RP: , locally [ba(ː)θ])"', () => {
    expect(said.filter((t) => /\(\s*[;,)]|\[[^\]]*[ːˈθ][^\]]*\]/.test(t))).toEqual([])
  })
})

describe('a site and the town around it', () => {
  const read = (file: string) => JSON.parse(readFileSync(join(__dirname, '..', file), 'utf8'))
  const features = read('knowledge/features-detail.json') as WikiLookup
  const places = read('knowledge/places-detail.json') as WikiLookup
  const file = (id: string) =>
    decodeURIComponent(features[id]?.thumbnail?.url ?? '')
      .split('/')
      .at(-1) ?? ''

  // "Vittel is a spa town in the Vosges" stood on the temple of Vittel
  it('are told apart in the text', () => {
    expect(features['religion:109440']?.extract).toMatch(/^At Vittel, a spa town/)
    const said = Object.values(features).flatMap((e) => (e.extract ? [e.extract] : []))
    expect(
      said.filter((t) => /^(At At|At The|At .{0,60}[Aa]rch(a)?eological site of) /.test(t)),
    ).toEqual([])
    expect(said.filter((t) => /^At [^,]+, .*\b(inhabitants|population of) /.test(t))).toEqual([])
  })

  it('are told apart in the picture: no town hall on a mine, an aqueduct or a wreck', () => {
    const wrong = Object.keys(features)
      .filter((id) => /^(mine|aqueduct|amphitheater|shipwreck):/.test(id))
      .map((id) => `${id}: ${file(id)}`)
      .filter((p) =>
        /mairie|rathaus|town.?hall|city.?hall|ayuntamiento|municipio|panorama/i.test(p),
      )
    expect(wrong).toEqual([])
    expect(file('aqueduct:aq-pont-du-gard')).toMatch(/Pont[ _]du[ _]Gard/i)
  })

  it('each have their own words where Wikipedia has an article on the place', () => {
    const texts = read('wiki/site-texts.json') as Record<string, { extract: string }>
    expect(Object.keys(texts).length).toBeGreaterThan(1400)
    const silent = Object.keys(texts).filter((id) => {
      const e = places[id] ?? features[id]
      return !(e?.extract || e?.description)
    })
    expect(silent).toEqual([])
    expect(places['pl-687968']?.extract).toMatch(/^Masada is a mountain-top fortress/)
  })

  it('count the years one way', () => {
    const said = Object.values({ ...places, ...features }).flatMap((e) => e.extract ?? [])
    expect(said.filter((t) => /\d\s?B\.?C\.?E\b/.test(t)).slice(0, 5)).toEqual([])
  })
})

describe('the pictures of the towns', () => {
  const pictures = Object.entries(places).flatMap(([id, e]) =>
    e.thumbnail ? [`${id}: ${decodeURIComponent(e.thumbnail.url).split('/').at(-1)}`] : [],
  )

  it('show no skyline, collage or war', () => {
    expect(pictures.length).toBeGreaterThan(3000)
    expect(
      pictures.filter((p) => /skyline|collage|hotel|railway|destruction|images.of.war/i.test(p)),
    ).toEqual([])
  })

  it('are the ones chosen by eye, where there is such a choice', () => {
    const chosen = JSON.parse(
      readFileSync(join(__dirname, '..', 'wiki/city-pictures.json'), 'utf8'),
    ) as Record<string, { url: string; caption: string } | null>
    expect(Object.keys(chosen).length).toBeGreaterThan(130)
    const wrong = Object.entries(chosen).filter(
      ([id, picture]) => !places[id] || places[id].thumbnail?.url !== picture?.url,
    )
    expect(wrong.map(([id]) => id)).toEqual([])
    // each says what it shows, and leads to its author
    const silent = Object.values(chosen).filter((p) => p && !(p.caption && filePage(p.url)))
    expect(silent).toEqual([])
  })

  it('show the building everybody knows', () => {
    expect(places['pl-423025']?.thumbnail?.caption).toBe('Colosseum')
    expect(places['pl-383816']?.thumbnail?.caption).toBe('Verona Arena')
  })
})

describe('the encyclopedia articles', () => {
  const read = (file: string) => JSON.parse(readFileSync(join(__dirname, '..', file), 'utf8'))
  type Entry = { wikiTitle?: string; wikipediaUrl?: string; crossRef?: { wikiUrl?: string } }
  type Fix = { not?: string[]; in?: string[]; picture?: boolean; article?: { title: string } }
  const features = read('knowledge/features-detail.json') as Record<string, Entry>
  const places = read('knowledge/places-detail.json') as Record<string, Entry>
  const fixes = read('wiki/article-fixes.json') as Record<string, Fix>
  const titles = (e: Entry) =>
    [e.wikipediaUrl, e.crossRef?.wikiUrl]
      .filter((u): u is string => !!u?.includes('en.wikipedia.org'))
      .map((u) => decodeURIComponent(u.split('/wiki/')[1]!).replaceAll('_', ' '))
      .concat(e.wikiTitle ?? [])

  it('that were thrown out stay out', () => {
    const back = Object.entries(fixes).flatMap(([id, fix]) =>
      titles(features[id] ?? places[id] ?? {})
        .filter((t) => fix.not?.includes(t))
        .map((t) => `${id}: ${t}`),
    )
    expect(back).toEqual([])
  })

  it('about a battle belong to a battle, not to the aqueduct or the port next to it', () => {
    const wrong = Object.entries({ ...features, ...places })
      .filter(([id]) => !id.startsWith('battle:'))
      .flatMap(([id, e]) => titles(e).map((t) => `${id}: ${t}`))
      .filter((t) => /: (Battle|Siege|Sack|Capture|Fall|Conquest) of /.test(t))
    expect(wrong).toEqual([])
  })
})

describe('the cities', () => {
  type Row = {
    id: string
    name: string
    lat: number
    lng: number
    startYear: number
    endYear: number
    populations?: { year: number; population: number }[]
    dare?: { major: boolean }
  }
  const cities = JSON.parse(
    readFileSync(join(__dirname, '../places/places-core.json'), 'utf8'),
  ) as Row[]

  it('are on the map once, not as the ancient town and again as the later one', () => {
    const km = (a: Row, b: Row) =>
      Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) * 111.2
    const twice = cities
      .filter((a) => a.populations)
      .flatMap((a) =>
        cities.filter((b) => b.dare?.major && b.id !== a.id && km(a, b) < 1).map((b) => [a, b]),
      )
      .map(([a, b]) => `${a!.name} / ${b!.name}`)
    // a legion's camp next to its town, and a village next to the palace
    expect(twice).toEqual(['Budapest / Aquincum Castra', 'Persepolis / Matezzish?'])
  })

  it('and the towns have the years of their period, not the one in its middle', () => {
    const towns = JSON.parse(
      readFileSync(join(__dirname, '../places/places-detail.json'), 'utf8'),
    ) as Row[]
    const middles = new Set([-600, -450, -200, 50, 250, 400])
    const wrong = towns.filter(
      (t) =>
        !t.dare && t.id.startsWith('pl-') && middles.has(t.startYear) && middles.has(t.endYear),
    )
    expect(wrong.map((t) => t.name)).toEqual([])
  })

  it('are there for more than the one year somebody counted them', () => {
    const lone = cities.filter((c) => c.populations && c.endYear > -753)
    expect(lone.filter((c) => c.endYear === c.startYear).map((c) => c.name)).toEqual(['Taluqan'])
  })
})

describe('the trade network', () => {
  type Site = { id: string; node?: string }
  type Node = { id: string; dare?: { type: number }; est?: number; populations?: unknown[] }
  const read = <T>(file: string) =>
    JSON.parse(readFileSync(join(process.cwd(), 'src/data', file), 'utf8')) as T
  const { sites } = read<{ sites: Site[] }>('trade/orbis-temporal.json')
  const nodes = new Map(read<Node[]>('places/places.json').map((p) => [p.id, p]))

  it('leaves a port to the town that draws it, never to a villa nobody sees', () => {
    // the network skips every site with a node, and the settlements draw towns only
    const lost = sites.filter((s) => {
      if (!s.node) return false
      const p = nodes.get(s.node)
      return !p || (p.dare && !SETTLEMENT_DARE_TYPES.has(p.dare.type) && !p.est && !p.populations)
    })
    expect(lost).toEqual([])
  })

  it('has its great ports in their towns', () => {
    const at = (id: string) => sites.find((s) => s.id === id)?.node
    expect(at('constantinopolis')).toBe('pl-520998')
    expect(at('tarraco')).toBe('pl-246349')
    expect(at('carthago')).toBe('pl-314921')
    expect(at('roma')).toBe('pl-423025')
    expect(at('aquae-sulis')).toBe('wd-Q22889')
  })
})

describe('the battles', () => {
  type Row = { id: string; name: string; startYear: number }
  const battles = JSON.parse(
    readFileSync(join(__dirname, '../unified/battle.json'), 'utf8'),
  ) as Row[]

  it('are on the map once', () => {
    // two of one name a year apart can both be real (Ramla in 1101 and 1102); the
    // atlas's own list has them under one year
    const same = (a: Row, b: Row) =>
      a !== b && a.name === b.name && Math.abs(a.startYear - b.startYear) <= 1
    const own = battles.filter((b) => !b.id.startsWith('battle:wd-'))
    const twice = own.filter((a) => battles.some((b) => same(a, b))).map((b) => b.id)
    expect(twice).toEqual([])
  })

  it('before our era are in the year they are known for', () => {
    const year = (id: string) => battles.find((b) => b.id.startsWith(`battle:${id}`))?.startYear
    expect(year('wd-battle-of-salamis--479')).toBe(-480)
    expect(year('wd-battle-of-marathon')).toBe(-490)
    expect(year('battle-of-cannae')).toBe(-216)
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

describe('knowledge/features.json', () => {
  it("carries a record's own sentence where no article has one", () => {
    const features = JSON.parse(
      readFileSync(join(__dirname, 'features.json'), 'utf8'),
    ) as WikiLookup
    const wrecks = JSON.parse(
      readFileSync(join(__dirname, '../unified/shipwreck.json'), 'utf8'),
    ) as Array<{ id: string; description?: string }>
    const silent = wrecks.filter(
      (w) => w.id.startsWith('shipwreck:sw-') && w.description && !features[w.id]?.extract,
    )
    expect(silent.map((w) => w.id)).toEqual([])
    expect(features['shipwreck:sw-004']?.descriptionSource).toBe('record')
  })
})

describe('the pictures of Wikidata', () => {
  const pictures = ['places', 'features'].flatMap((store) =>
    Object.values(
      JSON.parse(readFileSync(join(__dirname, `${store}-detail.json`), 'utf8')) as WikiLookup,
    ).flatMap((e) => e.crossRef?.imageUrl?.split('/').pop()?.toLowerCase() ?? []),
  )

  it('are not the town hall or the station of today', () => {
    expect(pictures.length).toBeGreaterThan(1000)
    expect(
      pictures.filter((p) =>
        /mairie|rathaus|municipio|ayuntamiento|bahnhof|train_station|skyline/.test(p),
      ),
    ).toEqual([])
  })
})
