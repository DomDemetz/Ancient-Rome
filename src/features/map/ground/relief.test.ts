import { describe, it, expect } from 'vitest'
import { SIZE, decodeElevation, exaggeration, frame, shade, type Tint } from './relief'

const flatTint: Tint = { size: 4, rgba: new Uint8Array(4 * 4 * 4).fill(100) }
const plane = (f: (x: number, y: number) => number) =>
  Float32Array.from({ length: SIZE * SIZE }, (_, i) => f(i % SIZE, Math.floor(i / SIZE)))
const mean = (px: Uint8ClampedArray) => {
  let s = 0
  for (let i = 0; i < px.length; i += 4) s += px[i]
  return s / (px.length / 4)
}

describe('relief', () => {
  it('reads terrarium heights, also below the sea', () => {
    const rgba = new Uint8Array(SIZE * SIZE * 4)
    rgba.set([128, 0, 0, 255, 146, 200, 128, 255, 126, 82, 0, 255])
    expect([...decodeElevation(rgba).slice(0, 3)]).toEqual([0, 4808.5, -430])
  })

  it('leaves flat ground its pure color', () => {
    const px = shade(frame(plane(() => 0)), 8, 135, 95, flatTint)
    expect([px[0], px[3]]).toEqual([100, 255])
  })

  it('lights slopes that face northwest and shades the others', () => {
    // meters per pixel at z8 in Italy is about 230: a 1:10 slope
    const nw = shade(frame(plane((x, y) => (x + y) * 16)), 8, 135, 95, flatTint)
    const se = shade(frame(plane((x, y) => -(x + y) * 16)), 8, 135, 95, flatTint)
    expect(mean(nw)).toBeGreaterThan(105)
    expect(mean(se)).toBeLessThan(95)
  })

  it('has no seam: the frame takes the neighbor’s heights', () => {
    const [west, mid, east] = [-1, 0, 1].map((dx) => plane((x) => x + dx * SIZE))
    const f = frame(mid, (dx) => (dx < 0 ? west : dx > 0 ? east : mid))
    const n = SIZE + 2
    expect([f[n], f[n + 1], f[n + SIZE], f[n + SIZE + 1]]).toEqual([-1, 0, SIZE - 1, SIZE])
    // and without a neighbor it goes on as the slope does
    expect(frame(mid)[n + SIZE + 1]).toBe(SIZE)
  })

  it('exaggerates the overview, never the close-up', () => {
    expect(exaggeration(11)).toBe(exaggeration(14))
    expect(exaggeration(4)).toBeGreaterThan(exaggeration(8))
  })
})
