import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useFeatureDetailStore } from '@/stores/useFeatureDetailStore'
import { RecordSourceLinks } from './RecordSourceLinks'
import { useWikiEnrichment, useCrossRef } from '@/hooks/useWikiEnrichment'
import { NODE_KEY, detailStoreOf } from '@/hooks/useEntityKnowledge'
import { formatYear } from '@/lib/geo'
import { firstSentence } from '@/lib/prose'
import { DetailShell, DetailLink, type DetailFact } from './DetailShell'
import { placeFacts, placeLine } from './place'
import { People } from './People'
import { EmperorPage } from './EmperorPage'
import { displayName } from '@/features/map/layers/placeTooltip'
import { loadNotablePeople, type NotablePerson } from '@/data/people-layer'
import { roleOf } from '@/data/people-layer/role'
import { useWikipedia } from '@/hooks/useWikipedia'
import { Nearby } from './Nearby'
import { InStories } from './InStories'
import { usePlaceNode } from '@/hooks/usePlaceNode'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { CITY_PLANS } from '@/data/city-plans'
import type { PlaceNode } from '@/data/places'

// Every variant below is a thin content-mapper feeding DetailShell slots —
// ONE display contract for the whole panel (see DetailShell's docstring).

/** Who stands behind a text that no database backs. */
function SourceBadge({ quality }: { quality?: 'academic' | 'sourced' | 'unsourced' }) {
  if (!quality) return null
  const label = { academic: 'Academic', sourced: 'Sourced', unsourced: 'Community' }[quality]
  return <span className="text-ivory-dim">({label.toLowerCase()})</span>
}

// --- Fact hygiene guards ---

// Wikidata quantities were extracted without their units (SPARQL label
// service returns the bare amount), so the stored numbers mix m²/ha/km².
// Only display values that carry a unit in the string.
const hasUnit = (v: string) => /[a-z²]/i.test(v)

// A Wikidata date far outside the atlas timeline means the QID points at a
// modern entity (film studio, nature reserve, reconstruction) — hide it
// rather than show an anachronism as fact.
const inAtlasWindow = (y: number) => y >= -10000 && y <= 1500

/** Facts that the line under a place's name and the map's own dates already say. */
const SAID = new Set(['Province', 'Modern', 'Attested', 'Until', 'Dates', 'Greek', 'Trade role'])

/** What a place's page has beyond the record: its people, what stands around it,
 *  and the stories that pass through. */
function PlaceMore({ place, title }: { place: PlaceNode; title: string }) {
  const year = useTimelineStore((s) => s.currentYear)
  const plan = CITY_PLANS.find(
    (c) => c.nodes.includes(place.id) && year >= c.years[0] && year <= c.years[1],
  )
  return (
    <>
      {plan && (
        <button
          data-city-plan={plan.id}
          className="h-12 w-full rounded-xl bg-gold text-[15px] font-medium text-porphyry-deep transition-colors hover:bg-ivory"
        >
          Walk through its streets
        </button>
      )}
      <People place={place} />
      <Nearby place={place} />
      <InStories place={place} title={title} />
    </>
  )
}

function Loading() {
  return (
    <div className="animate-pulse space-y-3 px-7 pt-6" aria-busy>
      <div className="h-8 w-48 rounded-lg bg-ivory/10" />
      <div className="h-4 w-64 rounded bg-ivory/10" />
      <div className="h-24 rounded-lg bg-ivory/5" />
    </div>
  )
}

function Nothing({ onClose, children }: { onClose: () => void; children: string }) {
  return <DetailShell title="No record" body={<p>{children}</p>} onClose={onClose} />
}

// --- Cross-ref detail (lightweight panel for 94% of nodes without wiki) ---

