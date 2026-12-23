import { useEffect, useMemo, useState } from 'react'
import { sizeIn, stateKey, type StateRecord } from '@/data/empires/record'
import { battleTitle } from '@/features/map/layers/battleWindow'
import { romeSize } from '@/features/timeline/empireShape'
import { useSliced } from '@/hooks/useSliced'
import { formatYear } from '@/lib/geo'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useMapLayerStore } from '@/stores/useMapLayerStore'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { ROMAN_MAX, ROMAN_MIN, useTimelineStore } from '@/stores/useTimelineStore'
import { DetailLink, DetailShell, Loading, Nothing, Section } from './DetailShell'
import { InStories } from './InStories'
import { largest, roundArea, steps } from './stateSize'

/** Beside a Rome many times as large the other would be a line on the ground. */
const COMPARABLE = 0.25

/** Another state of the time: what it was, how it grew and shrank beside Rome,
 *  and where the two fought. */
export function StatePage({ id }: { id: string }) {
  const state = useSliced('states', stateKey(id))
  const closeFeature = useFeatureDetailStore((s) => s.closeFeature)
  useEffect(() => {
    // the page of a state that is not on the map would speak of nothing
    const { showEmpires, toggleEmpires } = useMapLayerStore.getState()
    if (!showEmpires) toggleEmpires()
  }, [id])

  if (state === undefined) return <Loading />
  if (state === null)
    return <Nothing onClose={closeFeature}>The atlas has no record of this state.</Nothing>

  const { n: name, c: capitals, z, x: text, wp, q } = state
  return (
    <DetailShell
      onClose={closeFeature}
      title={name}
      // the atlas's borders; the text counts from the founding or the first king
      subtitle={`On the map from ${formatYear(z[0]![0])} to ${formatYear(z.at(-1)![1])}`}
      body={text && <p>{text}</p>}
      more={
        <>
          <Size state={state} />
          <Battles state={state} />
          <InStories names={[name, ...(state.said ?? [])]} />
        </>
      }
      facts={
        capitals
          ? [
              {
                label: /,/.test(capitals) ? 'Capitals' : 'Capital',
                value: capitals,
                source: 'Seshat Databank',
              },
            ]
          : []
      }
      sources={{ chips: ['Cliopatria, Seshat Global History Databank (CC BY 4.0)'] }}
      links={
        <>
          {wp && (
            <DetailLink
              href={`https://en.wikipedia.org/wiki/${encodeURIComponent(wp.replace(/ /g, '_'))}`}
              label="Wikipedia"
            />
          )}
          {q && <DetailLink href={`https://www.wikidata.org/wiki/${q}`} label="Wikidata" />}
        </>
      }
    />
  )
}

/** Its size over the years of the timeline, and Rome's behind it. A click takes
 *  the timeline to that year. */
