import { useCallback, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/shallow'
import {
  Layers,
  X,
  ChevronDown,
  ChevronRight,
  Globe,
  Globe2,
  Route,
  Swords,
  Coins,
  Landmark,
  MapPin,
  Plus,
  Minus,
  Share2,
  Check,
  Flag,
  Map,
  Crown,
  Shield,
  Castle,
  Fence,
  Users,
  Building2,
  Home,
  ScrollText,
  User,
  Scale,
  Pickaxe,
  Sparkles,
  Compass,
  Droplets,
  Waves,
  Waypoints,
  Box,
  TowerControl,
  Tent,
  Church,
  Cross,
  Mountain,
  MountainSnow,
  Pyramid,
  Skull,
  Warehouse,
  Award,
  Building,
  Wheat,
  Grape,
  Hammer,
  Ship,
  Anchor,
  Milestone,
  Columns3,
  Bath,
  Droplet,
  Navigation,
  Theater,
  CircleDot,
  Circle,
  BrickWall,
  DoorOpen,
  Grid3x3,
  Ruler,
  PencilRuler,
} from 'lucide-react'
import type { Map as LeafletMap } from 'leaflet'
import { useMapLayerStore, PRESETS, LAYER_GROUPS, ALL_LAYER_KEYS } from '@/stores/useMapLayerStore'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import type { PresetName } from '@/stores/useMapLayerStore'
import {
  DARE_TYPE_LABELS,
  CATEGORY_STYLES,
  DARE_TYPE_TO_CATEGORY,
  SETTLEMENT_DARE_TYPES,
} from './layers/settlementStyles'
import { DATASET_REGISTRY } from '@/data/datasetRegistry'
import { useUIStore } from '@/stores/useUIStore'
import { measureToParam } from '@/app/useURLSync'
import { cn } from '@/lib/utils'
import { Button } from '@/ui/button'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/ui/drawer'
import { ScrollArea } from '@/ui/scroll-area'

const GROUP_ICONS: Record<string, typeof Globe> = {
  Political: Globe,
  Military: Swords,
  Urban: Landmark,
  Economy: Coins,
  Religion: Sparkles,
  Roads: Route,
  Infrastructure: Route,
  Measure: Ruler,
  Points: MapPin,
}

// one icon per atlas kind (panel entries generate from the registry)
const SITE_ICONS: Record<string, typeof Globe> = {
  fort: Castle,
  watchtower: TowerControl,
  camp: Tent,
  fortification: Shield,
  temple: Landmark,
  sanctuary: Sparkles,
  church: Church,
  monastery: Cross,
  tomb: Box,
  tumulus: Mountain,
  pyramid: Pyramid,
  cemetery: Skull,
  mausoleum: Warehouse,
  monument: Award,
  villa: Home,
  townhouse: Building2,
  farm: Wheat,
  mine: Pickaxe,
  press: Grape,
  workshop: Hammer,
  shipwreck: Ship,
  port: Anchor,
  road: Route,
  'road-station': Milestone,
  bridge: Waypoints,
  bath: Bath,
  aqueduct: Droplets,
  dam: Waves,
  cistern: Droplet,
  lighthouse: Navigation,
  pass: MountainSnow,
  forum: Scale,
  basilica: Columns3,
  palace: Crown,
  theater: Theater,
  amphitheater: CircleDot,
  circus: Circle,
  wall: BrickWall,
  gate: DoorOpen,
  building: Building,
  settlement: Home,
}

interface MapControlsProps {
  showTerritories: boolean
  onToggleTerritories: () => void
  mapRef?: React.RefObject<LeafletMap | null>
}

function ZoomControls({
  panelOpen,
  mapRef,
}: {
  panelOpen: boolean
  mapRef?: React.RefObject<LeafletMap | null>
}) {
  const handleZoomIn = useCallback(() => mapRef?.current?.zoomIn(), [mapRef])
  const handleZoomOut = useCallback(() => mapRef?.current?.zoomOut(), [mapRef])

  return (
    <div
      className={`absolute z-[1001] bottom-6 transition-all duration-200 ${
        panelOpen ? 'right-[276px]' : 'right-3'
      }`}
      style={{ pointerEvents: 'all' }}
    >
      <div className="flex flex-col gap-1">
        <button
          onClick={handleZoomIn}
          className="flex items-center justify-center size-11 min-w-[44px] min-h-[44px] rounded-lg bg-[#0a0a0c]/85 backdrop-blur-md border border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.12] active:text-amber-400 transition-all shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
          aria-label="Zoom in"
        >
          <Plus className="size-4" />
        </button>
        <button
          onClick={handleZoomOut}
          className="flex items-center justify-center size-11 min-w-[44px] min-h-[44px] rounded-lg bg-[#0a0a0c]/85 backdrop-blur-md border border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.12] active:text-amber-400 transition-all shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
          aria-label="Zoom out"
        >
          <Minus className="size-4" />
        </button>
      </div>
    </div>
  )
}

interface LayerPanelContentProps {
  layerState: Record<
    string,
    { active: boolean; loading: boolean; toggle: () => void; icon: React.ElementType }
  >
  /** count is null until the places detail tier (most of these) is in */
  typeCounts: { type: number; label: string; count: number | null }[]
  collapsedGroups: Set<string>
  toggleGroup: (label: string) => void
  activePreset: PresetName
  activatePreset: (preset: PresetName) => void
  showSettlements: boolean
  settlementTypes: Record<number, boolean>
  toggleSettlementType: (type: number) => void
}

function LayerPanelContent({
  layerState,
  typeCounts,
  collapsedGroups,
  toggleGroup,
  activePreset,
  activatePreset,
  showSettlements,
  settlementTypes,
  toggleSettlementType,
}: LayerPanelContentProps) {
  const presets = Object.entries(PRESETS) as [
    Exclude<PresetName, 'custom'>,
    (typeof PRESETS)[keyof typeof PRESETS],
  ][]

  return (
    <div className="p-3 space-y-3">
      {/* Presets */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-amber-500/50 mb-2">
          Presets
        </p>
        <div className="flex flex-wrap gap-1.5">
          {presets.map(([key, preset]) => {
            const active = activePreset === key
            return (
              <button
                key={key}
                onClick={() => activatePreset(key)}
                className={cn(
                  'px-3 py-2 text-xs font-medium rounded-full transition-all min-h-[36px]',
                  active
                    ? // in register with the rest of the instrument: clearly on,
                      // not a shopping-app CTA (the solid pill was the loudest
                      // element on the whole screen)
                      'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                    : 'text-slate-500 hover:text-white active:text-white bg-transparent border border-white/[0.06] rounded-full',
                )}
                title={preset.description}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Layer Groups */}
      {LAYER_GROUPS.map((group) => {
        const GroupIcon = GROUP_ICONS[group.label]
        const isCollapsed = collapsedGroups.has(group.label)
        const activeCount = group.layers.filter((l) => layerState[l.key]?.active).length

        return (
          <div key={group.label}>
            <button
              onClick={() => toggleGroup(group.label)}
              className="w-full flex items-center gap-2 py-2 min-h-[40px] text-[10px] font-bold uppercase tracking-[0.15em] text-amber-500/50 hover:text-amber-500 active:text-amber-500 transition-colors"
            >
              {GroupIcon && <GroupIcon className="size-3.5" />}
              <span>{group.label}</span>
              {activeCount > 0 && (
                <span className="ml-1 text-amber-500 text-[10px]">{activeCount}</span>
              )}
              <span className="ml-auto">
                {isCollapsed ? (
                  <ChevronRight className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </span>
            </button>
            {!isCollapsed && (
              <div className="space-y-0.5 mt-1">
                {group.layers.map((layer) => {
                  const state = layerState[layer.key]
                  if (!state) return null
                  return (
                    <div key={layer.key}>
                      <button
                        onClick={state.toggle}
                        className={cn(
                          'w-full flex items-center gap-2 px-3 py-2 min-h-[40px] text-xs rounded-lg transition-colors text-left',
                          state.loading
                            ? 'border-l-2 border-amber-500/30 text-slate-500 cursor-wait animate-pulse'
                            : state.active
                              ? 'border-l-2 border-amber-500 bg-white/[0.03] text-white'
                              : 'border-l-2 border-transparent text-slate-500 hover:bg-white/[0.03] hover:text-white active:bg-white/[0.03] active:text-white',
                        )}
                        title={`Toggle ${layer.label.toLowerCase()} layer`}
                      >
                        <state.icon
                          className={cn(
                            'size-4 shrink-0 transition-colors',
                            state.active ? 'text-amber-500' : 'text-slate-500',
                          )}
                        />
                        <span className="flex-1 ml-1 text-left">
                          {state.loading ? `${layer.label}...` : layer.label}
                        </span>
                        {layer.note && (
                          <span className="text-[10px] text-slate-500 shrink-0">{layer.note}</span>
                        )}
                        {state.loading ? (
                          <span className="size-2 rounded-full shrink-0 bg-amber-500/40 animate-pulse" />
                        ) : (
                          <span
                            className={cn(
                              'size-2 rounded-full shrink-0 transition-colors',
                              state.active ? 'bg-amber-500' : 'bg-white/[0.08]',
                            )}
                          />
                        )}
                      </button>

                      {/* Settlement type submenu */}
                      {layer.key === 'Settlements' && showSettlements && typeCounts.length > 0 && (
                        <div
                          className="rounded-xl border border-white/[0.04] bg-white/[0.02] overflow-y-auto mt-1"
                          style={{ maxHeight: 180 }}
                        >
                          {typeCounts.map(({ type, label, count }) => {
                            const enabled = settlementTypes[type] !== false
                            const cat = DARE_TYPE_TO_CATEGORY[type]
                            const color = cat ? CATEGORY_STYLES[cat].color : '#95a5a6'
                            return (
                              <button
                                key={type}
                                onClick={() => toggleSettlementType(type)}
                                className={cn(
                                  'flex items-center gap-1.5 w-full px-2.5 py-1.5 min-h-[36px] text-[10px] text-left transition-colors hover:bg-white/10 active:bg-white/10 rounded',
                                  enabled ? 'text-white/90' : 'text-white/30',
                                )}
                              >
                                <span
                                  className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: enabled ? color : '#666' }}
                                />
                                <span className="flex-1 truncate">{label}</span>
                                <span className="tabular-nums">{count ?? ''}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Copies a link that reproduces the current scene — B's shared-link
 *  reader (?year&lat&lng&z&layers=&ds=) finally gets a visible writer. */
function ShareButton({ isMobile }: { isMobile: boolean }) {
  const [copied, setCopied] = useState(false)

  const share = useCallback(async () => {
    const state = useMapLayerStore.getState()
    const year = Math.round(useTimelineStore.getState().currentYear)
    const view = useMapNavStore.getState().mapView
    const params = new URLSearchParams()
    params.set('year', String(year))
    if (view) {
      params.set('lat', view.lat.toFixed(3))
      params.set('lng', view.lng.toFixed(3))
      params.set('z', String(view.zoom))
    }
    const layers = ALL_LAYER_KEYS.filter(
      (k) => (state as unknown as Record<string, unknown>)[k] === true,
    ).map((k) => {
      const bare = k.slice(4)
      return bare.charAt(0).toLowerCase() + bare.slice(1)
    })
    if (layers.length) params.set('layers', layers.join(','))
    const ds = Object.entries(state.datasetState)
      .filter(([, v]) => v?.show)
      .map(([id]) => id)
    if (ds.length) params.set('ds', ds.join(','))
    const measure = measureToParam()
    if (measure) params.set('measure', measure)
    const url = `${location.origin}${location.pathname}?${params.toString()}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard unavailable — the URL bar still reflects year via ?year */
    }
  }, [])

  return (
    <button
      onClick={share}
      className={cn(
        'group flex items-center justify-center rounded-xl backdrop-blur-md border transition-all duration-200',
        isMobile
          ? 'size-10 shadow-[0_2px_12px_rgba(0,0,0,0.5)]'
          : 'px-3 py-2.5 shadow-[0_4px_24px_rgba(0,0,0,0.5)]',
        copied
          ? 'bg-amber-500/15 border-amber-500/25 text-amber-400'
          : 'bg-[#0a0a0c]/85 border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.12] active:text-amber-400',
      )}
      aria-label={copied ? 'Link copied' : 'Share this view'}
    >
      {copied ? (
        <Check className={isMobile ? 'size-[18px]' : 'size-4'} />
      ) : (
        <Share2 className={isMobile ? 'size-[18px]' : 'size-4'} />
      )}
      {!isMobile && (
        <span
          className={cn(
            'text-[10px] font-bold uppercase tracking-[0.1em] transition-all duration-200',
            copied
              ? 'ml-2 opacity-100'
              : 'w-0 overflow-hidden opacity-0 group-hover:ml-2 group-hover:w-auto group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:w-auto group-focus-visible:opacity-100',
          )}
        >
          {copied ? 'Copied' : 'Share'}
        </span>
      )}
    </button>
  )
}

export function MapControls({ showTerritories, onToggleTerritories, mapRef }: MapControlsProps) {
  const panelOpen = useUIStore((st) => st.layersPanelOpen)
  const setPanelOpen = useUIStore((st) => st.setLayersPanelOpen)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const isMobile = useUIStore((s) => s.isMobile)
  const docked = panelOpen && !isMobile
  const showGraticule = useUIStore((s) => s.showGraticule)
  const showScaleBar = useUIStore((s) => s.showScaleBar)
  const toggleGraticule = useUIStore((s) => s.toggleGraticule)
  const toggleScaleBar = useUIStore((s) => s.toggleScaleBar)
  const rulerActive = useUIStore((s) => s.rulerActive)
  const toggleRuler = useUIStore((s) => s.toggleRuler)

  useEffect(() => {
    if (panelOpen) {
      try {
        localStorage.setItem('layersPanelSeen', '1')
      } catch {
        /* localStorage unavailable (private mode) — skip */
      }
    }
    // Persist once on mount based on the initial decision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const {
    showRoads,
    showSettlements,
    showCities,
    showEmpires,
    showLimes,
    showIslamicConquests,
    showPresence,
    showProvinces,
    showFortifications,
    showWater,
    showItinereRoads,
    showBattles,
    showEmperors,
    showLegions,
    showAqueducts,
    showTradeNetwork,
    showEpigraphy,
    showNotablePeople,
    roadsLoading,
    placesLoading,
    empiresLoading,
    limesLoading,
    islamicConquestsLoading,
    presenceLoading,
    provincesLoading,
    fortificationsLoading,
    waterLoading,
    itinereRoadsLoading,
    battlesLoading,
    emperorsLoading,
    legionsLoading,
    aqueductsLoading,
    tradeNetworkLoading,
    epigraphyLoading,
    notablePeopleLoading,
    placesData,
    placesDetailLoaded,
    settlementTypes,
    activePreset,
    toggleRoads,
    toggleSettlements,
    toggleCities,
    toggleEmpires,
    toggleLimes,
    toggleIslamicConquests,
    togglePresence,
    toggleProvinces,
    toggleFortifications,
    toggleWater,
    toggleItinereRoads,
    toggleBattles,
    toggleEmperors,
    toggleLegions,
    toggleAqueducts,
    toggleTradeNetwork,
    toggleEpigraphy,
    toggleNotablePeople,
    toggleDataset,
    datasetState,
    toggleSettlementType,
    activatePreset,
  } = useMapLayerStore(useShallow((s) => s))

  // Map layer keys to their state
  const layerState: Record<
    string,
    { active: boolean; loading: boolean; toggle: () => void; icon: React.ElementType }
  > = {
    Territories: {
      active: showTerritories,
      loading: false,
      toggle: onToggleTerritories,
      icon: Flag,
    },
    Roads: { active: showRoads, loading: roadsLoading, toggle: toggleRoads, icon: Route },
    ItinereRoads: {
      active: showItinereRoads,
      loading: itinereRoadsLoading,
      toggle: toggleItinereRoads,
      icon: Compass,
    },
    Empires: {
      active: showEmpires,
      loading: empiresLoading,
      toggle: toggleEmpires,
      icon: Globe2,
    },
    Cities: {
      active: showCities,
      loading: placesLoading,
      toggle: toggleCities,
      icon: Building2,
    },
    Settlements: {
      active: showSettlements,
      loading: placesLoading,
      // one toggle, two renderers: place nodes (PlacesLayer) + vici-only
      // settlements (atlas settlement chunk) are both "Settlements"
      toggle: () => {
        toggleSettlements()
        if ((datasetState.settlement?.show ?? false) === showSettlements)
          toggleDataset('settlement')
      },
      icon: Home,
    },
    Limes: { active: showLimes, loading: limesLoading, toggle: toggleLimes, icon: Fence },
    IslamicConquests: {
      active: showIslamicConquests,
      loading: islamicConquestsLoading,
      toggle: toggleIslamicConquests,
      icon: Flag,
    },
    Provinces: {
      active: showProvinces,
      loading: provincesLoading,
      toggle: toggleProvinces,
      icon: Map,
    },
    Fortifications: {
      active: showFortifications,
      loading: fortificationsLoading,
      toggle: toggleFortifications,
      icon: Castle,
    },
    Water: { active: showWater, loading: waterLoading, toggle: toggleWater, icon: Waves },
    Presence: {
      active: showPresence,
      loading: presenceLoading,
      toggle: togglePresence,
      icon: Users,
    },
    Battles: { active: showBattles, loading: battlesLoading, toggle: toggleBattles, icon: Swords },
    Emperors: {
      active: showEmperors,
      loading: emperorsLoading,
      toggle: toggleEmperors,
      icon: Crown,
    },
    Legions: { active: showLegions, loading: legionsLoading, toggle: toggleLegions, icon: Shield },
    Aqueducts: {
      active: showAqueducts,
      loading: aqueductsLoading,
      toggle: toggleAqueducts,
      icon: Droplets,
    },
    TradeNetwork: {
      active: showTradeNetwork,
      loading: tradeNetworkLoading,
      toggle: toggleTradeNetwork,
      icon: Scale,
    },
    Epigraphy: {
      active: showEpigraphy,
      loading: epigraphyLoading,
      toggle: toggleEpigraphy,
      icon: ScrollText,
    },
    ...Object.fromEntries(
      DATASET_REGISTRY.filter((cfg) => cfg.group !== '_hidden').map((cfg) => [
        `Sites:${cfg.id}`,
        {
          active: datasetState[cfg.id]?.show ?? false,
          loading: datasetState[cfg.id]?.loading ?? false,
          toggle: () => toggleDataset(cfg.id),
          icon: SITE_ICONS[cfg.id] ?? MapPin,
        },
      ]),
    ),
    NotablePeople: {
      active: showNotablePeople,
      loading: notablePeopleLoading,
      toggle: toggleNotablePeople,
      icon: User,
    },
    Graticule: { active: showGraticule, loading: false, toggle: toggleGraticule, icon: Grid3x3 },
    ScaleBar: { active: showScaleBar, loading: false, toggle: toggleScaleBar, icon: Ruler },
    Ruler: { active: rulerActive, loading: false, toggle: toggleRuler, icon: PencilRuler },
  }

  const typeCounts = useMemo(() => {
    if (!placesData) return []
    const counts: Record<number, number> = {}
    for (const p of placesData) {
      const t = p.dare?.type
      if (t != null) counts[t] = (counts[t] || 0) + 1
    }
    // only the settlement types PlacesLayer renders — structures live in
    // the Sites categories, listing them here duplicated that taxonomy
    return Object.entries(DARE_TYPE_LABELS)
      .filter(([k]) => SETTLEMENT_DARE_TYPES.has(Number(k)))
      .map(([k, label]) => ({
        type: Number(k),
        label,
        count: placesDetailLoaded ? counts[Number(k)] || 0 : null,
      }))
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
  }, [placesData, placesDetailLoaded])

  const toggleGroup = (label: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  const contentProps: LayerPanelContentProps = {
    layerState,
    typeCounts,
    collapsedGroups,
    toggleGroup,
    activePreset,
    activatePreset,
    showSettlements,
    settlementTypes,
    toggleSettlementType,
  }

  return (
    <>
      {/* Toggle button — unified glass control */}
      <div
        className={`absolute z-[1001] ${
          isMobile ? 'top-2 right-2' : panelOpen ? 'top-3 right-[272px]' : 'top-3 right-3'
        }`}
        style={{ pointerEvents: 'all' }}
      >
        {/* the docked panel carries its own close button */}
        {!docked && (
          <button
            onClick={() => setPanelOpen(!panelOpen)}
            className={cn(
              'group flex items-center justify-center rounded-xl backdrop-blur-md border transition-all duration-200',
              isMobile
                ? 'size-10 shadow-[0_2px_12px_rgba(0,0,0,0.5)]'
                : 'gap-2 shadow-[0_4px_24px_rgba(0,0,0,0.5)]',
              panelOpen
                ? isMobile
                  ? 'bg-amber-500/15 border-amber-500/25 text-amber-400'
                  : 'bg-amber-500/15 border-amber-500/25 text-amber-400 px-3.5 py-2.5'
                : isMobile
                  ? 'bg-[#0a0a0c]/80 border-white/[0.08] text-slate-400 active:text-amber-400'
                  : 'bg-[#0a0a0c]/85 border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.12] active:text-amber-400 px-3 py-2.5',
            )}
            aria-label="Toggle layers"
          >
            <Layers className={isMobile ? 'size-[18px]' : 'size-4'} />
            {!isMobile && (
              <span
                className={cn(
                  'text-[10px] font-bold uppercase tracking-[0.1em] transition-all duration-200',
                  panelOpen
                    ? 'opacity-100'
                    : 'opacity-0 w-0 overflow-hidden group-hover:opacity-100 group-hover:w-auto',
                )}
              >
                Layers
              </span>
            )}
          </button>
        )}
        <div className={docked ? 'flex justify-end' : 'mt-2 flex justify-end'}>
          <ShareButton isMobile={isMobile} />
        </div>
      </div>

      {/* Custom zoom controls — shift left when panel is open */}
      {!isMobile && <ZoomControls panelOpen={panelOpen} mapRef={mapRef} />}

      {/* Desktop panel */}
      {docked && (
        <div
          className="absolute right-0 top-0 z-[1000] h-full w-[260px] bg-[#0c0c10] border-l border-white/[0.08]"
          style={{ pointerEvents: 'all' }}
        >
          <div className="flex items-center justify-between p-4 border-b border-white/[0.08]">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-500/50 font-serif italic">
              Atlas Layers
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setPanelOpen(false)}
              aria-label="Close layers"
            >
              <X className="size-4" />
            </Button>
          </div>
          <ScrollArea className="h-[calc(100%-56px)]">
            <LayerPanelContent {...contentProps} />
          </ScrollArea>
        </div>
      )}

      {/* Mobile drawer */}
      {isMobile && (
        <Drawer open={panelOpen} onOpenChange={setPanelOpen}>
          <DrawerContent className="bg-[#0c0c10] border-white/[0.05] max-h-[75vh]">
            <DrawerHeader>
              <DrawerTitle>Layers</DrawerTitle>
            </DrawerHeader>
            <ScrollArea className="flex-1 overflow-auto">
              <LayerPanelContent {...contentProps} />
            </ScrollArea>
          </DrawerContent>
        </Drawer>
      )}
    </>
  )
}
