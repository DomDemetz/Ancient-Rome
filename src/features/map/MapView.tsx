import { X } from 'lucide-react'
import { settleNames } from './steadyZoom'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useShallow } from 'zustand/shallow'
import { MapContainer, useMap } from 'react-leaflet'
import L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import { loadTerritories } from '@/data'
import type { TerritorySnapshot } from '@/types'
import { ALL_LAYER_KEYS, useMapLayerStore, getPersistedLayers } from '@/stores/useMapLayerStore'
import { TerritoryLayer } from './layers/TerritoryLayer'
import { EmpiresLayer } from './layers/EmpiresLayer'
import { CityPlanLayer } from './layers/CityPlanLayer'
import { SeaLabels } from './layers/SeaLabels'
import { MonumentLabels } from './overlays/MonumentLabels'
import { StoryMarks } from './overlays/StoryMarks'
import { Graticule } from './overlays/Graticule'
import { Ruler } from './overlays/Ruler'
import { RoadLayer } from './layers/RoadLayer'
import { PlacesLayer } from './layers/PlacesLayer'
import { LimesLayer } from './layers/LimesLayer'
import { IslamicConquestsLayer } from './layers/IslamicConquestsLayer'
import { PresenceLayer } from './layers/PresenceLayer'
import { ProvinceLayer } from './layers/ProvinceLayer'
import { FortificationLayer } from './layers/FortificationLayer'
import { WaterLayer } from './layers/WaterLayer'
import { BattleLayer } from './layers/BattleLayer'
import { LegionDeploymentLayer } from './layers/LegionDeploymentLayer'
import { AqueductLayer } from './layers/AqueductLayer'
import { TradeNetworkLayer } from './layers/TradeNetworkLayer'
import { EpigraphyLayer } from './layers/EpigraphyLayer'
import { NotablePeopleLayer } from './layers/NotablePeopleLayer'
import { AtlasLayer } from './layers/AtlasLayer'
import { DATASET_REGISTRY } from '@/data/datasetRegistry'
import { BASE_SOURCES, type AttributionKey } from '@/lib/attribution'
import { GROUND } from './ground/palette'
import { LandGround } from './ground/LandGround'
import { WaterGround } from './ground/WaterGround'
import { MapControls } from './MapControls'
import { SitesLegend } from './controls/SettlementLegend'
import { ScaleLegend } from './controls/ScaleLegend'
import { EmperorBanner } from './controls/EmperorBanner'
import { StatsOverlay } from './controls/StatsOverlay'
import { Chronicle, ChronicleRing } from '@/features/timeline/Chronicle'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { coveredNow, LAYERS_WIDTH, usePage } from '@/features/shell/room'
import { centerFor, reveal, seenMiddle } from './seen'
import { sizeIn, stateKey } from '@/data/empires/record'
import { usePlaceNode } from '@/hooks/usePlaceNode'
import { useSliced } from '@/hooks/useSliced'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useMapNavStore, viewFromParams } from '@/stores/useMapNavStore'
import { useUIStore } from '@/stores/useUIStore'

