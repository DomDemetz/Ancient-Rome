import { useEffect, useRef } from 'react'
import { useTimelineStore } from '@/stores/useTimelineStore'

const YEARS_PER_SECOND = 50

/** Runs the years while the timeline plays; returns the play button. */
export function usePlayback(min: number, max: number): () => void {
  const playing = useTimelineStore((s) => s.playing)
  const currentYear = useTimelineStore((s) => s.currentYear)
  const speed = useTimelineStore((s) => s.speed)
  const play = useTimelineStore((s) => s.play)
  const pause = useTimelineStore((s) => s.pause)
  const setYear = useTimelineStore((s) => s.setYear)
  const yearRef = useRef(currentYear)

  // Keep yearRef in sync with EXTERNAL year changes (scrubbing, reset). During
  // playback yearRef is a float accumulator that we floor for display; resyncing
  // on our own integer setYear would throw away the fractional part and stall
  // playback whenever the per-frame delta is < 1 year (low speed / high FPS).
  useEffect(() => {
    if (Math.floor(yearRef.current) !== currentYear) yearRef.current = currentYear
  }, [currentYear])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last: number | null = null
    const tick = (now: number) => {
      const elapsed = last === null ? 0 : (now - last) / 1000
      last = now
      yearRef.current += elapsed * YEARS_PER_SECOND * speed
      if (yearRef.current >= max) {
        setYear(max)
        pause()
        return
      }
      setYear(Math.floor(yearRef.current))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, pause, setYear, max])

  return () => {
    if (currentYear >= max) {
      setYear(min)
      // at once: the effect above only runs after the first tick has read it
      yearRef.current = min
    }
    if (playing) pause()
    else play()
  }
}
