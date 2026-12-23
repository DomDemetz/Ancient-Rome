import { useMemo } from 'react'
import type { Emperor } from '@/data/emperors'
import { rulersOf } from '@/data/emperors'
import { commonName } from '@/data/emperors/names'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useUIStore } from '@/stores/useUIStore'
import { dynastyLabel } from '@/features/detail/dynasty'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { formatYear } from '@/lib/geo'
import { cn } from '@/lib/utils'
import { middleOffset, usePage } from '@/features/shell/room'

interface EmperorBannerProps {
  emperors: Emperor[]
}

const DYNASTY_COLORS: Record<string, string> = {
  'Julio-Claudian': '#8b5cf6',
  Flavian: '#f59e0b',
  'Nerva-Antonine': '#10b981',
  Severan: '#ef4444',
  Tetrarchy: '#3b82f6',
  Constantinian: '#d4af37',
  Valentinianic: '#ec4899',
  Theodosian: '#14b8a6',
  // Byzantine (Eastern Roman) dynasties
  Leonid: '#a855f7',
  Justinian: '#eab308',
  Heraclian: '#0ea5e9',
  Isaurian: '#f97316',
  Amorian: '#84cc16',
  Macedonian: '#fbbf24',
  Doukas: '#06b6d4',
  Komnenian: '#e11d48',
  Angelos: '#94a3b8',
  Laskarid: '#22c55e',
  Palaiologan: '#7c3aed',
}

export function EmperorBanner({ emperors }: EmperorBannerProps) {
  const currentYear = useTimelineStore((s) => s.currentYear)
  const isMobile = useUIStore((s) => s.isMobile)
  const rulers = useMemo(() => rulersOf(emperors, currentYear), [emperors, currentYear])
  usePage() // moves over when a page opens or closes
  useUIStore((s) => s.layersPanelOpen)
  const openFeature = useFeatureDetailStore((s) => s.openFeature)
  if (rulers.length === 0) return null
  const pair = rulers.length > 1

  // in the middle of the part of the map that can be seen
  const [aside] = middleOffset()
  return (
    <div
      className={cn(
        'pointer-events-none absolute z-[1000]',
        isMobile ? 'top-20 left-3' : 'top-3 -translate-x-1/2',
      )}
      style={isMobile ? undefined : { left: `calc(50% + ${aside}px)` }}
    >
      <div
        className={cn(
          'flex rounded-xl bg-porphyry shadow-lift',
          isMobile ? 'flex-col gap-1 px-3 py-2' : 'gap-7 px-5 py-2.5',
        )}
      >
        {rulers.map((e) => (
          <button
            key={e.id}
            onClick={() => openFeature(e.id, 'emperors')}
            className="pointer-events-auto flex items-center gap-3 text-left"
          >
            <span
              className={cn('w-1 shrink-0 rounded-full', isMobile ? 'h-5' : 'h-9')}
              style={{
                backgroundColor: DYNASTY_COLORS[e.dynasty ?? ''] ?? 'var(--color-ivory-dim)',
              }}
            />
            <span className="min-w-0 whitespace-nowrap">
              <span className="block max-w-52 truncate font-stone text-lg leading-tight text-ivory sm:max-w-none">
                {commonName(e)}
                {pair && isMobile && (
                  <span className="ml-1.5 font-sans text-sm text-ivory-dim">in the {e.half}</span>
                )}
              </span>
              {!isMobile && (
                <span className="block text-[13px] text-ivory-dim">
                  {pair ? `In the ${e.half}, ` : e.dynasty && `${dynastyLabel(e.dynasty)}, `}
                  {formatYear(e.reignStart)} to {formatYear(e.reignEnd)}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
