#!/usr/bin/env node
/**
 * The picture that stands under a shared link (public/og-image.jpg), taken from
 * the atlas itself: the opening map with the title beside it.
 *
 * Usage: node e2e/og-image.mjs [baseUrl]   (default http://localhost:5199)
 */
import { chromium } from 'playwright'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.goto(process.argv[2] ?? 'http://localhost:5199', { waitUntil: 'load' })
await page.getByText('ROMAN EMPIRE').waitFor()
await page.evaluate(() => {
  const title = document.querySelector('h1')
  // the title, its sentence and the map; no buttons in a picture
  for (const el of title.parentElement.children)
    if (el !== title && !/Twenty-two centuries/.test(el.textContent)) el.style.display = 'none'
  title.parentElement.style.cssText += 'justify-content:center;padding-bottom:40px'
  title.style.fontSize = '64px'
  const intro = title.nextElementSibling
  intro.innerHTML = 'Twenty-two centuries of Rome on one map.'
  intro.style.cssText = 'font-size:24px;line-height:1.45;margin-top:20px'
  const bar = document.querySelector('[aria-label="Timeline year"]').closest('.h-dvh > *')
  bar.style.display = 'none'
  for (const el of document.querySelectorAll('.leaflet-control-container, button'))
    (el.closest('.shadow-lift') ?? el).style.visibility = 'hidden'
  window.dispatchEvent(new Event('resize'))
})
await page.waitForTimeout(4000)
await page.screenshot({ path: 'public/og-image.jpg', type: 'jpeg', quality: 86 })
await browser.close()
