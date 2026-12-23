import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useShallow } from 'zustand/shallow'
import { DATASET_REGISTRY } from '@/data/datasetRegistry'
import { useMapLayerStore } from '@/stores/useMapLayerStore'
import { useUIStore } from '@/stores/useUIStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { cn } from '@/lib/utils'
import { INSCRIPTION_COLOR } from '@/data/epigraphy'

/**
 * Map-corner color key for the entity-atlas dots (the Sites categories).
 * Since the unified rework the atlas is the ONE taxonomy for structures —
 * this legend reads and toggles the same datasetState as the panel, so
 * there is no second category system to drift out of sync (the old
 * settlement legend duplicated the Sites list with per-DARE-type filters).
 * Shown while any Sites category is on; entries mirror the active set.
 */
export function SitesLegend() {
  const isMobile = useUIStore((s) => s.isMobile)
  const [collapsed, setCollapsed] = useState(isMobile)
  const { datasetState, toggleDataset, showEpigraphy, toggleEpigraphy } = useMapLayerStore(
    useShallow((s) => ({
      datasetState: s.datasetState,
      toggleDataset: s.toggleDataset,
      showEpigraphy: s.showEpigraphy,
      toggleEpigraphy: s.toggleEpigraphy,
    })),
  )
  // Below the atlas minZoom no dot can render — say why instead.
  // (nav-store view, NOT useMapViewport: this renders outside MapContainer)
  const zoom = useMapNavStore((s) => s.mapView?.zoom)
  const dotsRenderable = zoom == null || zoom >= 5

  return (
    <div className="pointer-events-auto max-w-56 rounded-xl bg-porphyry text-sm text-ivory-soft shadow-lift">
      <button
        onClick={() => setCollapsed((v) => !v)}
        aria-expanded={!collapsed}
        className="flex w-full items-center justify-between gap-6 px-4 py-2.5 text-ivory"
      >
        <span>What the dots are</span>
        {collapsed ? (
          <ChevronRight className="size-4 text-ivory-dim" />
        ) : (
          <ChevronDown className="size-4 text-ivory-dim" />
        )}
      </button>

      {!collapsed && !dotsRenderable && (
        <div className="px-4 pb-3 text-ivory-dim">Zoom in to see them</div>
      )}
      {!collapsed && dotsRenderable && (
        <div className="flex flex-col px-4 pb-3">
          {DATASET_REGISTRY.filter((cfg) => datasetState[cfg.id]?.show).map((cfg) => {
            const on = datasetState[cfg.id]?.show ?? false
            return (
              <button
                key={cfg.id}
                onClick={() => toggleDataset(cfg.id)}
                title={`Hide ${cfg.label.toLowerCase()}`}
                className={cn('flex items-center gap-2.5 py-1 text-left', !on && 'opacity-50')}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: cfg.fillColor, opacity: on ? 1 : 0.3 }}
                />
                <span>{cfg.label}</span>
              </button>
            )
          })}
          {showEpigraphy && (
            <button onClick={toggleEpigraphy} className="flex items-center gap-2.5 py-1 text-left">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: INSCRIPTION_COLOR }}
              />
              <span>Inscriptions</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
