import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import type { PlaceNode } from '@/data/places'
import { isCapital, namedFrom, popAt, sizeAt } from './populationCurve'
import { DARE_HORIZON, inTerritoryWindow, inWindow } from './temporal'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useUIStore } from '@/stores/useUIStore'
import { requestKnowledgePlacesMinor, useWikiEnrichment } from '@/hooks/useWikiEnrichment'
import { PLACES_DETAIL_MIN_ZOOM, requestPlacesDetail } from '@/stores/useMapLayerStore'
import { appendWikiTooltip, appendCrossRefTooltip, esc } from '@/lib/wiki-popup'
import {
  DARE_TYPE_TO_CATEGORY,
  SETTLEMENT_DARE_TYPES,
  getSettlementStyle,
} from './settlementStyles'
import { useMapViewport } from '@/hooks/useMapViewport'
import { CITY_PLANS } from '@/data/city-plans'
import { useCityPlan } from './useCityPlan'
import { NatureNames } from './NatureNames'
import { baseTooltipHtml, displayName } from './placeTooltip'
import empiresSearchJson from '@/data/registry/empires-search.json'
import { approximateStyle } from './approximate'
import { keepOnTop, raiseCities } from './lineOrder'
import { imperialAnchors, imperialNameAnchors } from './imperialAnchors'
import { cityLabelHalfWidth, labelProjector } from './labelCollision'

interface PlacesLayerProps {
  data: PlaceNode[]
  enabledTypes: Set<number>
  hiddenCategories: Set<string>
  /** the DARE-typed settlement dots */
  showSettlements: boolean
  /** the amber population cities (sized + labeled) */
  showCities: boolean
}

/** Zoom threshold below which a DARE-typed place is hidden (ported 1:1). */
function getZoomThreshold(type: number, major: boolean): number {
  if (major || type === 11) return 6
  if (type === 17) return 6
  if ([12, 13, 18, 35].includes(type)) return 8
  if ([31, 61, 19, 43].includes(type)) return 9
  return 10
}

/** Size from which on a city is drawn as one (amber, sized) at this zoom;
 *  below it, it is one more settlement. */
function drawnFrom(zoom: number): number {
  if (zoom === 6) return 10_000
  if (zoom === 7) return 4_000
  return 0
}

function popRadius(pop: number): number {
  if (pop >= 400000) return 11
  if (pop >= 200000) return 9
  if (pop >= 100000) return 7
  if (pop >= 50000) return 5.5
  if (pop >= 20000) return 4.5
  return 3.5
}

interface MarkerEntry {
  marker: L.CircleMarker
  tooltipKey: string | null
}

/**
 * THE canonical place layer — renders the merged entity nodes (DARE +
 * Chandler + Pleiades + Wikidata, one node per real place; ENTITY-MODEL.md).
 *
 * All markers are managed imperatively via Leaflet's L.circleMarker — no
 * React elements for circles or tooltips. A diff against the previous
 * visible set avoids rebuilding unchanged markers during timeline scrubs.
 */
