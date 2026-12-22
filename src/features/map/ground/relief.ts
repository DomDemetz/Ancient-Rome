/**
 * The land of the atlas: shaded relief from open elevation data, colored by
 * natural vegetation. One function, two callers — scripts/build-ground-tiles
 * bakes the overview zooms, the worker shades close-up tiles in the browser —
 * so the ground cannot change its look where one hands over to the other.
 */

/** Tile edge in pixels, as delivered by the elevation source. */
export const SIZE = 512

/** Terrarium encoding -> meters. `rgba` is SIZE x SIZE. */
export function decodeElevation(rgba: ArrayLike<number>): Float32Array {
  const out = new Float32Array(SIZE * SIZE)
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    out[i] = rgba[j] * 256 + rgba[j + 1] + rgba[j + 2] / 256 - 32768
  }
  return out
}

/** SIZE x SIZE heights with a one-pixel frame, so slopes run across tile
 *  edges. Without neighbors the frame continues the slope at the edge. */
export function frame(
  mid: Float32Array,
  at?: (dx: -1 | 0 | 1, dy: -1 | 0 | 1) => Float32Array | undefined,
): Float32Array {
  const n = SIZE + 2
  const out = new Float32Array(n * n)
  for (let y = -1; y <= SIZE; y++) {
    for (let x = -1; x <= SIZE; x++) {
      const dx = x < 0 ? -1 : x >= SIZE ? 1 : 0
      const dy = y < 0 ? -1 : y >= SIZE ? 1 : 0
      const cx = x - dx * SIZE
      const cy = y - dy * SIZE
      let v: number
      const other = dx || dy ? at?.(dx, dy) : mid
      if (other) v = other[cy * SIZE + cx]
      else {
        const ex = Math.min(SIZE - 1, Math.max(0, x))
        const ey = Math.min(SIZE - 1, Math.max(0, y))
        v = 2 * mid[ey * SIZE + ex] - mid[(ey - dy) * SIZE + (ex - dx)]
      }
      out[(y + 1) * n + x + 1] = v
    }
  }
  return out
}

export interface Tint {
  size: number
  /** size x size web-mercator RGBA */
  rgba: ArrayLike<number>
}

/** Lights from the northwest and, weaker, west and north: a single lamp
 *  flattens every ridge that happens to run along it. */
const LAMPS: Array<[azimuth: number, weight: number]> = [
  [315, 0.6],
  [270, 0.2],
  [0, 0.2],
]
const ALTITUDE = (42 * Math.PI) / 180

/** Slopes shrink as a pixel covers more ground; the overview exaggerates
 *  them so the Alps still read as the Alps from orbit. */
export function exaggeration(z: number): number {
  return z >= 11 ? 1.6 : 1.6 * 1.42 ** (11 - z)
}

/** Shades one tile. `h` comes from frame(); z/x/y name the elevation tile. */
export function shade(h: Float32Array, z: number, x: number, y: number, tint: Tint) {
  const n = SIZE + 2
  const out = new Uint8ClampedArray(SIZE * SIZE * 4)
  const world = 2 ** z
  const k = exaggeration(z)
  const lamps = LAMPS.map(([az, w]) => {
    const a = (az * Math.PI) / 180
    // unit vector toward the lamp: x east, y north, z up
    return [Math.sin(a) * Math.cos(ALTITUDE), Math.cos(a) * Math.cos(ALTITUDE), w] as const
  })
  const up = Math.sin(ALTITUDE)
  const t = tint.size
  const texel = t / world / SIZE
  for (let py = 0; py < SIZE; py++) {
    const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + (py + 0.5) / SIZE)) / world)))
    const meters = (40075016.686 * Math.cos(lat)) / world / SIZE
    const s = k / (8 * meters)
    const tv = Math.min(t - 1.001, Math.max(0, y * SIZE * texel + (py + 0.5) * texel - 0.5))
    const tv0 = Math.floor(tv)
    const fv = tv - tv0
    for (let px = 0; px < SIZE; px++) {
      const i = (py + 1) * n + px + 1
      // Horn's 3x3 slope: smoother than plain differences on noisy lowland
      const a = h[i - n - 1]
      const b = h[i - n]
      const c = h[i - n + 1]
      const d = h[i - 1]
      const f = h[i + 1]
      const g = h[i + n - 1]
      const e = h[i + n]
      const j = h[i + n + 1]
      const gx = (c + 2 * f + j - a - 2 * d - g) * s
      const gy = (a + 2 * b + c - g - 2 * e - j) * s
      const inv = 1 / Math.sqrt(1 + gx * gx + gy * gy)
      let light = 0
      for (const [lx, ly, w] of lamps) light += w * Math.max(0, (up - gx * lx - gy * ly) * inv)
      // flat ground = 1, so plains keep the pure tint
      const rel = light / up
      const height = h[i]

      const tu = x * SIZE * texel + (px + 0.5) * texel - 0.5 + t
      const tu0 = Math.floor(tu)
      const fu = tu - tu0
      const p00 = (tv0 * t + (tu0 % t)) * 4
      const p10 = (tv0 * t + ((tu0 + 1) % t)) * 4
      const o = (py * SIZE + px) * 4
      // shadows go deeper than lights go bright: labels live on this ground
      const m = rel < 1 ? 0.3 + 0.7 * rel : 1 + (rel - 1) * 1.15
      // high ground pales, a little: hypsometry you feel rather than read
      const lift = Math.min(1, Math.max(0, (height - 300) / 3200)) * 0.38
      for (let ch = 0; ch < 3; ch++) {
        const top = tint.rgba[p00 + ch] * (1 - fu) + tint.rgba[p10 + ch] * fu
        const bot = tint.rgba[p00 + t * 4 + ch] * (1 - fu) + tint.rgba[p10 + t * 4 + ch] * fu
        const base = top * (1 - fv) + bot * fv
        const pale = PALE[ch]
        out[o + ch] = (base + (pale - base) * lift) * m
      }
      out[o + 3] = 255
    }
  }
  return out
}
const PALE = [176, 166, 146]
