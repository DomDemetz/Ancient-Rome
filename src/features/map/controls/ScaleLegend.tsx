import { useMapNavStore } from '@/stores/useMapNavStore'
import { useUIStore } from '@/stores/useUIStore'
import {
  scaleRows,
  graticuleStepMinutes,
  gridCellMeters,
  formatArc,
  formatDistance,
} from '@/lib/measure'

const MAX_BAR_PX = 120

/**
 * Distance key for the map: the same stretch of ground in kilometres, miles
 * and Roman miles (mille passus — a thousand paces), plus what one grid
 * square measures while the grid is on. This projection stretches toward
 * the north, so every figure is for the centre of the view, and says so.
 */
export function ScaleLegend() {
  const view = useMapNavStore((s) => s.mapView)
  const showGraticule = useUIStore((s) => s.showGraticule)
  const showScaleBar = useUIStore((s) => s.showScaleBar)
  const rulerActive = useUIStore((s) => s.rulerActive)
  if (!view || (!showGraticule && !showScaleBar && !rulerActive)) return null

  const step = graticuleStepMinutes(view.zoom)
  const cell = gridCellMeters(step, view.lat)

  return (
    <div
      className="pointer-events-auto rounded-xl bg-porphyry px-4 py-3 text-[13px] text-ivory-soft tabular-nums shadow-lift"
      title="1 Roman mile = 1,000 paces = 5,000 Roman feet ≈ 1.48 km. Distances are true at the centre of the view: the map stretches toward the north."
    >
      {(showScaleBar || showGraticule) && (
        <div className="mb-1.5 text-ivory-dim">
          {showScaleBar ? 'Scale' : 'Grid'} in the middle of the map
        </div>
      )}
      {showScaleBar && (
        <div className="flex flex-col gap-1">
          {scaleRows(view.lat, view.zoom, MAX_BAR_PX).map((r) => (
            <div key={r.label} className="flex items-center gap-2">
              <span
                className="h-1.5 border-x border-b border-ivory-soft shrink-0"
                style={{ width: r.px }}
              />
              <span className="whitespace-nowrap">{r.label}</span>
            </div>
          ))}
        </div>
      )}
      {showGraticule && (
        <div className={showScaleBar ? 'mt-2 border-t border-line pt-2' : ''}>
          <div>
            Grid lines every <span className="text-ivory">{formatArc(step)}</span>
          </div>
          <div className="text-ivory-dim">
            {formatDistance(cell.ns)} north to south, {formatDistance(cell.ew)} east to west
          </div>
        </div>
      )}
      {rulerActive && (
        <div className={showScaleBar || showGraticule ? 'mt-2 border-t border-line pt-2' : ''}>
          <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-ivory0/70">
            Ruler
          </div>
          <div className="text-ivory-dim">Click two points for the straight-line distance</div>
        </div>
      )}
    </div>
  )
}