/** Listens for flyTo requests from the global nav store and highlights the target */
function MapNavHandler() {
  const map = useMap()
  const pendingFlyTo = useMapNavStore((s) => s.pendingFlyTo)
  const clearFlyTo = useMapNavStore((s) => s.clearFlyTo)
  const setMapView = useMapNavStore((s) => s.setMapView)
  const page = usePage()
  const layersOpen = useUIStore((s) => s.layersPanelOpen)
  const sheet = useUIStore((s) => s.sheet)
  const isMobile = useUIStore((s) => s.isMobile)

  // the view that is told (to a link, to a story's end) is the one people see,
  // so an opening page changes it as much as a drag does
  useEffect(() => {
    const handler = () => {
      const c = seenMiddle(map)
      setMapView(c.lat, c.lng, map.getZoom())
    }
    map.on('moveend', handler)
    handler()
    return () => {
      map.off('moveend', handler)
    }
  }, [map, setMapView, page, layersOpen, sheet])

  // a card on the map opens clear of the pages, the search and the buttons
  useEffect(() => {
    const { left, right, bottom } = coveredNow()
    L.Popup.mergeOptions({
      autoPanPaddingTopLeft: [left + 16, isMobile ? 188 : 76],
      autoPanPaddingBottomRight: [right + 16, bottom + 24],
    })
  }, [page, layersOpen, sheet, isMobile])

  // Attribution anchors are raw HTML from composed strings — stamp
  // target=_blank at click time so credits never navigate the app away
  useEffect(() => {
    const container = map.getContainer()
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('.leaflet-control-attribution a')
      if (a instanceof HTMLAnchorElement) {
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
      }
    }
    container.addEventListener('click', onClick, true)
    return () => container.removeEventListener('click', onClick, true)
  }, [map])

  // Highlight cleanup lives in a ref, NOT in the effect's return: clearFlyTo()
  // below nulls pendingFlyTo and re-runs the effect, so a returned cleanup
  // would cancel the highlight timer before the ring ever appears.
  const highlightCleanup = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!pendingFlyTo) return

    const { lat, lng } = pendingFlyTo
    const zoom = pendingFlyTo.zoom ?? 9
    // A fly moves the map by shifting its pixel origin, and only a 'zoom'
    // event tells name labels (permanent tooltips) to follow. Leaflet fires
    // one whenever a frame's zoom differs from the last — but a same-zoom fly
    // whose mid-flight frames are starved (a shared link flying while the
    // first data loads, a background tab) jumps from first frame to last at
    // an unchanged zoom: no 'zoom' fires, and city names stayed where the map
    // USED to be centred. Send it ourselves, for that case only.
    const sameZoom = zoom === map.getZoom()
    map.flyTo(centerFor(lat, lng, zoom), zoom, { duration: 1.2 })
    // registered after flyTo: starting a fly can itself end a running pan
    if (sameZoom) map.once('moveend', () => map.fire('zoom'))
    clearFlyTo()

    // Remove any highlight still pending from a previous search
    highlightCleanup.current?.()

    if (!pendingFlyTo.mark) return

    // Add a ring around the target after the fly animation. 8s, not 4:
    // arrivals read the record panel first, and the ring was gone before
    // their eyes came back to the map.
    let ring: L.CircleMarker | undefined
    let removeTimer: ReturnType<typeof setTimeout> | undefined
    const timer = setTimeout(() => {
      ring = L.circleMarker([lat, lng], {
        radius: 14,
        color: '#f5ebdc',
        weight: 2.5,
        fill: false,
        interactive: false,
      }).addTo(map)

      removeTimer = setTimeout(() => ring?.remove(), 8000)
    }, 1200)

    highlightCleanup.current = () => {
      clearTimeout(timer)
      if (removeTimer) clearTimeout(removeTimer)
      ring?.remove()
    }
  }, [pendingFlyTo, map, clearFlyTo])

  // Remove the highlight if the map unmounts (e.g. lens switch)
  useEffect(() => () => highlightCleanup.current?.(), [])

  return null
}

