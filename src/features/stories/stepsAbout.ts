import { stories } from '@/data'
import { kmBetween } from '@/lib/geo'

/** A step this close in is set in a town, not in a region. */
const TOWN_ZOOM = 12
const TOWN_KM = 6

/** People whom the stories call by less than their full name. */
const CALLED: Record<string, string> = {
  'Alaric I': 'Alaric',
  'Antiochus III the Great': 'Antiochus',
  'Augustine of Hippo': 'Augustine',
  Augustus: 'Octavian',
  'Basil II': 'Basil',
  'Brutus the Younger': 'Brutus',
  'Constantine I': 'Constantine',
  'Constantine the Great': 'Constantine',
  'Gaius Marius': 'Marius',
  'Julius Caesar': 'Caesar',
  'Justinian I': 'Justinian',
  'Marcus Licinius Crassus': 'Crassus',
  'Marcus Vipsanius Agrippa': 'Agrippa',
  'Mark Antony': 'Antony',
  'Mithridates VI of Pontus': 'Mithridates',
  'Paul the Apostle': 'Paul',
  'Pliny the Elder': 'Pliny',
  'Pliny the Younger': 'Pliny',
  'Pyrrhus of Epirus': 'Pyrrhus',
  'Romulus Augustulus': 'Romulus',
  'Saint Monica': 'Monica',
  'Shapur I': 'Shapur',
  'Theoderic the Great': 'Theoderic',
  'Theodosius I': 'Theodosius',
  'Theodosius II': 'Theodosius',
}
/** What somebody has begun is told a few years later. */
const AFTERWARDS = 15

/** Where each story speaks of somebody, in the years in which they lived or
 *  ruled: Claudius the emperor did not build the Via Appia. */
export function stepsWith(name: string, from: number, to: number) {
  if (name === 'Marcia') return [] // the story means the aqueduct
  return stepsAbout(
    [name, CALLED[name] ?? []].flat(),
    undefined,
    (year) => year >= from && year <= to + AFTERWARDS,
  )
}

/** Where each story speaks of a place by one of its names, or is set in it. */
export function stepsAbout(
  names: string[],
  at?: { lat: number; lng: number },
  when: (year: number) => boolean = () => true,
) {
  const said = new RegExp(
    `(^|[^\\p{L}])(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`,
    'u',
  )
  return stories.flatMap((story) => {
    const index = story.steps.findIndex(
      (s) =>
        when(s.year ?? 0) &&
        (said.test(`${s.title} ${s.content}`) ||
          (at &&
            s.mapCenter &&
            (s.mapZoom ?? 0) >= TOWN_ZOOM &&
            kmBetween(at, { lat: s.mapCenter[0], lng: s.mapCenter[1] }) < TOWN_KM)),
    )
    return index < 0 ? [] : [{ story, index, step: story.steps[index]! }]
  })
}
