import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import battles from '@/data/battles/battles.json'
import knownAs from '@/data/empires/known-as.json'
import { sizeIn, stateKey } from '@/data/empires/record'
import search from '@/data/registry/empires-search.json'
import { largest, roundArea, steps } from './stateSize'

const z: [number, number, number][] = [
  [-239, -165, 253_236],
  [-164, -145, 1_851_623],
  [-100, -92, 2_160_923],
]

describe('the size of a state', () => {
  it('holds until it changes, and is nothing while the state is gone', () => {
    expect(sizeIn(z, -165)).toBe(253_236)
    expect(sizeIn(z, -120)).toBe(0)
    const s = steps((y) => sizeIn(z, y), -239, -91)
    expect(s.map(({ from, to }) => [from, to])).toEqual([
      [-239, -164],
      [-164, -144],
      [-144, -100],
      [-100, -91],
    ])
    expect(largest(s).from).toBe(-100)
  })

  it('is told no more exactly than anybody knows it', () => {
    expect(roundArea(2_160_923)).toBe('2.2 million km²')
    expect(roundArea(253_236)).toBe('250,000 km²')
    expect(roundArea(4_707)).toBe('4,700 km²')
    expect(roundArea(85)).toBe('85 km²')
  })
})

describe('the states of the map', () => {
  const names = new Set<string>()
  const keys = new Map<string, string>()
  for (const file of readdirSync('src/data/empires').filter((f) => /^era-/.test(f)))
    for (const { properties: p } of JSON.parse(readFileSync(`src/data/empires/${file}`, 'utf8'))
      .objects.shapes.geometries) {
      names.add(p.name)
      const key = stateKey(p.id)
      // two states under one key would share a page
      expect(keys.get(key) ?? p.name).toBe(p.name)
      keys.set(key, p.name)
    }

  it('are found by the search under their page', () => {
    for (const { id, n } of search) expect(keys.get(stateKey(id)), id).toBe(n)
  })

  it('have the names that our battles and stories give them', () => {
    const sides = new Set(battles.flatMap((b) => b.combatants.split(/ vs |[/;,] ?| and /)))
    for (const [state, known] of Object.entries(knownAs)) {
      expect(names, state).toContain(state)
      for (const side of 'sides' in known ? known.sides : []) expect(sides, state).toContain(side)
    }
  })
})
