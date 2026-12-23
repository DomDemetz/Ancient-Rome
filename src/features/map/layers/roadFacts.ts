import type { DetailRoad } from '@/data/itinere'

/** The ancient road lists, as the source abbreviates or misspells them. */
const ITINERARIES: Array<[RegExp, string]> = [
  [/tabula peut/i, 'the Peutinger Map'],
  [/itinerarium antonin/i, 'the Antonine Itinerary'],
  [/burdigal/i, 'the Bordeaux Itinerary'],
  [/ravenn|rauenn/i, 'the Ravenna Cosmography'],
  [/stadiasmus/i, 'the milestone of Patara'],
]

/** What a click on a road says. */
export function roadFacts(r: DetailRoad): {
  title: string
  sub: string
  details: string[]
  source: string
} {
  const listed: string[] = []
  const names: string[] = []
  for (const part of (r.in ?? '').split(/,|\?\s+(?=Via)/)) {
    const name = part.replace(/\?/g, '').trim()
    if (!name) continue
    const known = ITINERARIES.find(([re]) => re.test(name))
    if (known) listed.push(known[1])
    else if (/^(Via|Hodos|Strata)\b|(Street|Way|Road)$/.test(name)) names.push(name)
  }
  const section = r.name.replace(/\s*-\s*/g, ' – ')
  const details: string[] = []
  if (r.by)
    details.push(
      `Built or repaired under ${r.by.replace(/\bBCE\b/g, 'BC').replace(/\bCE\b/g, 'AD')}`,
    )
  if (listed.length) details.push(`On ${[...new Set(listed)].join(' and ')}`)
  if (r.course === 'conjectured') details.push('Course known roughly')
  if (r.course === 'hypothetical') details.push('Course supposed')
  if (r.beyond) details.push('Beyond the empire')
  const kind = r.main ? 'Main road' : 'Secondary road'
  return {
    title: names[0] ?? (section || kind),
    sub: names[0] && section ? `${kind} · ${section}` : section ? kind : '',
    details,
    source: 'Itiner-e',
  }
}