function CrossRefDetailContent({
  cr,
  crKey,
  name,
  place,
  entityId,
  onClose,
}: {
  /** what the map calls it, so that the page is about what was clicked */
  name?: string
  place?: PlaceNode
  cr: import('@/data/wiki').CrossRefEnrichment
  crKey: string
  entityId?: string | null
  onClose: () => void
}) {
  const clicked = useFeatureDetailStore((s) => s.featureFallback)
  const title = name ?? cr.ancientName ?? cr.modernName ?? cr.name ?? cr.label ?? 'Unnamed site'
  const isDiscovery = crKey.startsWith('discovery-')
  const bareId = crKey.includes(':') ? crKey.split(':')[1] : null
  const hasPleiadesSrc = cr.sources?.includes('Pleiades')
  const pid = crKey.startsWith('pleiades:')
    ? bareId
    : crKey.startsWith('pl-')
      ? crKey.slice(3)
      : isDiscovery
        ? bareId
        : hasPleiadesSrc && bareId && /^\d+$/.test(bareId)
          ? bareId
          : null
  const dareId = crKey.match(/^(?:settlement:|dare-)(\d+)$/)?.[1] ?? null

  const isSettlement =
    NODE_KEY.test(crKey) || crKey.startsWith('settlement:') || crKey.startsWith('pleiades:')
  const primarySrc = isSettlement ? 'DARE' : cr.sources?.[0]

  const facts: DetailFact[] = []
  // in the gazetteers a nameless site is called by its number on the map sheet
  if (cr.ancientName && cr.ancientName !== 'Untitled' && !/^\d+$/.test(cr.ancientName)) {
    const nameLabel = isSettlement ? 'Ancient name' : 'Name'
    facts.push({ label: nameLabel, value: cr.ancientName, source: primarySrc })
  }
  if (cr.greekName) facts.push({ label: 'Greek', value: cr.greekName, source: primarySrc })
  if (cr.modernName) facts.push({ label: 'Modern', value: cr.modernName, source: primarySrc })
  if (cr.province)
    facts.push({ label: 'Province', value: cr.province, source: cr.provinceSrc ?? 'ORBIS' })
  // the map's dates: a gazetteer's "Roman" opens in 30 BC, also on Hadrian's Wall
  if (clicked?.dates) facts.push({ label: 'Dates', value: clicked.dates })
  // DARE sentinel: startYear 0 means unknown, not 1 BC
  else if (cr.startYear != null && cr.startYear !== 0) {
    // Pleiades/DARE years are attestation ranges (when the place is known to
    // have existed), NOT construction/founding dates — label them honestly
    const yearLabel = crKey.startsWith('battle:') ? 'Date' : 'Attested'
    facts.push({ label: yearLabel, value: formatYear(cr.startYear), source: primarySrc })
  }
  if (!clicked?.dates && cr.endYear != null && cr.endYear !== 0 && cr.endYear < 700)
    facts.push({ label: 'Until', value: formatYear(cr.endYear), source: primarySrc })
  if (cr.tradeRole && cr.tradeRole !== 'city')
    facts.push({ label: 'Trade role', value: cr.tradeRole, source: 'ORBIS' })
  if (cr.buildingType) facts.push({ label: 'Type', value: cr.buildingType, source: 'Pleiades' })
  if (cr.capacity) facts.push({ label: 'Capacity', value: cr.capacity.toLocaleString() })
  if (cr.dimensions) facts.push({ label: 'Dimensions', value: cr.dimensions })
  if (cr.combatants) facts.push({ label: 'Combatants', value: cr.combatants })
  if (cr.commander) facts.push({ label: 'Commander', value: cr.commander })
  if (cr.outcome) facts.push({ label: 'Outcome', value: cr.outcome })
  if (cr.ancientTextMentions)
    facts.push({
      label: 'Mentions in ancient texts',
      value: cr.ancientTextMentions.toLocaleString(),
      source: 'Pelagios',
    })
  if (cr.ancientAuthors?.length)
    facts.push({
      label: 'Named by',
      value: cr.ancientAuthors.join(', '),
      source: 'Pelagios',
    })

  const wd = cr.wdProps
  if (wd) {
    if (wd.inception && inAtlasWindow(wd.inception))
      facts.push({ label: 'Founded', value: formatYear(wd.inception), source: 'Wikidata' })
    if (wd.dissolved && inAtlasWindow(wd.dissolved))
      facts.push({ label: 'Abandoned', value: formatYear(wd.dissolved), source: 'Wikidata' })
    if (wd.architect) facts.push({ label: 'Architect', value: wd.architect, source: 'Wikidata' })
    if (wd.commissionedBy)
      facts.push({ label: 'Commissioned by', value: wd.commissionedBy, source: 'Wikidata' })
    if (wd.height && hasUnit(wd.height)) facts.push({ label: 'Height', value: wd.height })
    if (wd.width && hasUnit(wd.width)) facts.push({ label: 'Width', value: wd.width })
    if (wd.length && hasUnit(wd.length)) facts.push({ label: 'Length', value: wd.length })
    if (wd.area && hasUnit(wd.area) && !facts.some((f) => f.label === 'Area'))
      facts.push({ label: 'Area', value: wd.area })
    const mat = wd.materials?.join(', ') ?? wd.material
    if (mat) facts.push({ label: 'Material', value: mat, source: 'Wikidata' })
    if (wd.architecturalStyle)
      facts.push({ label: 'Style', value: wd.architecturalStyle, source: 'Wikidata' })
    const heritage = wd.heritageStatuses?.join(', ') ?? wd.heritageStatus
    if (heritage) facts.push({ label: 'Heritage', value: heritage, source: 'Wikidata' })
    if (wd.namedAfter)
      facts.push({ label: 'Named after', value: wd.namedAfter, source: 'Wikidata' })
  }

  // slot 4 — description paragraph
  const body = (() => {
    if (cr.containedInQid) {
      const cityName = cr.wikiUrl
        ? decodeURIComponent(cr.wikiUrl.split('/wiki/').pop() ?? '').replace(/_/g, ' ')
        : null
      if (!cityName) return null
      return (
        <p>
          In {cityName}.{cr.description && ` ${cr.description}`}
        </p>
      )
    }
    const desc = cr.pleiadesDescription
    const isCiteOnly = desc?.startsWith('An ancient place, cited:')
    const displayDesc =
      !desc || isCiteOnly ? (cr.wikiExtract ?? cr.wikidataDescription ?? cr.description) : desc
    if (!displayDesc) return null
    return <p>{displayDesc}</p>
  })()

  return (
    <DetailShell
      onClose={onClose}
      hero={
        cr.imageUrl
          ? { url: cr.imageUrl, alt: cr.ancientName ?? cr.modernName ?? cr.name ?? crKey }
          : null
      }
      title={title}
      subtitle={
        place
          ? placeLine(place, title, cr.province)
          : cr.modernName && cr.modernName !== title
            ? cr.modernName
            : (clicked?.kind ?? null)
      }
      subtitle2={cr.greekName ?? null}
      body={body}
      more={place && <PlaceMore place={place} title={title} />}
      facts={place ? [...placeFacts(place), ...facts.filter((f) => !SAID.has(f.label))] : facts}
      sources={cr.sources && cr.sources.length > 0 ? { chips: cr.sources } : null}
      links={
        <>
          {cr.wikiUrl && (
            <DetailLink
              href={cr.wikiUrl}
              label={cr.containedInQid ? 'Wikipedia (the place)' : 'Wikipedia'}
            />
          )}
          {(cr.qid || cr.containedInQid) && (
            <DetailLink
              href={`https://www.wikidata.org/wiki/${cr.qid ?? cr.containedInQid}`}
              label={cr.containedInQid && !cr.qid ? 'Wikidata (the place)' : 'Wikidata'}
            />
          )}
          {pid && <DetailLink href={`https://pleiades.stoa.org/places/${pid}`} label="Pleiades" />}
          {dareId && <DetailLink href={`https://dare.ht.lu.se/places/${dareId}`} label="DARE" />}
          {/* per-record links from the entity's merged sources (vici.org etc.) */}
          <RecordSourceLinks
            lookupKeys={[crKey]}
            skipUrls={[
              ...(cr.qid ? [`https://www.wikidata.org/wiki/${cr.qid}`] : []),
              ...(pid ? [`https://pleiades.stoa.org/places/${pid}`] : []),
              ...(dareId ? [`https://dare.ht.lu.se/places/${dareId}`] : []),
            ]}
          />
          {cr.wdProps?.commonsCategory && (
            <DetailLink
              href={`https://commons.wikimedia.org/wiki/Category:${encodeURIComponent(cr.wdProps.commonsCategory)}`}
              label="Commons"
            />
          )}
        </>
      }
      connectionsEntityId={entityId}
    />
  )
}

