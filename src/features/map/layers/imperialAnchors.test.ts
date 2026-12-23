import { describe, expect, it } from 'vitest'
import { loadTerritories } from '@/data'
import { imperialNameAnchors } from './imperialAnchors'

/** the middle of the land, by area */
function middle(polygons: number[][][][]) {
  let [area, x, y] = [0, 0, 0]
  for (const [ring] of polygons)
    ring!.forEach(([x1, y1], i) => {
      const [x2, y2] = ring![(i + 1) % ring!.length]!
      const cross = x1! * y2! - x2! * y1!
      area += cross / 2
      x += ((x1! + x2!) * cross) / 6
      y += ((y1! + y2!) * cross) / 6
    })
  return { lat: y / area, lng: x / area }
}

describe('imperialNameAnchors', () => {
  it('the name stands in the middle of the empire, from Caesar to its division', async () => {
    const rome = (await loadTerritories()).filter(
      (s) => s.id === 'rome' && s.boundaries && s.year >= -50 && s.year < 395,
    )
    expect(rome.length).toBeGreaterThan(60)
    for (const { year, boundaries } of rome) {
      if (year > 260 && year < 275) continue // Gaul and Palmyra had broken away
      const { type, coordinates } = boundaries!.geometry
      const m = middle((type === 'Polygon' ? [coordinates] : coordinates) as number[][][][])
      const [lat, lng] = imperialNameAnchors(year).rome!
      // a tenth of its width
      expect(Math.hypot(lat - m.lat, lng - m.lng), `${year}`).toBeLessThan(5)
    }
  })
})
