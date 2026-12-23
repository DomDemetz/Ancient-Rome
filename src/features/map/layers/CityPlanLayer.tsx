import { useEffect, useMemo } from 'react'
import { Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import { CITY_PLANS, type CityPlan, type PlanFeature, type PlanKind } from '@/data/city-plans'
import { useMapViewport } from '@/hooks/useMapViewport'
import { formatYear } from '@/lib/geo'
import { buildPopup, esc } from '@/lib/wiki-popup'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useUIStore } from '@/stores/useUIStore'
import type { StoryMark } from '@/types'
import { GROUND } from '../ground/palette'
import { labelProjector } from './labelCollision'
import { anchorOf, distanceToPath, inArea, roomLines, shift } from './planGeometry'
import { useCityPlan } from './useCityPlan'

const PANE = 'cityPlan'
const INK = '#2f2118'
/** the houses nobody has a plan of */
const TOWN = '#c79f70'

/** What it is in words, and its color: stone tones for the public city, the
 *  atlas's porphyry for palaces, its terracotta for the games. */
const KIND: Record<PlanKind, [word: string, color: string]> = {
  temple: ['Temple', '#e9c677'],
  square: ['Square', '#dccba6'],
  basilica: ['Basilica', '#cdb084'],
  civic: ['Public building', '#c9966c'],
  monument: ['Monument', '#f3e6c4'],
  house: ['House', '#c08367'],
  palace: ['Palace', '#a55f6c'],
  show: ['Theater, games', '#cf7a48'],
  bath: ['Baths', '#8db3ba'],
  store: ['Storehouses, trade', '#9d8a6b'],
  tomb: ['Tomb', '#a897b0'],
  garden: ['Gardens', '#8a9c60'],
  camp: ['Camp', '#8d604c'],
  church: ['Church', '#b49bd0'],
  gate: ['Gate', '#f3e6c4'],
  bridge: ['Bridge', '#dccba6'],
  water: ['Water', GROUND.river],
  harbor: ['Harbor', GROUND.sea],
  cistern: ['Cistern', '#7396a3'],
  hill: ['Hill', '#b09a72'],
  wall: ['City wall', INK],
  aqueduct: ['Aqueduct', '#8fc0d8'],
  street: ['Street', '#efd9a2'],
  chain: ['Harbor chain', '#e8dcc0'],
  ash: ['Ash and pumice', '#a39a8c'],
}
/** what lies under everything else, however small */
const FLAT = new Set<PlanKind>(['garden', 'square', 'water', 'harbor', 'hill', 'camp', 'ash'])
const LINES = new Set<PlanKind>(['street', 'aqueduct', 'wall', 'chain'])
const ORDER: PlanKind[] = ['street', 'aqueduct', 'chain', 'wall', 'bridge', 'gate']

/** from here on the walls inside the houses can be told apart */
const ROOMS_MIN_ZOOM = 16

const ADDRESS_ONLY = / [IVX]+\.\d+\.\w+$/

const inRuins = (f: PlanFeature, year: number) => f.ruin != null && year >= f.ruin

function styleOf(f: PlanFeature, year: number, zoom: number): L.PathOptions {
  const color = KIND[f.kind][1]
  const ruin = inRuins(f, year)
  const near = 2 ** Math.max(0, Math.min(2, (zoom - 13) / 1.6))
  if (f.kind === 'street') return { color, weight: 1.1 * near, opacity: 0.75, fill: false }
  if (f.kind === 'chain')
    return { color, weight: 1.6 * near, opacity: 0.9, dashArray: '1 5', fill: false }
  if (f.kind === 'harbor')
    return { color: GROUND.coast, weight: 0.8, fillColor: color, fillOpacity: 1 }
  if (f.kind === 'aqueduct')
    return {
      color,
      weight: 0.9 * near,
      opacity: ruin ? 0.35 : 0.85,
      dashArray: ruin ? '2 6' : '7 3',
      fill: false,
    }
  if (f.kind === 'wall')
    return {
      color,
      weight: 1.9 * near,
      opacity: ruin ? 0.35 : 0.95,
      dashArray: ruin ? '3 6' : '',
      fill: false,
    }
  return {
    color: INK,
    weight: 0.8,
    opacity: ruin ? 0.55 : 0.8,
    dashArray: ruin ? '3 3' : '',
    fillColor: color,
    fillOpacity: ruin ? 0.28 : FLAT.has(f.kind) ? 0.72 : 0.95,
  }
}

