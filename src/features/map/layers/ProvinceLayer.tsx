import { GeoJSON, Marker } from 'react-leaflet'
import type { FeatureCollection, Feature, Geometry } from 'geojson'
import type { PathOptions } from 'leaflet'
import L from 'leaflet'
import { buildPopup, esc } from '@/lib/wiki-popup'
import { filterWithSignature } from '@/lib/feature-signature'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { inWindow } from './temporal'
import { labelProjector } from './labelCollision'
import { imperialAnchors } from './imperialAnchors'
import { useMapViewport } from '@/hooks/useMapViewport'
import { useMemo, useCallback, useRef } from 'react'
import type { ProvinceLabel, ProvinceChange } from '@/data/dare'

interface ProvinceLayerProps {
  data: FeatureCollection
  labels?: ProvinceLabel[]
  changes?: ProvinceChange[]
  senatorialProvinces?: FeatureCollection | null
}

const PROVINCE_STYLE: PathOptions = {
  color: '#a08cd6',
  weight: 2,
  opacity: 0.9,
  fillColor: '#8e7cc3',
  fillOpacity: 0.15,
  dashArray: '5 3',
  pane: 'basePolygons',
}

const SELECTED_STYLE: PathOptions = {
  color: '#b89aef',
  weight: 3,
  opacity: 1,
  fillColor: '#8e7cc3',
  fillOpacity: 0.3,
  pane: 'basePolygons',
  dashArray: undefined,
}

// Senatorial provinces: governed by the Senate (lighter, distinct color)
const SENATORIAL_STYLE: PathOptions = {
  color: '#e0c04a',
  weight: 2,
  opacity: 0.85,
  fillColor: '#d4af37',
  fillOpacity: 0.18,
  pane: 'basePolygons',
  dashArray: '3 3',
}

// Stable style references so react-leaflet doesn't re-apply setStyle every
// render — which would otherwise clobber a clicked province's selected style.
const provinceStyle = () => PROVINCE_STYLE
const senatorialStyle = () => SENATORIAL_STYLE

