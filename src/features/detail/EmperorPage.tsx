import { entityOfRecord } from '@/data/entities/records'
import { useEffect, useMemo, useState } from 'react'
import { loadEmperors, neighborsOf, type Emperor } from '@/data/emperors'
import { commonName } from '@/data/emperors/names'
import { loadNotablePeople } from '@/data/people-layer'
import { useWikipedia } from '@/hooks/useWikipedia'
import { formatYear } from '@/lib/geo'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { DetailLink, DetailShell, Loading, Nothing, type DetailFact } from './DetailShell'
import { dynastyLabel } from './dynasty'
import { PersonInStories } from './InStories'

const RISE: Record<string, string> = {
  inherited: 'Inherited the throne',
  birthright: 'Born to it',
  seized: 'Seized power',
  appointment: 'Was appointed',
  election: 'Was elected',
  purchase: 'Bought the throne',
  marriage: 'By marriage',
}

const DEATH: Record<string, string> = {
  natural: 'a natural death',
  assassination: 'murdered',
  execution: 'executed',
  executed: 'executed',
  battle: 'fell in battle',
  suicide: 'suicide',
  plague: 'of the plague',
  accident: 'an accident',
}

const HALVES = { west: 'in the West', east: 'in the East' }

export function EmperorPage({ id }: { id: string }) {
  const [all, setAll] = useState<Emperor[]>([])
  const [qid, setQid] = useState<string>()
  const closeFeature = useFeatureDetailStore((s) => s.closeFeature)
  const emperor = all.find((e) => e.id === id.toLowerCase())

  useEffect(() => {
    loadEmperors().then(setAll)
  }, [])
  useEffect(() => {
    if (!emperor) return
    let gone = false
    const name = commonName(emperor)
    loadNotablePeople().then((people) => {
      const same = people.find(
        (p) => p.name === name && Math.abs((p.died ?? 9999) - emperor.reignEnd) <= 3,
      )
      if (!gone) setQid(same?.wikidataId)
    })
    return () => {
      gone = true
    }
  }, [emperor])
  const wiki = useWikipedia(qid)

  const [before, after] = useMemo(
    () => (emperor ? neighborsOf(all, emperor) : [undefined, undefined]),
    [all, emperor],
  )
  if (!all.length) return <Loading />
  if (!emperor)
    return <Nothing onClose={closeFeature}>The atlas has no record of this emperor.</Nothing>

  const name = commonName(emperor)
  const facts: DetailFact[] = []
  if (emperor.name !== name) facts.push({ label: 'Full name', value: emperor.name })
  if (emperor.dynasty) facts.push({ label: 'Family or age', value: dynastyLabel(emperor.dynasty) })
  if (emperor.born != null)
    facts.push({
      label: 'Born',
      value: [formatYear(emperor.born), emperor.birthPlace].filter(Boolean).join(', '),
    })
  if (RISE[emperor.riseType]) facts.push({ label: 'Came to power', value: RISE[emperor.riseType]! })
  if (emperor.died != null)
    facts.push({
      label: 'Died',
      value: [formatYear(emperor.died), DEATH[emperor.causeOfDeath ?? '']]
        .filter(Boolean)
        .join(', '),
    })

  return (
    <DetailShell
      onClose={closeFeature}
      hero={wiki && wiki.image ? { url: wiki.image, alt: name, portrait: true } : null}
      title={name}
      subtitle={[
        'Emperor',
        emperor.half && HALVES[emperor.half],
        `from ${formatYear(emperor.reignStart)} to ${formatYear(emperor.reignEnd)}`,
      ]
        .filter(Boolean)
        .join(' ')}
      body={<p>{emperor.description}</p>}
      more={
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Neighbor emperor={before} when="Before" />
            <Neighbor emperor={after} when="After" />
          </div>
          <PersonInStories name={name} from={emperor.reignStart} to={emperor.reignEnd} />
        </>
      }
      facts={facts}
      connectionsEntityId={entityOfRecord(id)}
      links={
        <>
          {wiki && (
            <DetailLink
              href={`https://en.wikipedia.org/wiki/${encodeURIComponent(wiki.title)}`}
              label="Wikipedia"
            />
          )}
          {qid && <DetailLink href={`https://www.wikidata.org/wiki/${qid}`} label="Wikidata" />}
        </>
      }
    />
  )
}

/** One step along the row of emperors; the timeline comes along. */
function Neighbor({ emperor, when }: { emperor?: Emperor; when: 'Before' | 'After' }) {
  const setYear = useTimelineStore((s) => s.setYear)
  const openFeature = useFeatureDetailStore((s) => s.openFeature)
  if (!emperor) return <span />
  return (
    <button
      onClick={() => {
        setYear(Math.round((emperor.reignStart + emperor.reignEnd) / 2))
        openFeature(emperor.id, 'emperors')
      }}
      className={`rounded-xl bg-porphyry-soft px-4 py-3 text-left transition-colors hover:bg-ivory/20 ${
        when === 'After' ? 'col-start-2' : ''
      }`}
    >
      <span className="block text-sm text-ivory-dim">{when}</span>
      <span className="block font-stone text-lg leading-tight text-ivory">
        {commonName(emperor)}
      </span>
    </button>
  )
}