function popupOf(f: PlanFeature, year: number, buried?: number): string {
  const until = f.to
    ? buried && f.to === buried + 1
      ? `buried in ${formatYear(buried)}`
      : `gone by ${formatYear(f.to)}`
    : inRuins(f, year)
      ? `in ruins since about ${formatYear(f.ruin!)}`
      : ''
  return buildPopup({
    title: f.name,
    sub: f.latin,
    details: [
      [KIND[f.kind][0], f.seen ? '' : `from ${formatYear(f.from)}`, until]
        .filter(Boolean)
        .join(', '),
    ],
    bodyHtml:
      (f.text ? `<div class="map-tooltip-text">${esc(f.text)}</div>` : '') +
      (f.drawn
        ? '<div class="map-tooltip-fact">Outline approximate, drawn from published descriptions</div>'
        : '') +
      (!f.record && f.wp
        ? `<a class="map-tooltip-more" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/${encodeURIComponent(f.wp.replaceAll(' ', '_'))}">Wikipedia</a>`
        : ''),
    readMore: f.record
      ? { id: f.record, layer: 'knowledge-features', entityId: f.record, label: 'Read more' }
      : undefined,
  })
}

interface Name {
  key: string
  text: string
  at: [number, number]
  css: string
  angle: number
}

/** The names that fit: the famous first, then the large, none over another. */
function namesFor(
  plan: CityPlan,
  shown: PlanFeature[],
  year: number,
  zoom: number,
  bounds: L.LatLngBounds,
  marks: StoryMark[],
): Name[] {
  const { x, y, pxPerDegX } = labelProjector(zoom)
  const taken: Array<[number, number, number, number]> = []
  const out: Name[] = []
  const view = bounds.pad(0.05)
  // what a story points at has its name already
  const told = new Set(marks.map((m) => m.name))
  for (const m of marks) taken.push([x(m.at[1]), y(m.at[0]), 12, 12])
  const put = (name: Name, half: number, tall = 8) => {
    if (told.has(name.text)) return
    if (!view.contains([name.at[1], name.at[0]])) return
    const turn = (Math.abs(name.angle) * Math.PI) / 180
    const [w, h] = [
      half * Math.cos(turn) + tall * Math.sin(turn),
      half * Math.sin(turn) + tall * Math.cos(turn),
    ]
    const [px, py] = [x(name.at[0]), y(name.at[1])]
    if (taken.some(([tx, ty, tw, th]) => Math.abs(tx - px) < tw + w && Math.abs(ty - py) < th + h))
      return
    taken.push([px, py, w + 3, h])
    out.push(name)
  }
  const buildings = shown
    .filter((f) => !LINES.has(f.kind))
    .map((f) => ({ f, ...anchorOf(f.geometry) }))
    .sort((a, b) => (b.f.major ?? 0) - (a.f.major ?? 0) || b.f.area - a.f.area)
  const building = ({ f, at, size }: (typeof buildings)[number]) =>
    put(
      {
        key: `${f.name}${f.from}`,
        text: f.name,
        at,
        css: `plan-label${inRuins(f, year) ? ' plan-label--ruin' : ''}${size[0] * pxPerDegX > 120 ? ' plan-label--large' : ''}`,
        angle: 0,
      },
      f.name.length * (size[0] * pxPerDegX > 120 ? 3.7 : 2.9),
    )
  buildings.filter((b) => b.f.major && zoom >= 13).forEach(building)
  if (zoom >= 13 && zoom <= 16)
    for (const [text, lng, lat, from, to = Infinity] of plan.labels)
      if (year >= from && year < to)
        put(
          {
            key: `${text}${lng}`,
            text,
            at: [lng, lat],
            css: 'plan-label plan-label--hill',
            angle: 0,
          },
          text.length * 6.2,
        )
  // a name longer than its building by more than this would point nowhere;
  // one that is only an address ("Shop VII.5.28") can wait until there is room
  buildings
    .filter((b) => {
      const px = Math.max(b.size[0], b.size[1]) * pxPerDegX
      if (ADDRESS_ONLY.test(b.f.name) && zoom < 19) return false
      return b.f.kind === 'gate' || b.f.kind === 'bridge'
        ? zoom >= 15
        : px > 22 || zoom >= (b.f.text ? 17 : 18)
    })
    .forEach(building)
  if (zoom >= 14) {
    const named = new Set<string>()
    for (const f of shown) {
      if (!LINES.has(f.kind) || named.has(f.name)) continue
      named.add(f.name)
      const { at, angle } = anchorOf(f.geometry)
      put(
        { key: f.name, text: f.name, at, css: `plan-label plan-label--${f.kind}`, angle },
        f.name.length * 3.2,
        7,
      )
    }
  }
  return out
}

