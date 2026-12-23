import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = 'public/ground/water'
const index = JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8'))

/** Shorelines that run along the edge of a tile: the end of the data, drawn
 *  as a coast. One crossed the North Sea at 2.8 E from top to bottom. */
function seams(level: number): string[] {
  const extent = index.extent[level]
  const out: string[] = []
  for (const file of readdirSync(join(DIR, String(level)))) {
    const [tx, ty] = file.replace('.json', '').split('_').map(Number)
    const { s } = JSON.parse(readFileSync(join(DIR, String(level), file), 'utf8'))
    for (const ring of Array.isArray(s) ? (s as number[][]) : []) {
      const pts: Array<[number, number]> = []
      let [x, y] = [0, 0]
      for (let i = 0; i < ring.length; i += 2) {
        x += ring[i]!
        y += ring[i + 1]!
        pts.push([x, y])
      }
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length]!
        for (const k of [0, 1] as const) {
          const edge = a[k] === 0 || a[k] === extent
          if (!edge || a[k] !== b[k] || Math.abs(a[1 - k]! - b[1 - k]!) < extent * 0.08) continue
          // the edge of the world is one
          const at = (k ? ty! : tx!) + a[k] / extent
          if (at > 0 && at < 2 ** level) out.push(`${level}/${tx}_${ty}`)
        }
      })
    }
  }
  return out
}

describe('the sea has no edges of its own', () => {
  it('at level 4', () => expect(seams(4)).toEqual([]))
  it('at level 7', () => expect(seams(7)).toEqual([]))
})
