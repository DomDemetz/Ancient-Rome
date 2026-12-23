import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { loadWaterIndex, loadWaterTile, sourceFor, type WaterIndex } from './waterTiles'
import { atOnce, keepWhileZooming } from './atOnce'
import { coverSea } from './seaPaths'
import type { ReliefJob, ReliefResult } from './relief.worker'

/** Baked by scripts/build-ground-tiles.ts: the world to level 4, the Roman
 *  window (the detailed coast's) to level 7. Everything else is shaded live. */
const BAKED_WORLD = 4
const BAKED_WINDOW = 7
/** 30 m of ground per sample: finer elevation would show modern quarries
 *  and motorway cuttings, which is exactly what this ground leaves out. */
const FINEST = 12
const TILE = 512

let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, (image?: ImageBitmap) => void>()

function shadeLive(job: Omit<ReliefJob, 'id'>, onDone: (image?: ImageBitmap) => void): () => void {
  if (typeof OffscreenCanvas === 'undefined') {
    onDone()
    return () => {}
  }
  if (!worker) {
    worker = new Worker(new URL('./relief.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<ReliefResult>) => {
      waiting.get(data.id)?.(data.image)
      waiting.delete(data.id)
    }
  }
  const id = nextId++
  waiting.set(id, onDone)
  worker.postMessage({ id, ...job } satisfies ReliefJob)
  return () => {
    if (waiting.delete(id)) worker?.postMessage({ cancel: id })
  }
}

const landUrl = (z: number, x: number, y: number) =>
  `${import.meta.env.BASE_URL}ground/land/${z}/${x}_${y}.webp`

function isBaked({ window: [x0, y0, x1, y1] }: WaterIndex, z: number, x: number, y: number) {
  if (z <= BAKED_WORLD) return true
  if (z > BAKED_WINDOW) return false
  const d = 2 ** (BAKED_WINDOW - z)
  return (
    x >= Math.floor(x0 / d) &&
    x <= Math.floor(x1 / d) &&
    y >= Math.floor(y0 / d) &&
    y <= Math.floor(y1 / d)
  )
}

/** Fetch what one step out will show, so that it is there when it is asked for. */
async function fetchOneOut(map: L.Map, zoomOffset: number) {
  const zoom = map.getZoom() - 1
  if (zoom < map.getMinZoom()) return
  const ix = await loadWaterIndex()
  const middle = map.project(map.getCenter(), zoom)
  const half = map.getSize().divideBy(2)
  const [from, to] = [middle.subtract(half), middle.add(half)]
  const each = (z: number, size: number, take: (x: number, y: number) => void) => {
    const n = 2 ** z
    for (let y = Math.max(0, Math.floor(from.y / size)); y <= Math.min(n - 1, to.y / size); y++)
      for (let x = Math.floor(from.x / size); x <= to.x / size; x++) take(((x % n) + n) % n, y)
  }
  each(zoom, 256, (x, y) => void loadWaterTile(ix, sourceFor(ix, zoom, x, y)).catch(() => {}))
  const z = zoom + zoomOffset
  if (z < 0) return
  each(z, 256 / 2 ** zoomOffset, (x, y) => {
    const src = sourceFor(ix, z, x, y)
    if (!isBaked(ix, z, x, y) || ix.sea[src.level].has(`${src.x}_${src.y}`)) return
    const img = new Image()
    img.fetchPriority = 'low'
    img.src = landUrl(z, x, y)
  })
}

type LandLayer = L.GridLayer & { _cancel: WeakMap<HTMLElement, () => void> }

const LandGridLayer = L.GridLayer.extend({
  ...keepWhileZooming,
  initialize(this: LandLayer, options?: L.GridLayerOptions) {
    L.Util.setOptions(this, options)
    this._cancel = new WeakMap()
    this.on('tileunload', (e) => this._cancel.get((e as L.TileEvent).tile)?.())
  },

  createTile(this: LandLayer, { x, y, z: mapZ }: L.Coords, done: L.DoneCallback) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = TILE
    const z = mapZ + (this.options as { zoomOffset?: number }).zoomOffset!
    const n = 2 ** z
    const wx = ((x % n) + n) % n
    if (y < 0 || y >= n) {
      queueMicrotask(() => done(undefined, canvas))
      return canvas
    }
    let gone = false
    this._cancel.set(canvas, () => (gone = true))
    done = atOnce(this, done)

    let cover: ((ctx: CanvasRenderingContext2D) => void) | undefined
    const show = (image?: CanvasImageSource) => {
      if (gone) return
      const ctx = image && canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(image, 0, 0, TILE, TILE)
        cover?.(ctx)
      }
      done(undefined, canvas)
    }

    loadWaterIndex()
      .then(async (ix) => {
        const src = sourceFor(ix, z, wx, y)
        if (ix.sea[src.level].has(`${src.x}_${src.y}`)) return show()
        // land never appears before its coast, or seas would flash as plains
        const coast = loadWaterTile(ix, src)
          .then((tile) => {
            const parts = 2 ** (z - src.level)
            cover = (ctx) =>
              coverSea(
                ctx,
                tile,
                (TILE * parts) / ix.extent[src.level],
                -(wx - src.x * parts) * TILE,
                -(y - src.y * parts) * TILE,
              )
          })
          .catch(() => {})
        if (gone) return
        if (isBaked(ix, z, wx, y)) {
          const img = new Image()
          img.src = landUrl(z, wx, y)
          await Promise.all([img.decode().catch(() => {}), coast])
          show(img.naturalWidth ? img : undefined)
        } else {
          const cancel = shadeLive({ z, x: wx, y }, (image) => {
            void coast.then(() => {
              show(image)
              image?.close()
            })
          })
          this._cancel.set(canvas, () => {
            gone = true
            cancel()
          })
        }
      })
      .catch(() => show())
    return canvas
  },
}) as unknown as new (options?: L.GridLayerOptions & { zoomOffset: number }) => L.GridLayer

/** The land under everything: relief and natural vegetation, no modern world. */
export function LandGround() {
  const map = useMap()
  useEffect(() => {
    const sharp = window.devicePixelRatio > 1
    const layer = new LandGridLayer({
      // 512 px tiles: shown at half size on dense screens, 1:1 on the others
      tileSize: sharp ? 256 : 512,
      zoomOffset: sharp ? 0 : -1,
      minNativeZoom: sharp ? 0 : 1,
      maxNativeZoom: sharp ? FINEST : FINEST + 1,
      updateWhenIdle: false,
      updateInterval: 80,
      keepBuffer: sharp ? 5 : 3,
    })
    // the same land three steps coarser, under it: a handful of tiles that are
    // there at once, where the fine ones are still being shaded
    const under = new LandGridLayer({
      tileSize: 2048,
      zoomOffset: -3,
      minZoom: 6,
      zIndex: 0,
      updateWhenIdle: false,
      keepBuffer: 0,
    })
    under.addTo(map)
    layer.addTo(map)
    let idle: ReturnType<typeof setTimeout> | undefined
    const rest = () => {
      clearTimeout(idle)
      idle = setTimeout(() => void fetchOneOut(map, sharp ? 0 : -1).catch(() => {}), 400)
    }
    map.on('moveend', rest)
    return () => {
      map.off('moveend', rest)
      clearTimeout(idle)
      under.remove()
      layer.remove()
    }
  }, [map])
  return null
}