/** The open record's place wears a ring. Its popup has done its work and goes. */
function OpenRecord({ linked }: { linked: { id: string | null; year: boolean } }) {
  const map = useMap()
  const id = useFeatureDetailStore((s) => s.featureId)
  const told = useFeatureDetailStore((s) => s.featureFallback?.at)
  const place = usePlaceNode(id ?? '')
  const layer = useFeatureDetailStore((s) => s.featureLayer)
  const site = useSliced('sites', id?.includes(':') ? id : null)
  const state = useSliced('states', id && layer === 'empires' ? stateKey(id) : null)
  // a link only names the record: the place itself knows where it is
  const at = useMemo((): [number, number] | undefined => {
    if (told) return told
    if (place) return [place.lat, place.lng]
    return site?.la === undefined || site.lo === undefined ? undefined : [site.la, site.lo]
  }, [told, place, site])

  // and if it names nothing else, the map goes there, into a year that has it
  const wanted = useRef(linked.id)
  useEffect(() => {
    if (wanted.current !== id) wanted.current = null
    const to = at ?? state?.l
    if (!wanted.current || !to) return
    wanted.current = null
    useMapNavStore.getState().flyTo(to[0], to[1], state ? 4 : place ? 8 : 11)
    if (linked.year) return
    const { currentYear, setYear } = useTimelineStore.getState()
    if (state && !sizeIn(state.z, currentYear))
      return setYear(state.z.reduce((a, b) => (b[2] > a[2] ? b : a))[0])
    const first = place?.startYear || site?.s
    const last = place?.endYear || site?.e
    if (first && currentYear < first) setYear(first)
    else if (last && currentYear > last) setYear(last)
  }, [id, at, place, site, state, linked])

  useEffect(() => {
    if (!id) return
    const popup = (map as unknown as { _popup?: L.Popup })._popup
    const fromPopup = popup?.isOpen() ? popup.getLatLng() : undefined
    map.closePopup()
    const where = at ? L.latLng(at) : fromPopup
    if (!where) return
    if (!at) reveal(map, where)
    const ring = L.circleMarker(where, {
      radius: 14,
      color: '#f5ebdc',
      weight: 2.5,
      fill: false,
      interactive: false,
    }).addTo(map)
    return () => {
      ring.remove()
    }
  }, [id, at, map])
  return null
}

/** Create custom panes for base polygons below the default overlayPane (z-index 400) */
function BasePane() {
  const map = useMap()
  useEffect(() => {
    // Territory fills live in their own pane held at a fixed group opacity, so
    // the opaque fills composite to translucency once — overlapping era
    // snapshots (during a cross-fade) never darken or wash out.
    if (!map.getPane('empiresFill')) {
      // World polities live beneath Rome's own territory
      const pane = map.createPane('empiresFill')
      pane.style.zIndex = '235'
      pane.style.opacity = '0.55'
    }
    if (!map.getPane('territoryFill')) {
      const pane = map.createPane('territoryFill')
      pane.style.zIndex = '240'
      pane.style.opacity = '0.55'
    }
    if (!map.getPane('basePolygons')) {
      const pane = map.createPane('basePolygons')
      pane.style.zIndex = '250'
    }
    if (!map.getPane('graticule')) {
      // measurement grid: over the political fills, under every road and dot
      const pane = map.createPane('graticule')
      pane.style.zIndex = '260'
      pane.style.pointerEvents = 'none'
    }
    if (!map.getPane('ruler')) {
      // the measuring line rides above every dot and label
      const pane = map.createPane('ruler')
      pane.style.zIndex = '620'
      pane.style.pointerEvents = 'none'
    }

    // At city zooms the political wash stops informing (one polity fills the
    // whole viewport) and starts hiding the terrain, monuments, and street-
    // level texture — ease it back from atlas strength to a tint. Kept above
    // zero so the fill still veils the modern urban footprint baked into the
    // raster tiles.
    const FULL = 0.55
    const TINT = 0.3
    for (const name of ['empiresFill', 'territoryFill']) {
      const pane = map.getPane(name)
      if (pane) pane.style.transition = 'opacity 400ms ease'
    }
    const applyZoomFade = (z = map.getZoom()) => {
      // 0.55 flat through z7, linear ramp down, 0.3 floor from z10
      const t = Math.min(1, Math.max(0, (z - 7) / 3))
      const opacity = String(FULL - (FULL - TINT) * t)
      for (const name of ['empiresFill', 'territoryFill']) {
        const pane = map.getPane(name)
        if (pane) pane.style.opacity = opacity
      }
    }
    applyZoomFade()
    const during = (e: L.ZoomAnimEvent) => applyZoomFade(e.zoom)
    const after = () => applyZoomFade()
    map.on('zoomanim', during)
    map.on('zoomend', after)
    return () => {
      map.off('zoomanim', during)
      map.off('zoomend', after)
    }
  }, [map])
  return null
}

