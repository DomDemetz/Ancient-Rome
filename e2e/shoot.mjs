#!/usr/bin/env node
/**
 * Design rig: shoots named scenes side by side, so a look costs seconds.
 *
 * Usage: node e2e/shoot.mjs <outDir> [--base=http://localhost:5175/Ancient-Rome/] [scene ...]
 * A scene is a name from the list below or name:query, e.g. "gaul:year=50&lat=46&lng=3&z=6"
 * Runs against the production build (`npx vite preview --port 5175 --base /Ancient-Rome/`): unbundled
 * dev modules make every scene several times slower.
 * Scenes are plain share links (?year=&lat=&lng=&z=&layers=&ds=), so whatever
 * the rig shows is what a visitor with that link sees.
 */
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'

const DEFAULT = 'roads,settlements,cities,tradenetwork'
export const SCENES = {
  first: { q: '' },
  empire: { q: `year=117&lat=41.9&lng=16&z=5&layers=empires,${DEFAULT}` },
  far: { q: `year=117&lat=40&lng=30&z=4&layers=empires,cities` },
  italy: { q: `year=100&lat=42&lng=13&z=7&layers=${DEFAULT}` },
  latium: { q: `year=100&lat=41.8&lng=12.5&z=10&layers=${DEFAULT}` },
  ostia: { q: `year=100&lat=41.76&lng=12.27&z=12&layers=${DEFAULT}` },
  ephesus: { q: `year=100&lat=37.75&lng=27.3&z=10&layers=${DEFAULT}` },
  ravenna: { q: `year=100&lat=44.6&lng=12.2&z=9&layers=${DEFAULT}` },
  alps: { q: `year=100&lat=46.6&lng=9.5&z=8&layers=${DEFAULT}` },
  nile: { q: `year=100&lat=30.6&lng=31.1&z=7&layers=empires,${DEFAULT}` },
  early: { q: `year=-300&lat=42&lng=13&z=6&layers=empires,${DEFAULT}` },
  late: { q: `year=560&lat=39&lng=20&z=5&layers=empires,cities` },
  miletus: { q: `year=-500&lat=37.55&lng=27.4&z=10&layers=${DEFAULT}` },
  phone: { q: '', phone: true },
  phoneclose: { q: `year=100&lat=41.8&lng=12.5&z=9&layers=${DEFAULT}`, phone: true },
  rome: { q: `year=100&lat=41.893&lng=12.483&z=13&layers=${DEFAULT}` },
  alexandria: { q: `year=100&lat=31.2&lng=29.9&z=10&layers=empires,${DEFAULT}` },
  inscriptions: { q: 'year=170&lat=44.5&lng=14&z=6&layers=roads,cities,epigraphy' },
  conquest: { q: '', click: 'The Conquest' },
  gods: { q: '', click: 'Gods & Temples' },
  marvel: { q: '', click: 'Engineering Marvel' },
  world: { q: '', click: 'The World' },
  byzantium: { q: '', click: 'Byzantium' },
  britain: { q: `year=150&lat=53.5&lng=-2.5&z=6&layers=empires,${DEFAULT}` },
}

const args = process.argv.slice(2)
const base =
  args.find((a) => a.startsWith('--base='))?.slice(7) ?? 'http://localhost:5175/Ancient-Rome/'
const [out = 'shots', ...names] = args.filter((a) => !a.startsWith('--'))
await mkdir(out, { recursive: true })
const wanted = names.length ? names : Object.keys(SCENES)
const browser = await chromium.launch()

async function shoot(name) {
  const [, own, q] = name.match(/^([\w-]+):(.*)$/) ?? []
  const s = own ? { q } : SCENES[name]
  if (own) name = own
  const ctx = await browser.newContext(
    s.phone
      ? {
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1440, height: 900 } },
  )
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base + (s.q ? `?${s.q}` : ''), { waitUntil: 'load', timeout: 45000 })
  if (s.click) await page.getByRole('button', { name: s.click, exact: true }).first().click()
  // settled = nothing requested for 900 ms and every ground tile painted (30 s
  // cap): 'networkidle' alone waits out every analytics ping
  let last = Date.now()
  const t0 = last
  page.on('request', () => (last = Date.now()))
  page.on('requestfinished', () => (last = Date.now()))
  const pending = () =>
    page.evaluate(() => {
      const tiles = document.querySelectorAll('.leaflet-tile')
      return !tiles.length || [...tiles].some((t) => !t.classList.contains('leaflet-tile-loaded'))
    })
  while (Date.now() - t0 < 30000 && (Date.now() - last < 900 || (await pending())))
    await page.waitForTimeout(150)
  if (await pending()) errors.push('tiles still missing after 30 s')
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  await ctx.close()
  console.log(name, errors.length ? `ERRORS ${[...new Set(errors)].slice(0, 3).join(' | ')}` : 'ok')
}

// three at a time: enough to be quick, not enough to starve the machine
const queue = [...wanted]
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const n = queue.shift()
      await shoot(n).catch((e) => console.log(n, 'FAILED', e.message.split('\n')[0]))
    }
  }),
)
await browser.close()
