import { entities } from '@/data'
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useFeatureDetailStore, type FeatureFallback } from '@/stores/useFeatureDetailStore'
import { RecordSourceLinks } from './RecordSourceLinks'
import { otherSources } from './recordLink'
import { provinceFact } from '@/lib/province'
import { useSliced, type Site } from '@/hooks/useSliced'
import { siteCard } from '@/features/map/layers/siteCard'
import { battleFacts, battleText } from '@/features/map/layers/battleWindow'
import { useWikiEnrichment } from '@/hooks/useWikiEnrichment'
import { NODE_KEY } from '@/hooks/useEntityKnowledge'
import { formatYear } from '@/lib/geo'
import { firstSentence } from '@/lib/prose'
import { DetailShell, DetailLink, type DetailFact } from './DetailShell'
import { entityOfRecord } from '@/data/entities/records'
import { placeFacts, placeLine } from './place'
import { People } from './People'
import { EmperorPage } from './EmperorPage'
import { displayName, plainName } from '@/features/map/layers/placeTooltip'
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

const datesLabel = (id: string) => (id.startsWith('battle:') ? 'Year' : 'Dates')

const plain = (name?: string | null) => (name ? plainName(name) : undefined)
const ancientName = (name: string) =>
  name.includes('*') ? `${plainName(name)}, reconstructed` : name

function battleRows(battle: Site['battle']): DetailFact[] {
  if (!battle) return []
  const { sides, winner, commander } = battleFacts(battle)
  return Object.entries({ Combatants: sides, Result: winner, Commander: commander }).flatMap(
    ([label, value]) => (value ? [{ label, value }] : []),
  )
}