/** Names keep out of each other's way while the map zooms. */
function SettleNames() {
  const map = useMap()
  useEffect(() => settleNames(map), [map])
  return null
}

/** Leaflet only watches the window; the layer panel resizes the map alone. */
function FitContainer() {
  const map = useMap()
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }))
    ro.observe(map.getContainer())
    return () => ro.disconnect()
  }, [map])
  return null
}

/** Toast notification for layer load errors — auto-dismisses after 4s */
function LayerErrorToast() {
  const loadError = useMapLayerStore((s) => s.loadError)
  const dismissError = useMapLayerStore((s) => s.dismissError)

  useEffect(() => {
    if (!loadError) return
    const timer = setTimeout(dismissError, 4000)
    return () => clearTimeout(timer)
  }, [loadError, dismissError])

  if (!loadError) return null

  return (
    <div
      role="alert"
      className="absolute bottom-8 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-porphyry py-2 pr-2 pl-4 text-sm text-ivory shadow-lift"
    >
      {loadError}
      <button
        onClick={dismissError}
        aria-label="Dismiss"
        className="flex size-8 items-center justify-center rounded-lg text-ivory-dim hover:bg-porphyry-soft hover:text-ivory"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

/** The first view: the empire from Spain to Syria; on a phone its heart. */
const FIRST_VIEW = { lat: 40.4, lng: 14.5, zoom: 5 }
const FIRST_VIEW_PHONE = { lat: 41.2, lng: 13.5, zoom: 4 }
/** Calm enough to be read at a glance; closer in, the settlements join. */
const FIRST_LAYERS = ['showRoads', 'showCities', 'showSettlements']

// Fat-finger pass (phones only). Two problems with canvas hit-testing:
// 1) taps a few px off a small dot miss it — widen every hit-test by 8px;
// 2) Leaflet fires the LAST-DRAWN hit, and road layers remount (redraw) on
//    every timeline change, landing above the dots — so tapping Rome's dot
//    opened a ROAD popup. Patch _onClick to prefer circle markers over
//    line hits. Private API (leaflet 1.9 is frozen); revisit on upgrade.
if (L.Browser.mobile) {
  L.Canvas.prototype.options.tolerance = 8
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const proto = L.Canvas.prototype as any
  const origOnClick = proto._onClick
  proto._onClick = function (e: MouseEvent) {
    const point = this._map.mouseEventToLayerPoint(e)
    let dot: any = null
    for (let order = this._drawFirst; order; order = order.next) {
      const layer = order.layer
      if (
        layer instanceof L.CircleMarker &&
        layer.options.interactive &&
        (layer as any)._containsPoint(point) &&
        !this._map._draggableMoved(layer)
      ) {
        dot = layer
      }
    }
    if (dot) this._fireEvent([dot], e)
    else origOnClick.call(this, e)
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

const BASE_ATTRIBUTION =
  'Ancient coast, lakes, rivers: <a href="https://github.com/AWMC/geodata">AWMC</a> (ODbL), <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>' +
  ' | Relief: <a href="https://mapterhorn.com/attribution">Mapterhorn</a>, <a href="https://www.naturalearthdata.com">Natural Earth</a>' +
  ' | Places: <a href="https://pleiades.stoa.org">Pleiades</a> (CC BY), <a href="https://vici.org">Vici.org</a> (CC BY-SA), <a href="https://www.wikidata.org">Wikidata</a> (CC0)'

/** Credits are layer-dependent (DARE/ORBIS/... join as layers toggle). */
function Attribution({ html }: { html: string }) {
  const map = useMap()
  useEffect(() => {
    map.attributionControl?.addAttribution(html)
    return () => {
      map.attributionControl?.removeAttribution(html)
    }
  }, [map, html])
  return null
}

export function MapView() {
  const showTerritories = useUIStore((s) => s.showTerritories)
  // lazy: 3.8 MB that first paint shouldn't wait for
  const [territories, setTerritories] = useState<TerritorySnapshot[] | null>(null)
  useEffect(() => {
    loadTerritories().then(setTerritories)
  }, [])
  const mapRef = useRef<LeafletMap | null>(null)
  const showGraticule = useUIStore((s) => s.showGraticule)
  const rulerActive = useUIStore((s) => s.rulerActive)
  const isMobile = useUIStore((s) => s.isMobile)
  const layersOpen = useUIStore((s) => s.layersPanelOpen)
  const page = usePage()
  useUIStore((s) => s.sheet)
  const { left, bottom: underSheet } = coveredNow()
  // where a shared link points; the URL also remembers the view across lenses
  const [start] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const asked = viewFromParams(params)
    const { lat, lng, zoom } = asked ?? (isMobile ? FIRST_VIEW_PHONE : FIRST_VIEW)
    // a record without a view: the map will look for it (OpenRecord)
    const id = asked ? null : useFeatureDetailStore.getState().featureId
    const linked = { id, year: params.has('year') }
    return { center: centerFor(lat, lng, zoom), zoom, linked }
  })

  const initRef = useRef(false)
  const { setYear } = useTimelineStore()
  // How far the detailed layers run. The temporally-enriched networks (roads and
  // ORBIS trade) and the settlement data genuinely persist past 476 — settlements
  // to ~800, and ~60% of road/trade segments never decline. So run the full detail
  // through the settlement horizon (~800, Charlemagne's coronation — where the
  // archaeological data finally runs out); past that, territory, emperors and
  // battles carry the story. Boolean selector → re-renders only on threshold cross.
  const detailEra = useTimelineStore((s) => s.currentYear <= 800)
  useEffect(() => {
    if (initRef.current) return
    initRef.current = true
    const params = new URLSearchParams(window.location.search)
    // Skip if story param in URL
    if (params.has('story')) return
    // A shared link carries its scene: ?layers=empires,cities (+ ?ds=temples)
    // overrides the visitor's own persisted set — the sender's 1223 world
    // mosaic must not open as the recipient's Roman-roads default.
    if (params.has('layers')) {
      const wanted = new Set(
        (params.get('layers') ?? '')
          .split(',')
          .filter(Boolean)
          .map((n) => `show${n.charAt(0).toUpperCase()}${n.slice(1)}`),
      )
      // names arrive lowercased — match case-insensitively against real keys
      const byLower = new Map(ALL_LAYER_KEYS.map((k) => [k.toLowerCase(), k]))
      const keys = [...wanted]
        .map((k) => byLower.get(k.toLowerCase()))
        .filter((k): k is (typeof ALL_LAYER_KEYS)[number] => k != null)
      useMapLayerStore.getState().setLayers(keys)
      for (const id of (params.get('ds') ?? '').split(',').filter(Boolean)) {
        const st = useMapLayerStore.getState().datasetState[id]
        if (st && !st.show) useMapLayerStore.getState().toggleDataset(id)
      }
    } else {
      // A returning visitor gets their own layer selection back.
      const saved = getPersistedLayers()
      if (saved && saved.length > 0) {
        useMapLayerStore.getState().setLayers(saved)
      } else {
        useMapLayerStore.getState().setLayers(FIRST_LAYERS)
      }
    }
    // Don't clobber a shared/deep-linked year — useURLSync restores it.
    // 117: the empire at its largest
    if (!params.has('year')) setYear(117)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const {
    showRoads,
    showSettlements,
    showCities,
    showEmpires,
    empiresData,
    showLimes,
    showIslamicConquests,
    showPresence,
    showProvinces,
    showFortifications,
    showWater,
    showBattles,
    showEmperors,
    showLegions,
    showAqueducts,
    showTradeNetwork,
    showEpigraphy,
    showNotablePeople,
    roadsData,
    placesData,
    limesData,
    islamicConquestsData,
    presenceData,
    provincesData,
    provinceLabels,
    provinceChanges,
    fortificationsData,
    waterData,
    detailRoadsData,
    battlesData,
    emperorsData,
    legionsData,
    aqueductLinesData,
    senatorialProvincesData,
    tradeNetworkData,
    epigraphyData,
    notablePeopleData,
    settlementTypes,
    hiddenCategories,
    datasetState,
  } = useMapLayerStore(useShallow((s) => s))

  const enabledTypes = useMemo(() => {
    const set = new Set<number>()
    for (const [k, v] of Object.entries(settlementTypes)) {
      if (v) set.add(Number(k))
    }
    return set
  }, [settlementTypes])

  // Build attribution dynamically
  const dareActive =
    showRoads ||
    showSettlements ||
    showLimes ||
    showPresence ||
    showProvinces ||
    showFortifications ||
    showWater
  // attribution strings live in ONE ledger (lib/attribution.ts)
  const active: AttributionKey[] = []
  if (showEmpires) active.push('empires')
  if (dareActive) active.push('dare')
  if (showSettlements) active.push('chgis')
  if (showRoads && detailRoadsData) active.push('itinere')
  if (showCities) active.push('cities')
  if (showBattles) active.push('battles')
  if (showProvinces) active.push('provinces')
  if (showIslamicConquests) active.push('conquests')
  if (showTradeNetwork) active.push('orbis')
  if (showNotablePeople) active.push('people')
  if (showEpigraphy) active.push('inscriptions')
  if (DATASET_REGISTRY.some((cfg) => datasetState[cfg.id]?.show)) active.push('sites')
  const attribution = [BASE_ATTRIBUTION, ...active.map((k) => BASE_SOURCES[k])].join(' | ')

  return (
    <div
      className="absolute inset-0"
      style={
        {
          background: GROUND.sea,
          // the credits stay in sight beside the open layers
          '--beside': `${layersOpen && !isMobile ? LAYERS_WIDTH : 0}px`,
        } as CSSProperties
      }
    >
      <MapContainer
        center={start.center}
        zoom={start.zoom}
        // said here, or Leaflet takes it from the first layer it gets: the
        // coarse ground, there from zoom 6, pulled every wider view in to that
        minZoom={3}
        // Background = the sea: it is what shows wherever a pan outruns the
        // tiles, and open sea is invisible pop-in.
        style={{ width: '100%', height: '100%', background: GROUND.sea }}
        zoomControl={false}
        preferCanvas
        // no 200ms tile fade on phones: with the edge buffer the tiles are
        // usually READY — the fade itself was the visible "loading" feel
        fadeAnimation={!L.Browser.mobile}
        ref={mapRef}
      >
        <Attribution html={attribution} />
        <BasePane />
        <LandGround />
        <WaterGround />
        <MapNavHandler />
        <OpenRecord linked={start.linked} />
        <FitContainer />
        <SettleNames />

        {/* Render order: base layers -> overlays -> point layers */}
        {/* The world's polities (Cliopatria/Seshat, CC BY 4.0) — beneath Rome */}
        {showEmpires && empiresData && <EmpiresLayer data={empiresData} />}
        {showTerritories && territories && <TerritoryLayer snapshots={territories} />}
        <CityPlanLayer />
        <SeaLabels />
        {/* famous-site names at z>=10 — the overlay self-gates by zoom and
              only labels types whose dot layer is actually on */}
        <MonumentLabels />
        <StoryMarks />
        {showGraticule && <Graticule />}

        {/* Base layers — every record is date-bounded and self-filters (start/
              end or attested/decline years), so they render across the WHOLE
              timeline, each only within its own years. This is the "places &
              networks over time" base; territory is the empire overlay on top.
              Nothing dateless can appear, so none of it pops up at the wrong era. */}
        {showRoads && roadsData && <RoadLayer data={roadsData} />}
        {showTradeNetwork && tradeNetworkData && (
          <TradeNetworkLayer
            data={tradeNetworkData}
            placesOn={showSettlements || showCities}
            roadsOn={showRoads}
          />
        )}

        {/* THE canonical place layer — one node per real place, merged from
              DARE + Chandler + Pleiades + Wikidata (ENTITY-MODEL.md). Renders
              across ALL eras; every node is date-bounded, population nodes are
              labeled and sized, DARE-typed nodes keep the category legend. */}
        {(showSettlements || showCities) && placesData && (
          <PlacesLayer
            data={placesData}
            enabledTypes={enabledTypes}
            hiddenCategories={hiddenCategories}
            showSettlements={showSettlements}
            showCities={showCities}
          />
        )}

        {/* Roman-scoped layers — institutions & enrichment with no post-antiquity
              data. Gated at the detail horizon; nothing here reaches the Middle Ages. */}
        {detailEra && (
          <>
            {showProvinces && provincesData && (
              <ProvinceLayer
                data={provincesData}
                labels={provinceLabels ?? undefined}
                changes={provinceChanges ?? undefined}
                senatorialProvinces={senatorialProvincesData}
              />
            )}
            {showWater && waterData && <WaterLayer data={waterData} />}
            {showPresence && presenceData && <PresenceLayer data={presenceData} />}
            {showLimes && limesData && <LimesLayer data={limesData} />}
            {showIslamicConquests && islamicConquestsData && (
              <IslamicConquestsLayer data={islamicConquestsData} />
            )}
            {showFortifications && fortificationsData && (
              <FortificationLayer data={fortificationsData} />
            )}
            {showAqueducts && <AqueductLayer lines={aqueductLinesData} />}
            {showEpigraphy && epigraphyData && <EpigraphyLayer data={epigraphyData} />}
            {showLegions && legionsData && <LegionDeploymentLayer data={legionsData} />}
            {showNotablePeople && notablePeopleData && (
              <NotablePeopleLayer data={notablePeopleData} />
            )}
          </>
        )}

        {/* THE entity atlas — every point-entity category through the one
              renderer; one dot per real-world entity (unified rework) */}
        {DATASET_REGISTRY.filter((cfg) => {
          const ds = datasetState[cfg.id]
          return ds?.show && ds.data
        }).map((cfg) => (
          <AtlasLayer key={cfg.id} data={datasetState[cfg.id].data!} config={cfg} />
        ))}

        {/* Battles render in every era — the Byzantine centuries have their
              own pivotal sieges (Constantinople 674, 717, 1204, 1453; Manzikert). */}
        {showBattles && battlesData && <BattleLayer data={battlesData} />}
        {rulerActive && <Ruler />}
        <ChronicleRing />
      </MapContainer>

      {/* atlas-plate vignette: sits over the map, under the UI */}
      <div className="map-vignette" aria-hidden />

      {/* bottom-left keys: site colors, distances, then the numbers of the year */}
      <div
        className="pointer-events-none absolute left-3 z-[1000] flex flex-col items-start gap-2"
        style={{
          // on a phone over the sheet, or over the credits
          bottom: isMobile ? (underSheet ? underSheet + 28 : 44) : 12,
          marginLeft: left,
          // over the shade of the start page
          zIndex: page === 'start' && !isMobile ? 1006 : undefined,
        }}
      >
        {!underSheet &&
          (showEpigraphy || DATASET_REGISTRY.some((cfg) => datasetState[cfg.id]?.show)) && (
            <SitesLegend />
          )}
        {!underSheet && <ScaleLegend />}
        {page !== 'story' && <Chronicle />}
        {!isMobile && page !== 'start' && page !== 'story' && <StatsOverlay />}
      </div>

      {showEmperors && emperorsData && <EmperorBanner emperors={emperorsData} />}
      <LayerErrorToast />

      {!isMobile && <MapControls mapRef={mapRef} />}
    </div>
  )
}
