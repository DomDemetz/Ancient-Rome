import { useMemo, useState } from 'react'
import type { PlaceNode } from '@/data/places'
import { popAt } from '@/features/map/layers/populationCurve'
import { roundPeople } from '@/features/map/layers/placeTooltip'
import { formatYear } from '@/lib/geo'
import { useTimelineStore, ROMAN_MIN, ROMAN_MAX } from '@/stores/useTimelineStore'
import { Section } from './DetailShell'

/** Counts further apart than this are not joined (layers/populationCurve.ts). */
const MAX_GAP = 400

/** How many people lived here, by the dated estimates: the curve, and on it the
 *  year of the timeline. A click takes the timeline to that year. */
export function People({ place }: { place: PlaceNode }) {
  const year = useTimelineStore((s) => s.currentYear)
  const setYear = useTimelineStore((s) => s.setYear)
  const [near, setNear] = useState<number | null>(null)

  const points = useMemo(
    () => (place.populations ?? []).filter((p) => p.year >= ROMAN_MIN && p.year <= ROMAN_MAX),
    [place],
  )
  // where nobody counted before the Middle Ages, the ruins tell of the Roman town
  const roman =
    place.est && !points.some((p) => p.year <= 450)
      ? `Perhaps ${roundPeople(place.est)} at its Roman height, judging by the ground it covered.`
      : null
  // two counts from 1350 and 1400 make no curve
  if (points.length < 2 || points.at(-1)!.year - points[0]!.year <= 100) {
    const only = points[0]
    if (!only && !roman) return null
    return (
      <Section title="People">
        <p className="text-base text-ivory-soft">
          {[roman, only && `About ${roundPeople(only.population)} in ${formatYear(only.year)}.`]
            .filter(Boolean)
            .join(' ')}
        </p>
      </Section>
    )
  }

  const first = points[0]!.year
  const last = points[points.length - 1]!.year
  const peak = points.reduce((a, b) => (b.population > a.population ? b : a))
  const x = (y: number) => ((y - first) / (last - first)) * 100
  const y = (n: number) => 100 - (n / peak.population) * 100
  const now = popAt(points, year)
  const shown = near === null ? null : points[near]!

  // one shape per run of counts near enough to each other
  const runs: (typeof points)[] = []
  for (const p of points) {
    const run = runs.at(-1)
    if (run && p.year - run.at(-1)!.year <= MAX_GAP) run.push(p)
    else runs.push([p])
  }
  const line = (run: typeof points) =>
    run.map((p) => `${x(p.year).toFixed(2)},${y(p.population).toFixed(2)}`).join(' ')

  return (
    <Section title="People">
      {roman && <p className="mb-3 text-base text-ivory-soft">{roman}</p>}
      <p className="text-base text-ivory-soft">
        {shown ? (
          <>
            <span className="text-ivory">{roundPeople(shown.population)}</span> in{' '}
            {formatYear(shown.year)}
          </>
        ) : now ? (
          <>
            About <span className="text-ivory">{roundPeople(now)}</span> in{' '}
            {formatYear(Math.round(year))}
          </>
        ) : (
          <>
            At most about <span className="text-ivory">{roundPeople(peak.population)}</span>, in{' '}
            {formatYear(peak.year)}
          </>
        )}
      </p>
      <div
        className="relative mt-3 h-24 cursor-pointer"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          const at = first + ((e.clientX - box.left) / box.width) * (last - first)
          let best = 0
          points.forEach((p, i) => {
            if (Math.abs(p.year - at) < Math.abs(points[best]!.year - at)) best = i
          })
          setNear(best)
        }}
        onPointerLeave={() => setNear(null)}
        onClick={() => shown && setYear(shown.year)}
        aria-hidden
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {runs.map((run) =>
            run.length > 1 ? (
              <g key={run[0]!.year}>
                <polygon
                  points={`${x(run[0]!.year)},100 ${line(run)} ${x(run.at(-1)!.year)},100`}
                  fill="var(--color-gold)"
                  opacity="0.18"
                />
                <polyline
                  points={line(run)}
                  fill="none"
                  stroke="var(--color-gold)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ) : null,
          )}
          <line
            x1="0"
            x2="100"
            y1="100"
            y2="100"
            stroke="var(--color-line)"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {/* a count that stands alone is a point */}
        {runs
          .filter((run) => run.length === 1)
          .map(([p]) => (
            <span
              key={p!.year}
              className="absolute size-2 -translate-1/2 rounded-full bg-gold"
              style={{ left: `${x(p!.year)}%`, top: `${y(p!.population)}%` }}
            />
          ))}
        {year >= first && year <= last && (
          <span
            className="absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 bg-ivory"
            style={{ left: `${x(year)}%` }}
          />
        )}
        {shown && (
          <span
            className="absolute size-3 -translate-1/2 rounded-full border-2 border-porphyry bg-gold"
            style={{ left: `${x(shown.year)}%`, top: `${y(shown.population)}%` }}
          />
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] text-ivory-dim" aria-hidden>
        <span>{formatYear(first)}</span>
        <span>{formatYear(last)}</span>
      </div>
      <table className="sr-only">
        <caption>Estimated number of people in {place.name}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.year}>
              <th scope="row">{formatYear(p.year)}</th>
              <td>{p.population.toLocaleString('en')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}
