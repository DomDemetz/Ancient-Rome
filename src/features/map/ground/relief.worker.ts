/// <reference lib="webworker" />
/** Shades close-up relief off the main thread, so panning never stutters. */
import { SIZE, decodeElevation, frame, shade, type Tint } from './relief'

export interface ReliefJob {
  id: number
  z: number
  x: number
  y: number
}
export interface ReliefResult {
  id: number
  image?: ImageBitmap
}

const ELEVATION = 'https://tiles.mapterhorn.com'
const running = new Map<number, AbortController>()

async function pixels(url: string, signal?: AbortSignal): Promise<ImageData | null> {
  const r = await fetch(url, { signal })
  if (!r.ok) return null
  // heights are packed into RGB: any color management would move mountains
  const bmp = await createImageBitmap(await r.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', {
    willReadFrequently: true,
  })!
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
}

let tint: Promise<Tint> | null = null
function loadTint(): Promise<Tint> {
  tint ??= pixels(`${import.meta.env.BASE_URL}ground/tint.webp`).then((d) => {
    if (!d) {
      tint = null
      throw new Error('ground tint missing')
    }
    return { size: d.width, rgba: d.data }
  })
  return tint
}

self.onmessage = async ({ data }: MessageEvent<ReliefJob | { cancel: number }>) => {
  if ('cancel' in data) {
    running.get(data.cancel)?.abort()
    return
  }
  const { id, z, x, y } = data
  const ctl = new AbortController()
  running.set(id, ctl)
  const reply: ReliefResult = { id }
  try {
    const [t, e] = await Promise.all([
      loadTint(),
      pixels(`${ELEVATION}/${z}/${x}/${y}.webp`, ctl.signal),
    ])
    if (e) {
      const rgba = shade(frame(decodeElevation(e.data)), z, x, y, t)
      reply.image = await createImageBitmap(new ImageData(rgba, SIZE, SIZE))
    }
  } catch {
    // cancelled or offline: the tile stays plain ground
  }
  running.delete(id)
  self.postMessage(reply, reply.image ? [reply.image] : [])
}
