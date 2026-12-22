import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { loadWaterIndex, loadWaterTile, sourceFor } from './waterTiles'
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

type LandLayer = L.GridLayer & { _cancel: WeakMap<HTMLElement, () => void> }

const LandGridLayer = L.GridLayer.extend({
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

    const show = (image?: CanvasImageSource) => {
      if (gone) return
      if (image) canvas.getContext('2d')?.drawImage(image, 0, 0, TILE, TILE)
      done(undefined, canvas)
    }

    loadWaterIndex()
      .then(async (ix) => {
        const src = sourceFor(ix, z, wx, y)
        if (ix.sea[src.level].has(`${src.x}_${src.y}`)) return show()
        const d = 2 ** (BAKED_WINDOW - z)
        const [x0, y0, x1, y1] = ix.window
        const baked =
          z <= BAKED_WORLD ||
          (z <= BAKED_WINDOW &&
            wx >= Math.floor(x0 / d) &&
            wx <= Math.floor(x1 / d) &&
            y >= Math.floor(y0 / d) &&
            y <= Math.floor(y1 / d))
        // land never appears before its coast, or seas would flash as plains
        const coast = loadWaterTile(ix, src).catch(() => null)
        if (gone) return
        if (baked) {
          const img = new Image()
          img.src = `${import.meta.env.BASE_URL}ground/land/${z}/${wx}_${y}.webp`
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
    layer.addTo(map)
    return () => {
      layer.remove()
    }
  }, [map])
  return null
}
