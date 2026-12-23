import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/shallow'
import {
  ChevronDown,
  Globe,
  Globe2,
  Route,
  Swords,
  Landmark,
  MapPin,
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
import { useMapLayerStore, PRESETS, LAYER_GROUPS, type PresetName } from '@/stores/useMapLayerStore'
import { useUIStore } from '@/stores/useUIStore'
import {
  DARE_TYPE_LABELS,
  CATEGORY_STYLES,
  DARE_TYPE_TO_CATEGORY,
  SETTLEMENT_DARE_TYPES,
} from '@/features/map/layers/settlementStyles'
import { DATASET_REGISTRY } from '@/data/datasetRegistry'
import { cn } from '@/lib/utils'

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

interface LayerState {
  active: boolean
  loading: boolean
  toggle: () => void
  icon: React.ElementType
}

function Switch({ on, busy }: { on: boolean; busy?: boolean }) {
  return (
    <span
      className={cn(
        'relative h-5 w-9 shrink-0 rounded-full transition-colors',
        on ? 'bg-gold' : 'bg-ivory/20',
        busy && 'animate-pulse',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-4 rounded-full transition-transform',
          on ? 'translate-x-4 bg-porphyry-deep' : 'bg-ivory-soft',
        )}
      />
    </span>
  )
}

function Row({
  name,
  note,
  color,
  state,
}: {
  name: string
  note?: string
  color?: string
  state: LayerState
}) {
  const Icon = state.icon
  return (
    <button
      role="switch"
      aria-checked={state.active}
      onClick={state.toggle}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] text-ivory-soft transition-colors hover:bg-ivory/5 hover:text-ivory"
    >
      <Icon
        className="size-[1.125rem] shrink-0"
        style={{ color: color ?? 'var(--color-ivory-dim)' }}
      />
      <span className={cn('flex-1', state.active && 'text-ivory')}>{name}</span>
      {note && <span className="text-[13px] text-ivory-dim">{note}</span>}
      <Switch on={state.active} busy={state.loading} />
    </button>
  )
}

const KIND_COLOR: Record<string, string> = Object.fromEntries(
  DATASET_REGISTRY.map((d) => [`Sites:${d.id}`, d.fillColor]),
)

/**
 * What the map shows. The seven themes come first, each a whole map in one
 * click; every single layer is below, under its group, which names what is on.
 */
export function LayersPanel() {
  const activePreset = useMapLayerStore((s) => s.activePreset)
  const activatePreset = useMapLayerStore((s) => s.activatePreset)
  const [open, setOpen] = useState<string | null>(null)
  const showTerritories = useUIStore((s) => s.showTerritories)
  const toggleTerritories = useUIStore((s) => s.toggleTerritories)
  const showGraticule = useUIStore((s) => s.showGraticule)
  const showScaleBar = useUIStore((s) => s.showScaleBar)
  const toggleGraticule = useUIStore((s) => s.toggleGraticule)
  const toggleScaleBar = useUIStore((s) => s.toggleScaleBar)
  const rulerActive = useUIStore((s) => s.rulerActive)
  const toggleRuler = useUIStore((s) => s.toggleRuler)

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
  } = useMapLayerStore(useShallow((s) => s))

  // Map layer keys to their state
  const layerState: Record<string, LayerState> = {
    Territories: {
      active: showTerritories,
      loading: false,
      toggle: toggleTerritories,
      icon: Flag,
    },
    Roads: { active: showRoads, loading: roadsLoading, toggle: toggleRoads, icon: Route },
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

  return (
    <div className="space-y-7 px-3 pb-6">
      <section>
        <h3 className="px-3 pb-2 font-stone text-lg text-ivory">Themes</h3>
        {(Object.entries(PRESETS) as [PresetName, (typeof PRESETS)[keyof typeof PRESETS]][]).map(
          ([key, theme]) => {
            const on = activePreset === key
            return (
              <button
                key={key}
                onClick={() => activatePreset(key)}
                aria-pressed={on}
                className={cn(
                  'block w-full rounded-lg px-3 py-2 text-left transition-colors',
                  on ? 'bg-gold text-porphyry-deep' : 'text-ivory hover:bg-ivory/5',
                )}
              >
                <span className="block text-[15px] font-medium">{theme.label}</span>
                <span className={cn('block text-[13px] leading-snug', !on && 'text-ivory-dim')}>
                  {theme.description}
                </span>
              </button>
            )
          },
        )}
      </section>

      <section>
        <h3 className="px-3 pb-1 font-stone text-lg text-ivory">Single layers</h3>
        {LAYER_GROUPS.map((group) => {
          const isOpen = open === group.label
          const on = group.layers.filter((l) => layerState[l.key]?.active)
          return (
            <div key={group.label} className="border-b border-line last:border-0">
              <button
                onClick={() => setOpen(isOpen ? null : group.label)}
                aria-expanded={isOpen}
                className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-ivory">{group.label}</span>
                  {!isOpen && (
                    <span className="block truncate text-[13px] text-ivory-dim">
                      {on.length
                        ? on.map((l) => l.label).join(', ')
                        : `${group.layers.length} layers, none on`}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    'size-4 shrink-0 text-ivory-dim transition-transform',
                    isOpen && 'rotate-180',
                  )}
                />
              </button>
              {isOpen && (
                <div className="pb-3">
                  {group.layers.map((layer) => {
                    const state = layerState[layer.key]
                    if (!state) return null
                    return (
                      <div key={layer.key}>
                        <Row
                          name={layer.label}
                          note={layer.note}
                          color={KIND_COLOR[layer.key]}
                          state={state}
                        />
                        {layer.key === 'Settlements' &&
                          showSettlements &&
                          typeCounts.length > 0 && (
                            <div className="mb-2 ml-10">
                              {typeCounts.map(({ type, label, count }) => {
                                const enabled = settlementTypes[type] !== false
                                const cat = DARE_TYPE_TO_CATEGORY[type]
                                return (
                                  <button
                                    key={type}
                                    onClick={() => toggleSettlementType(type)}
                                    aria-pressed={enabled}
                                    className={cn(
                                      'flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors hover:bg-ivory/5',
                                      enabled ? 'text-ivory-soft' : 'text-ivory-dim line-through',
                                    )}
                                  >
                                    <span
                                      className="size-2.5 shrink-0 rounded-full"
                                      style={{
                                        backgroundColor: cat
                                          ? CATEGORY_STYLES[cat].color
                                          : '#95a5a6',
                                        opacity: enabled ? 1 : 0.35,
                                      }}
                                    />
                                    <span className="flex-1 truncate">{label}</span>
                                    <span className="tabular-nums text-ivory-dim">
                                      {count?.toLocaleString() ?? ''}
                                    </span>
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
      </section>
    </div>
  )
}