const siteAt = ({ la, lo }: Site): [number, number] | undefined =>
  la !== undefined && lo !== undefined ? [la, lo] : undefined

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
  more,
  card,
  onClose,
}: {
  /** what the map calls it, so that the page is about what was clicked */
  name?: string
  place?: PlaceNode
  cr: import('@/data/wiki').CrossRefEnrichment
  crKey: string
  entityId?: string | null
  /** what its own database says of it */
  more?: DetailFact[]
  /** and what its card on the map said */
  card: FeatureFallback | null
  onClose: () => void
}) {
  const title =
    name ?? plain(cr.ancientName) ?? cr.modernName ?? cr.name ?? cr.label ?? 'Unnamed site'
  const src = useSliced('sites', crKey)?.src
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
  if (
    cr.ancientName &&
    ![title, 'Untitled'].includes(cr.ancientName) &&
    !/^\d+$/.test(cr.ancientName)
  ) {
    const nameLabel = isSettlement ? 'Ancient name' : 'Name'
    facts.push({ label: nameLabel, value: ancientName(cr.ancientName), source: primarySrc })
  }
  if (cr.greekName) facts.push({ label: 'Greek', value: cr.greekName, source: primarySrc })
  if (cr.modernName && cr.modernName !== title)
    facts.push({ label: 'Modern', value: cr.modernName, source: primarySrc })
  if (cr.province) facts.push({ ...provinceFact(cr.province), source: cr.provinceSrc ?? 'ORBIS' })
  // the map's dates: a gazetteer's "Roman" opens in 30 BC, also on Hadrian's Wall
  if (card?.dates) facts.push({ label: datesLabel(crKey), value: card.dates })
  // DARE sentinel: startYear 0 means unknown, not 1 BC
  else if (cr.startYear != null && cr.startYear !== 0) {
    // Pleiades/DARE years are attestation ranges (when the place is known to
    // have existed), NOT construction/founding dates — label them honestly
    const yearLabel = crKey.startsWith('battle:') ? 'Date' : 'Attested'
    facts.push({ label: yearLabel, value: formatYear(cr.startYear), source: primarySrc })
  }
  if (!card?.dates && cr.endYear != null && cr.endYear !== 0 && cr.endYear < 700)
    facts.push({ label: 'Until', value: formatYear(cr.endYear), source: primarySrc })
  if (cr.tradeRole && cr.tradeRole !== 'city')
    facts.push({ label: 'Trade role', value: cr.tradeRole, source: 'ORBIS' })
  if (cr.buildingType) facts.push({ label: 'Type', value: cr.buildingType, source: 'Pleiades' })
  if (cr.capacity) facts.push({ label: 'Capacity', value: cr.capacity.toLocaleString() })
  if (cr.dimensions) facts.push({ label: 'Dimensions', value: cr.dimensions })
  facts.push(...(more ?? []))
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
            : (card?.kind ?? null)
      }
      subtitle2={cr.greekName ?? null}
      body={body}
      more={place && <PlaceMore place={place} title={title} />}
      facts={place ? [...placeFacts(place), ...facts.filter((f) => !SAID.has(f.label))] : facts}
      sources={{ chips: otherSources(cr.sources, src ?? [crKey]) }}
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
            id={crKey}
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
      connectionsEntityId={entityOfRecord(featureId)}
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
  const told = useFeatureDetailStore((s) => s.featureFallback)
  // these have a page of their own, further down
  const special = ['empires', 'people', 'emperors'].includes(featureLayer)
  const isRecord = featureLayer === 'crossref' || featureLayer.startsWith('knowledge-')
  const wikiLayer =
    special || isRecord ? null : featureLayer === 'cities' ? 'settlements' : featureLayer
  const lookup = useWikiEnrichment(wikiLayer)
  const record = useSliced('knowledge', isRecord ? featureId : null)
  const site = useSliced('sites', isRecord ? featureId : null)
  const place = usePlaceNode(featureId)
  // a click on the map or in the search says what was opened; a link names it only
  const linked = useMemo(
    () => (site?.k ? { ...siteCard({ ...site, k: site.k }), at: siteAt(site) } : null),
    [site],
  )
  // the card of a battle has its year and its sides in one line
  const fb = site?.battle ? linked : (told ?? linked)
  useEffect(() => {
    if (!told && linked) useFeatureDetailStore.setState({ featureFallback: linked })
  }, [told, linked])
  const onMap = useTimelineStore((s) => place && displayName(place, s.currentYear))
  const entityId = featureEntityId ?? entityOfRecord(featureId)
  // Colosseum, where the record says Amphitheatrum Flavium
  const name = fb?.title ?? onMap ?? entities.find((e) => e.id === entityId)?.name
  // what the map already knows of the place, while its full record is on the way
  const quick = useWikiEnrichment(place ? 'knowledge-places' : null)
  const known = place && quick?.[place.id]
  const loading = isRecord
    ? record === undefined || (!fb && site === undefined)
    : wikiLayer !== null && lookup === null
  const wiki = (isRecord ? record : lookup?.[featureId]) ?? known ?? null
  // without a text, what the source databases say of it
  const bare = !special && !loading && !wiki?.extract
  const said = useSliced('cross-reference', bare ? featureId : null)
  const saidByPleiades = useSliced(
    'cross-reference',
    bare && place?.pid ? `pleiades:${place.pid}` : null,
  )

  const own = [...(wiki?.facts ?? []), ...battleRows(site?.battle)]
  const battle = site?.battle && battleText(site.battle.description)

  if (featureLayer === 'empires') {
    return <EmpireDetailContent featureId={featureId} />
  }

  if (featureLayer === 'emperors') return <EmperorPage id={featureId} />

  if (featureLayer === 'people') {
    return <PeopleDetailContent featureId={featureId} />
  }

  if (loading && !known) return <Loading />

  if (!wiki?.extract) {
    const crOnly = wiki?.crossRef ?? said ?? saidByPleiades
    if (crOnly) {
      return (
        <CrossRefDetailContent
          cr={crOnly}
          name={name}
          place={place}
          crKey={featureId}
          entityId={entityId}
          more={own}
          card={fb}
          onClose={closeFeature}
        />
      )
    }
    if (loading || said === undefined || saidByPleiades === undefined) return <Loading />
    // no knowledge entry — every dot still deserves a panel: render the
    // minimal record the popup carried (title/kind/dates) + provenance links
    if (name) {
      return (
        <DetailShell
          title={name}
          body={battle ? <p>{battle}</p> : null}
          subtitle={
            place ? placeLine(place, name) : [fb?.kind, fb?.dates].filter(Boolean).join(', ')
          }
          more={place && <PlaceMore place={place} title={name} />}
          facts={[...(place ? placeFacts(place) : []), ...own]}
          onClose={closeFeature}
          links={<RecordSourceLinks id={featureId} />}
        />
      )
    }
    return <Nothing onClose={closeFeature}>The atlas has no record of this place.</Nothing>
  }

  const s = wiki.structured
  const cr = wiki.crossRef
  const title = name ?? plain(cr?.ancientName) ?? wiki.wikiTitle ?? 'Unnamed site'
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
  if (cr?.ancientName && cr.ancientName !== title)
    facts.push({ label: 'Ancient name', value: ancientName(cr.ancientName), source: 'DARE' })
  if (cr?.greekName) facts.push({ label: 'Greek', value: cr.greekName, source: 'DARE' })
  if (cr?.province) facts.push({ ...provinceFact(cr.province), source: 'ORBIS' })
  if (fb?.dates) facts.push({ label: datesLabel(featureId), value: fb.dates })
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
  if (cr?.tradeRole) facts.push({ label: 'Trade role', value: cr.tradeRole, source: 'ORBIS' })
  if (cr?.buildingType) facts.push({ label: 'Type', value: cr.buildingType, source: 'Pleiades' })
  facts.push(...own)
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
      // 80 AD here and 82 AD there is one opening, told twice
      !(cr.startYear && Math.abs(cr.startYear - wd.inception) <= 10) &&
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
            This text is about the town of today and says little of its ancient past.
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

  return (
    <DetailShell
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
      sources={{ chips: otherSources(cr?.sources, site?.src ?? [featureId]) }}
      links={
        <>
          {wikipediaUrl && <DetailLink href={wikipediaUrl} label="Wikipedia" />}
          {wiki.wikidataUrl && <DetailLink href={wiki.wikidataUrl} label="Wikidata" />}
          {/* per-record provenance links (vici.org page, Pleiades place, ...) */}
          <RecordSourceLinks id={featureId} skipUrls={wiki.wikidataUrl ? [wiki.wikidataUrl] : []} />
          {written && (
            <span className="basis-full text-sm text-ivory-dim">
              The text was written for this atlas.
            </span>
          )}
        </>
      }
      connectionsEntityId={entityId}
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
