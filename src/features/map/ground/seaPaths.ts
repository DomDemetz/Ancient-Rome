import { GROUND } from './palette'
import type { WaterTile } from './waterTiles'

const paths = new WeakMap<object, Path2D>()
/** Decoding is the slow part and the same at every zoom, so it happens once. */
export function pathOf(rings: number[][], skip = 0, close = true): Path2D {
  let p = paths.get(rings)
  if (p) return p
  p = new Path2D()
  for (const r of rings) {
    let x = r[skip]
    let y = r[skip + 1]
    p.moveTo(x, y)
    for (let i = skip + 2; i < r.length; i += 2) p.lineTo((x += r[i]), (y += r[i + 1]))
    if (close) p.closePath()
  }
  paths.set(rings, p)
  return p
}

/** The open sea in its plain color, painted onto a land tile: elevation data
 *  shows the sea floor as a yellow plain, which nobody should see while the
 *  water above it is still on its way. Coasts that moved are left to it. */
export function coverSea(
  ctx: CanvasRenderingContext2D,
  { s, p }: WaterTile,
  scale: number,
  dx: number,
  dy: number,
) {
  if (!s || s === 1) return
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, dx, dy)
  if (p?.length) {
    const outside = new Path2D()
    outside.rect(-1e5, -1e5, 3e5, 3e5)
    for (const { box: b } of p) outside.rect(b[0], b[1], b[2] - b[0], b[3] - b[1])
    ctx.clip(outside, 'evenodd')
  }
  ctx.fillStyle = GROUND.sea
  ctx.fill(pathOf(s), 'evenodd')
  ctx.restore()
}
