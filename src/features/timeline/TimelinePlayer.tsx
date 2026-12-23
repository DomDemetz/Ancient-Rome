import { useMemo } from 'react'
import { Pause, Play } from 'lucide-react'
import {
  useTimelineStore,
  ROMAN_MIN,
  ROMAN_MAX,
  FULL_MIN,
  FULL_MAX,
} from '@/stores/useTimelineStore'
import { formatYear } from '@/lib/geo'
import { cn } from '@/lib/utils'
import { empireShape } from './empireShape'
import { eraOf, FULL_ERAS, ROMAN_ERAS, ROMAN_STRETCHES } from './eras'
import { usePlayback } from './usePlayback'

const SPEEDS = [0.25, 0.5, 1, 2, 4]

function Shape({ min, max, year }: { min: number; max: number; year: number }) {
  const { west, east } = useMemo(() => empireShape(min, max), [min, max])
  const span = max - min
  return (
    <svg
      viewBox={`0 0 ${span} 100`}
      preserveAspectRatio="none"
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden
    >
      <defs>
        <clipPath id="years-gone">
          <rect x="0" y="-5" width={year - min} height="110" />
        </clipPath>
      </defs>
      {[0.34, 1].map((opacity) => (
        <g
          key={opacity}
          opacity={opacity}
          clipPath={opacity === 1 ? 'url(#years-gone)' : undefined}
        >
          <path d={west} fill="var(--color-west)" />
          <path d={east} fill="var(--color-east)" />
        </g>
      ))}
    </svg>
  )
}

/**
 * The years, and over them how large the empire was: it rises, breaks and
 * shrinks before anybody has touched anything. The colors are the map's.
 */
export function TimelinePlayer({ compact = false }: { compact?: boolean }) {
  const playing = useTimelineStore((s) => s.playing)
  const currentYear = useTimelineStore((s) => s.currentYear)
  const speed = useTimelineStore((s) => s.speed)
  const pause = useTimelineStore((s) => s.pause)
  const setYear = useTimelineStore((s) => s.setYear)
  const setSpeed = useTimelineStore((s) => s.setSpeed)
  const setScrubbing = useTimelineStore((s) => s.setScrubbing)
  const fullTimeline = useTimelineStore((s) => s.fullTimeline)
  const toggleFullTimeline = useTimelineStore((s) => s.toggleFullTimeline)
  // First-visit nudge: the time-lapse IS the product, but nothing invited a
  // new visitor to press play. A quiet pulse on the play button until the
  // timeline first runs (from ANY source — presets count), then never again.
  const neverPlayed = useTimelineStore((s) => !s.hasEverPlayed)

  const min = fullTimeline ? FULL_MIN : ROMAN_MIN
  const max = fullTimeline ? FULL_MAX : ROMAN_MAX
  const togglePlay = usePlayback(min, max)

  const year = Math.round(currentYear)
  const at = `${((currentYear - min) / (max - min)) * 100}%`
  const era = eraOf(fullTimeline ? FULL_ERAS : ROMAN_ERAS, currentYear)
  const stretches = fullTimeline ? FULL_ERAS : ROMAN_STRETCHES

  const playButton = (
    <button
      onClick={togglePlay}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-gold text-porphyry-deep transition-colors hover:bg-ivory',
        compact ? 'size-11' : 'size-12',
        !playing && neverPlayed && 'play-nudge',
      )}
      aria-label={playing ? 'Pause' : 'Play'}
    >
      {playing ? (
        <Pause className="size-5 fill-current" />
      ) : (
        <Play className="ml-0.5 size-5 fill-current" />
      )}
    </button>
  )

  const readout = (
    <div
      className={cn('shrink-0 cursor-default select-none', compact ? 'flex-1' : 'w-[9.5rem]')}
      onDoubleClick={toggleFullTimeline}
    >
      <div
        className={cn('font-stone leading-none text-ivory', compact ? 'text-2xl' : 'text-[2rem]')}
      >
        {formatYear(year)}
      </div>
      <div className={cn('text-ivory-dim', compact ? 'mt-1 text-[13px]' : 'mt-1.5 text-sm')}>
        {era.label}
      </div>
    </div>
  )

  const speedButton = (
    <button
      onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)}
      className="flex h-11 min-w-14 shrink-0 items-center justify-center rounded-full px-3 text-sm text-ivory-soft tabular-nums transition-colors hover:bg-porphyry-soft hover:text-ivory"
      aria-label={`Speed: ${speed} times. Change the speed`}
      title="Change the speed"
    >
      {speed}×
    </button>
  )

  const track = (
    <div className={cn('relative', compact ? 'h-9' : 'h-12')}>
      <Shape min={min} max={max} year={currentYear} />
      {!compact && !fullTimeline && (
        <span
          className="pointer-events-none absolute top-0 left-0 text-[13px] text-ivory-dim max-lg:hidden"
          aria-hidden
        >
          Size of the empire
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 h-px bg-ivory/30" />
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={year}
        onChange={(e) => setYear(Number(e.target.value))}
        onPointerDown={() => {
          pause()
          setScrubbing(true)
        }}
        onPointerUp={() => setScrubbing(false)}
        onPointerCancel={() => setScrubbing(false)}
        className="years peer"
        aria-label="Timeline year"
        aria-valuetext={`${formatYear(year)}, ${era.label}`}
      />
      <div
        className="pointer-events-none absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 bg-ivory peer-focus-visible:bg-gold"
        style={{ left: at }}
      >
        <div
          className={cn(
            'absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full border-[3px] border-porphyry-deep bg-ivory',
            compact ? 'size-6' : 'size-[1.125rem]',
          )}
        />
      </div>
    </div>
  )

  if (compact)
    return (
      <div className="px-4 pb-3">
        <div className="flex items-center gap-3 pb-2">
          {readout}
          {speedButton}
          {playButton}
        </div>
        {track}
      </div>
    )

  return (
    <div className="relative z-[1010] flex items-center gap-5 border-t border-line bg-porphyry-deep px-6 pt-4 pb-2">
      {playButton}
      {readout}
      <div className="min-w-0 flex-1">
        {track}
        <div className="mt-1.5 flex">
          {stretches.map((s) => {
            const on = currentYear >= s.start && currentYear < s.end
            return (
              <button
                key={s.label}
                onClick={() => {
                  pause()
                  setYear(s.start)
                }}
                title={`${s.label}, ${formatYear(s.start)} to ${formatYear(s.end)}`}
                className={cn(
                  'min-w-0 truncate border-l border-line py-1.5 pl-2 text-left text-[13px] leading-none max-lg:pl-1 max-lg:text-[11px] transition-colors hover:text-gold',
                  on ? 'text-ivory' : 'text-ivory-dim',
                )}
                style={{ flex: `${s.end - s.start} 0 0` }}
              >
                {s.short ? (
                  <>
                    <span className="xl:hidden">{s.short}</span>
                    <span className="max-xl:hidden">{s.label}</span>
                  </>
                ) : (
                  s.label
                )}
              </button>
            )
          })}
        </div>
      </div>
      {speedButton}
    </div>
  )
}
