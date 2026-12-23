import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CITY_PLANS, type CityPlan } from '.'
import places from '../places/places-core.json'
import minor from '../places/places-detail.json'
import records from '../entities/entity-table.json'

const nodes = new Set([...places, ...minor].map((p) => p.id))
const known = new Set((records as Array<{ id: string }>).map((r) => r.id))

function flat(c: unknown): number[][] {
  return typeof (c as number[])[0] === 'number' ? [c as number[]] : (c as unknown[]).flatMap(flat)
}

const FACTS: Record<string, Array<[year: number, there: string[], not: string[]]>> = {
  rome: [
    [-600, ['Roman Forum'], ['Servian Wall', 'Colosseum']],
    [-300, ['Servian Wall', 'Via Appia', 'Circus Maximus'], ['Theater of Pompey']],
    [-40, ['Theater of Pompey', 'Forum of Caesar'], ['Pantheon', 'Forum of Augustus']],
    [66, ["Nero's lake"], ['Colosseum', 'Baths of Titus']],
    [90, ['Colosseum', 'Stadium of Domitian'], ["Nero's lake", 'Forum of Trajan']],
    [130, ['Pantheon', "Trajan's Column"], ['Aurelian Walls', 'Baths of Caracalla']],
    [320, ['Aurelian Walls', 'Baths of Diocletian'], ['Camp of the Praetorians']],
    [1000, ['Pantheon', "St Peter's", 'Leonine Wall'], ['Colosseum', 'Circus Maximus']],
  ],
  constantinople: [
    [-300, ['Walls of Byzantium'], ['Hippodrome', 'Great Palace']],
    [250, ['Wall of Severus', 'Baths of Zeuxippus'], ['Walls of Byzantium']],
    [340, ['Hippodrome', 'Wall of Constantine', 'Forum of Constantine'], ['Theodosian Walls']],
    [500, ['Theodosian Walls', 'The Great Church'], ['Hagia Sophia', 'Wall of Severus']],
    [600, ['Hagia Sophia', 'Basilica Cistern', 'Great Palace'], ['The Great Church']],
    [1100, ['Palace of Blachernae', 'Holy Apostles', 'Harbor chain'], ['Galata Tower']],
    [1400, ['Hagia Sophia', 'Galata Tower', 'Theodosian Walls'], ['Hippodrome', 'Great Palace']],
  ],
  ostia: [
    [-250, ['The first fort', 'River harbor'], ['City wall', 'Theater']],
    [-40, ['City wall', 'Porta Romana', 'Four small temples'], ['The first fort', 'Theater']],
    [60, ['Great warehouses', 'Harbor of Claudius'], ['River harbor', "Trajan's harbor"]],
    [150, ['Capitolium', 'Baths of Neptune', 'Synagogue', "Trajan's harbor"], ['Round Temple']],
    [350, ['Basilica of Constantine', 'House of Cupid and Psyche'], ['Garden Houses', 'Bakery']],
    [900, ['Gregoriopolis', 'Saint Aurea'], ['Forum', 'Theater', 'Synagogue']],
  ],
  pompeii: [
    [-500, ['City wall', 'Doric Temple', 'Temple of Apollo'], ['Forum Baths']],
    [-120, ['Basilica', 'Stabian Baths', 'Large Theater'], ['Amphitheater', 'Small Theater']],
    [-60, ['Amphitheater', 'Small Theater', 'Forum Baths'], ['Water tower', 'Central Baths']],
    [62, ['Water tower', 'Building of Eumachia'], ['Temple of Jupiter', 'Temple of Isis']],
    [79, ['Temple of Isis', 'Central Baths', 'House of the Vettii'], ['Buried by Vesuvius']],
    [80, ['Buried by Vesuvius'], ['Forum', 'Amphitheater', 'City wall', 'Via Stabiana']],
  ],
}

/** the rows of names.json, by the id of their plan */
const offered = Object.fromEntries(
  Object.entries(
    JSON.parse(readFileSync(join(__dirname, 'names.json'), 'utf8')) as Record<
      string,
      Array<[string, string, number, number, number, number]>
    >,
  ).map(([city, rows]) => [city.toLowerCase(), rows]),
)

describe.each(CITY_PLANS)('the plan of $id', ({ id, box, years, nodes: own }) => {
  const plan: CityPlan = JSON.parse(readFileSync(join(__dirname, `${id}.json`), 'utf8'))
  /** what stood in a year, in use */
  const standing = (year: number) =>
    plan.features
      .filter((f) => f.from <= year && year < Math.min(f.to ?? Infinity, f.ruin ?? Infinity))
      .map((f) => f.name)

  /** walls and streets may come in pieces */
  const lines = new Set(
    plan.features.filter((f) => f.geometry.type === 'LineString').map((f) => f.name),
  )

  it('keeps every date in order', () => {
    for (const f of plan.features) {
      expect(f.ruin ?? Infinity, f.name).toBeGreaterThan(f.from)
      expect(f.to ?? Infinity, f.name).toBeGreaterThan(f.from)
      if (f.to && f.ruin) expect(f.to, f.name).toBeGreaterThan(f.ruin)
    }
  })

  it('stays inside the box that loads it', () => {
    const [s, w, n, e] = box
    for (const f of plan.features)
      for (const [lng = 0, lat = 0] of flat(f.geometry.coordinates))
        expect(lat > s && lat < n && lng > w && lng < e, `${f.name} ${lng} ${lat}`).toBe(true)
  })

  it('covers every year with one extent of the houses', () => {
    const spans = plan.settled.map((s) => [s.from, s.to])
    expect(spans[0]![0]).toBeLessThanOrEqual(plan.years[0])
    for (let i = 1; i < spans.length; i++) expect(spans[i]![0]).toBe(spans[i - 1]![1])
    expect(spans.at(-1)![1]).toBeGreaterThanOrEqual(plan.years[1])
  })

  it('points at places and records that exist', () => {
    expect(plan.years).toEqual(years)
    for (const node of own) expect(nodes.has(node), node).toBe(true)
    for (const f of plan.features) if (f.record) expect(known.has(f.record), f.record).toBe(true)
  })

  it('has every building the search offers, in every year it offers it', () => {
    const [s, w, n, e] = box
    expect(offered[id]!.length).toBeGreaterThan(10)
    for (const [name, , lat, lng, from, to] of offered[id]!) {
      expect(standing(from), name).toContain(name)
      expect(standing(to), name).toContain(name)
      expect(lat > s && lat < n && lng > w && lng < e, name).toBe(true)
    }
  })

  it('names nothing twice in the same year', () => {
    for (const year of [-600, -300, -50, 14, 80, 130, 220, 320, 500, 800, 1200, 1450]) {
      const names = standing(year).filter((n) => !lines.has(n))
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
    }
  })

  it('has the city as it was', () => {
    for (const [year, there, not] of FACTS[id]!) {
      const now = standing(year)
      for (const n of there) expect(now, `${year}`).toContain(n)
      for (const n of not) expect(now, `${year}`).not.toContain(n)
    }
  })
})