// --- People detail (Wikidata-driven) ---

function PeopleDetailContent({ featureId }: { featureId: string }) {
  const closeFeature = useFeatureDetailStore((s) => s.closeFeature)
  const [people, setPeople] = useState<NotablePerson[] | null>(null)
  useEffect(() => {
    loadNotablePeople().then(setPeople)
  }, [])
  const wiki = useWikipedia(featureId)
  const person = people?.find((p) => p.wikidataId === featureId)

  if (!people) return <Loading />
  if (!person)
    return <Nothing onClose={closeFeature}>The atlas has no record of this person.</Nothing>

  const facts: DetailFact[] = [
    {
      label: 'Lived',
      value: `${formatYear(person.born)}${person.died != null ? ` – ${formatYear(person.died)}` : ''}`,
    },
  ]
  // no citizenship: the source gives the country of today ("France", "Turkey")
  if (person.domain) facts.push({ label: 'Domain', value: person.domain })
  if (person.gender) facts.push({ label: 'Gender', value: person.gender })

  return (
    <DetailShell
      onClose={closeFeature}
      hero={wiki && wiki.image ? { url: wiki.image, alt: person.name, portrait: true } : null}
      title={person.name}
      subtitle={roleOf(person)}
      body={wiki && wiki.extract ? <p>{wiki.extract}</p> : null}
      facts={facts}
      links={
        <>
          {wiki && (
            <DetailLink
              href={`https://en.wikipedia.org/wiki/${encodeURIComponent(wiki.title)}`}
              label="Wikipedia"
            />
          )}
          <DetailLink
            href={`https://www.wikidata.org/wiki/${person.wikidataId}`}
            label="Wikidata"
          />
        </>
      }
    />
  )
}

