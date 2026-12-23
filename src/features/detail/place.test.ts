import { describe, expect, it } from 'vitest'
import type { PlaceNode } from '@/data/places'
import { kmBetween } from '@/lib/geo'
import { formatKm, placeFacts, placeLine } from './place'

const at = (more: Partial<PlaceNode>): PlaceNode => ({
  id: 'pl-1',
  name: 'Asculum',
  lat: 42.85,
  lng: 13.57,
  startYear: 0,
  endYear: 0,
  ...more,
})

describe('the line under a place’s name', () => {
  it('says what it is, its name today and how far from the next great city', () => {
    const p = at({
      modern: 'Ascoli Piceno',
      near: ['Rome', 139, 'NE'],
      dare: { id: '1', type: 11, major: false },
    })
    expect(placeLine(p, 'Asculum', 'Italia')).toBe(
      'City in Italy, today Ascoli Piceno, 139 km northeast of Rome',
    )
  })

  it('leaves out what it would only repeat', () => {
    expect(placeLine(at({ modern: 'Asculum' }), 'Asculum')).toBe('Settlement')
  })

  it('says of which province it was the capital', () => {
    const p = at({ id: 'pl-79574', name: 'London', est: 28000 })
    expect(placeLine(p, 'Londinium', 'Britannia')).toBe(
      'Capital of the province of Britannia, today London',
    )
  })

  it('gives today’s name to a city that the map calls by its old one', () => {
    const p = at({
      name: 'Lyon',
      ancient: ['Lugdunum', 600],
      populations: [{ year: 100, population: 1 }],
    })
    expect(placeLine(p, 'Lugdunum')).toBe('City, today Lyon')
  })
})

describe('the facts of a place', () => {
  it('names its part in the trade network, known or not', () => {
    const trade = (type: string) => placeFacts(at({ orbis: { id: 'x', type } }))
    expect(trade('city')).toEqual([{ label: 'Trade', value: 'Trade hub' }])
    expect(trade('something_new')).toEqual([{ label: 'Trade', value: 'Trade site' }])
  })

  it('has no years for a mountain, nor an end for what still stands', () => {
    expect(placeFacts(at({ startYear: -300, endYear: 1453 }))).toEqual([
      { label: 'First known', value: '300 BC' },
    ])
    expect(placeFacts(at({ startYear: -300, dare: { id: '1', type: 46, major: false } }))).toEqual(
      [],
    )
  })
})

it('measures a walk', () => {
  expect(kmBetween({ lat: 41.89, lng: 12.48 }, { lat: 45.46, lng: 9.19 })).toBeCloseTo(477, -1)
  expect([0.02, 0.34, 0.96, 7.4].map(formatKm)).toEqual(['100 m', '300 m', '1 km', '7 km'])
})
