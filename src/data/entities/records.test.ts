import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { filePage } from '@/lib/picture'
import pictures from './pictures.json'
import { ENTITY_RECORDS, entityOfRecord } from './records'

const read = (file: string) => JSON.parse(readFileSync(join(__dirname, '..', file), 'utf8'))
const ids = (file: string): Set<string> => new Set(read(file).map((e: { id: string }) => e.id))
const graph = new Set(
  'people locations infrastructure events organizations religions legions documents trade-goods'
    .split(' ')
    .flatMap((f) => [...ids(`entities/${f}.json`)]),
)

describe('what the connections graph shares with the rest of the atlas', () => {
  it('leads to records that exist', () => {
    const known: Record<string, Set<string>> = {
      emperors: ids('registry/emperors-search.json'),
      people: ids('registry/people-search.json'),
      crossref: new Set([
        ...ids('places/places.json'),
        ...Object.keys(read('knowledge/features-detail.json')),
      ]),
    }
    known['knowledge-features'] = known.crossref!
    const lost = [...ENTITY_RECORDS].filter(
      ([entity, [layer, id]]) => !graph.has(entity) || !known[layer]!.has(id),
    )
    expect(lost).toEqual([])
    expect(entityOfRecord('Q1048')).toBe('julius-caesar')
  })

  it('knows every town that says it stands in the graph', () => {
    const places = read('places/places.json') as Array<{ id: string; entity?: string }>
    const missing = places.filter((p) => p.entity && entityOfRecord(p.id) !== p.entity)
    expect(missing.map((p) => p.id)).toEqual([])
  })

  it('has a picture with a caption for the others, or none', () => {
    for (const [id, picture] of Object.entries(pictures)) {
      expect(graph.has(id) && !ENTITY_RECORDS.has(id), id).toBe(true)
      expect(picture.caption && filePage(picture.url), id).toBeTruthy()
    }
  })
})

describe('one dot for one thing', () => {
  type Row = { kind: string; subtype?: string; sources: string[] }
  const table = read('entities/entity-table.json') as Row[]
  const of = (source: string) => table.find((r) => r.sources.includes(source))

  // the lists gave the town's Wikidata item to its aqueduct and its harbor, and
  // so did a temple there: the aqueduct of Athens was the sanctuary of Isis
  it('no harbor and no aqueduct is a temple, a theater or a villa', () => {
    const wrong = table.filter(
      (r) =>
        r.sources.some((s) => /^(port:apa-|aqueduct:)/.test(s)) &&
        /^(temple|theater|villa|bath|circus|forum|sanctuary|church)$/.test(r.subtype ?? r.kind),
    )
    expect(wrong.map((r) => r.sources.join(' '))).toEqual([])
    expect(of('aqueduct:aq-athens')?.kind).toBe('aqueduct')
  })

  it('a fort with a temple in it is a fort', () => {
    expect(of('place:pl-687968')?.kind).toBe('fort') // Masada
  })
})