// --- Empire detail (lightweight) ---

function EmpireDetailContent({ featureId }: { featureId: string }) {
  const closeFeature = useFeatureDetailStore((s) => s.closeFeature)
  const [empire, setEmpire] = useState<{
    name: string
    from: number
    to: number
    wp?: string
    qid?: string
    area: number
  } | null>(null)
  const [seshat, setSeshat] = useState<import('@/data/empires').SeshatInfo | null>(null)

  useEffect(() => {
    import('@/data/empires').then(({ loadEmpires, loadSeshat }) => {
      loadEmpires().then((data) => {
        const e = data.find((d) => d.id === featureId)
        if (e) {
          setEmpire(e)
          loadSeshat().then((s) => setSeshat(s[e.name] ?? null))
        }
      })
    })
  }, [featureId])

  if (!empire) {
    return <Loading />
  }

  const wpUrl = empire.wp
    ? `https://en.wikipedia.org/wiki/${encodeURIComponent(empire.wp.replace(/ /g, '_'))}`
    : null
  const wdUrl = empire.qid ? `https://www.wikidata.org/wiki/${empire.qid}` : null

  const facts: DetailFact[] = [
    {
      label: 'Period',
      value: `${formatYear(empire.from)} – ${formatYear(empire.to)}`,
      source: 'Cliopatria',
    },
  ]
  if (empire.area > 0)
    facts.push({
      label: 'Area',
      value: `${Math.round(empire.area).toLocaleString()} km²`,
      source: 'Cliopatria',
    })
  if (seshat?.c) facts.push({ label: 'Capital', value: seshat.c, source: 'Seshat Databank' })

  return (
    <DetailShell
      onClose={closeFeature}
      title={empire.name}
      body={seshat?.d ? <p>{seshat.d}</p> : undefined}
      facts={facts}
      sources={{ chips: ['Cliopatria / Seshat Global History Databank, CC BY 4.0'] }}
      links={
        <>
          {wpUrl && <DetailLink href={wpUrl} label="Wikipedia" />}
          {wdUrl && <DetailLink href={wdUrl} label="Wikidata" />}
        </>
      }
    />
  )
}

// --- Main content ---

