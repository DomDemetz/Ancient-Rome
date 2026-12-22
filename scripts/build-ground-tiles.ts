/**
 * Bakes the overview zooms of the relief (levels 0-7) into public/ground/land,
 * so the opening view costs a few small images instead of megabytes of
 * elevation. Close-ups are shaded in the browser by the same relief.ts.
 *
 * Elevation: Mapterhorn (https://mapterhorn.com/attribution), 512 px
 * terrarium tiles. Downloads are cached; a rerun only repaints.
 *
 * Run: npx tsx scripts/build-ground-tiles.ts <cache dir> [--levels=0-7] [--part=1/6] [--fetch]
 *   --fetch  only download, politely (6 at a time)
 *   --part   paint every n-th tile, for running several side by side
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { SIZE, decodeElevation, frame, shade } from '../src/features/map/ground/relief'

const args = process.argv.slice(2)
const cache = args.find((a) => !a.startsWith('--'))
if (!cache) throw new Error('cache dir missing')
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
const [from, to = from] = (opt('levels') ?? '0-7').split('-').map(Number)
const [part, parts] = (opt('part') ?? '1/1').split('/').map(Number)
const OUT = path.resolve(import.meta.dirname, '../public/ground/land')
const water = JSON.parse(
  await readFile(path.resolve(import.meta.dirname, '../public/ground/water/index.json'), 'utf8'),
)
/** the Roman window, in level 7 tiles: the same one the detailed coast has */
const [wx0, wy0, wx1, wy1]: number[] = water.window
const WORLD_TO = 4

const tiles: Array<[number, number, number]> = []
for (let z = from; z <= to; z++) {
  const d = 2 ** (7 - z)
  const all = z <= WORLD_TO
  const n = 2 ** z
  for (let x = all ? 0 : Math.floor(wx0 / d); x <= (all ? n - 1 : Math.floor(wx1 / d)); x++)
    for (let y = all ? 0 : Math.floor(wy0 / d); y <= (all ? n - 1 : Math.floor(wy1 / d)); y++)
      if (!water[z]?.sea.includes(`${x}_${y}`)) tiles.push([z, x, y])
}

const file = (z: number, x: number, y: number) => path.join(cache, `${z}_${x}_${y}.webp`)

async function download() {
  await mkdir(cache!, { recursive: true })
  // neighbors too: slopes run across tile edges
  const want = new Set<string>()
  for (const [z, x, y] of tiles)
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        const n = 2 ** z
        if (y + dy >= 0 && y + dy < n) want.add(`${z}/${(x + dx + n) % n}/${y + dy}`)
      }
  const queue = [...want].filter(
    (k) => !existsSync(file(...(k.split('/').map(Number) as [number, number, number]))),
  )
  console.log(`${queue.length} of ${want.size} tiles to download`)
  let bytes = 0
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let k = queue.pop(); k; k = queue.pop()) {
        const [z, x, y] = k.split('/').map(Number)
        const r = await fetch(`https://tiles.mapterhorn.com/${k}.webp`)
        if (r.status === 404 || r.status === 204) continue // open ocean
        if (!r.ok) throw new Error(`${k}: ${r.status}`)
        const b = Buffer.from(await r.arrayBuffer())
        bytes += b.length
        await writeFile(file(z, x, y), b)
      }
    }),
  )
  console.log(`${(bytes / 1e6).toFixed(0)} MB`)
}

const heights = new Map<string, Promise<Float32Array | undefined>>()
function elevation(z: number, x: number, y: number) {
  const n = 2 ** z
  if (y < 0 || y >= n) return Promise.resolve(undefined)
  const f = file(z, (x + n) % n, y)
  let h = heights.get(f)
  if (!h) {
    h = existsSync(f)
      ? sharp(f).ensureAlpha().raw().toBuffer().then(decodeElevation)
      : Promise.resolve(undefined)
    heights.set(f, h)
    if (heights.size > 40) heights.delete(heights.keys().next().value!)
  }
  return h
}

async function bake() {
  const t = await sharp(path.resolve(OUT, '../tint.webp'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const tint = { size: t.info.width, rgba: t.data }
  let bytes = 0
  let count = 0
  for (const [i, [z, x, y]] of tiles.entries()) {
    if (i % parts !== part - 1) continue
    const mid = await elevation(z, x, y)
    if (!mid) continue
    const near = new Map<string, Float32Array | undefined>()
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1])
        if (dx || dy) near.set(`${dx},${dy}`, await elevation(z, x + dx, y + dy))
    const rgba = shade(
      frame(mid, (dx, dy) => near.get(`${dx},${dy}`)),
      z,
      x,
      y,
      tint,
    )
    const img = await sharp(Buffer.from(rgba.buffer), {
      raw: { width: SIZE, height: SIZE, channels: 4 },
    })
      .removeAlpha()
      .webp({ quality: 72, effort: 5, smartSubsample: true })
      .toBuffer()
    await mkdir(path.join(OUT, `${z}`), { recursive: true })
    await writeFile(path.join(OUT, `${z}/${x}_${y}.webp`), img)
    bytes += img.length
    count++
  }
  console.log(`${part}/${parts}: ${count} tiles, ${(bytes / 1e6).toFixed(1)} MB`)
}

await (args.includes('--fetch') ? download() : bake())
