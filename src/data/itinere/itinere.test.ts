import { describe, expect, it } from 'vitest'
import { decodeLine, loadDetailRoads } from './index'
import { shouldShowRoad } from '@/lib/road-style'
import { roadFacts } from '@/features/map/layers/roadFacts'

describe('the detailed roads', () => {
  it('decodes a line', () => {
    // Google's own example, at 0.0001 degree instead of 0.00001
    expect(decodeLine('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      [385, -1202],
      [407, -1209.5],
      [432.52, -1264.53],
    ])
  })

  it('unpacks to roads on the Roman map', async () => {
    const roads = await loadDetailRoads()
    expect(roads.length).toBeGreaterThan(14000)
    for (const r of roads) {
      const [s, w, n, e] = r.box
      expect(s).toBeGreaterThan(15)
      expect(n).toBeLessThan(60)
      expect(w).toBeGreaterThan(-12)
      expect(e).toBeLessThan(50)
      expect(r.lines.every((l) => l.length > 1)).toBe(true)
    }
    const open = (year: number) => roads.filter((r) => shouldShowRoad(r, year)).length
    // the source dates a few itself: Nabataean caravan roads, a Persian one
    expect(open(-400)).toBeLessThan(25)
    expect(open(-200)).toBeLessThan(open(-50))
    expect(open(-50)).toBeLessThan(open(150))

    const britain = roads.filter((r) => r.box[0] > 51 && r.box[1] < 1 && r.box[1] > -5)
    expect(britain.filter((r) => shouldShowRoad(r, 40))).toEqual([])
  })

  it('says what is known of a road', () => {
    const road = {
      name: 'Capua-Beneventum', main: true, course: 'conjectured' as const, beyond: false,
      startYear: 0, endYear: 0, territoryYear: -270, declineYear: 476,
      by: 'Gnaeus Egnatius (146 BCE)', in: 'Tabula Peutingeriana, Itinerarium Antonini? Via Appia',
      lines: [], box: [0, 0, 0, 0] as [number, number, number, number],
    } // prettier-ignore
    expect(roadFacts(road)).toMatchObject({
      title: 'Via Appia',
      sub: 'Main road · Capua – Beneventum',
      details: [
        'Built or repaired under Gnaeus Egnatius (146 BC)',
        'On the Peutinger Map and the Antonine Itinerary',
        'Course known roughly',
      ],
    })
  })
})
