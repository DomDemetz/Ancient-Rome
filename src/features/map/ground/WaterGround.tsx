import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { useMapLayerStore } from '@/stores/useMapLayerStore'
import { useTimelineStore } from '@/stores/useTimelineStore'
import {
  loadWaterIndex,
  loadWaterTile,
  periodKey,
  sourceFor,
  variantAt,
  type WaterTile,
} from './waterTiles'
import { GROUND } from './palette'

/** Leaflet hands tiles out as plain elements; what each one shows is kept here. */
interface Drawn {
  tile: WaterTile
  /** source tile units -> this tile's pixels */
  scale: number
  dx: number
  dy: number
  z: number
  key: string
}

const LAKE_MIN_PX = 5

const paths = new WeakMap<object, Path2D>()
/** Decoding is the slow part and the same at every zoom, so it happens once. */
function pathOf(rings: number[][], skip = 0, close = true): Path2D {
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

const byRank = new WeakMap<number[][], number[][][]>()
function riversOf(w: number[][]): number[][][] {
  let r = byRank.get(w)
  if (!r) {
    r = [0, 1, 2].map((k) => w.filter((line) => line[0] === k))
    byRank.set(w, r)
  }
  return r
}

const lakeSizes = new WeakMap<number[][], number[]>()
/** Lakes at least `min` source units across: a two-pixel lake is only its
 *  dark outline, and Finland has thousands. */
function lakesFrom(l: number[][], min: number): number[][] {
  let sizes = lakeSizes.get(l)
  if (!sizes) {
    sizes = l.map((r) => {
      let [x, y] = r
      let [x0, y0, x1, y1] = [x, y, x, y]
      for (let i = 2; i < r.length; i += 2) {
        x += r[i]
        y += r[i + 1]
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
      return Math.max(x1 - x0, y1 - y0)
    })
    lakeSizes.set(l, sizes)
  }
  return l.filter((_, i) => sizes[i] >= min)
}

/** River widths in px: great, regional, minor. 0 = not at this zoom.
 *  `lit`: the Rivers & Lakes layer is on and they are the subject. */
function riverWidths(z: number, lit: boolean): [number, number, number] {
  const great = Math.min(2.6, 0.7 + Math.max(0, z - 4) * 0.28) * (lit ? 1.5 : 1)
  return [great, z >= (lit ? 7 : 8) ? great * 0.55 : 0, z >= (lit ? 9 : 10) ? great * 0.4 : 0]
}

function drawSea(
  ctx: CanvasRenderingContext2D,
  rings: number[][] | 1,
  px: number,
  size: number,
  z: number,
) {
  if (rings === 1) {
    ctx.save()
    ctx.resetTransform()
    ctx.fillStyle = GROUND.sea
    ctx.fillRect(0, 0, size, size)
    ctx.restore()
    return
  }
  const path = pathOf(rings)
  ctx.fillStyle = GROUND.sea
  ctx.fill(path, 'evenodd')
  // waterlines: the sea lightens toward the shore, as on an engraved chart
  ctx.save()
  ctx.clip(path, 'evenodd')
  ctx.lineJoin = 'round'
  // narrower on the wide view, where a full band turned small islands to glow
  const reach = Math.min(1, 0.4 + Math.max(0, z - 4) * 0.2)
  for (const [w, color] of GROUND.shallows) {
    ctx.lineWidth = w * reach * px
    ctx.strokeStyle = color
    ctx.stroke(path)
  }
  ctx.restore()
  ctx.lineWidth = GROUND.coastWidth * px
  ctx.strokeStyle = GROUND.coast
  ctx.stroke(path)
}

function paint(canvas: HTMLCanvasElement, d: Drawn, year: number, lit: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const dpr = size / 256
  ctx.resetTransform()
  ctx.clearRect(0, 0, size, size)
  ctx.setTransform(d.scale, 0, 0, d.scale, d.dx, d.dy)
  /** one css pixel in source units */
  const px = dpr / d.scale
  const { s, p, l, w } = d.tile

  const moved = (p ?? []).flatMap((place) => {
    const rings = variantAt(place, year)
    return rings ? [{ box: place.box, rings }] : []
  })
  // rivers first: where the coast lay further inland, the sea covers the
  // course the river has only taken since
  if (w) {
    const widths = riverWidths(d.z, lit)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = lit ? GROUND.riverLit : GROUND.river
    riversOf(w).forEach((lines, rank) => {
      if (!lines.length || !widths[rank]) return
      ctx.lineWidth = widths[rank] * px
      ctx.stroke(pathOf(lines, 1, false))
    })
  }
  if (s) {
    ctx.save()
    if (moved.length) {
      const outside = new Path2D()
      outside.rect(-1e5, -1e5, 3e5, 3e5)
      // one pixel of overlap: two antialiased edges side by side let the ground through
      for (const { box: b } of moved)
        outside.rect(b[0] + px, b[1] + px, b[2] - b[0] - 2 * px, b[3] - b[1] - 2 * px)
      ctx.clip(outside, 'evenodd')
    }
    drawSea(ctx, s, px, size, d.z)
    ctx.restore()
  }
  for (const { box: b, rings } of moved) {
    ctx.save()
    const inside = new Path2D()
    inside.rect(b[0], b[1], b[2] - b[0], b[3] - b[1])
    ctx.clip(inside)
    drawSea(ctx, rings, px, size, d.z)
    ctx.restore()
  }
  if (l) {
    const lakes = pathOf(lakesFrom(l, LAKE_MIN_PX * px))
    ctx.fillStyle = GROUND.sea
    ctx.fill(lakes, 'evenodd')
    ctx.lineWidth = GROUND.coastWidth * 0.6 * px
    ctx.strokeStyle = GROUND.coast
    ctx.stroke(lakes)
  }
}

const WaterGridLayer = L.GridLayer.extend({
  options: { pane: 'water', updateWhenIdle: false, updateInterval: 80, keepBuffer: 4 },
  _drawn: null as unknown as WeakMap<HTMLElement, Drawn>,
  _lit: false,

  initialize(
    this: L.GridLayer & { _drawn: WeakMap<HTMLElement, Drawn> },
    options?: L.GridLayerOptions,
  ) {
    L.Util.setOptions(this, options)
    this._drawn = new WeakMap()
  },

  createTile(
    this: L.GridLayer & { _drawn: WeakMap<HTMLElement, Drawn>; _lit: boolean },
    { x, y, z }: L.Coords,
    done: L.DoneCallback,
  ) {
    const canvas = document.createElement('canvas')
    const size = 256 * Math.min(2, Math.max(1, Math.ceil(window.devicePixelRatio || 1)))
    canvas.width = canvas.height = size
    loadWaterIndex()
      .then(async (ix) => {
        const src = sourceFor(ix, z, x, y)
        const tile = await loadWaterTile(ix, src)
        const n = 2 ** z
        const wx = ((x % n) + n) % n
        const d = 2 ** (z - src.level)
        const drawn: Drawn = {
          tile,
          scale: (size * d) / ix.extent[src.level],
          dx: -(wx - src.x * d) * size,
          dy: -(y - src.y * d) * size,
          z,
          key: periodKey(tile, useTimelineStore.getState().currentYear),
        }
        this._drawn.set(canvas, drawn)
        paint(canvas, drawn, useTimelineStore.getState().currentYear, this._lit)
        done(undefined, canvas)
      })
      .catch((e: Error) => done(e, canvas))
    return canvas
  },

  /** Redraw only the tiles whose coast differs between the two years. */
  setYear(
    this: L.GridLayer & {
      _drawn: WeakMap<HTMLElement, Drawn>
      _tiles: Record<string, { el: HTMLCanvasElement }>
      _lit: boolean
    },
    year: number,
  ) {
    for (const { el } of Object.values(this._tiles ?? {})) {
      const d = this._drawn.get(el)
      if (!d?.tile.p) continue
      const key = periodKey(d.tile, year)
      if (key === d.key) continue
      d.key = key
      paint(el, d, year, this._lit)
    }
  },

  setLit(
    this: L.GridLayer & {
      _drawn: WeakMap<HTMLElement, Drawn>
      _tiles: Record<string, { el: HTMLCanvasElement }>
      _lit: boolean
    },
    lit: boolean,
  ) {
    if (lit === this._lit) return
    this._lit = lit
    for (const { el } of Object.values(this._tiles ?? {})) {
      const d = this._drawn.get(el)
      if (d?.tile.w) paint(el, d, useTimelineStore.getState().currentYear, lit)
    }
  },
}) as unknown as new (
  options?: L.GridLayerOptions,
) => L.GridLayer & { setYear(year: number): void; setLit(lit: boolean): void }

/**
 * Sea, lakes and rivers of antiquity, above the political fills: whatever a
 * territory polygon does at its edge, the coast on screen is this one.
 */
export function WaterGround() {
  const map = useMap()
  useEffect(() => {
    if (!map.getPane('water')) {
      const pane = map.createPane('water')
      pane.style.zIndex = '255' // over the fills (235-250), under grid, roads and dots
      pane.style.pointerEvents = 'none'
    }
    const layer = new WaterGridLayer()
    layer.setLit(useMapLayerStore.getState().showWater)
    layer.addTo(map)
    const stopLit = useMapLayerStore.subscribe((s) => layer.setLit(s.showWater))
    const stop = useTimelineStore.subscribe((s, prev) => {
      if (s.currentYear !== prev.currentYear) layer.setYear(s.currentYear)
    })
    return () => {
      stop()
      stopLit()
      layer.remove()
    }
  }, [map])
  return null
}
