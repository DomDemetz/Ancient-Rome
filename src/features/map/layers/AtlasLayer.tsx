import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import type { AtlasEntity } from '@/data/entities/atlas'
import type { DatasetConfig } from '@/data/datasetRegistry'
import { useMapViewport } from '@/hooks/useMapViewport'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { appendCrossRefTooltip, appendWikiTooltip, buildPopup, esc } from '@/lib/wiki-popup'
import { useEntityKnowledge } from '@/hooks/useEntityKnowledge'
import { formatYear } from '@/lib/geo'
import { approximateNote, approximateStyle } from './approximate'
import { raiseCities } from './lineOrder'
import { inWindow } from './temporal'
import { sampleSites } from './siteSampling'

/**
 * THE point-entity renderer (unified rework, 2026-07-10). One instance per
 * atlas kind toggle; every dot is a row of the canonical entity table, so a
 * real-world site appears exactly once. One popup path through the
 * knowledge store: vici survey points get the same depth as everything
 * else the moment knowledge exists for their entity.
 *
 * A toggle is explicit intent — someone who turns on Watchtowers must SEE
 * watchtowers at the current view (most kinds have no knowledge tier; a
 * z8 gate made their toggles look dead from the default z5). Density is
 * handled by viewport sampling, not zoom gates; only unnamed survey
 * texture still waits for street level.
 */
const TIER_MIN_ZOOM: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 10 }

