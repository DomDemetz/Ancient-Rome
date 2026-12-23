#!/usr/bin/env node
/**
 * Walks every guided story with its own Next button and shoots each step.
 *
 * Usage: node e2e/shoot-stories.mjs <outDir> [storyId ...] [--phone]
 * Needs the preview server, as shoot.mjs does.
 */
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const phone = args.includes('--phone')
const [out = 'shots', ...ids] = args.filter((a) => !a.startsWith('--'))
const base = 'http://localhost:5175/Ancient-Rome/'
const all = JSON.parse(await readFile('src/data/stories/stories.json', 'utf8'))
const stories = all.filter((s) => !ids.length || ids.includes(s.id))
await mkdir(out, { recursive: true })
const browser = await chromium.launch()

async function walk(story) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
  })
  page.on('pageerror', (e) => console.log(story.id, 'ERROR', String(e)))
  await page.goto(`${base}?story=${story.id}`)
  for (let i = 0; i < story.steps.length; i++) {
    await page.waitForTimeout(i ? 4500 : 6000)
    await page.screenshot({ path: path.join(out, `${story.id}-${i}.png`) })
    const url = new URL(page.url())
    console.log(story.id, i, url.searchParams.get('year'), url.searchParams.get('z'))
    if (i < story.steps.length - 1) await page.getByRole('button', { name: /^Next:/ }).click()
  }
  await page.close()
}
for (let i = 0; i < stories.length; i += 3) await Promise.all(stories.slice(i, i + 3).map(walk))
await browser.close()