/**
 * A city from close by: what stood there in the year on the timeline, with its
 * walls, streets and river. Buildings appear when they were built, turn pale
 * when they fell into ruin, and go when they were torn down.
 */
export function CityPlanLayer() {
  const map = useMap()
  const plan = useCityPlan()
  const { zoom, bounds } = useMapViewport()
  const year = useTimelineStore((s) => s.currentYear)
  const marks = useUIStore((s) => s.storyMarks)

  // one canvas of its own, under the roads and every dot
  const canvas = useMemo(() => {
    if (!map.getPane(PANE)) {
      const pane = map.createPane(PANE)
      pane.style.zIndex = '256' // over the map's own water (255): the plan draws its own
      pane.style.pointerEvents = 'none'
    }
    return L.canvas({ pane: PANE, padding: 0.3 })
  }, [map])

  const shown = useMemo(
    () => (plan?.features ?? []).filter((f) => f.from <= year && (f.to ?? Infinity) > year),
    [plan, year],
  )

  useEffect(() => {
    if (!plan) return
    const group = L.layerGroup()
    const draw = (geometry: GeoJSON.Geometry, style: L.PathOptions) =>
      L.geoJSON(geometry, {
        style,
        interactive: false,
        pane: PANE,
        renderer: canvas,
      } as L.GeoJSONOptions).addTo(group)
    if (plan.sea) {
      draw(plan.sea.area, { stroke: false, fillColor: GROUND.sea, fillOpacity: 1 })
      for (const [weight, color] of GROUND.shallows)
        draw(plan.sea.shore, { color, weight: weight * 2, fill: false })
      draw(plan.sea.shore, { color: GROUND.coast, weight: 1, fill: false })
    }
    for (const s of plan.settled)
      if (s.from <= year && year < s.to)
        draw(s.geometry, { stroke: false, fillColor: TOWN, fillOpacity: 0.42 })
    if (plan.river)
      draw(plan.river, {
        color: GROUND.coast,
        weight: 0.8,
        fillColor: GROUND.river,
        fillOpacity: 1,
      })
    const rank = (f: PlanFeature) =>
      LINES.has(f.kind) || f.kind === 'bridge' || f.kind === 'gate'
        ? 2 + ORDER.indexOf(f.kind)
        : FLAT.has(f.kind)
          ? 0
          : 1
    const sorted = [...shown].sort((a, b) => rank(a) - rank(b) || b.area - a.area)
    // standing buildings throw a short shadow to the southeast
    const px = 1.6 / labelProjector(zoom).pxPerDegX
    let shadows = zoom >= 14
    const rooms =
      plan.rooms && zoom >= ROOMS_MIN_ZOOM && plan.rooms.from <= year && year < plan.rooms.to
        ? L.polyline(roomLines(plan.rooms.lines), {
            pane: PANE,
            renderer: canvas,
            interactive: false,
            color: INK,
            weight: zoom >= 18 ? 1.6 : 0.8,
            opacity: 0.55,
            smoothFactor: 0.5,
          })
        : null
    for (const f of sorted) {
      if (shadows && rank(f) === 1) {
        shadows = false
        for (const b of sorted)
          if (rank(b) === 1 && !inRuins(b, year))
            draw(shift(b.geometry, px, -px), { stroke: false, fillColor: INK, fillOpacity: 0.5 })
      }
      draw(f.geometry, styleOf(f, year, zoom))
    }
    rooms?.addTo(group)
    group.addTo(map)
    return () => {
      group.remove()
    }
  }, [map, canvas, plan, shown, year, zoom])

  // The stacked canvases cannot hit-test through each other, so a click that
  // reaches the map is matched here: the smallest building under it, or a line
  // close by. It answers last, over the state the city lies in.
  useEffect(() => {
    if (!shown.length) return
    const under = ({ lat, lng }: L.LatLng): PlanFeature | undefined => {
      let best: PlanFeature | undefined
      for (const f of shown)
        if (f.geometry.type !== 'LineString' && inArea([lng, lat], f.geometry))
          if (!best || f.area < best.area) best = f
      if (best) return best
      const { x, y } = labelProjector(map.getZoom())
      let near = 8
      for (const f of shown) {
        if (f.geometry.type !== 'LineString') continue
        const path = f.geometry.coordinates.map((c) => [x(c[0]!), y(c[1]!)])
        const d = distanceToPath([x(lng), y(lat)], path)
        if (d < near) [near, best] = [d, f]
      }
      return best
    }
    const onClick = (ev: L.LeafletMouseEvent) => {
      const target = ev.originalEvent.target as HTMLElement | null
      if (target?.closest('.leaflet-popup, .leaflet-marker-icon')) return
      const f = under(ev.latlng)
      if (!f) return
      setTimeout(() => {
        L.popup({ closeButton: false })
          .setLatLng(ev.latlng)
          .setContent(popupOf(f, year, plan?.buried))
          .openOn(map)
      })
    }
    const box = map.getContainer()
    const onMove = (ev: L.LeafletMouseEvent) => {
      box.classList.toggle('over-plan', !!under(ev.latlng))
    }
    map.on('click', onClick)
    map.on('mousemove', onMove)
    return () => {
      map.off('click', onClick)
      map.off('mousemove', onMove)
      box.classList.remove('over-plan')
    }
  }, [map, plan, shown, year])

  // Somebody searched for a building and has just arrived: say what it is
  const target = useUIStore((s) => s.planTarget)
  useEffect(() => {
    const f = target && zoom >= 15 ? shown.find((s) => s.name === target) : undefined
    if (!f) return
    const [lng, lat] = anchorOf(f.geometry).at
    if (!bounds.contains([lat, lng])) return
    L.popup({ closeButton: false })
      .setLatLng([lat, lng])
      .setContent(popupOf(f, year, plan?.buried))
      .openOn(map)
    useUIStore.getState().setPlanTarget(null)
  }, [map, plan, shown, target, year, zoom, bounds])

  // "See the city" in the popup of the city's dot
  useEffect(() => {
    const onClick = (ev: MouseEvent) => {
      const hit = (ev.target as HTMLElement).closest<HTMLElement>('[data-city-plan]')?.dataset
      const city = CITY_PLANS.find((c) => c.id === hit?.cityPlan)
      if (!city) return
      const [lat, lng, z] = city.view
      map.closePopup()
      map.flyTo([lat, lng], z)
    }
    // Leaflet keeps clicks in a popup from bubbling up
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [map])

  const names = useMemo(
    () => (plan ? namesFor(plan, shown, year, zoom, bounds, marks) : []),
    [plan, shown, year, zoom, bounds, marks],
  )

  return (
    <>
      {names.map((n) => (
        <Marker
          key={n.key}
          position={[n.at[1], n.at[0]]}
          interactive={false}
          icon={L.divIcon({
            className: 'plan-label-wrap',
            html: `<div class="${n.css}"${n.angle ? ` style="--turn:${n.angle.toFixed(1)}deg"` : ''}>${esc(n.text)}</div>`,
            iconSize: [0, 0],
          })}
        />
      ))}
    </>
  )
}
