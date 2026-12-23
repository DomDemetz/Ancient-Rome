import { describe, expect, it } from 'vitest'
import { frame } from './frame'
import { labelProjector } from '@/features/map/layers/labelCollision'

const onScreen = (v: ReturnType<typeof frame>, at: [number, number], w: number, h: number) => {
  const p = labelProjector(v.zoom)
  const dx = p.x(at[1]) - p.x(v.lng)
  const dy = p.y(at[0]) - p.y(v.lat)
  return Math.abs(dx) < w / 2 && Math.abs(dy) < h / 2
}

describe('frame', () => {
  const view = { lat: 42.5, lng: 18, zoom: 5 }
  const milan = { name: 'Milan', at: [45.464, 9.19] as [number, number], side: 'left' as const }
  const nicaea = { name: 'Nicaea', at: [40.429, 29.719] as [number, number] }

  it('leaves a view alone that shows everything', () => {
    expect(frame(view, [milan, nicaea], 1060, 700)).toBe(view)
    expect(frame(view, [], 390, 400)).toBe(view)
  })

  it('moves a small screen to its one place, at the same zoom', () => {
    const v = frame(view, [nicaea], 390, 400)
    expect(v.zoom).toBe(5)
    expect(onScreen(v, nicaea.at, 390, 400)).toBe(true)
  })

  it('steps back when the places lie too far apart', () => {
    const v = frame(view, [milan, nicaea], 390, 400)
    expect(v.zoom).toBe(4)
    expect(onScreen(v, milan.at, 390, 400)).toBe(true)
    expect(onScreen(v, nicaea.at, 390, 400)).toBe(true)
  })

  it('keeps the view when no step back is enough', () => {
    const world = { lat: 35, lng: 60, zoom: 3 }
    const luoyang = { name: 'Luoyang', at: [34.7, 112.4] as [number, number] }
    expect(frame(world, [milan, luoyang], 390, 400)).toBe(world)
  })
})
