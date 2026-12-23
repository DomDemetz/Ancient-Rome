import { useEffect, useRef, useState } from 'react'
import { Marker } from 'react-leaflet'
import { create } from 'zustand'
import { stories } from '@/data'
import { nameIcon } from '@/features/map/nameIcon'
import { usePage, usePageKey } from '@/features/shell/room'
import { useStories } from '@/features/stories/storyMode'
import { formatYear } from '@/lib/geo'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { lastBefore, nextWhilePlaying, type Happening } from './happenings'

const useShown = create<{ shown: Happening | null }>(() => ({ shown: null }))

/** What happened, for the year on the timeline: a line that leads to its story. */
export function Chronicle() {
  const year = useTimelineStore((s) => Math.floor(s.currentYear))
  const playing = useTimelineStore((s) => s.playing)
  const shown = useShown((s) => s.shown)
  const { enter } = useStories()
  // beside a record it only speaks once somebody has moved the years
  const moving = useTimelineStore((s) => s.playing || s.isScrubbing)
  const record = usePageKey()
  const [beside, setBeside] = useState({ record, moved: false })
  if (beside.record !== record) setBeside({ record, moved: false })
  else if (moving && !beside.moved) setBeside({ record, moved: true })
  const quiet = /^(record|entity)/.test(record) && !beside.moved
  const since = useRef(0)
  const toldFor = useRef<number | null>(null)

  useEffect(() => {
    // whoever stops the years wants to read the line, not to get another
    if (!playing && year === toldFor.current) return
    toldFor.current = year
    const before = useShown.getState().shown
    const now = performance.now()
    const next = playing ? nextWhilePlaying(before, now - since.current, year) : lastBefore(year)
    if (next === before) return
    since.current = now
    useShown.setState({ shown: next })
  }, [year, playing])
  // a story tells its own; leaving for one takes the line and the ring along
  useEffect(
    () => () => {
      toldFor.current = null
      useShown.setState({ shown: null })
    },
    [],
  )

  if (!shown || quiet) return null
  const go = () => {
    const { pause, setYear } = useTimelineStore.getState()
    pause()
    setYear(shown.year)
    const story = shown.story && stories.find((s) => s.id === shown.story![0])
    if (story) return enter(story, shown.story![1])
    if (shown.battle)
      useFeatureDetailStore
        .getState()
        .openFeature(`battle:${shown.battle}`, 'crossref', undefined, {
          title: shown.text,
          kind: 'Battle',
          dates: formatYear(shown.year),
          at: shown.at,
        })
    useMapNavStore.getState().flyTo(shown.at[0], shown.at[1], 7)
  }
  return (
    <button
      key={shown.text}
      onClick={go}
      className="chronicle pointer-events-auto flex max-w-[min(30rem,calc(100vw-24px))] items-baseline gap-2.5 rounded-lg bg-porphyry/95 px-3.5 py-2 text-left text-[15px] leading-snug text-ivory shadow-lift transition-colors hover:bg-porphyry-soft"
    >
      <span className="shrink-0 text-gold tabular-nums">{formatYear(shown.year)}</span>
      {shown.text}
    </button>
  )
}

/** And a ring on the map that goes out from the place, three times. */
export function ChronicleRing() {
  const shown = useShown((s) => s.shown)
  const page = usePage()
  if (!shown || page === 'record') return null
  return (
    <Marker
      key={shown.text}
      position={shown.at}
      interactive={false}
      zIndexOffset={900}
      icon={nameIcon('chronicle-ring-wrap', '<i class="chronicle-ring"></i>')}
    />
  )
}