function createLabelIcon(name: string): L.DivIcon {
  return L.divIcon({
    className: 'province-label-wrap',
    html: `<div class="province-label">${esc(name)}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

/** How large a shape is, roughly: the box around it. */
function extent(g: Geometry): number {
  if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') return 0
  const points = (g.coordinates as unknown[]).flat(g.type === 'Polygon' ? 1 : 2) as number[][]
  const side = (i: number) => {
    const v = points.map((p) => p[i])
    return v.reduce((a, b) => Math.max(a, b)) - v.reduce((a, b) => Math.min(a, b))
  }
  return side(0) * side(1)
}

function onEachSenatorial(feature: Feature, layer: L.Layer) {
  const name = feature.properties?.name
  if (name) {
    ;(layer as L.Path).bindPopup(buildPopup({ title: `${name} (Senatorial)` }))
  }
}

export function ProvinceLayer({ data, labels, changes, senatorialProvinces }: ProvinceLayerProps) {
  const currentYear = useTimelineStore((s) => s.currentYear)
  const selectedRef = useRef<L.Path | null>(null)

  const { filtered, sig } = useMemo(() => {
    const { features, sig } = filterWithSignature(data.features, (f) => {
      const { startYear, endYear } = f.properties || {}
      if (!inWindow(startYear, endYear, currentYear)) return false
      return true
    })
    return { filtered: { ...data, features }, sig }
  }, [data, currentYear])

  // Show senatorial provinces only during the Principate (27 BC - 284 AD)
  const showSenatorial = senatorialProvinces && currentYear >= -27 && currentYear <= 284

  // Compute labels including province reorganizations
  const allLabels = useMemo(() => {
    const baseLabels = (labels || []).filter((l) => {
      if (l.startYear !== 0 && l.startYear > currentYear) return false
      if (l.endYear !== 0 && l.endYear < currentYear) return false
      return true
    })

    if (!changes || changes.length === 0) return baseLabels

    // Death-dates come from the province features themselves, so split-derived
    // labels die when their province does (they were hardcoded to 476 and
    // never filtered — names lingered on the map after provinces fell).
    const featureEnd = new Map<string, number>()
    for (const f of data.features) {
      const p = f.properties || {}
      if (p.name) featureEnd.set(p.name as string, (p.endYear as number) ?? 0)
    }

    const reorganized = new Set<string>()
    const extraLabels: ProvinceLabel[] = []

    for (const change of changes) {
      if (change.splitYear <= currentYear) {
        reorganized.add(change.originalName)
        for (const np of change.newProvinces) {
          const end = featureEnd.get(np.name) ?? featureEnd.get(change.originalName) ?? 476
          if (end !== 0 && end < currentYear) continue
          extraLabels.push({
            name: np.name,
            lat: np.labelLat,
            lng: np.labelLng,
            startYear: change.splitYear,
            endYear: end,
          })
        }
      }
    }

    const filteredBase = baseLabels.filter((l) => !reorganized.has(l.name))
    // a split label supersedes a base label of the same name (no doubles)
    const extraNames = new Set(extraLabels.map((l) => l.name))
    return [...filteredBase.filter((l) => !extraNames.has(l.name)), ...extraLabels]
  }, [labels, changes, currentYear, data])

  // Diocletian's hundred provinces cannot all be named on a map of the empire:
  // the larger one goes first, a name that would touch another waits for the
  // next zoom.
  const { zoom } = useMapViewport()
  const shownLabels = useMemo(() => {
    const size = new Map<string, number>()
    for (const f of data.features) {
      size.set(f.properties?.name, extent(f.geometry))
    }
    const { x, y } = labelProjector(zoom)
    const taken = imperialAnchors(currentYear).map(([lat, lng]) => [x(lng), y(lat), 130])
    return [...allLabels]
      .sort((a, b) => (size.get(b.name) ?? 0) - (size.get(a.name) ?? 0))
      .filter((l) => {
        const [px, py, half] = [x(l.lng), y(l.lat), l.name.length * 4.4]
        if (taken.some(([tx, ty, th]) => Math.abs(tx - px) < th + half && Math.abs(ty - py) < 16))
          return false
        taken.push([px, py, half])
        return true
      })
  }, [allLabels, data, zoom, currentYear])

  const onEachProvince = useCallback((feature: Feature, layer: L.Layer) => {
    const path = layer as L.Path
    const { name, diocese, period, source } = feature.properties ?? {}
    if (name) {
      path.bindPopup(
        buildPopup({
          title: name,
          sub: diocese ? `Province · Diocese of ${diocese}` : 'Province',
          details: period ? [`Organization as of ${period}`] : undefined,
          source: source === 'DARMC' ? 'DARMC / Mapping Past Societies' : undefined,
        }),
      )
    }
    path.on('click', () => {
      if (selectedRef.current && selectedRef.current !== path) {
        selectedRef.current.setStyle(PROVINCE_STYLE)
      }
      if (selectedRef.current === path) {
        path.setStyle(PROVINCE_STYLE)
        selectedRef.current = null
      } else {
        path.setStyle(SELECTED_STYLE)
        selectedRef.current = path
      }
    })
  }, [])

  return (
    <>
      <GeoJSON
        key={`provinces-${sig}`}
        data={filtered}
        pane="basePolygons"
        bubblingMouseEvents
        style={provinceStyle}
        onEachFeature={onEachProvince}
      />
      {/* Senatorial province overlay (27 BC - 284 AD) — data is not
          year-filtered, so a static key avoids needless remounts. */}
      {showSenatorial && (
        <GeoJSON
          key="senatorial"
          data={senatorialProvinces}
          pane="basePolygons"
          bubblingMouseEvents
          style={senatorialStyle}
          onEachFeature={onEachSenatorial}
        />
      )}
      {shownLabels.map((label) => (
        <Marker
          key={`${label.name}-${label.lat}`}
          position={[label.lat, label.lng]}
          icon={createLabelIcon(label.name)}
          interactive={false}
        />
      ))}
    </>
  )
}
