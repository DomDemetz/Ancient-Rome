import { useEffect, useMemo, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import type { DetailRoad } from '@/data/itinere'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useMapViewport } from '@/hooks/useMapViewport'
import { buildPopup } from '@/lib/wiki-popup'
import { getDeclineDash, getRoadOpacity, shouldShowRoad } from '@/lib/road-style'
import { cutOut } from './planGeometry'
import { roadFacts } from './roadFacts'
import { useCityPlan } from './useCityPlan'

const ROAD = '#d4a74a'

function styleOf(r: DetailRoad, year: number, zoom: number): L.PolylineOptions {
  const base = (r.main ? 0.85 : 0.6) * (r.beyond ? 0.6 : 1)
  const grow = zoom >= 10 ? 1.35 : zoom >= 9 ? 1.15 : 1
  return {
    color: ROAD,
    weight: (r.main ? 2 : 1.1) * grow,
    opacity: getRoadOpacity(r, year, base),
    dashArray: getDeclineDash(r.declineYear, year, r.course === 'hypothetical' || r.beyond) ?? '',
  }
}

/**
 * The roads from zoom 7 in: 14,769 sections, of which only those in view are
 * on the map. Each is one Leaflet line, kept while it stays in view, so that
 * panning and playing the timeline touch only what changes.
 */
export function DetailRoadLayer({ data }: { data: DetailRoad[] }) {
  const map = useMap()
  const { zoom, bounds } = useMapViewport()
  const year = useTimelineStore((s) => s.currentYear)
  const drawn = useRef(new Map<DetailRoad, L.Polyline>())
  // a city plan has the streets themselves: the roads end where it begins
  const frame = useCityPlan()?.frame
  const cut = useMemo(() => {
    const out = new Map<DetailRoad, DetailRoad['lines']>()
    if (!frame) return out
    const [lngs, lats] = [frame.map((c) => c[0]), frame.map((c) => c[1])]
    const [s, w, n, e] = [
      Math.min(...lats),
      Math.min(...lngs),
      Math.max(...lats),
      Math.max(...lngs),
    ]
    for (const r of data)
      if (r.box[0] <= n && r.box[2] >= s && r.box[1] <= e && r.box[3] >= w)
        out.set(
          r,
          r.lines.flatMap((l) => cutOut(l, frame)),
        )
    return out
  }, [data, frame])

  const visible = useMemo(() => {
    const b = bounds.pad(0.15)
    const [s, w, n, e] = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]
    return data.filter(
      (r) =>
        r.box[0] <= n && r.box[2] >= s && r.box[1] <= e && r.box[3] >= w && shouldShowRoad(r, year),
    )
  }, [data, bounds, year])

  useEffect(() => {
    const lines = drawn.current
    const keep = new Set(visible)
    for (const [r, line] of lines) {
      if (keep.has(r)) continue
      line.remove()
      lines.delete(r)
    }
    const fresh: DetailRoad[] = []
    for (const r of visible) {
      const line = lines.get(r)
      if (line) line.setStyle(styleOf(r, year, zoom))
      else fresh.push(r)
    }
    // Lines lie under dots (lineOrder.ts), main roads over the lesser ones:
    // every new line goes to the back, the main ones first
    for (const r of fresh.sort((a, b) => Number(b.main) - Number(a.main))) {
      const line = L.polyline(r.lines, styleOf(r, year, zoom))
      line.bindPopup(() => buildPopup(roadFacts(r)))
      line.addTo(map)
      line.bringToBack()
      lines.set(r, line)
    }
  }, [visible, year, zoom, map])

  useEffect(() => {
    const lines = drawn.current
    for (const [r, l] of cut) lines.get(r)?.setLatLngs(l)
    return () => {
      for (const r of cut.keys()) lines.get(r)?.setLatLngs(r.lines)
    }
  }, [cut, visible])

  useEffect(() => {
    const lines = drawn.current
    return () => {
      for (const line of lines.values()) line.remove()
      lines.clear()
    }
  }, [])

  return null
}