function WikiDetailContent({
  featureId,
  featureLayer,
  featureEntityId,
}: {
  featureId: string
  featureLayer: string
  featureEntityId: string | null
}) {
  const closeFeature = useFeatureDetailStore((s) => s.closeFeature)
  const fb = useFeatureDetailStore((s) => s.featureFallback)
  const wikiLayer = ['empires', 'people', 'emperors'].includes(featureLayer)
    ? null
    : featureLayer === 'crossref' || featureLayer.startsWith('knowledge-')
      ? detailStoreOf(featureId)
      : featureLayer === 'cities'
        ? 'settlements'
        : featureLayer
  const lookup = useWikiEnrichment(wikiLayer)
  const crossRef = useCrossRef()
  const place = usePlaceNode(featureId)
  const onMap = useTimelineStore((s) => place && displayName(place, s.currentYear))
  const name = fb?.title ?? onMap
  // what the map already knows of the place, while its full record is on the way
  const quick = useWikiEnrichment(place ? 'knowledge-places' : null)

  if (featureLayer === 'empires') {
    return <EmpireDetailContent featureId={featureId} />
  }

  if (featureLayer === 'emperors') return <EmperorPage id={featureId} />

  if (featureLayer === 'people') {
    return <PeopleDetailContent featureId={featureId} />
  }

  const loading = wikiLayer !== null && lookup === null && !(place && quick?.[place.id])
  const wiki = lookup?.[featureId] ?? (place && quick?.[place.id]) ?? null

  if (loading) return <Loading />

  if (!wiki?.extract) {
    const crOnly =
      wiki?.crossRef ??
      crossRef?.[featureId] ??
      (place?.pid ? crossRef?.[`pleiades:${place.pid}`] : undefined) ??
      null
    if (crOnly) {
      return (
        <CrossRefDetailContent
          cr={crOnly}
          name={name}
          place={place}
          crKey={featureId}
          entityId={featureEntityId}
          onClose={closeFeature}
        />
      )
    }
    // gate on the cache being absent, not the loading flag: the first render
    // happens before the load effect fires (flag still false), and nothing
    // re-renders until the load completes — so the flag path flashed
    // "No record found." for the whole load (load failure resolves the
    // cache to {}, so this can't skeleton forever)
    if (wikiLayer?.startsWith('knowledge-') && !crossRef) {
      return <Loading />
    }
    // no knowledge entry — every dot still deserves a panel: render the
    // minimal record the popup carried (title/kind/dates) + provenance links
    if (name) {
      return (
        <DetailShell
          title={name}
          subtitle={
            place ? placeLine(place, name) : [fb?.kind, fb?.dates].filter(Boolean).join(', ')
          }
          more={place && <PlaceMore place={place} title={name} />}
          facts={place && placeFacts(place)}
          onClose={closeFeature}
          links={<RecordSourceLinks lookupKeys={[featureId]} />}
        />
      )
    }
    return <Nothing onClose={closeFeature}>The atlas has no record of this place.</Nothing>
  }

  const s = wiki.structured
  const cr = wiki.crossRef
  const title = name ?? cr?.ancientName ?? wiki.wikiTitle ?? 'Unnamed site'
  const wikipediaUrl = wiki.wikipediaUrl ?? cr?.wikiUrl
  const heroImage =
    wiki.images?.[0] ??
    (wiki.thumbnail
      ? {
          url: wiki.thumbnail.url,
          caption: wiki.thumbnail.caption ?? wiki.wikiTitle,
          license: '',
        }
      : null)

  // Build structured facts — academic cross-reference first, then Wikidata supplement
  const facts: DetailFact[] = []

  // Cross-reference facts (from DARE, Pleiades, ORBIS, EDH, etc.) — 100% period-accurate
  if (cr?.ancientName) facts.push({ label: 'Ancient name', value: cr.ancientName, source: 'DARE' })
  if (cr?.greekName) facts.push({ label: 'Greek', value: cr.greekName, source: 'DARE' })
  if (cr?.province) facts.push({ label: 'Province', value: cr.province, source: 'ORBIS' })
  if (fb?.dates) facts.push({ label: 'Dates', value: fb.dates })
  else if (cr?.startYear != null && cr.startYear !== 0)
    facts.push({
      // DARE years are attestation-range estimates, not founding dates
      label: cr.combatants ? 'Year' : 'Attested',
      value: formatYear(cr.startYear),
      source: 'DARE',
    })
  if (!fb?.dates && cr?.endYear != null && cr.endYear !== 0 && cr.endYear < 700)
    facts.push({ label: 'Until', value: formatYear(cr.endYear), source: 'DARE' })
  if (cr?.capacity) facts.push({ label: 'Capacity', value: cr.capacity.toLocaleString() })
  if (cr?.dimensions) facts.push({ label: 'Dimensions', value: cr.dimensions })
  if (cr?.combatants) facts.push({ label: 'Combatants', value: cr.combatants })
  if (cr?.commander) facts.push({ label: 'Commander', value: cr.commander })
  if (cr?.outcome) facts.push({ label: 'Outcome', value: cr.outcome })
  if (cr?.tradeRole) facts.push({ label: 'Trade role', value: cr.tradeRole, source: 'ORBIS' })
  if (cr?.buildingType) facts.push({ label: 'Type', value: cr.buildingType, source: 'Pleiades' })
  if (cr?.ancientTextMentions)
    facts.push({
      label: 'Mentions in ancient texts',
      value: cr.ancientTextMentions.toLocaleString(),
      source: 'Pelagios',
    })
  if (cr?.ancientAuthors?.length)
    facts.push({
      label: 'Named by',
      value: cr.ancientAuthors.join(', '),
      source: 'Pelagios',
    })

  // Wikidata supplement — only sourced claims not already covered by cross-ref
  if (s?.materials?.length && !cr) facts.push({ label: 'Material', value: s.materials.join(', ') })
  if (s?.architect) facts.push({ label: 'Architect', value: s.architect })
  if (s?.commissionedBy) facts.push({ label: 'Commissioner', value: s.commissionedBy })
  if (s?.heritageStatus) facts.push({ label: 'Heritage', value: s.heritageStatus })
  if (s?.administrativeType && !cr?.ancientName)
    facts.push({ label: 'Type', value: s.administrativeType })

  // Structured Wikidata properties from batch enrichment
  const wd = cr?.wdProps
  if (wd) {
    if (
      wd.inception &&
      inAtlasWindow(wd.inception) &&
      !facts.some((f) => f.label === 'Founded' || f.label === 'Year')
    )
      facts.push({ label: 'Founded', value: formatYear(wd.inception), source: 'Wikidata' })
    if (wd.dissolved && inAtlasWindow(wd.dissolved) && !facts.some((f) => f.label === 'Until'))
      facts.push({ label: 'Abandoned', value: formatYear(wd.dissolved), source: 'Wikidata' })
    if (wd.architect && !facts.some((f) => f.label === 'Architect'))
      facts.push({ label: 'Architect', value: wd.architect, source: 'Wikidata' })
    if (wd.commissionedBy && !facts.some((f) => f.label === 'Commissioner'))
      facts.push({ label: 'Commissioned by', value: wd.commissionedBy, source: 'Wikidata' })
    if (wd.height && hasUnit(wd.height)) facts.push({ label: 'Height', value: wd.height })
    if (wd.width && hasUnit(wd.width)) facts.push({ label: 'Width', value: wd.width })
    if (wd.length && hasUnit(wd.length) && !facts.some((f) => f.label === 'Length'))
      facts.push({ label: 'Length', value: wd.length })
    if (wd.area && hasUnit(wd.area) && !facts.some((f) => f.label === 'Area'))
      facts.push({ label: 'Area', value: wd.area })
    const mat = wd.materials?.join(', ') ?? wd.material
    if (mat && !facts.some((f) => f.label === 'Material'))
      facts.push({ label: 'Material', value: mat, source: 'Wikidata' })
    if (wd.architecturalStyle && !facts.some((f) => f.label === 'Style'))
      facts.push({ label: 'Style', value: wd.architecturalStyle, source: 'Wikidata' })
    const heritage = wd.heritageStatuses?.join(', ') ?? wd.heritageStatus
    if (heritage && !facts.some((f) => f.label === 'Heritage'))
      facts.push({ label: 'Heritage', value: heritage, source: 'Wikidata' })
    if (wd.namedAfter)
      facts.push({ label: 'Named after', value: wd.namedAfter, source: 'Wikidata' })
  }

  // Pleiades' own words, where it has any: "An ancient place, cited: BAtlas
  // 18 E3 Bern" says nothing, and used to keep the article off the panel
  // nor does a text written for the atlas need them before it
  const written = ['custom', 'curated'].includes(wiki.descriptionSource ?? '')
  const pleiades =
    written || cr?.pleiadesDescription?.startsWith('An ancient place, cited:')
      ? undefined
      : cr?.pleiadesDescription

  // slot 4 — warnings, one-line hook, narrative, additional images
  // the article's text, unless it is the wrong article or Pleiades covers it
  const narrative =
    wiki.wrongArticle || (wiki.romanRelevance != null && wiki.romanRelevance < 0.1) || pleiades
      ? null
      : // the source was cut between two paragraphs: nothing is missing here
        (wiki.romanEraExtract || wiki.extract)?.replace(/\n+…$/, '')
  const hook = (() => {
    const source = wiki.description ?? wiki.romanEraExtract ?? wiki.extract
    const first = source && firstSentence(source).replace(/\.$/, '')
    // not when the text below opens with the same words
    if (!first || [pleiades, narrative].some((t) => t?.startsWith(first))) return null
    return `${first}.`
  })()

  const body = (
    <>
      {/* Relevance warning */}
      {wiki.wrongArticle && (
        <div className="flex items-start gap-2.5 rounded-lg bg-ivory/5 p-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" />
          <div className="text-sm leading-snug">
            <strong>Likely wrong article.</strong> {wiki.wrongArticle}. This entry may not refer to
            the historical Roman-era site.
          </div>
        </div>
      )}
      {!wiki.wrongArticle && wiki.romanRelevance != null && wiki.romanRelevance < 0.3 && (
        <div className="flex items-start gap-2.5 rounded-lg bg-ivory/5 p-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" />
          <div className="text-sm leading-snug">
            This article primarily covers the modern period. Roman-era content may be limited or
            absent.
          </div>
        </div>
      )}

      {hook && <p>{hook}</p>}
      {pleiades && <p>{pleiades}</p>}
      {narrative && <p className="whitespace-pre-line">{narrative}</p>}

      {wiki.images && wiki.images.length > 1 && (
        <div className="grid grid-cols-2 gap-2">
          {wiki.images.slice(1, 5).map((img) => (
            <img
              key={img.url}
              src={img.url}
              alt={img.caption}
              title={[img.caption, img.license].filter(Boolean).join(', ')}
              className="h-24 w-full rounded-lg object-cover"
              loading="lazy"
            />
          ))}
        </div>
      )}
    </>
  )

  // slot 6 extra — ancient text citations + Wikipedia resolution metadata
  const sourcesExtra = (
    <>
      {s?.describedIn && s.describedIn.length > 0 && (
        <div>
          <h4 className="mb-1 text-ivory-dim">Described in</h4>
          <ul className="space-y-1 text-ivory-soft">
            {s.describedIn.map((src) => (
              <li key={`${src.title}${src.passage}`}>
                <cite>{src.title}</cite>
                {src.author && `, ${src.author}`}
                {src.passage && ` (${src.passage})`}
              </li>
            ))}
          </ul>
        </div>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ivory-soft">
        <dt className="text-ivory-dim">Article found by</dt>
        <dd>{wiki.resolvedVia}</dd>
        <dt className="text-ivory-dim">Certainty of the match</dt>
        <dd>{(wiki.confidence * 100).toFixed(0)}%</dd>
        {wiki.romanRelevance != null && (
          <>
            <dt className="text-ivory-dim">Of it about Roman times</dt>
            <dd>{(wiki.romanRelevance * 100).toFixed(0)}%</dd>
          </>
        )}
      </dl>
    </>
  )

  return (
    <DetailShell
      badge={!cr?.sources?.length && <SourceBadge quality={wiki.sourceQuality} />}
      onClose={closeFeature}
      hero={
        heroImage
          ? {
              url: heroImage.url,
              alt: heroImage.caption || title,
              caption: wiki.thumbnail?.caption,
              license: heroImage.license || undefined,
            }
          : null
      }
      title={title}
      subtitle={
        place
          ? placeLine(place, title, cr?.province)
          : [...new Set([fb?.kind ?? cr?.buildingType, wiki.wikiTitle, cr?.modernName])]
              .filter((n) => n && n !== title)
              .join(', ') || null
      }
      subtitle2={cr?.greekName ?? null}
      body={body}
      more={place && <PlaceMore place={place} title={title} />}
      facts={place ? [...placeFacts(place), ...facts.filter((f) => !SAID.has(f.label))] : facts}
      sources={{ chips: cr?.sources, extra: sourcesExtra }}
      links={
        <>
          {wikipediaUrl && <DetailLink href={wikipediaUrl} label="Wikipedia" />}
          {wiki.wikidataUrl && <DetailLink href={wiki.wikidataUrl} label="Wikidata" />}
          {/* per-record provenance links (vici.org page, Pleiades place, ...) */}
          <RecordSourceLinks
            lookupKeys={[featureId]}
            skipUrls={wiki.wikidataUrl ? [wiki.wikidataUrl] : []}
          />
        </>
      }
      connectionsEntityId={featureEntityId}
    />
  )
}

export function WikiDetailPanel() {
  const featureId = useFeatureDetailStore((s) => s.featureId)
  const featureLayer = useFeatureDetailStore((s) => s.featureLayer)
  const featureEntityId = useFeatureDetailStore((s) => s.featureEntityId)
  if (!featureId || !featureLayer) return null
  return (
    <WikiDetailContent
      // a new record begins at its top
      key={featureId}
      featureId={featureId}
      featureLayer={featureLayer}
      featureEntityId={featureEntityId}
    />
  )
}
