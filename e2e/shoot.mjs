#!/usr/bin/env node
/**
 * Design rig: shoots named scenes side by side, so a look costs seconds.
 *
 * Usage: node e2e/shoot.mjs <outDir> [--base=http://localhost:5175/Ancient-Rome/] [scene ...]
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
  phone: { q: '', phone: true },
}

const args = process.argv.slice(2)
const base =
  args.find((a) => a.startsWith('--base='))?.slice(7) ?? 'http://localhost:5175/Ancient-Rome/'
const [out = 'shots', ...names] = args.filter((a) => !a.startsWith('--'))
await mkdir(out, { recursive: true })
const wanted = names.length ? names : Object.keys(SCENES)
const browser = await chromium.launch()

async function shoot(name) {
  const s = SCENES[name]
  const ctx = await browser.newContext(
    s.phone
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 } },
  )
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base + (s.q ? `?${s.q}` : ''), { waitUntil: 'load', timeout: 45000 })
  // settled = nothing requested for 900 ms (12 s cap): 'networkidle' alone
  // waits out every analytics ping
  let last = Date.now()
  const t0 = last
  page.on('request', () => (last = Date.now()))
  page.on('requestfinished', () => (last = Date.now()))
  while (Date.now() - last < 900 && Date.now() - t0 < 12000) await page.waitForTimeout(150)
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  await ctx.close()
  console.log(name, errors.length ? `ERRORS ${[...new Set(errors)].slice(0, 3).join(' | ')}` : 'ok')
}

// five at a time: enough to be quick, not enough to starve the machine
const queue = [...wanted]
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (queue.length) {
      const n = queue.shift()
      await shoot(n).catch((e) => console.log(n, 'FAILED', e.message.split('\n')[0]))
    }
  }),
)
await browser.close()
