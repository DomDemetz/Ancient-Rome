import { describe, expect, it } from 'vitest'
import checked from './registry/wrecks-checked.json'
import catalogue from './registry/ports.json'
import wrecks from './unified/shipwreck.json'
import ports from './unified/port.json'
import table from './entities/entity-table.json'
import dates from './registry/date-overrides.json'

// Two imports once filled gaps with invented years, and one list of wrecks was
// written from memory. Each came back with every rebuild until the build itself
// put it right (check-wrecks.py, ports-catalogue.py, floor-roman-kinds.py).

type Row = { id: string; startYear?: number; endYear?: number; destroyedYear?: number }
type Entity = { sources: string[]; attestedFrom?: number; attestedTo?: number }

const verdicts = checked.kept as Record<string, { from: number | null; to: number | null }>
const known = catalogue as Record<string, { from?: number; remains?: string[] }>

describe('shipwrecks', () => {
  const rows = wrecks as Row[]

  it('leaves out the wrecks no database knows', () => {
    const gone = new Set(checked.gone.map((id) => `shipwreck:${id}`))
    expect(rows.filter((w) => gone.has(w.id))).toEqual([])
    const ours = rows.filter((w) => w.id.startsWith('shipwreck:sw-'))
    expect(ours.filter((w) => !(w.id.slice(10) in verdicts))).toEqual([])
  })

  it('has the years of the Oxford database', () => {
    const wrong = rows.filter((w) => {
      const v = verdicts[w.id.slice(10)]
      return v && ((w.startYear ?? null) !== v.from || (w.endYear ?? null) !== v.to)
    })
    expect(wrong).toEqual([])
  })

  it('never dates a wreck 200 BC to 400 AD for want of a date', () => {
    const filled = rows.filter((w) => w.startYear === -200 && w.endYear === 400)
    expect(filled.filter((w) => !(w.id.slice(10) in verdicts)).map((w) => w.id)).toEqual([])
  })
})

describe('harbors', () => {
  const rows = (ports as (Row & { subtype?: string })[]).filter((p) => p.id.slice(5) in known)

  it('begin when the catalogue says, or at no year at all', () => {
    expect(rows.length).toBeGreaterThan(5600)
    expect(rows.filter((p) => p.startYear !== known[p.id.slice(5)].from)).toEqual([])
  })

  it('end only where a destruction is known', () => {
    expect(rows.filter((p) => p.endYear != null && p.destroyedYear == null)).toEqual([])
  })

  it('are lighthouses only where the catalogue is sure', () => {
    const lit = rows.filter((p) => p.subtype === 'lighthouse')
    expect(lit.length).toBeGreaterThan(20)
    expect(lit.filter((p) => !known[p.id.slice(5)].remains?.includes('PH'))).toEqual([])
  })
})

describe('mines and quarries of our own list', () => {
  it('show no years: they were estimates', () => {
    const ours = (table as Entity[]).filter(
      (e) => e.sources.length === 1 && /^mine:(mine|quarry)-/.test(e.sources[0]),
    )
    expect(ours.length).toBeGreaterThan(250)
    expect(ours.filter((e) => e.attestedFrom != null || e.attestedTo != null)).toEqual([])
  })
})

describe('dates somebody looked up', () => {
  const lookedUp = new Map(dates.flatMap((d) => (d.id ? [[String(d.id), d] as const] : [])))
  const rows = (table as Entity[]).flatMap((e) =>
    e.sources.flatMap((s) => {
      const date = lookedUp.get(s.slice(s.indexOf(':') + 1))
      return date ? [{ e, date }] : []
    }),
  )

  it('stand against the periods of the other sources: no Roman Great Pyramid', () => {
    expect(rows.length).toBeGreaterThan(140)
    expect(
      rows.filter(({ e, date }) => e.attestedFrom !== date.start).map((r) => r.date.name),
    ).toEqual([])
  })

  it('and nothing begins after the atlas ends', () => {
    expect((table as Entity[]).filter((e) => (e.attestedFrom ?? 0) > 1500)).toEqual([])
  })
})