function labelKind(raw: string): string {
  return raw.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

interface AtlasLayerProps {
  data: AtlasEntity[]
  config: DatasetConfig
}

/** provenance codes stamped at emit (build-entity-atlas.py) */
const SOURCE_LABELS: Record<string, string> = {
  v: 'vici.org',
  p: 'Pleiades',
  d: 'DARE',
  w: 'Wikidata',
  a: 'Ancient Ports',
  o: 'DARMC/OxREP',
  m: 'OxREP',
  r: 'Amphitheatre DB',
  h: 'our own list, place approximate',
  u: 'curated',
}

export function AtlasLayer({ data, config }: AtlasLayerProps) {
  const map = useMap()
  const { zoom, bounds } = useMapViewport()
  // knowledge loads on the first popup, not with the dots; the open popup
  // refreshes in place when it lands (effect below)
  const [wantKnowledge, setWantKnowledge] = useState(false)
  const knowledge = useEntityKnowledge(wantKnowledge)
  const popupRef = useRef<L.Popup | null>(null)
  const currentYear = useTimelineStore((s) => s.currentYear)

  const visible = useMemo(() => {
    if (zoom < config.minZoom) return []

    const s = bounds.getSouth(),
      n = bounds.getNorth(),
      w = bounds.getWest(),
      e2 = bounds.getEast()
    let filtered = data.filter((e) => {
      if (zoom < Math.max(config.minZoom, TIER_MIN_ZOOM[e.t])) return false
      // THE temporal policy (layers/temporal.ts): absent dates = unknown,
      // undated archaeology rides with its zoom tier
      if (!inWindow(e.s ?? e.f, e.e ?? e.u, currentYear)) return false
      return e.la >= s && e.la <= n && e.lo >= w && e.lo <= e2
    })

    if (filtered.length > (config.maxSample ?? 500)) filtered = sampleSites(filtered, zoom)

    return filtered
  }, [data, zoom, bounds, currentYear, config.minZoom, config.maxSample])

  const openPopup = useCallback(
    (e: AtlasEntity) => {
      // ONE display contract (buildPopup slots) — content varies, structure never
      const title = e.n || labelKind(e.k)
      const sub: string[] = []
      if (e.k && e.k !== 'other') sub.push(labelKind(e.k))
      if (e.st && e.st !== 'unknown' && e.st !== e.k) sub.push(labelKind(e.st))
      const details: string[] = []
      if (e.s != null && e.s !== 0) {
        details.push(
          e.e != null && e.e !== 0 && e.e !== e.s
            ? `${formatYear(e.s)} – ${formatYear(e.e)}`
            : formatYear(e.s),
        )
      }
      if (e.w) details.push(approximateNote(e.w))
      // ONE knowledge lookup (useEntityKnowledge) — no keyspace branching here
      const { entry: kEntry, layerName, key: kKey } = knowledge.resolve(e.i, e.d)
      let bodyHtml: string | undefined
      if (kEntry?.extract) {
        bodyHtml = appendWikiTooltip('', kKey, { [kKey]: kEntry }, layerName, undefined, {
          noBadge: true,
        })
      } else if (kEntry?.crossRef) {
        bodyHtml = appendCrossRefTooltip('', kEntry.crossRef, { crKey: kKey }, { noBadge: true })
      }
      const html = buildPopup({
        title,
        sub: sub.join(' · '),
        details,
        source: e.p
          ? [...e.p]
              .map((c) => SOURCE_LABELS[c])
              .filter(Boolean)
              .join(' · ')
          : undefined,
        bodyHtml,
        // EVERY dot opens a panel — at minimum title/kind/dates + provenance
        readMore: {
          id: kKey,
          layer: kEntry?.crossRef && !kEntry?.extract ? 'crossref' : layerName,
        },
      })
      if (!popupRef.current) {
        popupRef.current = L.popup({ offset: [0, -4], closeButton: false })
      }
      popupRef.current.setLatLng([e.la, e.lo]).setContent(`<span>${html}</span>`).openOn(map)
      openEntityRef.current = e
    },
    [knowledge, map],
  )
  const openEntityRef = useRef<AtlasEntity | null>(null)
  const openPopupRef = useRef(openPopup)
  useEffect(() => {
    openPopupRef.current = openPopup
    // knowledge streams in after a click (first popup, minor-node tier): refresh the
    // open popup in place instead of making the visitor click again
    const e = openEntityRef.current
    if (e && popupRef.current?.isOpen()) openPopup(e)
  }, [openPopup])

  // Diffed against what is on the map: a pan or a year keeps most dots, and
  // tearing down five hundred to put four hundred and ninety back made it stutter
  const markersRef = useRef(new Map<string, L.CircleMarker>())
  const lookRef = useRef('')

  useEffect(() => {
    const markers = markersRef.current
    // grow with zoom: a 2px dot is a ~4px hit target (the Pompeii lesson)
    const baseRadius = zoom >= 14 ? 5 : zoom >= 11 ? 4 : zoom >= 8 ? 3.5 : zoom >= 6 ? 3 : 2
    const look = `${baseRadius} ${config.color} ${config.fillColor}`
    const wanted = new Set(visible.map((e) => e.i))
    for (const [id, m] of markers) {
      if (look === lookRef.current && wanted.has(id)) continue
      m.remove()
      markers.delete(id)
    }
    lookRef.current = look

    for (const e of visible) {
      if (markers.has(e.i)) continue
      // texture dots recede; knowledge dots read as clickable
      const radius = e.t === 3 ? baseRadius - 1 : baseRadius
      const marker = L.circleMarker([e.la, e.lo], {
        radius,
        color: e.t === 1 ? config.color : 'transparent',
        weight: e.t === 1 ? 1 : 0,
        fillColor: config.fillColor,
        fillOpacity: e.t === 3 ? 0.45 : 0.7,
        ...(e.w && approximateStyle(config.color)),
        bubblingMouseEvents: false,
      })
      if (e.n) {
        marker.bindTooltip(esc(e.n), {
          direction: 'top',
          offset: [0, -baseRadius],
          className: 'name-tooltip',
        })
      }
      marker.on('mouseover', () => marker.setRadius(baseRadius + 2))
      marker.on('mouseout', () => marker.setRadius(radius))
      marker.on('click', () => {
        setWantKnowledge(true)
        openPopupRef.current(e)
      })
      marker.addTo(map)
      markers.set(e.i, marker)
    }
    raiseCities()
  }, [visible, zoom, map, config.color, config.fillColor])

  useEffect(() => {
    const markers = markersRef.current
    return () => {
      for (const m of markers.values()) m.remove()
      markers.clear()
    }
  }, [])

  return null
}