export function PlacesLayer({
  data,
  enabledTypes,
  hiddenCategories,
  showSettlements,
  showCities,
}: PlacesLayerProps) {
  const map = useMap()
  const { zoom, bounds } = useMapViewport()
  const currentYear = useTimelineStore((s) => s.currentYear)
  const storyMarks = useUIStore((s) => s.storyMarks)
  const knowledge = useWikiEnrichment('knowledge-places')
  const sharedPopupRef = useRef<L.Popup | null>(null)

  useEffect(() => {
    if (zoom < PLACES_DETAIL_MIN_ZOOM) return
    requestPlacesDetail()
    requestKnowledgePlacesMinor()
  }, [zoom])

  const openPopup = useCallback(
    (p: PlaceNode) => {
      const pop = showCities && p.populations ? popAt(p.populations, currentYear) : null
      const name = displayName(p, currentYear)
      const k = knowledge?.[p.id]
      const hasWiki = !!k?.extract
      let html = appendWikiTooltip(
        baseTooltipHtml(p, name, pop, currentYear),
        p.id,
        hasWiki ? knowledge : null,
        'knowledge-places',
        p.entity,
      )
      if (!hasWiki && k?.crossRef) {
        html = appendCrossRefTooltip(html, k.crossRef, {
          crKey: p.id,
          pid: p.pid,
          qid: p.qid,
        })
      }
      if (!hasWiki && !k?.crossRef && (p.qid || p.pid || p.id.startsWith('wd-'))) {
        const detailId = p.pid
          ? `pleiades:${p.pid}`
          : p.id.startsWith('wd-')
            ? p.id
            : `settlement:${p.id}`
        html += `<button class="map-tooltip-readmore" data-wiki-id="${esc(detailId)}" data-wiki-layer="crossref">Read more</button>`
      }
      const plan = CITY_PLANS.find(
        (c) => c.nodes.includes(p.id) && currentYear >= c.years[0] && currentYear <= c.years[1],
      )
      if (plan)
        html += `<div><button class="map-tooltip-more" data-city-plan="${plan.id}">See the city</button></div>`
      if (!sharedPopupRef.current) {
        sharedPopupRef.current = L.popup({ offset: [0, -4], closeButton: false })
      }
      sharedPopupRef.current
        .setLatLng([p.lat, p.lng])
        .setContent(`<span>${html}</span>`)
        .openOn(map)
    },
    [knowledge, currentYear, showCities, map],
  )
  const openPopupRef = useRef(openPopup)
  useEffect(() => {
    openPopupRef.current = openPopup
  }, [openPopup])

  const named = useMemo(() => namedFrom(data, currentYear, zoom), [data, currentYear, zoom])

  // close by, the city's plan stands in for its dot (which would cover the Forum)
  const plan = useCityPlan()
  const drawnAsPlan =
    plan && zoom >= 13 ? CITY_PLANS.find((c) => c.id === plan.id)?.nodes : undefined

  const visible = useMemo(() => {
    return data.filter((p) => {
      if (drawnAsPlan?.includes(p.id)) return false
      // A population city counts as one only while the Cities toggle is on;
      // otherwise it degrades to (or hides with) its settlement identity.
      const hasPop = showCities && (p.populations != null || p.est != null)
      const t = p.dare?.type
      if (!hasPop && !showSettlements) return false

      // Structural DARE nodes (villas, sanctuaries, mines, forts...) render
      // through the entity atlas — Settlements draws only settlements, so
      // the panel's Sites categories are the one taxonomy for structures
      if (t != null && !SETTLEMENT_DARE_TYPES.has(t) && !hasPop) return false

      // Type filters apply to DARE-typed nodes; population nodes
      // (major cities) obey the urban category toggle
      if (t != null) {
        if (!enabledTypes.has(t) && !hasPop) return false
        const category = DARE_TYPE_TO_CATEGORY[t]
        if (category && hiddenCategories.has(category)) return false
      } else if (hiddenCategories.has('urban')) {
        return false
      }

      // THE temporal policy (layers/temporal.ts) + its documented exceptions
      if (!inWindow(p.startYear, p.endYear, currentYear)) return false
      // DARE_HORIZON: DARE-only nodes without an attested end stop at the
      // archaeological data horizon; population nodes carry on via curves,
      // Wikidata-sourced places (wd-*) persist.
      if (!hasPop && p.endYear === 0 && currentYear > DARE_HORIZON && !!p.dare) return false
      // TERRITORY_LAG: undated settlements follow territorial control
      if (
        p.startYear === 0 &&
        !inTerritoryWindow(p.dare?.territoryYear, p.dare?.declineYear, currentYear)
      )
        return false

      // Dot discipline at empire zooms: an unlabeled dot is noise. Below
      // zoom 6, a city renders only if it is among those named.
      if (hasPop && zoom <= 5 && !isCapital(p, currentYear)) {
        const size = sizeAt(p, currentYear)
        if (size == null || size < named) return false
      }

      // Zoom rules: population nodes always visible; DARE nodes by type;
      // gazetteer-only (minor) nodes appear from zoom 8 like small settlements
      if (!hasPop && t != null && zoom < getZoomThreshold(t, p.dare?.major ?? false)) return false
      if (!hasPop && t == null && zoom < 8) return false

      // Bounds filtering — cheap early-out at every zoom; at low zooms most
      // markers pass anyway, but it cuts East-Asian/American stragglers that
      // survived the zoom-threshold filter
      return (
        p.lat >= bounds.getSouth() &&
        p.lat <= bounds.getNorth() &&
        p.lng >= bounds.getWest() &&
        p.lng <= bounds.getEast()
      )
    })
  }, [
    data,
    drawnAsPlan,
    zoom,
    bounds,
    currentYear,
    named,
    enabledTypes,
    hiddenCategories,
    showSettlements,
    showCities,
  ])

  // Cities claim label space by size, measured in the width the name takes.
  // The loser keeps its dot and its tooltip.
  const cityLabels = useMemo(() => {
    const out = new Map<string, [x: number, y: number, half: number]>()
    if (!showCities) return out
    const { x: mercX, y: mercY } = labelProjector(zoom)
    // ROMAN EMPIRE stands where it stands (Venusia, Lyon and Caesarea have all
    // printed through it); the other empires' names dodge the cities
    const imperial = imperialNameAnchors(currentYear)
    const taken: Array<[x: number, y: number, half: number, height: number]> = []
    for (const [id, half] of [
      ['rome', 125],
      ['eastern-empire', 175],
    ] as const) {
      const at = imperial[id]
      if (at) taken.push([mercX(at[1]), mercY(at[0]), half, 18])
    }
    const candidates = visible
      .map((p) => ({ p, size: sizeAt(p, currentYear) ?? 0, capital: isCapital(p, currentYear) }))
      .filter((c) => c.capital || (c.size > 0 && c.size >= named))
      .sort(
        (a, b) =>
          Number(b.capital) - Number(a.capital) || b.size - a.size || a.p.id.localeCompare(b.p.id),
      )
    for (const { p, size } of candidates) {
      const x = mercX(p.lng)
      // the name rides above its dot
      const y = mercY(p.lat) - popRadius(size) - 9
      const half = cityLabelHalfWidth(displayName(p, currentYear))
      if (taken.some(([tx, ty, th, h]) => Math.abs(tx - x) < th + half && Math.abs(ty - y) < h))
        continue
      taken.push([x, y, half, 14])
      out.set(p.id, [x, y, half])
    }
    return out
  }, [visible, zoom, currentYear, named, showCities])

  // Minor-name declutter (same greedy rule as empire labels): each name
  // claims ~84x18px; later claimants in occupied space stay anonymous.
  // Priority: knowledge-bearing nodes first, then stable by id.
  const minorLabelIds = useMemo(() => {
    if (zoom < 7) return new Set<string>()
    const { x: mercX, y: mercY } = labelProjector(zoom)
    const candidates = visible
      .filter((p) => p.dare?.major && !cityLabels.has(p.id))
      .sort((a, b) => {
        const ka = (a.wiki ? 2 : 0) + (a.vici ? 1 : 0)
        const kb = (b.wiki ? 2 : 0) + (b.vici ? 1 : 0)
        return kb - ka || a.id.localeCompare(b.id)
      })
    const placed: Array<[number, number]> = []
    // empire-name anchors are obstacles: a minor name under ROMAN EMPIRE
    // is unreadable both ways
    for (const em of empiresSearchJson as Array<{
      lat: number
      lng: number
      s: number
      e: number
    }>) {
      if (em.s <= currentYear && em.e >= currentYear) {
        placed.push([mercX(em.lng), mercY(em.lat)])
      }
    }
    // Rome/Byzantium name themselves from the territory layer (not in the
    // empires manifest) — shared anchors (imperialAnchors.ts). Vast-tier
    // names run ~200px wide: claim a spread, not a point (Venusia printed
    // through the tail of ROMAN EMPIRE)
    for (const [alat, alng] of imperialAnchors(currentYear)) {
      for (const dx of [-99, 0, 99]) {
        placed.push([mercX(alng) + dx, mercY(alat)])
      }
    }
    for (const { at } of storyMarks) placed.push([mercX(at[1]), mercY(at[0])])
    // labeled cities are obstacles too — Alsium was printing straight
    // through 'Rome'
    for (const [x, y] of cityLabels.values()) placed.push([x, y])
    const out = new Set<string>()
    for (const p of candidates) {
      const x = mercX(p.lng)
      const y = mercY(p.lat)
      if (placed.some(([px, py]) => Math.abs(px - x) < 84 && Math.abs(py - y) < 18)) continue
      placed.push([x, y])
      out.add(p.id)
    }
    return out
  }, [visible, zoom, currentYear, cityLabels, storyMarks])

  // what the names of mountains and islands must leave room for
  const taken = useMemo(() => {
    const { x, y } = labelProjector(zoom)
    const out: Array<[x: number, y: number, half: number]> = [...cityLabels.values()]
    for (const p of visible)
      if (minorLabelIds.has(p.id)) out.push([x(p.lng), y(p.lat) - 9, p.name.length * 3])
    for (const { at, name } of storyMarks) out.push([x(at[1]), y(at[0]), name.length * 4 + 12])
    const imperial = imperialNameAnchors(currentYear)
    for (const at of Object.values(imperial)) if (at) out.push([x(at[1]), y(at[0]), 130])
    return out
  }, [cityLabels, minorLabelIds, visible, storyMarks, currentYear, zoom])

  // --- imperative marker management (diff against previous visible set) ---
  const markersRef = useRef(new Map<string, MarkerEntry>())

  useEffect(() => {
    const entries = markersRef.current
    const nextIds = new Set<string>()

    for (const p of visible) {
      nextIds.add(p.id)

      const size = showCities ? sizeAt(p, currentYear) : null
      const drawnAsCity =
        showCities && (isCapital(p, currentYear) || (size != null && size >= drawnFrom(zoom)))
      const name = displayName(p, currentYear)

      let color: string
      let radius: number
      let weight: number
      const isGazetteer = !drawnAsCity && p.dare?.type == null
      if (drawnAsCity) {
        color = '#f59e0b'
        radius = popRadius(size ?? 0)
        weight = 1
      } else {
        const style = getSettlementStyle(
          p.dare?.type ?? (p.minor ? 12 : 11),
          p.dare?.major ?? false,
          zoom,
        )
        color = style.color
        radius = isGazetteer ? Math.max(1.5, style.radius - 1) : style.radius
        weight = 0.5
      }

      const strokeColor = drawnAsCity ? '#fcd34d' : color
      const fillOpacity = isGazetteer ? 0.45 : 0.8
      const style: L.CircleMarkerOptions = p.within
        ? approximateStyle(color)
        : { color: strokeColor, fillColor: color, fillOpacity, weight }

      const isCity = cityLabels.has(p.id)
      const hasLabel = isCity || minorLabelIds.has(p.id)
      const tooltipKey = hasLabel ? `${name}|${isCity ? 'c' : 'm'}` : null

      const hoverKey = hasLabel ? null : `hover:${name}`
      const effectiveKey = tooltipKey ?? hoverKey

      const existing = entries.get(p.id)
      if (existing) {
        existing.marker.setRadius(radius + (p.within ? 1 : 0))
        existing.marker.setStyle(style)
        if (effectiveKey !== existing.tooltipKey) {
          if (existing.tooltipKey != null) existing.marker.unbindTooltip()
          if (hasLabel) {
            existing.marker.bindTooltip(esc(name), {
              permanent: true,
              direction: 'top',
              className: isCity ? 'city-label' : 'city-label city-label--minor',
              offset: [0, -radius - 1],
            })
          } else {
            existing.marker.bindTooltip(esc(name), {
              direction: 'top',
              offset: [0, -radius],
              className: 'name-tooltip',
            })
          }
          existing.tooltipKey = effectiveKey
        }
      } else {
        const marker = L.circleMarker([p.lat, p.lng], {
          radius: radius + (p.within ? 1 : 0),
          ...style,
          bubblingMouseEvents: false,
        })
        marker.on('click', () => openPopupRef.current(p))
        if (hasLabel) {
          marker.bindTooltip(esc(name), {
            permanent: true,
            direction: 'top',
            className: isCity ? 'city-label' : 'city-label city-label--minor',
            offset: [0, -radius - 1],
          })
        } else {
          marker.bindTooltip(esc(name), {
            direction: 'top',
            offset: [0, -radius],
            className: 'name-tooltip',
          })
        }
        marker.addTo(map)
        entries.set(p.id, { marker, tooltipKey: effectiveKey })
      }
      keepOnTop(entries.get(p.id)!.marker, isCity)
    }

    for (const [id, entry] of entries) {
      if (!nextIds.has(id)) {
        keepOnTop(entry.marker, false)
        entry.marker.remove()
        entries.delete(id)
      }
    }
    raiseCities()
  }, [visible, minorLabelIds, cityLabels, currentYear, showCities, zoom, map])

  useEffect(() => {
    const entries = markersRef.current
    return () => {
      for (const entry of entries.values()) {
        keepOnTop(entry.marker, false)
        entry.marker.remove()
      }
      entries.clear()
    }
  }, [])

  return plan ? null : <NatureNames places={data} taken={taken} onOpen={openPopup} />
}
