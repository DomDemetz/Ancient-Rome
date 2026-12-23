import { useMemo } from 'react'
import type { Emperor } from '@/data/emperors'
import { rulersOf } from '@/data/emperors'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useUIStore } from '@/stores/useUIStore'
import { formatYear } from '@/lib/geo'

interface EmperorBannerProps {
  emperors: Emperor[]
}

/** 60 emperors carry full titulature as `name` ("Caesar Nerva Traianus Divi
 *  Nervae Filius Augustus") — on a phone, or beside a second one, that is too
 *  much. The id is the common-name slug ("trajan", "justinian-i-527"): strip
 *  the disambiguating year, title-case words, uppercase regnal numerals. */
const NUMERAL = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii)$/
function commonName(e: Emperor): string {
  return e.id
    .replace(/-\d+$/, '')
    .split('-')
    .map((w) =>
      NUMERAL.test(w)
        ? w.toUpperCase()
        : w === 'and' || w === 'the'
          ? w
          : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ')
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

/** "Justinian I / JUSTINIAN" read as a stutter, so say what the subtitle IS;
 *  but a crisis, a tetrarchy or a year with five emperors is no dynasty. */
const dynastyLabel = (d: string) => (/Crisis|Tetrarchy|Year of|Final/.test(d) ? d : `${d} dynasty`)

export function EmperorBanner({ emperors }: EmperorBannerProps) {
  const currentYear = useTimelineStore((s) => s.currentYear)
  const isMobile = useUIStore((s) => s.isMobile)
  const rulers = useMemo(() => rulersOf(emperors, currentYear), [emperors, currentYear])
  if (rulers.length === 0) return null
  const pair = rulers.length > 1

  return (
    <div
      className={`absolute z-[1000] pointer-events-none ${
        isMobile ? 'top-8 left-2' : 'top-3 left-1/2 -translate-x-1/2'
      }`}
    >
      <div
        className={`bg-[#0a0a0c]/85 backdrop-blur-md border border-white/[0.12] rounded-xl shadow-[0_4px_24px_rgba(0,0,0,0.5)] flex ${
          isMobile ? 'flex-col gap-1 px-3 py-1.5' : 'gap-6 px-5 py-2'
        }`}
      >
        {rulers.map((e) => (
          <div key={e.id} className="flex items-center gap-2.5">
            <div
              className={`w-1.5 rounded-full shrink-0 ${isMobile && pair ? 'h-5' : 'h-8'}`}
              style={{ backgroundColor: DYNASTY_COLORS[e.dynasty ?? ''] ?? '#9ca3af' }}
            />
            <div className="flex flex-col min-w-0 whitespace-nowrap">
              <span className="text-sm font-semibold font-serif italic text-white/90 truncate max-w-[210px] sm:max-w-none">
                {isMobile || pair ? commonName(e) : e.name}
                {pair && isMobile && (
                  <span className="text-[10px] not-italic font-sans font-normal text-slate-400">
                    {e.half === 'west' ? ' · West' : ' · East'}
                  </span>
                )}
              </span>
              {!isMobile && (
                <span className="text-[9px] uppercase tracking-[0.1em] text-slate-500">
                  {pair
                    ? `${e.half === 'west' ? 'West' : 'East'} · `
                    : e.dynasty && `${dynastyLabel(e.dynasty)} · `}
                  {formatYear(e.reignStart)} &ndash; {formatYear(e.reignEnd)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
