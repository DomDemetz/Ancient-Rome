import { describe, it, expect } from 'vitest'
import { viewFromParams } from './useMapNavStore'

const view = (q: string) => viewFromParams(new URLSearchParams(q))

describe('the view in a shared link', () => {
  it('opens where the link points, at zoom 5 unless it says otherwise', () => {
    expect(view('year=100&lat=41.9&lng=12.5&z=8')).toEqual({ lat: 41.9, lng: 12.5, zoom: 8 })
    expect(view('lat=41.9&lng=12.5')).toEqual({ lat: 41.9, lng: 12.5, zoom: 5 })
    expect(view('lat=0&lng=0&z=3')).toEqual({ lat: 0, lng: 0, zoom: 3 })
  })

  it('ignores what is no place on the map', () => {
    expect(view('')).toBeNull()
    expect(view('lat=41.9')).toBeNull()
    expect(view('lat=rome&lng=12')).toBeNull()
    expect(view('lat=91&lng=12')).toBeNull()
  })

  it('keeps the zoom within what the map can draw', () => {
    expect(view('lat=41&lng=12&z=40')?.zoom).toBe(16)
    expect(view('lat=41&lng=12&z=-3')?.zoom).toBe(2)
  })
})