function Size({ state }: { state: StateRecord }) {
  const year = useTimelineStore((s) => s.currentYear)
  const setYear = useTimelineStore((s) => s.setYear)
  const full = useTimelineStore((s) => s.fullTimeline)
  const [near, setNear] = useState<number | null>(null)

  const from = Math.max(state.z[0]![0], full ? -Infinity : ROMAN_MIN)
  const to = Math.min(state.z.at(-1)![1] + 1, full ? Infinity : ROMAN_MAX)
  const { own, rome, top, peak } = useMemo(() => {
    const own = steps((y) => sizeIn(state.z, y), from, to)
    const rome = steps(romeSize, from, to)
    const peak = largest(own)
    const comparable = largest(rome).size > 0 && peak.size >= COMPARABLE * largest(rome).size
    return {
      own,
      rome: comparable ? rome : null,
      top: Math.max(peak.size, comparable ? largest(rome).size : 0),
      peak,
    }
  }, [state, from, to])

  if (to - from < 10 || peak.size === 0) return null

  const x = (y: number) => ((y - from) / (to - from)) * 100
  const y = (size: number) => 100 - (size / top) * 100
  const outline = (of: typeof own) =>
    of
      .map(
        (s) =>
          `${x(s.from).toFixed(2)},${y(s.size).toFixed(2)} ${x(s.to).toFixed(2)},${y(s.size).toFixed(2)}`,
      )
      .join(' ')

  const asked = near ?? Math.round(year)
  const size = sizeIn(state.z, asked)
  const told = size ? asked : peak.from
  const beside = romeSize(told)

  return (
    <Section title="Size">
      <p className="text-base text-ivory-soft">
        {size ? 'About ' : 'At its largest about '}
        <span className="text-ivory">{roundArea(size || peak.size)}</span> in {formatYear(told)}
        {beside > 0 && <>, when Rome had {roundArea(beside)}</>}.
      </p>
      <div
        className="relative mt-3 h-24 cursor-pointer"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          const at = Math.round(from + ((e.clientX - box.left) / box.width) * (to - from))
          setNear(Math.min(to - 1, Math.max(from, at)))
        }}
        onPointerLeave={() => setNear(null)}
        onClick={() => near !== null && setYear(near)}
        aria-hidden
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <polygon
            points={`0,100 ${outline(own)} 100,100`}
            fill="var(--color-gold)"
            opacity="0.85"
          />
          {rome && (
            <polyline
              points={outline(rome)}
              fill="none"
              stroke="var(--color-west)"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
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
        {asked >= from && asked < to && (
          <span
            className="absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 bg-ivory"
            style={{ left: `${x(asked)}%` }}
          />
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] text-ivory-dim" aria-hidden>
        <span>{formatYear(from)}</span>
        <span>{formatYear(to === ROMAN_MAX ? to : to - 1)}</span>
      </div>
      {rome && (
        <div className="mt-1.5 flex gap-5 text-[13px] text-ivory-dim">
          <span className="flex items-center gap-2">
            <i className="size-3 rounded-sm bg-gold" /> {state.n}
          </span>
          <span className="flex items-center gap-2">
            <i className="h-0.5 w-4 bg-west" /> Rome
          </span>
        </div>
      )}
      <table className="sr-only">
        <caption>Size of {state.n}</caption>
        <tbody>
          {own
            .filter((s) => s.size > 0)
            .map((s) => (
              <tr key={s.from}>
                <th scope="row">{formatYear(s.from)}</th>
                <td>{roundArea(s.size)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </Section>
  )
}

const FIRST = 6

function Battles({ state }: { state: StateRecord }) {
  const [all, setAll] = useState(false)
  const battles = state.b ?? []
  if (battles.length === 0) return null
  const open = ([id, name, year, lat, lng]: (typeof battles)[number]) => {
    useTimelineStore.getState().setYear(year)
    useFeatureDetailStore.getState().openFeature(`battle:${id}`, 'crossref', undefined, {
      title: battleTitle(name),
      kind: 'Battle',
      dates: formatYear(year),
      at: [lat, lng],
    })
    useMapNavStore.getState().flyTo(lat, lng, 6)
  }
  return (
    <Section title="Battles with Rome">
      <ul className="-mx-2">
        {battles.slice(0, all ? undefined : FIRST).map((b) => (
          <li key={b[0]}>
            <button
              onClick={() => open(b)}
              className="flex w-full items-baseline justify-between gap-4 rounded-lg p-2 text-left text-[15px] transition-colors hover:bg-ivory/5"
            >
              <span className="text-ivory">{battleTitle(b[1])}</span>
              <span className="shrink-0 text-ivory-dim">{formatYear(b[2])}</span>
            </button>
          </li>
        ))}
      </ul>
      {!all && battles.length > FIRST && (
        <button
          onClick={() => setAll(true)}
          className="mt-2 h-11 w-full rounded-xl bg-porphyry-soft text-[15px] text-ivory transition-colors hover:bg-ivory/20"
        >
          Show {battles.length - FIRST} more
        </button>
      )}
    </Section>
  )
}
